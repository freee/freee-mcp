import { Redis } from 'ioredis';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { describeWithRedis, useRealRedis } from '../../test-utils/redis.js';
import {
  authorizeMcpClient,
  callMcp,
  type RunningRemoteServer,
  startRemoteServer,
  stubUpstream,
} from '../../test-utils/remote-server.js';
import { startSignHttpServer } from './sign-http-server.js';

// サインのリモートサーバーを本番と同じ組み立てで起動し、実 HTTP と実 Redis で確かめる。
// 差し替えるのは、Redis の key に付ける namespace とサイン API への fetch だけ。

const redisClient = vi.hoisted(() => ({
  current: undefined as Redis | undefined,
  closed: 0,
}));

vi.mock('../../storage/redis-client.js', () => ({
  getRedisClient: () => redisClient.current,
  closeRedisClient: async () => {
    redisClient.closed++;
  },
}));

const ISSUER = 'https://sign-mcp.example.com';
const CALLBACK_PATH = '/oauth/sign-callback';

function stubSignApi(): ReturnType<typeof stubUpstream> {
  return stubUpstream({
    'ninja-sign.com/oauth/token': () =>
      Response.json({
        access_token: 'sign-access-token',
        refresh_token: 'sign-refresh-token',
        expires_in: 3600,
        token_type: 'Bearer',
        scope: 'all',
      }),
    'ninja-sign.com/v1/users/me': () => Response.json({ id: 42 }),
    'ninja-sign.com/v1/documents': () => Response.json({ documents: [{ id: 'doc-1' }] }),
  });
}

