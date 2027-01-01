/**
 * MCP Events を手元で試すための環境。freee のアカウントも外部公開 URL も要らない。
 *
 *   bun run events:playground        模擬 freee と freee-mcp（リモート版）を起動する
 *   bun run events:send              模擬 freee から Webhook の通知を送る
 *   bun run events:watch             購読して、届いたイベントを表示する
 *   bun run events:smoke             起動から受信までを自動で確かめる
 *
 * freee-mcp は本番と同じ入口（src/entry-remote.ts）をそのまま起動し、freee 側だけを模擬に差し替える。
 * 使い方は docs/mcp-events.md を参照。
 */
import { type ChildProcess, spawn } from 'node:child_process';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { EventsClientExtension } from '@modelcontextprotocol/client/ext/events';
import express from 'express';
import { API_CONFIGS } from '../src/openapi/schema-loader.js';

const COMPANY_ID = 1001;
const USERS = [
  { id: 1, name: '申請者（閲覧できる）', canView: true },
  { id: 2, name: '承認者（閲覧できる）', canView: true },
  { id: 3, name: '他部署の人（閲覧できない）', canView: false },
];
const RESOURCES: Record<string, string> = {
  expense_application: 'expense_applications',
  approval_request: 'approval_requests',
  payment_request: 'payment_requests',
};
const WEBHOOK_TOKEN = 'playground-webhook-token';
const CALLBACK_URL = 'http://127.0.0.1/playground-callback';
const ENTRY = fileURLToPath(new URL('../src/entry-remote.ts', import.meta.url));

interface Ports {
  mcp: number;
  freee: number;
}

// ---- 模擬 freee ----

function createMockFreee(ports: Ports): express.Express {
  const app = express();
  const applications = new Map<string, Record<string, unknown>>();
  let nextId = Math.floor(Date.now() / 1000);

  const userOf = (req: express.Request) =>
    USERS.find((user) => req.get('authorization') === `Bearer mock-access-${user.id}`);

  // 認可画面。?user= があれば画面を出さずにそのユーザーで進む（watch と smoke が使う）
  app.get('/authorize', (req, res) => {
    const { redirect_uri, state, user } = req.query as Record<string, string>;
    const target = (id: number | string) =>
      `${redirect_uri}?${new URLSearchParams({ code: `mock-code-${id}`, state })}`;
    if (user) {
      res.redirect(target(user));
      return;
    }
    const toAttribute = (text: string) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
    const links = USERS.map((u) => `<li><a href="${toAttribute(target(u.id))}">${u.name}</a></li>`);
    res.send(`<meta charset="utf-8"><h1>模擬 freee</h1><p>ログインするユーザー</p>
<ul>${links.join('')}</ul>`);
  });

  app.post('/token', express.urlencoded({ extended: false }), (req, res) => {
    const id = /-(\d+)$/.exec(req.body.code ?? req.body.refresh_token ?? '')?.[1];
    if (!id) {
      res.status(400).json({ error: 'invalid_grant' });
      return;
    }
    res.json({
      access_token: `mock-access-${id}`,
      refresh_token: `mock-refresh-${id}`,
      token_type: 'Bearer',
      expires_in: 21_600,
      scope: 'read write',
    });
  });

  app.get('/hub/account/users/me', (req, res) => {
    const user = userOf(req);
    if (user) res.json({ id: user.id, display_name: user.name });
    else res.status(401).json({ message: 'unauthorized' });
  });

  app.get('/hub/account/companies', (_req, res) => {
    res.json({
      data: [{ id: COMPANY_ID, display_name: 'プレイグラウンド株式会社', company_number: null }],
      next_page_token: null,
    });
  });

  for (const [resource, path] of Object.entries(RESOURCES)) {
    app.get(`/api/1/${path}/:id`, (req, res) => {
      const user = userOf(req);
      const application = applications.get(`${resource}:${req.params.id}`);
      if (!user) res.status(401).json({ message: 'unauthorized' });
      else if (!user.canView) res.status(403).json({ message: 'forbidden' });
      else if (!application) res.status(404).json({ message: 'not found' });
      else res.json({ [resource]: application });
    });
  }

  // 申請を作成・更新したことにして、freee-mcp に Webhook を送る
  app.post('/playground/notify', express.json(), async (req, res) => {
    const { resource, action, status, approvalAction, id = nextId++, notificationId } = req.body;
    const application = {
      id,
      company_id: COMPANY_ID,
      status,
      applicant_id: 1,
      title: `サンプル申請 ${id}`,
      total_amount: 12_300,
    };
    applications.set(`${resource}:${id}`, application);

    const { title: _title, total_amount: _amount, ...summary } = application;
    const response = await fetch(`http://127.0.0.1:${ports.mcp}/webhooks/freee`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-freee-token': WEBHOOK_TOKEN },
      body: JSON.stringify({
        id: notificationId ?? randomUUID(),
        application_id: 1,
        resource: `accounting:${resource}`,
        action,
        created_at: new Date().toISOString(),
        [resource]:
          action === 'updated'
            ? { ...summary, approval_action: approvalAction, actor_id: 2 }
            : summary,
      }),
    });
    res.json({ id, status: response.status, body: await response.text() });
  });

  return app;
}

