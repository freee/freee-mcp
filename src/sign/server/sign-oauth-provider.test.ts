import type { OAuthClientInformationFull } from '@modelcontextprotocol/sdk/shared/auth.js';
import { describe, expect, it, vi } from 'vitest';
import type { RedisClientStore } from '../../server/client-store.js';
import type { OAuthStateStore } from '../../server/oauth-store.js';
import { SignOAuthProvider } from './sign-oauth-provider.js';
import type { SignTokenStore } from './sign-redis-token-store.js';

const mockClient: OAuthClientInformationFull = {
  client_id: 'test-client-id',
  redirect_uris: ['https://claude.ai/api/mcp/auth_callback'],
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

function createProvider(): { provider: SignOAuthProvider; oauthStore: OAuthStateStore } {
  const oauthStore = createMockOAuthStore();
  const provider = new SignOAuthProvider({
    clientStore: {} as unknown as RedisClientStore,
    oauthStore,
    tokenStore: {} as unknown as SignTokenStore,
    jwtSecret: 'test-jwt-secret-long-enough-for-hmac-signing',
    issuerUrl: 'https://sign-mcp.example.com',
    signClientId: 'sign-app-id',
    signAuthorizationEndpoint: 'https://ninja-sign.com/oauth/authorize',
    signScope: 'all',
    callbackBaseUrl: 'https://sign-mcp.example.com',
  });
  return { provider, oauthStore };
}

describe('SignOAuthProvider', () => {
  describe('revokeToken', () => {
    it('revokes a refresh token issued to the requesting client', async () => {
      const { provider, oauthStore } = createProvider();
      vi.mocked(oauthStore.getRefreshToken).mockResolvedValueOnce({
        userId: 'user-1',
        clientId: 'test-client-id',
        scopes: ['mcp:read'],
      });

      await provider.revokeToken(mockClient, { token: 'rt-to-revoke' });
      expect(oauthStore.getRefreshToken).toHaveBeenCalledWith('rt-to-revoke');
      expect(oauthStore.revokeRefreshToken).toHaveBeenCalledWith('rt-to-revoke');
    });

    it('does not revoke a refresh token issued to a different client (RFC 7009 §2.1)', async () => {
      const { provider, oauthStore } = createProvider();
      vi.mocked(oauthStore.getRefreshToken).mockResolvedValueOnce({
        userId: 'user-1',
        clientId: 'other-client-id',
        scopes: ['mcp:read'],
      });

      await expect(
        provider.revokeToken(mockClient, { token: 'rt-of-other-client' }),
      ).resolves.toBeUndefined();
      expect(oauthStore.revokeRefreshToken).not.toHaveBeenCalled();
    });

    it('succeeds without revoking when the token does not exist (RFC 7009 §2.2)', async () => {
      const { provider, oauthStore } = createProvider();

      await expect(provider.revokeToken(mockClient, { token: 'unknown' })).resolves.toBeUndefined();
      expect(oauthStore.revokeRefreshToken).not.toHaveBeenCalled();
    });
  });
});
