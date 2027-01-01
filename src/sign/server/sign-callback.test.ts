import express from 'express';
import type request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initLogger } from '../../server/logger.js';
import type { OAuthSessionData, OAuthStateStore } from '../../server/oauth-store.js';
import { requestOnLoopback } from '../../test-utils/loopback.js';
import { stubUpstream } from '../../test-utils/remote-server.js';
import { createSignCallbackHandler } from './sign-callback.js';
import type { SignTokenStore } from './sign-redis-token-store.js';

const session: OAuthSessionData = {
  clientId: 'client-1',
  redirectUri: 'https://client.example/callback?keep=1',
  redirectUriInRequest: true,
  codeChallenge: 'challenge',
  state: 'client-state',
  scopes: ['mcp:read'],
  freeePkceVerifier: '',
  resource: 'https://sign-mcp.example.com/mcp',
};

const TOKEN_URL = 'sign.example/oauth/token';
const USER_URL = 'sign.example/v1/users/me';

describe('createSignCallbackHandler', () => {
  const consumeSession = vi.fn<OAuthStateStore['consumeSession']>();
  const saveAuthCode = vi.fn<OAuthStateStore['saveAuthCode']>();
  const saveTokens = vi.fn<SignTokenStore['saveTokens']>();
  const getClient = vi.fn();
  const routes: Record<string, () => Response> = {};
  let upstream: ReturnType<typeof stubUpstream>;

  beforeEach(() => {
    vi.resetAllMocks();
    initLogger({ level: 'silent', transportMode: 'remote' });
    consumeSession.mockResolvedValue(session);
    getClient.mockResolvedValue({ client_id: 'client-1', redirect_uris: [session.redirectUri] });
    routes[TOKEN_URL] = () =>
      Response.json({
        access_token: 'sign-access',
        refresh_token: 'sign-refresh',
        expires_in: 3600,
        token_type: 'Bearer',
      });
    routes[USER_URL] = () => Response.json({ id: 42 });
    upstream = stubUpstream(routes);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function callback(query: Record<string, string>): Promise<request.Response> {
    const app = express();
    app.get(
      '/callback',
      createSignCallbackHandler(
        {
          oauthStore: { consumeSession, saveAuthCode } as unknown as OAuthStateStore,
          tokenStore: { saveTokens } as unknown as SignTokenStore,
          clientStore: { getClient },
          signClientId: 'sign-app-id',
          signClientSecret: 'sign-app-secret',
          signTokenEndpoint: `https://${TOKEN_URL}`,
          signScope: 'all',
          callbackBaseUrl: 'https://sign-mcp.example.com',
        },
        'https://sign.example',
      ),
    );
    return (await requestOnLoopback(app)).get('/callback').query(query);
  }

  function redirectParams(res: request.Response): Record<string, string> {
    expect(res.status).toBe(302);
    const url = new URL(res.headers.location);
    expect(url.origin + url.pathname).toBe('https://client.example/callback');
    return Object.fromEntries(url.searchParams);
  }

  function expectNothingIssued(): void {
    expect(saveTokens).not.toHaveBeenCalled();
    expect(saveAuthCode).not.toHaveBeenCalled();
  }

  it('サインのトークンをユーザーごとに保存し、MCP の認可コードを付けてクライアントへ戻す', async () => {
    const params = redirectParams(await callback({ code: 'sign-code', state: 'session-1' }));

    expect(consumeSession).toHaveBeenCalledWith('session-1');
    expect(params).toEqual({ keep: '1', state: 'client-state', code: expect.any(String) });
    expect(params.code).not.toBe('sign-code');
    expect(saveTokens).toHaveBeenCalledWith(
      '42',
      expect.objectContaining({
        access_token: 'sign-access',
        refresh_token: 'sign-refresh',
        scope: 'all',
      }),
    );
    expect(saveAuthCode).toHaveBeenCalledWith(params.code, {
      userId: '42',
      clientId: 'client-1',
      codeChallenge: 'challenge',
      scopes: ['mcp:read'],
      redirectUri: session.redirectUri,
      redirectUriInRequest: true,
      resource: session.resource,
    });

    const [[, tokenInit], [, userInit]] = upstream.mock.calls;
    expect(Object.fromEntries(tokenInit?.body as URLSearchParams)).toEqual({
      grant_type: 'authorization_code',
      client_id: 'sign-app-id',
      client_secret: 'sign-app-secret',
      code: 'sign-code',
      redirect_uri: 'https://sign-mcp.example.com/oauth/sign-callback',
    });
    expect(new Headers(userInit?.headers).get('authorization')).toBe('Bearer sign-access');
  });

  it('クライアントが state を送っていなければ、戻り先にも付けない', async () => {
    consumeSession.mockResolvedValue({ ...session, state: '' });

    const params = redirectParams(await callback({ code: 'sign-code', state: 'session-1' }));

    expect(params).not.toHaveProperty('state');
  });

  it.each([
    ['code', { state: 'session-1' }],
    ['state', { code: 'sign-code' }],
  ])('%s がなければ、セッションを消費せずに 400 を返す', async (_name, query) => {
    const res = await callback(query as Record<string, string>);

    expect(res.status).toBe(400);
    expect(consumeSession).not.toHaveBeenCalled();
    expectNothingIssued();
  });

  it('セッションが期限切れなら、サインに問い合わせずに 400 を返す', async () => {
    consumeSession.mockResolvedValue(null);

    const res = await callback({ code: 'sign-code', state: 'expired' });

    expect(res.status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
    expectNothingIssued();
  });

  it('戻り先がクライアントに登録されていなければ、リダイレクトせずに 400 を返す', async () => {
    getClient.mockResolvedValue({ redirect_uris: ['https://other.example/callback'] });

    const res = await callback({ code: 'sign-code', state: 'session-1' });

    expect(getClient).toHaveBeenCalledWith('client-1');
    expect(res.status).toBe(400);
    expect(res.text).toBe('redirect_uri mismatch');
    expect(upstream).not.toHaveBeenCalled();
    expectNothingIssued();
  });

  it('クライアント情報を取得できないときは、セッションを消費済みのため認可を続ける', async () => {
    getClient.mockRejectedValue(new Error('redis down'));

    const params = redirectParams(await callback({ code: 'sign-code', state: 'session-1' }));

    expect(params.code).toEqual(expect.any(String));
  });

  it.each<[string, string, () => Response]>([
    ['トークン交換が失敗', TOKEN_URL, () => new Response('secret detail', { status: 401 })],
    ['トークン応答の形が不正', TOKEN_URL, () => Response.json({ access_token: 1 })],
    ['ユーザー取得が失敗', USER_URL, () => new Response('', { status: 500 })],
    ['ユーザー応答の形が不正', USER_URL, () => Response.json({ id: 'not-a-number' })],
  ])('%sしたら、詳細を伏せて server_error で戻す', async (_name, url, response) => {
    routes[url] = response;

    const params = redirectParams(await callback({ code: 'sign-code', state: 'session-1' }));

    expect(params).toEqual({
      keep: '1',
      error: 'server_error',
      error_description: 'Failed to complete Sign authentication',
      state: 'client-state',
    });
    expectNothingIssued();
  });

  it('利用者が拒否したら、サインのエラーをクライアントへ伝える', async () => {
    const params = redirectParams(
      await callback({
        error: 'access_denied',
        error_description: 'User denied',
        state: 'session-1',
      }),
    );

    expect(params).toEqual({
      keep: '1',
      error: 'access_denied',
      error_description: 'User denied',
      state: 'client-state',
    });
    expect(upstream).not.toHaveBeenCalled();
    expectNothingIssued();
  });

  it('エラーの説明がなければ既定の文言を付ける', async () => {
    const params = redirectParams(await callback({ error: 'access_denied', state: 'session-1' }));

    expect(params.error_description).toBe('Sign authentication failed');
  });

  it('セッションのないエラーは HTML として解釈されない形で 400 を返す', async () => {
    const res = await callback({ error: '<script>alert(1)</script>' });

    expect(res.status).toBe(400);
    expect(res.headers['content-type']).toMatch(/^text\/plain/);
  });

  it('セッションを読めないときは、内容を伏せて 500 を返す', async () => {
    consumeSession.mockRejectedValue(new Error('redis down'));

    const res = await callback({ code: 'sign-code', state: 'session-1' });

    expect(res.status).toBe(500);
    expect(res.text).toBe('Internal server error during Sign OAuth callback');
  });
});