function startMockFreee(ports: Ports): Promise<import('node:http').Server> {
  return new Promise((resolve, reject) => {
    const server = createMockFreee(ports).listen(ports.freee, '127.0.0.1', (err?: Error) =>
      err ? reject(err) : resolve(server),
    );
  });
}

// ---- freee-mcp ----

async function startFreeeMcp(ports: Ports, jwtSecret: string): Promise<ChildProcess> {
  const freeeUrl = `http://127.0.0.1:${ports.freee}`;
  const child = spawn(process.execPath, ['run', ENTRY], {
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_ENV: 'development',
      PORT: String(ports.mcp),
      ISSUER_URL: `http://localhost:${ports.mcp}`,
      JWT_SECRET: jwtSecret,
      FREEE_CLIENT_ID: 'playground',
      FREEE_CLIENT_SECRET: 'playground',
      FREEE_AUTHORIZATION_ENDPOINT: `${freeeUrl}/authorize`,
      FREEE_TOKEN_ENDPOINT: `${freeeUrl}/token`,
      FREEE_API_BASE_URL: freeeUrl,
      // 向き先の変更漏れで本物の freee に届かないよう、すべてのサービスを模擬に向ける
      ...Object.fromEntries(
        Object.keys(API_CONFIGS).map((type) => [
          `FREEE_API_BASE_URL_${type.toUpperCase()}`,
          freeeUrl,
        ]),
      ),
      FREEE_WEBHOOK_TOKEN: WEBHOOK_TOKEN,
      // 普段の開発で使う DB 0 と混ざらないようにする
      REDIS_URL: process.env.REDIS_URL ?? 'redis://localhost:6379/15',
      RATE_LIMIT_ENABLED: 'false',
      LOG_LEVEL: process.env.LOG_LEVEL ?? 'warn',
    },
  });
  for (let attempt = 0; attempt < 100; attempt++) {
    if (child.exitCode !== null) break;
    const ready = await fetch(`http://127.0.0.1:${ports.mcp}/readyz`).catch(() => null);
    if (ready?.ok) return child;
    await sleep(100);
  }
  child.kill();
  throw new Error(
    'freee-mcp を起動できませんでした。Redis が起動しているか確認してください（docker compose up -d redis）',
  );
}

function stop(child: ChildProcess): Promise<void> {
  return new Promise((resolve) => {
    child.once('exit', () => resolve());
    child.kill('SIGTERM');
  });
}

// ---- 購読する側 ----

