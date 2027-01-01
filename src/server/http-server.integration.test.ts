import { Redis } from 'ioredis';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { describeWithRedis, useRealRedis } from '../test-utils/redis.js';
import {
  authorizeMcpClient,
  callMcp,
  type RunningRemoteServer,
  startRemoteServer,
  stubUpstream,
} from '../test-utils/remote-server.js';
import { startHttpServer } from './http-server.js';

// リモートサーバーを本番と同じ組み立てで起動し、実 HTTP と実 Redis で確かめる。
// 差し替えるのは、Redis の key に付ける namespace と freee API への fetch だけ。
// ミドルウェアやルートの登録順は、ここでしか検証されない。

const redisClient = vi.hoisted(() => ({
  current: undefined as Redis | undefined,
  closed: 0,
}));

vi.mock('../storage/redis-client.js', () => ({
  getRedisClient: () => redisClient.current,
  closeRedisClient: async () => {
    redisClient.closed++;
  },
}));

const ISSUER = 'https://mcp.example.com';
const CALLBACK_PATH = '/oauth/freee-callback';

function stubFreeeApi(): ReturnType<typeof stubUpstream> {
  return stubUpstream({
    'accounts.secure.freee.co.jp/public_api/token': () =>
      Response.json({
        access_token: 'freee-access-token',
        refresh_token: 'freee-refresh-token',
        expires_in: 21600,
        token_type: 'Bearer',
        scope: 'read write',
      }),
    'api.freee.co.jp/hub/account/users/me': () => Response.json({ id: 42 }),
    'api.freee.co.jp/hub/account/companies': () =>
      Response.json({
        data: [{ id: 12345, display_name: 'テスト事業所', company_number: '1234567890' }],
        next_page_token: null,
      }),
    'api.freee.co.jp/api/1/deals': () => Response.json({ deals: [{ id: 1 }] }),
  });
}