describeWithRedis('startSignHttpServer', () => {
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
    vi.stubEnv('SIGN_ISSUER_URL', ISSUER);
    vi.stubEnv('SIGN_JWT_SECRET', 'sign-jwt-secret-for-tests-0123456789');
    vi.stubEnv('FREEE_SIGN_CLIENT_ID', 'sign-app-id');
    vi.stubEnv('FREEE_SIGN_CLIENT_SECRET', 'sign-app-secret');
    vi.stubEnv('SIGN_LOG_LEVEL', 'silent');
    vi.stubEnv('SIGN_RATE_LIMIT_ENABLED', 'false');
  });

  afterEach(async () => {
    await running?.close();
    running = undefined;
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  let running: RunningRemoteServer | undefined;

  async function start(options?: Parameters<typeof startSignHttpServer>[0]): Promise<string> {
    running = await startRemoteServer(() => startSignHttpServer(options));
    return running.baseUrl;
  }

  it('クライアント登録から認可、トークン取得、ツール実行までが通しで動く', async () => {
    const upstream = stubSignApi();
    const baseUrl = await start();

    const tokens = await authorizeMcpClient(baseUrl, CALLBACK_PATH);

    expect(tokens.upstreamAuthorizeUrl.origin + tokens.upstreamAuthorizeUrl.pathname).toBe(
      'https://ninja-sign.com/oauth/authorize',
    );
    expect(Object.fromEntries(tokens.upstreamAuthorizeUrl.searchParams)).toMatchObject({
      response_type: 'code',
      client_id: 'sign-app-id',
      redirect_uri: `${ISSUER}${CALLBACK_PATH}`,
      scope: 'all',
    });

    const result = await callMcp(baseUrl, tokens.accessToken, 'tools/call', {
      name: 'sign_api_get',
      arguments: { path: '/v1/documents' },
    });

    expect(result.content).toEqual([{ type: 'text', text: '{"documents":[{"id":"doc-1"}]}' }]);
    const [, init] = upstream.mock.calls.at(-1) ?? [];
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer sign-access-token');
  });

  it('リモートで使えないツール（ローカル認証、ファイルアップロード）を一覧に出さない', async () => {
    stubSignApi();
    const baseUrl = await start();
    const { accessToken } = await authorizeMcpClient(baseUrl, CALLBACK_PATH);

    const { tools } = (await callMcp(baseUrl, accessToken, 'tools/list')) as {
      tools: { name: string }[];
    };
    const names = tools.map(({ name }) => name);

    expect(names).toContain('sign_api_get');
    expect(names).not.toContain('sign_authenticate');
    expect(names).not.toContain('sign_file_upload');
  });

  it('リフレッシュトークンは 1 回だけ使え、失効させると使えなくなる', async () => {
    stubSignApi();
    const baseUrl = await start();
    const { clientId, clientSecret, refreshToken } = await authorizeMcpClient(
      baseUrl,
      CALLBACK_PATH,
    );
    const refresh = (token: string): request.Test =>
      request(baseUrl)
        .post('/token')
        .auth(clientId, clientSecret)
        .type('form')
        .send({ grant_type: 'refresh_token', refresh_token: token });

    const rotated = await refresh(refreshToken);
    expect(rotated.status).toBe(200);
    expect(rotated.body.refresh_token).not.toBe(refreshToken);

    const reused = await refresh(refreshToken);
    expect(reused.status).toBe(400);
    expect(reused.body.error).toBe('invalid_grant');

    const revoked = await request(baseUrl)
      .post('/revoke')
      .auth(clientId, clientSecret)
      .type('form')
      .send({ token: rotated.body.refresh_token });
    expect(revoked.status).toBe(200);
    expect((await refresh(rotated.body.refresh_token)).body.error).toBe('invalid_grant');
  });

  it('/mcp は認証を求め、セッション ID 付きは 404、POST 以外は 405 を返す', async () => {
    stubSignApi();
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

  it('公開メタデータ、ヘルスチェック、セキュリティヘッダーを返す', async () => {
    const baseUrl = await start();
    const api = request(baseUrl);

    const metadata = await api.get('/.well-known/oauth-authorization-server');
    expect(metadata.body).toMatchObject({
      issuer: `${ISSUER}/`,
      token_endpoint: `${ISSUER}/token`,
      scopes_supported: ['mcp:read', 'mcp:write'],
    });
    expect(metadata.body.token_endpoint_auth_methods_supported).toContain('client_secret_basic');

    const live = await api.get('/livez');
    expect(live.body).toEqual({ status: 'ok' });
    expect(live.headers['content-security-policy']).toContain("default-src 'none'");
    expect(live.headers['x-frame-options']).toBe('DENY');
    expect(live.headers['strict-transport-security']).toBe(
      'max-age=31536000; includeSubDomains; preload',
    );
    expect((await api.get('/readyz')).body).toEqual({ status: 'ok', redis: 'connected' });
  });

  it('CORS は指定したオリジンだけを許可し、MCP のヘッダーを通す', async () => {
    vi.stubEnv('SIGN_CORS_ALLOWED_ORIGINS', 'https://a.example, https://b.example');
    const baseUrl = await start();
    const preflight = (origin: string): request.Test =>
      request(baseUrl)
        .options('/mcp')
        .set('Origin', origin)
        .set('Access-Control-Request-Method', 'POST');

    const allowed = await preflight('https://b.example');
    expect(allowed.headers['access-control-allow-origin']).toBe('https://b.example');
    const headers = allowed.headers['access-control-allow-headers'].split(',');
    expect(headers).toEqual(
      expect.arrayContaining(['Authorization', 'Mcp-Protocol-Version', 'Mcp-Method', 'Mcp-Name']),
    );
    const denied = await preflight('https://evil.example');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('CORS の指定がなければ自身の URL だけを許可する', async () => {
    const baseUrl = await start();

    const res = await request(baseUrl).get('/livez').set('Origin', ISSUER);
    expect(res.headers['access-control-allow-origin']).toBe(ISSUER);
    const other = await request(baseUrl).get('/livez').set('Origin', 'https://a.example');
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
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

  it('Redis に接続できない間は /readyz が 503 になり、/livez は 200 のまま', async () => {
    const baseUrl = await start();
    const redis = redisClient.current as Redis;
    vi.spyOn(redis, 'ping').mockRejectedValue(new Error('connection lost'));
    const api = request(baseUrl);

    expect((await api.get('/readyz')).status).toBe(503);
    expect((await api.get('/livez')).status).toBe(200);
  });

  it('ミドルウェアの想定外のエラーは、内容を伏せて 500 を返す', async () => {
    vi.stubEnv('SIGN_RATE_LIMIT_ENABLED', 'true');
    const baseUrl = await start();
    // 接続エラーではなく、レート制限のライブラリが解釈できない応答で例外を起こす
    vi.spyOn(redisClient.current as Redis, 'call').mockResolvedValue('secret detail');

    const res = await request(baseUrl).post('/mcp').send({});

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'Internal server error' });
  });

  it.each([
    { path: '/authorize', prefix: 'authorize', max: 10, windowSeconds: 300 },
    { path: '/token', prefix: 'token', max: 10, windowSeconds: 60 },
    { path: '/register', prefix: 'register', max: 3, windowSeconds: 3600 },
    { path: CALLBACK_PATH, prefix: 'sign-cb', max: 10, windowSeconds: 300 },
    { path: '/mcp', prefix: 'mcp', max: 100, windowSeconds: 60 },
  ])('レート制限: $path は $windowSeconds 秒に $max 回まで', async (limit) => {
    vi.stubEnv('SIGN_RATE_LIMIT_ENABLED', 'true');
    const keyPattern = `${ctx.namespace}:rl:sign:${limit.prefix}:*`;
    // 先に実行したテストのカウントを引き継がないようにする
    const stale = await ctx.redis.keys(keyPattern);
    if (stale.length > 0) await ctx.redis.del(...stale);
    const baseUrl = await start();
    const get = async (): Promise<number> => (await request(baseUrl).get(limit.path)).status;

    for (let i = 0; i < limit.max; i++) expect(await get()).not.toBe(429);
    expect(await get()).toBe(429);

    const keys = await ctx.redis.keys(keyPattern);
    expect(keys).toHaveLength(1);
    const ttl = await ctx.redis.ttl(keys[0]);
    expect(ttl).toBeGreaterThan(limit.windowSeconds - 10);
    expect(ttl).toBeLessThanOrEqual(limit.windowSeconds);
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

    await expect(startSignHttpServer()).rejects.toThrow('exit 1');
  });
});