async function login(ports: Ports, userId: number): Promise<string> {
  const base = `http://localhost:${ports.mcp}`;
  const registration = await fetch(`${base}/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_name: 'events-playground',
      redirect_uris: [CALLBACK_URL],
      token_endpoint_auth_method: 'none',
    }),
  });
  const { client_id } = (await registration.json()) as { client_id: string };

  const verifier = randomBytes(32).toString('base64url');
  const authorize = new URL(`${base}/authorize`);
  authorize.search = new URLSearchParams({
    client_id,
    redirect_uri: CALLBACK_URL,
    response_type: 'code',
    scope: 'mcp:read mcp:write',
    state: randomUUID(),
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
  }).toString();

  // freee-mcp → 模擬 freee の認可画面 → freee-mcp のコールバック → CALLBACK_URL
  let url = authorize;
  while (!url.href.startsWith(CALLBACK_URL)) {
    if (url.pathname === '/authorize' && url.port === String(ports.freee)) {
      url.searchParams.set('user', String(userId));
    }
    const response = await fetch(url, { redirect: 'manual' });
    const location = response.headers.get('location');
    if (!location) throw new Error(`ログインに失敗しました: ${await response.text()}`);
    url = new URL(location, url);
  }

  const code = url.searchParams.get('code');
  if (!code) throw new Error(`ログインに失敗しました: ${url.searchParams.get('error')}`);

  const token = await fetch(`${base}/token`, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id,
      code,
      redirect_uri: CALLBACK_URL,
      code_verifier: verifier,
    }),
  });
  const { access_token } = (await token.json()) as { access_token?: string };
  if (!access_token) throw new Error(`トークンを取得できませんでした: HTTP ${token.status}`);
  return access_token;
}

async function connect(ports: Ports, accessToken: string) {
  const events = new EventsClientExtension();
  const client = new Client(
    { name: 'events-playground', version: '1.0.0' },
    { versionNegotiation: { mode: 'auto' }, extensions: [events] },
  );
  await client.connect(
    new StreamableHTTPClientTransport(new URL(`http://localhost:${ports.mcp}/mcp`), {
      requestInit: { headers: { Authorization: `Bearer ${accessToken}` } },
    }),
  );
  return { client, events };
}

