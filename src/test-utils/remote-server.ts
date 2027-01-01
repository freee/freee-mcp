import { createHash, randomUUID } from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { expect, vi } from 'vitest';

/** リモートサーバーの結合テストで使う、起動済みサーバーの操作 */
export interface RunningRemoteServer {
  readonly baseUrl: string;
  readonly server: http.Server;
  /** SIGTERM を受けたときの処理を実行し、`process.exit` に渡された終了コードを返す */
  shutdown(): Promise<number | undefined>;
  /** サーバーを閉じ、起動時に登録されたシグナルハンドラーを外す */
  close(): Promise<void>;
}

type SignalListener = (signal: NodeJS.Signals) => unknown;

/**
 * `startHttpServer` / `startSignHttpServer` を、本番と同じ組み立てのまま 127.0.0.1 の空きポートで
 * 起動する。差し替えるのは待ち受け先と `process.exit` だけで、ミドルウェアやルートは本物を通る。
 */
export async function startRemoteServer(start: () => Promise<void>): Promise<RunningRemoteServer> {
  const signals = ['SIGTERM', 'SIGINT'] as const;
  const before = new Map(signals.map((signal) => [signal, process.listeners(signal)]));

  let server: http.Server | undefined;
  const originalListen = http.Server.prototype.listen;
  const listen = vi.spyOn(http.Server.prototype, 'listen').mockImplementation(function (
    this: http.Server,
    ...args: unknown[]
  ) {
    server = this;
    const callback = args.find((arg): arg is () => void => typeof arg === 'function');
    return originalListen.call(this, 0, '127.0.0.1', callback);
  } as typeof originalListen);
  try {
    await start();
  } finally {
    listen.mockRestore();
  }
  if (!server) throw new Error('The server did not start listening');
  const running = server;
  if (!running.listening) {
    await new Promise<void>((resolve) => running.once('listening', () => resolve()));
  }

  const addedListeners = signals.map((signal) => ({
    signal,
    listeners: process
      .listeners(signal)
      .filter((listener) => !before.get(signal)?.includes(listener)) as SignalListener[],
  }));

  return {
    baseUrl: `http://127.0.0.1:${(running.address() as AddressInfo).port}`,
    server: running,
    async shutdown() {
      const exit = vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
      try {
        const [onSigterm] = addedListeners[0].listeners;
        await onSigterm('SIGTERM');
        return exit.mock.calls[0]?.[0] as number | undefined;
      } finally {
        exit.mockRestore();
      }
    },
    async close() {
      for (const { signal, listeners } of addedListeners) {
        for (const listener of listeners) process.off(signal, listener);
      }
      if (!running.listening) return;
      running.closeAllConnections();
      await new Promise<void>((resolve) => running.close(() => resolve()));
    },
  };
}

const MCP_CLIENT_REDIRECT_URI = 'https://client.example/callback';

interface McpTokens {
  clientId: string;
  clientSecret: string;
  accessToken: string;
  refreshToken: string;
}

/**
 * MCP クライアントの立場で、クライアント登録からアクセストークンの取得までを実 HTTP で行う。
 * freee / サイン側の認可画面は、`callbackPath` へのリダイレクトを直接呼び出すことで代える。
 */
export async function authorizeMcpClient(
  baseUrl: string,
  callbackPath: string,
  options: { clientName?: string } = {},
): Promise<McpTokens & { upstreamAuthorizeUrl: URL }> {
  const api = request(baseUrl);
  const registered = await api.post('/register').send({
    client_name: options.clientName ?? `client-${randomUUID()}`,
    redirect_uris: [MCP_CLIENT_REDIRECT_URI],
    token_endpoint_auth_method: 'client_secret_post',
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
  });
  expect(registered.status).toBe(201);
  const { client_id: clientId, client_secret: clientSecret } = registered.body;

  const codeVerifier = randomUUID() + randomUUID();
  const authorize = await api.get('/authorize').query({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: MCP_CLIENT_REDIRECT_URI,
    code_challenge: createHash('sha256').update(codeVerifier).digest('base64url'),
    code_challenge_method: 'S256',
    scope: 'mcp:read mcp:write',
    state: 'client-state',
  });
  expect(authorize.status).toBe(302);
  const upstreamAuthorizeUrl = new URL(authorize.headers.location);

  const callback = await api.get(callbackPath).query({
    code: 'upstream-code',
    state: upstreamAuthorizeUrl.searchParams.get('state') ?? '',
  });
  expect(callback.status).toBe(302);
  const clientRedirect = new URL(callback.headers.location);
  expect(clientRedirect.origin + clientRedirect.pathname).toBe(MCP_CLIENT_REDIRECT_URI);
  expect(clientRedirect.searchParams.get('state')).toBe('client-state');

  const token = await api
    .post('/token')
    .type('form')
    .send({
      grant_type: 'authorization_code',
      client_id: clientId,
      client_secret: clientSecret,
      code: clientRedirect.searchParams.get('code'),
      code_verifier: codeVerifier,
      redirect_uri: MCP_CLIENT_REDIRECT_URI,
    });
  expect(token.status).toBe(200);

  return {
    clientId,
    clientSecret,
    accessToken: token.body.access_token,
    refreshToken: token.body.refresh_token,
    upstreamAuthorizeUrl,
  };
}

/** `/mcp` に JSON-RPC リクエストを 1 つ送り、SSE で返る応答の result を取り出す */
export async function callMcp(
  baseUrl: string,
  accessToken: string,
  method: string,
  params: Record<string, unknown> = {},
): Promise<Record<string, unknown>> {
  const res = await request(baseUrl)
    .post('/mcp')
    .set('Authorization', `Bearer ${accessToken}`)
    .set('Accept', 'application/json, text/event-stream')
    .send({ jsonrpc: '2.0', id: 1, method, params });
  expect(res.status).toBe(200);
  const data = res.text.split('\n').find((line) => line.startsWith('data: {'));
  if (!data) throw new Error(`No JSON-RPC message in the response: ${res.text}`);
  return JSON.parse(data.slice('data: '.length)).result;
}

/**
 * グローバルの fetch を、`host + path` で応答を返すものに差し替える。
 * 登録していない URL は 404 を返す。実際に送られたリクエストは戻り値の mock から調べる。
 */
export function stubUpstream(
  routes: Record<string, () => Response>,
): ReturnType<typeof vi.fn<typeof fetch>> {
  const mock = vi.fn<typeof fetch>(async (input) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    return (
      routes[url.host + url.pathname]?.() ?? new Response('{"error":"not found"}', { status: 404 })
    );
  });
  vi.stubGlobal('fetch', mock);
  return mock;
}
