import { InvalidGrantError } from '@modelcontextprotocol/sdk/server/auth/errors.js';
import type { AuthorizationParams } from '@modelcontextprotocol/sdk/server/auth/provider.js';
import type { OAuthClientInformationFull } from '@modelcontextprotocol/sdk/shared/auth.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RedisClientStore } from '../../server/client-store.js';
import { getLogger } from '../../server/logger.js';
import type { AuthCodeData, OAuthStateStore } from '../../server/oauth-store.js';
import { RequestRecorder, withRequestRecorder } from '../../server/request-context.js';
import { SignOAuthProvider } from './sign-oauth-provider.js';
import type { SignTokenStore } from './sign-redis-token-store.js';

const TEST_ISSUER = 'https://sign-mcp.example.com';
const REGISTERED = 'https://claude.ai/api/mcp/auth_callback';

const mockClient: OAuthClientInformationFull = {
  client_id: 'test-client-id',
  redirect_uris: [REGISTERED],
  token_endpoint_auth_method: 'none',
};

function createMockOAuthStore(): OAuthStateStore {
  return {
    saveSession: vi.fn(async () => {}),
    consumeSession: vi.fn(async () => null),
    saveAuthCode: vi.fn(async () => {}),
    getAuthCode: vi.fn(async () => null),
    consumeAuthCode: vi.fn(async () => null),
    saveRefreshToken: vi.fn(async () => {}),
    getRefreshToken: vi.fn(async () => null),
    consumeRefreshToken: vi.fn(async () => null),
    revokeRefreshToken: vi.fn(async () => {}),
  } as unknown as OAuthStateStore;
}

function createProvider(tokenRedirectUriEnforce?: boolean): {
  provider: SignOAuthProvider;
  oauthStore: OAuthStateStore;
} {
  const oauthStore = createMockOAuthStore();
  const provider = new SignOAuthProvider({
    clientStore: {} as unknown as RedisClientStore,
    oauthStore,
    tokenStore: {} as unknown as SignTokenStore,
    jwtSecret: 'test-jwt-secret-long-enough-for-hmac-signing',
    issuerUrl: TEST_ISSUER,
    signClientId: 'sign-app-id',
    signAuthorizationEndpoint: 'https://ninja-sign.com/oauth/authorize',
    signScope: 'all',
    callbackBaseUrl: TEST_ISSUER,
    tokenRedirectUriEnforce,
  });
  return { provider, oauthStore };
}

function codeWith(redirectUriInRequest?: boolean): AuthCodeData {
  return {
    userId: 'user-42',
    clientId: 'test-client-id',
    codeChallenge: '',
    scopes: ['mcp:read'],
    redirectUri: REGISTERED,
    redirectUriInRequest,
  };
}

function spyCheckLogs(): () => Record<string, unknown>[] {
  const spy = vi.spyOn(getLogger(), 'info');
  return () =>
    spy.mock.calls
      .map((call) => call[0] as unknown)
      .filter(
        (obj): obj is Record<string, unknown> =>
          typeof obj === 'object' &&
          obj !== null &&
          (obj as Record<string, unknown>).event === 'mcp_token_redirect_uri_check',
      );
}

function exchangeWithUserAgent(
  provider: SignOAuthProvider,
  userAgent: string | undefined,
  redirectUri?: string,
): Promise<unknown> {
  const recorder = new RequestRecorder({
    request_id: 'req-1',
    source_ip: '127.0.0.1',
    user_agent: userAgent,
    method: 'POST',
    path: '/token',
  });
  return withRequestRecorder(recorder, () =>
    provider.exchangeAuthorizationCode(mockClient, 'code', undefined, redirectUri),
  );
}