async function notify(ports: Ports, body: Record<string, unknown>) {
  const response = await fetch(`http://127.0.0.1:${ports.freee}/playground/notify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return (await response.json()) as { id: number; status: number; body: string };
}

// ---- コマンド ----

async function runStart(ports: Ports): Promise<void> {
  const freee = await startMockFreee(ports);
  const child = await startFreeeMcp(ports, randomBytes(32).toString('hex'));
  child.once('exit', () => {
    freee.close();
    process.exit();
  });
  process.once('SIGINT', () => child.kill('SIGTERM'));
  process.once('SIGTERM', () => child.kill('SIGTERM'));
  console.log(`起動しました（Ctrl+C で終了）

  MCP サーバー: http://localhost:${ports.mcp}/mcp
  模擬 freee:   http://127.0.0.1:${ports.freee}
  事業所 ID:    ${COMPANY_ID}

別のターミナルで試す:
  bun run events:watch             届いたイベントを表示する
  bun run events:send              経費精算が承認された通知を送る
  bun run events:watch --user 3    閲覧できないユーザーには届かないことを確かめる

Claude Code で試す:
  claude mcp add --transport http freee-events http://localhost:${ports.mcp}/mcp
  CLAUDE_CODE_EXPERIMENTAL_MCP_EVENTS=1 claude`);
}

async function runWatch(ports: Ports, userId: number, mode: 'push' | 'poll'): Promise<void> {
  const { events } = await connect(ports, await login(ports, userId));
  const { events: types } = await events.list();
  console.log(`ユーザー ${userId} が ${mode} で ${types.length} 種類のイベントを購読しています`);
  await Promise.all(
    types.map(async ({ name }) => {
      const subscription = await events.subscribe({
        name,
        arguments: { company_id: COMPANY_ID },
        delivery: mode,
      });
      for await (const event of subscription) console.log(JSON.stringify(event, null, 2));
    }),
  );
}

async function runSmoke(ports: Ports): Promise<void> {
  const name = 'accounting.expense_application.updated';
  const jwtSecret = randomBytes(32).toString('hex');
  const check = (label: string, ok: boolean) => {
    console.log(`${ok ? 'OK' : 'NG'}  ${label}`);
    if (!ok) throw new Error(`確認に失敗しました: ${label}`);
  };
  const within = <T>(promise: Promise<T>, ms: number) =>
    Promise.race([promise, sleep(ms).then(() => undefined)]);

  const freee = await startMockFreee(ports);
  let child = await startFreeeMcp(ports, jwtSecret);
  try {
    const subscribe = async (token: string, delivery: 'push' | 'poll', cursor?: string | null) => {
      const { events } = await connect(ports, token);
      const args = { company_id: COMPANY_ID, approval_action: ['approve'] };
      const subscription = await events.subscribe({ name, arguments: args, delivery, cursor });
      const iterator = subscription[Symbol.asyncIterator]();
      return { cursor: subscription.cursor, next: iterator.next() };
    };
    const viewer = await login(ports, 1);
    const outsider = await login(ports, 3);
    const viewerPush = await subscribe(viewer, 'push');
    const outsiderPush = await subscribe(outsider, 'push');

    const base = { resource: 'expense_application', action: 'updated' };
    await notify(ports, { ...base, status: 'feedback', approvalAction: 'feedback' });
    const notificationId = randomUUID();
    const approved = { ...base, status: 'approved', approvalAction: 'approve', notificationId };
    const sent = await notify(ports, approved);
    check('通知を受け付ける', sent.status === 200);
    const resent = await notify(ports, { ...approved, id: sent.id });
    check('同じ通知の再送は重複として扱う', resent.body.includes('duplicate'));

    const pushed = await within(viewerPush.next, 10_000);
    check('push: 条件に合うイベントだけが届く', pushed?.value?.eventId === notificationId);
    const leaked = await within(outsiderPush.next, 6_000);
    check('push: 閲覧できないユーザーには届かない', leaked === undefined);

    const stoppedAt = Date.now();
    await stop(child);
    check('push の接続が残っていてもすぐ終了する', Date.now() - stoppedAt < 5_000);
    child = await startFreeeMcp(ports, jwtSecret);
    const resumed = await subscribe(viewer, 'poll', viewerPush.cursor);
    const polled = await within(resumed.next, 5_000);
    check('poll: 再起動後もカーソルから再開できる', polled?.value?.eventId === notificationId);
  } finally {
    await stop(child);
    freee.close();
  }
}

const { positionals, values } = parseArgs({
  args: process.argv.slice(2),
  allowPositionals: true,
  options: {
    port: { type: 'string', default: '3000' },
    'freee-port': { type: 'string', default: '4010' },
    user: { type: 'string', default: '1' },
    mode: { type: 'string', default: 'push' },
    resource: { type: 'string', default: 'expense_application' },
    action: { type: 'string', default: 'updated' },
    status: { type: 'string' },
    'approval-action': { type: 'string', default: 'approve' },
  },
});
const ports: Ports = { mcp: Number(values.port), freee: Number(values['freee-port']) };

switch (positionals[0]) {
  case 'start':
    await runStart(ports);
    break;
  case 'watch':
    if (values.mode !== 'push' && values.mode !== 'poll') throw new Error('--mode は push か poll');
    await runWatch(ports, Number(values.user), values.mode);
    break;
  case 'send': {
    if (!Object.hasOwn(RESOURCES, values.resource)) {
      throw new Error(`--resource は ${Object.keys(RESOURCES).join(' / ')} のいずれか`);
    }
    const created = values.action === 'created';
    const result = await notify(ports, {
      resource: values.resource,
      action: values.action,
      status: values.status ?? (created ? 'in_progress' : 'approved'),
      approvalAction: values['approval-action'],
    });
    console.log(result);
    break;
  }
  case 'smoke':
    await runSmoke(ports);
    process.exit(0);
    break;
  default:
    console.error('使い方: bun run scripts/events-playground.ts <start|send|watch|smoke>');
    process.exit(1);
}
