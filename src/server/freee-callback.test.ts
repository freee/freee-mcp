import type { Request, Response } from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TokenStore } from '../storage/token-store.js';
import { createFreeeCallbackHandler } from './freee-callback.js';
import type { OAuthSessionData, OAuthStateStore } from './oauth-store.js';

const mockSession: OAuthSessionData = {
  clientId: 'test-client',
  redirectUri: 'https://claude.ai/api/mcp/auth_callback',
  codeChallenge: 'challenge-abc',
  state: 'original-state-xyz',
  scopes: ['mcp:read', 'mcp:write'],
  freeePkceVerifier: 'freee-pkce-verifier-123',
  resource: 'https://mcp.example.com',
};

function createMockOAuthStore(session: OAuthSessionData | null = mockSession): OAuthStateStore {
  return {
    consumeSession: vi.fn(async () => session),
    saveAuthCode: vi.fn(async () => {}),
    saveSession: vi.fn(async () => {}),
    getAuthCode: vi.fn(async () => null),
    consumeAuthCode: vi.fn(async () => null),
    saveRefreshToken: vi.fn(async () => {}),
    consumeRefreshToken: vi.fn(async () => null),
    revokeRefreshToken: vi.fn(async () => {}),
  } as unknown as OAuthStateStore;
}

function createMockTokenStore(): TokenStore {
  return {
    saveTokens: vi.fn(async () => {}),
    loadTokens: vi.fn(async () => null),
    clearTokens: vi.fn(async () => {}),
    getValidAccessToken: vi.fn(async () => null),
    getCurrentCompanyId: vi.fn(async () => '0'),
    setCurrentCompany: vi.fn(async () => {}),
    getCompanyInfo: vi.fn(async () => null),
  };
}

function createMockReqRes(query: Record<string, string> = {}) {
  const req = { query } as unknown as Request;
  const res = {
    status: vi.fn().mockReturnThis(),
    type: vi.fn().mockReturnThis(),
    send: vi.fn().mockReturnThis(),
    redirect: vi.fn(),
    headersSent: false,
  } as unknown as Response;
  return { req, res };
}

const freeeTokenResponse = {
  access_token: 'freee-access-token',
  refresh_token: 'freee-refresh-token',
  expires_in: 86400,
  token_type: 'Bearer',
  scope: 'read write',
};

const accountUsersMeResponse = { id: 42, email: 'test@example.com' };

const accountCompaniesResponse = {
  data: [
    { id: 12345, display_name: 'テスト事業所', company_number: '1234567890' },
    { id: 67890, display_name: '別の事業所', company_number: 'e0e87e9f63' },
  ],
  next_page_token: null,
};

type MockRoute = { ok: boolean; status?: number; body?: unknown };

/**
 * Mocks fetch by URL (host + path, matched by suffix). URLs that are not listed return 404.
 */