describeWithRedis('startHttpServer', () => {
  const ctx = useRealRedis();

  beforeAll(() => {
    redisClient.current = new Redis(process.env.REDIS_TEST_URL as string, {
      keyPrefix: `${ctx.namespace}:`,
      maxRetriesPerRequest: 1,
    });
  });

  afterAll(async () => {
    await redisClient.current?.quit();
  });

  beforeEach(() => {
    vi.stubEnv('ISSUER_URL', ISSUER);
    vi.stubEnv('JWT_SECRET', 'jwt-secret-for-tests-0123456789abcdef');
    vi.stubEnv('FREEE_CLIENT_ID', 'freee-app-id');
    vi.stubEnv('FREEE_CLIENT_SECRET', 'freee-app-secret');
    vi.stubEnv('LOG_LEVEL', 'silent');
    vi.stubEnv('RATE_LIMIT_ENABLED', 'false');
  });

  afterEach(async () => {
    await running?.close();
    running = undefined;
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  let running: RunningRemoteServer | undefined;

  async function start(options?: Parameters<typeof startHttpServer>[0]): Promise<string> {
    running = await startRemoteServer(() => startHttpServer(options));
    return running.baseUrl;
  }

  it('クライアント登録から認可、トークン取得、ツール実行までが通しで動く', async () => {
    const upstream = stubFreeeApi();
    vi.stubEnv('RATE_LIMIT_ENABLED', 'true');
    const baseUrl = await start();

    const tokens = await authorizeMcpClient(baseUrl, CALLBACK_PATH);

    expect(tokens.upstreamAuthorizeUrl.origin + tokens.upstreamAuthorizeUrl.pathname).toBe(
      'https://accounts.secure.freee.co.jp/public_api/authorize',
    );
    expect(Object.fromEntries(tokens.upstreamAuthorizeUrl.searchParams)).toMatchObject({
      client_id: 'freee-app-id',
      redirect_uri: `${ISSUER}${CALLBACK_PATH}`,
      code_challenge_method: 'S256',
    });

    const result = await callMcp(baseUrl, tokens.accessToken, 'tools/call', {
      name: 'freee_api_get',
      arguments: { service: 'accounting', path: '/api/1/deals', query: { company_id: 12345 } },
    });

    expect(result.isError).toBeFalsy();
    expect(JSON.stringify(result.content)).toContain('deals');
    const [url, init] = upstream.mock.calls.at(-1) ?? [];
    expect(String(url)).toBe('https://api.freee.co.jp/api/1/deals?company_id=12345');
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer freee-access-token');
  });

  it('発行する client_secret に期限を付けない', async () => {
    const baseUrl = await start();

    const res = await request(baseUrl)
      .post('/register')
      .send({ redirect_uris: ['https://client.example/callback'] });

    expect(res.status).toBe(201);
    expect(res.body.client_secret).toBeTruthy();
    expect(res.body.client_secret_expires_at).toBe(0);
  });

  it('/mcp は認証を求め、セッション ID 付きは 404、POST 以外は 405 を返す', async () => {
    stubFreeeApi();
    const baseUrl = await start();
    const api = request(baseUrl);

    const unauthenticated = await api.post('/mcp').send({});
    expect(unauthenticated.status).toBe(401);
    expect(unauthenticated.headers['www-authenticate']).toContain(
      `resource_metadata="${ISSUER}/.well-known/oauth-protected-resource/mcp"`,
    );
    expect(unauthenticated.headers['www-authenticate']).toContain('scope="mcp:read mcp:write"');
    expect((await api.get('/mcp')).status).toBe(401);
    expect((await api.delete('/mcp')).status).toBe(401);

    const { accessToken } = await authorizeMcpClient(baseUrl, CALLBACK_PATH);
    const bearer = `Bearer ${accessToken}`;
    const withSession = await api
      .post('/mcp')
      .set('Authorization', bearer)
      .set('Mcp-Session-Id', 'unknown')
      .send({});
    expect(withSession.status).toBe(404);
    expect(withSession.body).toEqual({ error: 'Session not found' });
    expect((await api.get('/mcp').set('Authorization', bearer)).status).toBe(405);
    expect((await api.delete('/mcp').set('Authorization', bearer)).status).toBe(405);
  });

  it('現在の事業所を Redis から取得できなくても /mcp は応答する', async () => {
    stubFreeeApi();
    const baseUrl = await start();
    const { accessToken } = await authorizeMcpClient(baseUrl, CALLBACK_PATH);
    vi.spyOn(redisClient.current as Redis, 'get').mockRejectedValue(new Error('connection lost'));

    const { tools } = await callMcp(baseUrl, accessToken, 'tools/list');

    expect(tools).not.toHaveLength(0);
  });

  it('認証後はユーザーごとの上限で /mcp を制限する', async () => {
    stubFreeeApi();
    vi.stubEnv('RATE_LIMIT_ENABLED', 'true');
    const baseUrl = await start();
    const { accessToken } = await authorizeMcpClient(baseUrl, CALLBACK_PATH);

    const res = await request(baseUrl).get('/mcp').set('Authorization', `Bearer ${accessToken}`);

    expect(res.headers['ratelimit-limit']).toBe('300');
    expect(await ctx.redis.keys(`${ctx.namespace}:rl:mcp-user:user:42`)).toHaveLength(1);
  });

  it('公開メタデータ、ドメイン確認用ファイル、ヘルスチェックを認証なしで返す', async () => {
    vi.stubEnv('OPENAI_APPS_CHALLENGE_TOKEN', 'challenge-token');
    vi.stubEnv('WELL_KNOWN_FILES', '{"/.well-known/verify.txt":"verify-me"}');
    const baseUrl = await start();
    const api = request(baseUrl);

    const metadata = await api.get('/.well-known/oauth-authorization-server');
    expect(metadata.body).toMatchObject({
      issuer: `${ISSUER}/`,
      token_endpoint: `${ISSUER}/token`,
      scopes_supported: ['mcp:read', 'mcp:write'],
    });
    expect(metadata.body.token_endpoint_auth_methods_supported).toContain('client_secret_basic');
    const resource = await api.get('/.well-known/oauth-protected-resource/mcp');
    expect(resource.body.resource).toBe(`${ISSUER}/mcp`);
    expect((await api.get('/.well-known/openai-apps-challenge')).text).toBe('challenge-token');
    expect((await api.get('/.well-known/verify.txt')).text).toBe('verify-me');
    expect((await api.get('/livez')).body).toEqual({ status: 'ok' });
    expect((await api.get('/readyz')).body).toEqual({ status: 'ok', redis: 'connected' });
  });

  it('セキュリティヘッダーを付け、ポップアップでの認可を妨げる COOP は付けない', async () => {
    const baseUrl = await start();

    const { headers } = await request(baseUrl).get('/livez');

    expect(headers['content-security-policy']).toContain("default-src 'none'");
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['strict-transport-security']).toContain('max-age=31536000');
    expect(headers['cross-origin-opener-policy']).toBeUndefined();
  });

  it('CORS は指定したオリジンだけを許可し、指定がなければ自身の URL だけを許可する', async () => {
    const allowedOrigin = async (baseUrl: string, origin: string): Promise<string | undefined> =>
      (await request(baseUrl).get('/livez').set('Origin', origin)).headers[
        'access-control-allow-origin'
      ];

    const withDefault = await start();
    expect(await allowedOrigin(withDefault, ISSUER)).toBe(ISSUER);
    expect(await allowedOrigin(withDefault, 'https://a.example')).toBeUndefined();
    await running?.close();

    vi.stubEnv('CORS_ALLOWED_ORIGINS', 'https://a.example, https://b.example');
    const configured = await start();
    expect(await allowedOrigin(configured, 'https://b.example')).toBe('https://b.example');
    expect(await allowedOrigin(configured, ISSUER)).toBeUndefined();
  });

  it('1 MB を超えるリクエストは 413 で拒否し、ちょうど 1 MB は通す', async () => {
    const baseUrl = await start();
    const post = (size: number): request.Test =>
      request(baseUrl).post('/mcp').type('text/plain').send('a'.repeat(size));

    const tooLarge = await post(1_048_577);
    expect(tooLarge.status).toBe(413);
    expect(tooLarge.body).toEqual({ error: 'Payload too large' });
    expect((await post(1_048_576)).status).toBe(401);
  });

  it('ミドルウェアの想定外のエラーは、内容を伏せて 500 を返す', async () => {
    vi.stubEnv('RATE_LIMIT_ENABLED', 'true');
    const baseUrl = await start();
    // 接続エラーではなく、レート制限のライブラリが解釈できない応答で例外を起こす
    vi.spyOn(redisClient.current as Redis, 'call').mockResolvedValue('secret detail');

    const res = await request(baseUrl).post('/mcp').send({});

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'Internal server error' });
  });

  it('環境変数で指定したタイムアウトを HTTP サーバーに設定する', async () => {
    vi.stubEnv('HTTP_REQUEST_TIMEOUT_MS', '111000');
    vi.stubEnv('HTTP_HEADERS_TIMEOUT_MS', '33000');
    vi.stubEnv('HTTP_KEEP_ALIVE_TIMEOUT_MS', '22000');
    await start();

    expect(running?.server).toMatchObject({
      requestTimeout: 111_000,
      headersTimeout: 33_000,
      keepAliveTimeout: 22_000,
    });
  });

  it('SIGTERM で待ち受けをやめ、計測の送信と Redis の切断を終えてから 0 で終了する', async () => {
    const closedBefore = redisClient.closed;
    const otelShutdown = vi.fn(async () => {
      expect(redisClient.closed).toBe(closedBefore);
      expect(running?.server.listening).toBe(false);
    });
    await start({ otelShutdown });

    expect(await running?.shutdown()).toBe(0);

    expect(otelShutdown).toHaveBeenCalledTimes(1);
    expect(redisClient.closed).toBe(closedBefore + 1);
  });

  it('起動時に Redis へ接続できなければ、待ち受けずに 1 で終了する', async () => {
    vi.spyOn(redisClient.current as Redis, 'ping').mockRejectedValue(new Error('refused'));
    vi.spyOn(process, 'exit').mockImplementation(((code: number) => {
      throw new Error(`exit ${code}`);
    }) as never);

    await expect(startHttpServer()).rejects.toThrow('exit 1');
  });
});