describe('SignOAuthProvider', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('exchangeAuthorizationCode redirect_uri (RFC 6749 §4.1.3)', () => {
    describe('shadow mode (default)', () => {
      it.each([
        ['mismatch', codeWith(true), 'https://other.example.com/cb', 'host'],
        ['omitted', codeWith(true), undefined, undefined],
      ])('lets a %s exchange through and logs one line', async (result, code, sent, type) => {
        const logs = spyCheckLogs();
        const { provider, oauthStore } = createProvider();
        vi.mocked(oauthStore.consumeAuthCode).mockResolvedValueOnce(code);

        const tokens = await exchangeWithUserAgent(provider, 'claude-code/2.1.0', sent);

        expect((tokens as { access_token: string }).access_token).toBeTruthy();
        expect(logs()).toEqual([
          {
            event: 'mcp_token_redirect_uri_check',
            client_id: 'test-client-id',
            result,
            mismatch_type: type,
            client_family: 'claude-code',
            enforced: false,
          },
        ]);
      });

      it('logs a match too (denominator)', async () => {
        const logs = spyCheckLogs();
        const { provider, oauthStore } = createProvider();
        vi.mocked(oauthStore.consumeAuthCode).mockResolvedValueOnce(codeWith(true));

        await exchangeWithUserAgent(provider, undefined, REGISTERED);

        expect(logs()).toHaveLength(1);
        expect(logs()[0]).toMatchObject({
          result: 'match',
          client_family: 'unknown',
          enforced: false,
        });
        expect(logs()[0].mismatch_type).toBeUndefined();
      });

      it.each([
        ['the authorization request omitted it', false],
        ['the code was saved without the flag', undefined],
      ])('logs omitted_ok when %s', async (_name, flag) => {
        const logs = spyCheckLogs();
        const { provider, oauthStore } = createProvider();
        vi.mocked(oauthStore.consumeAuthCode).mockResolvedValueOnce(codeWith(flag));

        await provider.exchangeAuthorizationCode(mockClient, 'code');

        expect(logs()).toHaveLength(1);
        expect(logs()[0]).toMatchObject({ result: 'omitted_ok' });
      });

      it('does not log the redirect_uri value or the raw User-Agent', async () => {
        const logs = spyCheckLogs();
        const { provider, oauthStore } = createProvider();
        vi.mocked(oauthStore.consumeAuthCode).mockResolvedValueOnce(codeWith(true));

        await exchangeWithUserAgent(
          provider,
          'Cursor/1.2.3 (darwin)',
          'https://other.example.com/cb',
        );

        const line = JSON.stringify(logs()[0]);
        expect(line).not.toContain('example.com');
        expect(line).not.toContain('claude.ai');
        expect(line).not.toContain('Cursor/1.2.3');
        expect(Object.keys(logs()[0]).sort()).toEqual(
          ['client_family', 'client_id', 'enforced', 'event', 'mismatch_type', 'result'].sort(),
        );
      });
    });

    describe('enforce mode (SIGN_TOKEN_REDIRECT_URI_ENFORCE=true)', () => {
      it('succeeds when redirect_uri matches the authorization request', async () => {
        const { provider, oauthStore } = createProvider(true);
        vi.mocked(oauthStore.consumeAuthCode).mockResolvedValueOnce(codeWith(true));

        const tokens = await provider.exchangeAuthorizationCode(
          mockClient,
          'code',
          undefined,
          REGISTERED,
        );
        expect(tokens.access_token).toBeTruthy();
      });

      it('rejects with invalid_grant when redirect_uri differs and logs enforced=true', async () => {
        const logs = spyCheckLogs();
        const { provider, oauthStore } = createProvider(true);
        vi.mocked(oauthStore.consumeAuthCode).mockResolvedValueOnce(codeWith(true));

        const err = await provider
          .exchangeAuthorizationCode(mockClient, 'code', undefined, 'https://other.example.com/cb')
          .catch((e: unknown) => e);
        expect(err).toBeInstanceOf(InvalidGrantError);
        expect((err as InvalidGrantError).errorCode).toBe('invalid_grant');
        expect(oauthStore.saveRefreshToken).not.toHaveBeenCalled();
        expect(logs()).toHaveLength(1);
        expect(logs()[0]).toMatchObject({ result: 'mismatch', enforced: true });
      });

      it('rejects a differing redirect_uri even when the authorization request omitted it', async () => {
        const { provider, oauthStore } = createProvider(true);
        vi.mocked(oauthStore.consumeAuthCode).mockResolvedValueOnce(codeWith(false));

        await expect(
          provider.exchangeAuthorizationCode(mockClient, 'code', undefined, `${REGISTERED}/x`),
        ).rejects.toThrow(InvalidGrantError);
      });

      it('rejects an omitted redirect_uri when the authorization request included it', async () => {
        const { provider, oauthStore } = createProvider(true);
        vi.mocked(oauthStore.consumeAuthCode).mockResolvedValueOnce(codeWith(true));

        await expect(provider.exchangeAuthorizationCode(mockClient, 'code')).rejects.toThrow(
          'redirect_uri is required for this authorization code',
        );
        expect(oauthStore.saveRefreshToken).not.toHaveBeenCalled();
      });

      it('accepts an omitted redirect_uri when the authorization request omitted it', async () => {
        const { provider, oauthStore } = createProvider(true);
        vi.mocked(oauthStore.consumeAuthCode).mockResolvedValueOnce(codeWith(false));

        const tokens = await provider.exchangeAuthorizationCode(mockClient, 'code');
        expect(tokens.access_token).toBeTruthy();
      });

      it('accepts an omitted redirect_uri for codes saved without the flag', async () => {
        const { provider, oauthStore } = createProvider(true);
        vi.mocked(oauthStore.consumeAuthCode).mockResolvedValueOnce(codeWith(undefined));

        const tokens = await provider.exchangeAuthorizationCode(mockClient, 'code');
        expect(tokens.access_token).toBeTruthy();
      });
    });
  });

  describe('authorize redirect_uri tracking', () => {
    const params: AuthorizationParams = {
      scopes: ['mcp:read'],
      codeChallenge: 'ch',
      redirectUri: REGISTERED,
    };

    it.each([
      ['GET with redirect_uri', { method: 'GET', query: { redirect_uri: REGISTERED } }, true],
      ['GET without redirect_uri', { method: 'GET', query: {} }, false],
      ['POST with redirect_uri', { method: 'POST', body: { redirect_uri: REGISTERED } }, true],
      ['POST without redirect_uri', { method: 'POST', body: {} }, false],
    ])('records whether the request had redirect_uri (%s)', async (_name, req, expected) => {
      const { provider, oauthStore } = createProvider();
      const res = { redirect: vi.fn(), req } as never;

      await provider.authorize(mockClient, params, res);

      expect(oauthStore.saveSession).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          redirectUri: REGISTERED,
          redirectUriInRequest: expected,
        }),
      );
    });
  });
});