function mockFetchByPath(routes: Record<string, MockRoute>) {
  const fetchMock = vi.fn(async (input: string | URL) => {
    const url = new URL(String(input));
    const target = `${url.host}${url.pathname}`;
    const route = Object.entries(routes).find(([path]) => target.endsWith(path))?.[1];
    if (!route) {
      return { ok: false, status: 404, json: async () => ({}) };
    }
    return { ok: route.ok, status: route.status ?? 200, json: async () => route.body };
  });
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

const tokenRoute: MockRoute = { ok: true, body: freeeTokenResponse };

describe('createFreeeCallbackHandler', () => {
  let originalFetch: typeof globalThis.fetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('completes full OAuth callback flow and sets default company', async () => {
    const fetchMock = mockFetchByPath({
      '/token': tokenRoute,
      '/hub/account/users/me': { ok: true, body: accountUsersMeResponse },
      '/hub/account/companies': { ok: true, body: accountCompaniesResponse },
    });

    const oauthStore = createMockOAuthStore();
    const tokenStore = createMockTokenStore();

    const handler = createFreeeCallbackHandler({
      oauthStore,
      tokenStore,
      freeeClientId: 'freee-client-id',
      freeeClientSecret: 'freee-client-secret',
      freeeTokenEndpoint: 'https://accounts.secure.freee.co.jp/public_api/token',
      freeeScope: 'read write',
      callbackBaseUrl: 'https://mcp.example.com',
    });

    const { req, res } = createMockReqRes({ code: 'freee-auth-code', state: 'session-id' });
    handler(req, res);

    // Wait for async handler to complete
    await vi.waitFor(() => {
      expect(res.redirect).toHaveBeenCalled();
    });

    // Verify session consumed
    expect(oauthStore.consumeSession).toHaveBeenCalledWith('session-id');

    // Verify freee token exchange + account /users/me + account /companies (first page only)
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const companiesUrl = new URL(String(fetchMock.mock.calls[2][0]));
    expect(companiesUrl.pathname).toBe('/hub/account/companies');
    expect(companiesUrl.searchParams.get('page_size')).toBe('100');

    // Verify tokens saved to Redis
    expect(tokenStore.saveTokens).toHaveBeenCalledWith(
      '42',
      expect.objectContaining({
        access_token: 'freee-access-token',
        refresh_token: 'freee-refresh-token',
      }),
    );

    // Verify default company set to first company. The account API has no official name.
    expect(tokenStore.setCurrentCompany).toHaveBeenCalledWith(
      '42',
      '12345',
      undefined,
      undefined,
      'テスト事業所',
    );

    // Verify MCP auth code saved
    expect(oauthStore.saveAuthCode).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        userId: '42',
        clientId: 'test-client',
        codeChallenge: 'challenge-abc',
      }),
    );

    // Verify redirect to AI client
    const redirectUrl = (res.redirect as ReturnType<typeof vi.fn>).mock.calls[0][1] as string;
    const parsed = new URL(redirectUrl);
    expect(parsed.origin + parsed.pathname).toBe('https://claude.ai/api/mcp/auth_callback');
    expect(parsed.searchParams.get('code')).toBeTruthy();
    expect(parsed.searchParams.get('state')).toBe('original-state-xyz');
  });

  it('skips default company setup when company is already set', async () => {
    const fetchMock = mockFetchByPath({
      '/token': tokenRoute,
      '/hub/account/users/me': { ok: true, body: accountUsersMeResponse },
    });

    const oauthStore = createMockOAuthStore();
    const tokenStore = createMockTokenStore();
    (tokenStore.getCurrentCompanyId as ReturnType<typeof vi.fn>).mockResolvedValue('99999');

    const handler = createFreeeCallbackHandler({
      oauthStore,
      tokenStore,
      freeeClientId: 'freee-client-id',
      freeeClientSecret: 'freee-client-secret',
      freeeTokenEndpoint: 'https://accounts.secure.freee.co.jp/public_api/token',
      freeeScope: 'read write',
      callbackBaseUrl: 'https://mcp.example.com',
    });

    const { req, res } = createMockReqRes({ code: 'freee-auth-code', state: 'session-id' });
    handler(req, res);

    await vi.waitFor(() => {
      expect(res.redirect).toHaveBeenCalled();
    });

    // Should not fetch companies or set company
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(tokenStore.setCurrentCompany).not.toHaveBeenCalled();
  });

  it('calls the freee account API at accountApiUrl', async () => {
    const fetchMock = mockFetchByPath({
      '/token': tokenRoute,
      'account-api.example.com/hub/account/users/me': { ok: true, body: accountUsersMeResponse },
      'account-api.example.com/hub/account/companies': { ok: true, body: accountCompaniesResponse },
    });

    const oauthStore = createMockOAuthStore();
    const tokenStore = createMockTokenStore();

    const handler = createFreeeCallbackHandler({
      oauthStore,
      tokenStore,
      freeeClientId: 'freee-client-id',
      freeeClientSecret: 'freee-client-secret',
      freeeTokenEndpoint: 'https://accounts.secure.freee.co.jp/public_api/token',
      freeeScope: 'read write',
      accountApiUrl: 'https://account-api.example.com',
      callbackBaseUrl: 'https://mcp.example.com',
    });

    const { req, res } = createMockReqRes({ code: 'freee-auth-code', state: 'session-id' });
    handler(req, res);

    await vi.waitFor(() => {
      expect(res.redirect).toHaveBeenCalled();
    });

    const hosts = fetchMock.mock.calls.slice(1).map((call) => new URL(String(call[0])).host);
    expect(hosts).toEqual(['account-api.example.com', 'account-api.example.com']);
    expect(tokenStore.saveTokens).toHaveBeenCalledWith('42', expect.anything());
  });

  it('redirects with error when the freee account API users/me fails', async () => {
    mockFetchByPath({
      '/token': tokenRoute,
      '/hub/account/users/me': { ok: false, status: 500 },
    });

    const oauthStore = createMockOAuthStore();
    const tokenStore = createMockTokenStore();

    const handler = createFreeeCallbackHandler({
      oauthStore,
      tokenStore,
      freeeClientId: 'freee-client-id',
      freeeClientSecret: 'freee-client-secret',
      freeeTokenEndpoint: 'https://accounts.secure.freee.co.jp/public_api/token',
      freeeScope: 'read write',
      callbackBaseUrl: 'https://mcp.example.com',
    });

    const { req, res } = createMockReqRes({ code: 'freee-auth-code', state: 'session-id' });
    handler(req, res);

    await vi.waitFor(() => {
      expect(res.redirect).toHaveBeenCalled();
    });

    expect(tokenStore.saveTokens).not.toHaveBeenCalled();
    const redirectUrl = (res.redirect as ReturnType<typeof vi.fn>).mock.calls[0][1] as string;
    expect(new URL(redirectUrl).searchParams.get('error')).toBe('server_error');
  });

  it('does not set a default company when the user belongs to no company', async () => {
    mockFetchByPath({
      '/token': tokenRoute,
      '/hub/account/users/me': { ok: true, body: accountUsersMeResponse },
      '/hub/account/companies': { ok: true, body: { data: [], next_page_token: null } },
    });

    const oauthStore = createMockOAuthStore();
    const tokenStore = createMockTokenStore();

    const handler = createFreeeCallbackHandler({
      oauthStore,
      tokenStore,
      freeeClientId: 'freee-client-id',
      freeeClientSecret: 'freee-client-secret',
      freeeTokenEndpoint: 'https://accounts.secure.freee.co.jp/public_api/token',
      freeeScope: 'read write',
      callbackBaseUrl: 'https://mcp.example.com',
    });

    const { req, res } = createMockReqRes({ code: 'freee-auth-code', state: 'session-id' });
    handler(req, res);

    await vi.waitFor(() => {
      expect(res.redirect).toHaveBeenCalled();
    });

    expect(tokenStore.setCurrentCompany).not.toHaveBeenCalled();
  });

  it('sets the default company without a display name when the account API has none', async () => {
    mockFetchByPath({
      '/token': tokenRoute,
      '/hub/account/users/me': { ok: true, body: accountUsersMeResponse },
      '/hub/account/companies': {
        ok: true,
        body: {
          data: [{ id: 99999, display_name: null, company_number: null }],
          next_page_token: null,
        },
      },
    });

    const oauthStore = createMockOAuthStore();
    const tokenStore = createMockTokenStore();

    const handler = createFreeeCallbackHandler({
      oauthStore,
      tokenStore,
      freeeClientId: 'freee-client-id',
      freeeClientSecret: 'freee-client-secret',
      freeeTokenEndpoint: 'https://accounts.secure.freee.co.jp/public_api/token',
      freeeScope: 'read write',
      callbackBaseUrl: 'https://mcp.example.com',
    });

    const { req, res } = createMockReqRes({ code: 'freee-auth-code', state: 'session-id' });
    handler(req, res);

    await vi.waitFor(() => {
      expect(res.redirect).toHaveBeenCalled();
    });

    expect(tokenStore.setCurrentCompany).toHaveBeenCalledWith(
      '42',
      '99999',
      undefined,
      undefined,
      undefined,
    );
  });

  it('continues OAuth flow even when the companies API fails', async () => {
    mockFetchByPath({
      '/token': tokenRoute,
      '/hub/account/users/me': { ok: true, body: accountUsersMeResponse },
      '/hub/account/companies': { ok: false, status: 500 },
    });

    const oauthStore = createMockOAuthStore();
    const tokenStore = createMockTokenStore();

    const handler = createFreeeCallbackHandler({
      oauthStore,
      tokenStore,
      freeeClientId: 'freee-client-id',
      freeeClientSecret: 'freee-client-secret',
      freeeTokenEndpoint: 'https://accounts.secure.freee.co.jp/public_api/token',
      freeeScope: 'read write',
      callbackBaseUrl: 'https://mcp.example.com',
    });

    const { req, res } = createMockReqRes({ code: 'freee-auth-code', state: 'session-id' });
    handler(req, res);

    await vi.waitFor(() => {
      expect(res.redirect).toHaveBeenCalled();
    });

    // OAuth flow should still complete successfully
    expect(tokenStore.setCurrentCompany).not.toHaveBeenCalled();
    const redirectUrl = (res.redirect as ReturnType<typeof vi.fn>).mock.calls[0][1] as string;
    const parsed = new URL(redirectUrl);
    expect(parsed.searchParams.get('code')).toBeTruthy();
  });

  it('returns 400 when code or state is missing', async () => {
    const handler = createFreeeCallbackHandler({
      oauthStore: createMockOAuthStore(),
      tokenStore: createMockTokenStore(),
      freeeClientId: 'id',
      freeeClientSecret: 'secret',
      freeeTokenEndpoint: 'https://token.example.com',
      freeeScope: 'read write',
      callbackBaseUrl: 'https://mcp.example.com',
    });

    const { req, res } = createMockReqRes({}); // no code or state
    handler(req, res);

    await vi.waitFor(() => {
      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  it('returns 400 when session is expired', async () => {
    const handler = createFreeeCallbackHandler({
      oauthStore: createMockOAuthStore(null),
      tokenStore: createMockTokenStore(),
      freeeClientId: 'id',
      freeeClientSecret: 'secret',
      freeeTokenEndpoint: 'https://token.example.com',
      freeeScope: 'read write',
      callbackBaseUrl: 'https://mcp.example.com',
    });

    const { req, res } = createMockReqRes({ code: 'abc', state: 'expired-session' });
    handler(req, res);

    await vi.waitFor(() => {
      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  it('redirects with error when freee token exchange fails', async () => {
    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 400,
      text: async () => 'Bad Request',
    }) as unknown as typeof fetch;

    const oauthStore = createMockOAuthStore();
    const handler = createFreeeCallbackHandler({
      oauthStore,
      tokenStore: createMockTokenStore(),
      freeeClientId: 'id',
      freeeClientSecret: 'secret',
      freeeTokenEndpoint: 'https://token.example.com',
      freeeScope: 'read write',
      callbackBaseUrl: 'https://mcp.example.com',
    });

    const { req, res } = createMockReqRes({ code: 'bad-code', state: 'session-id' });
    handler(req, res);

    await vi.waitFor(() => {
      expect(res.redirect).toHaveBeenCalled();
    });

    const redirectUrl = (res.redirect as ReturnType<typeof vi.fn>).mock.calls[0][1] as string;
    const parsed = new URL(redirectUrl);
    expect(parsed.searchParams.get('error')).toBe('server_error');
    expect(parsed.searchParams.get('state')).toBe('original-state-xyz');
  });

  it('redirects freee OAuth error back to client redirect_uri', async () => {
    const oauthStore = createMockOAuthStore();
    const handler = createFreeeCallbackHandler({
      oauthStore,
      tokenStore: createMockTokenStore(),
      freeeClientId: 'id',
      freeeClientSecret: 'secret',
      freeeTokenEndpoint: 'https://token.example.com',
      freeeScope: 'read write',
      callbackBaseUrl: 'https://mcp.example.com',
    });

    const { req, res } = createMockReqRes({
      error: 'access_denied',
      error_description: 'User denied consent',
      state: 'session-id',
    });
    handler(req, res);

    await vi.waitFor(() => {
      expect(res.redirect).toHaveBeenCalled();
    });

    const redirectUrl = (res.redirect as ReturnType<typeof vi.fn>).mock.calls[0][1] as string;
    const parsed = new URL(redirectUrl);
    expect(parsed.searchParams.get('error')).toBe('access_denied');
    expect(parsed.searchParams.get('error_description')).toBe('User denied consent');
    expect(parsed.searchParams.get('state')).toBe('original-state-xyz');
  });

  it('returns 400 for freee OAuth error without valid session', async () => {
    const oauthStore = createMockOAuthStore(null);
    const handler = createFreeeCallbackHandler({
      oauthStore,
      tokenStore: createMockTokenStore(),
      freeeClientId: 'id',
      freeeClientSecret: 'secret',
      freeeTokenEndpoint: 'https://token.example.com',
      freeeScope: 'read write',
      callbackBaseUrl: 'https://mcp.example.com',
    });

    const { req, res } = createMockReqRes({
      error: 'access_denied',
      state: 'unknown-session',
    });
    handler(req, res);

    await vi.waitFor(() => {
      expect(res.status).toHaveBeenCalledWith(400);
    });

    expect(res.send).toHaveBeenCalledWith('freee OAuth error: access_denied');
  });

  it('rejects when redirect_uri does not match registered client', async () => {
    const oauthStore = createMockOAuthStore();
    const mockClientStore = {
      getClient: vi.fn(async () => ({
        client_id: 'test-client',
        redirect_uris: ['https://other.example.com/callback'],
      })),
    };

    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => freeeTokenResponse,
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => accountUsersMeResponse,
      });

    const handler = createFreeeCallbackHandler({
      oauthStore,
      tokenStore: createMockTokenStore(),
      clientStore: mockClientStore as never,
      freeeClientId: 'id',
      freeeClientSecret: 'secret',
      freeeTokenEndpoint: 'https://token.example.com',
      freeeScope: 'read write',
      callbackBaseUrl: 'https://mcp.example.com',
    });

    const { req, res } = createMockReqRes({ code: 'auth-code', state: 'session-id' });
    handler(req, res);

    await vi.waitFor(() => {
      expect(res.status).toHaveBeenCalledWith(400);
    });

    expect(res.send).toHaveBeenCalledWith('redirect_uri mismatch');
  });

  it('returns 400 (fail-closed) when redirect_uri validation throws', async () => {
    const oauthStore = createMockOAuthStore();
    const mockClientStore = {
      getClient: vi.fn(async () => {
        throw new Error('redis unavailable');
      }),
    };

    globalThis.fetch = vi.fn() as unknown as typeof fetch;

    const handler = createFreeeCallbackHandler({
      oauthStore,
      tokenStore: createMockTokenStore(),
      clientStore: mockClientStore as never,
      freeeClientId: 'id',
      freeeClientSecret: 'secret',
      freeeTokenEndpoint: 'https://token.example.com',
      freeeScope: 'read write',
      callbackBaseUrl: 'https://mcp.example.com',
    });

    const { req, res } = createMockReqRes({ code: 'auth-code', state: 'session-id' });
    handler(req, res);

    await vi.waitFor(() => {
      expect(res.status).toHaveBeenCalledWith(400);
    });

    expect(res.send).toHaveBeenCalledWith('redirect_uri validation failed');
    // Downstream token exchange and redirect must NOT happen.
    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(res.redirect).not.toHaveBeenCalled();
  });

  it('allows matching redirect_uri from registered client', async () => {
    const oauthStore = createMockOAuthStore();
    const mockClientStore = {
      getClient: vi.fn(async () => ({
        client_id: 'test-client',
        redirect_uris: ['https://claude.ai/api/mcp/auth_callback'],
      })),
    };

    mockFetchByPath({
      'token.example.com/': tokenRoute,
      '/hub/account/users/me': { ok: true, body: accountUsersMeResponse },
      '/hub/account/companies': { ok: true, body: accountCompaniesResponse },
    });

    const handler = createFreeeCallbackHandler({
      oauthStore,
      tokenStore: createMockTokenStore(),
      clientStore: mockClientStore as never,
      freeeClientId: 'id',
      freeeClientSecret: 'secret',
      freeeTokenEndpoint: 'https://token.example.com',
      freeeScope: 'read write',
      callbackBaseUrl: 'https://mcp.example.com',
    });

    const { req, res } = createMockReqRes({ code: 'auth-code', state: 'session-id' });
    handler(req, res);

    await vi.waitFor(() => {
      expect(res.redirect).toHaveBeenCalled();
    });

    const redirectUrl = (res.redirect as ReturnType<typeof vi.fn>).mock.calls[0][1] as string;
    const parsed = new URL(redirectUrl);
    expect(parsed.searchParams.get('code')).toBeTruthy();
  });
});
