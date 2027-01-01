import {
  InvalidGrantError,
  InvalidScopeError,
} from '@modelcontextprotocol/sdk/server/auth/errors.js';
import type { OAuthClientInformationFull } from '@modelcontextprotocol/sdk/shared/auth.js';
import type { Response } from 'express';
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
  describe('authorize', () => {
    it('scope のない認可リクエストは、セッションを作らずに拒否する', async () => {
      const { provider, oauthStore } = createProvider();
      const redirect = vi.fn();

      await expect(
        provider.authorize(
          mockClient,
          { redirectUri: mockClient.redirect_uris[0], codeChallenge: 'challenge', scopes: [] },
          { redirect } as unknown as Response,
        ),
      ).rejects.toThrow(InvalidScopeError);
      expect(oauthStore.saveSession).not.toHaveBeenCalled();
      expect(redirect).not.toHaveBeenCalled();
    });
  });

  describe('challengeForAuthorizationCode', () => {
    it('保存済みの code_challenge を返し、コードがなければ invalid_grant にする', async () => {
      const { provider, oauthStore } = createProvider();
      vi.mocked(oauthStore.getAuthCode).mockResolvedValueOnce({
        userId: 'user-1',
        clientId: 'test-client-id',
        codeChallenge: 'saved-challenge',
        scopes: ['mcp:read'],
        redirectUri: mockClient.redirect_uris[0],
      });

      expect(await provider.challengeForAuthorizationCode(mockClient, 'code')).toBe(
        'saved-challenge',
      );
      await expect(provider.challengeForAuthorizationCode(mockClient, 'gone')).rejects.toThrow(
        InvalidGrantError,
      );
    });
  });

  describe('exchangeRefreshToken', () => {
    const stored = {
      userId: 'user-1',
      clientId: 'test-client-id',
      scopes: ['mcp:read', 'mcp:write'],
    };

    it('要求された範囲に絞ったトークンを発行し、古いリフレッシュトークンを消費する', async () => {
      const { provider, oauthStore } = createProvider();
      vi.mocked(oauthStore.getRefreshToken).mockResolvedValueOnce(stored);
      vi.mocked(oauthStore.consumeRefreshToken).mockResolvedValueOnce(stored);

      const tokens = await provider.exchangeRefreshToken(mockClient, 'rt', ['mcp:read']);

      expect(tokens.scope).toBe('mcp:read');
      expect(oauthStore.consumeRefreshToken).toHaveBeenCalledWith('rt');
      expect(oauthStore.saveRefreshToken).toHaveBeenCalledWith(tokens.refresh_token, {
        userId: 'user-1',
        clientId: 'test-client-id',
        scopes: ['mcp:read'],
      });
      const auth = await provider.verifyAccessToken(tokens.access_token);
      expect(auth).toMatchObject({
        clientId: 'test-client-id',
        scopes: ['mcp:read'],
        extra: { userId: 'user-1' },
      });
    });

    it.each([
      ['存在しない', null, undefined, 'Invalid or expired'],
      [
        '別のクライアントに発行された',
        { ...stored, clientId: 'other' },
        undefined,
        'different client',
      ],
      ['scope を持たない', { ...stored, scopes: [''] }, undefined, 'no scope'],
      [
        '元の範囲を超えて要求された',
        { ...stored, scopes: ['mcp:read'] },
        ['mcp:read', 'mcp:write'],
        'exceed',
      ],
    ])('%sリフレッシュトークンは、消費せずに拒否する', async (_name, data, scopes, message) => {
      const { provider, oauthStore } = createProvider();
      vi.mocked(oauthStore.getRefreshToken).mockResolvedValueOnce(data);

      const exchange = provider.exchangeRefreshToken(mockClient, 'rt', scopes);

      await expect(exchange).rejects.toThrow(InvalidGrantError);
      await expect(exchange).rejects.toThrow(message);
      expect(oauthStore.consumeRefreshToken).not.toHaveBeenCalled();
      expect(oauthStore.saveRefreshToken).not.toHaveBeenCalled();
    });

    it('同時に使われて先に消費されていたら拒否する', async () => {
      const { provider, oauthStore } = createProvider();
      vi.mocked(oauthStore.getRefreshToken).mockResolvedValueOnce(stored);

      await expect(provider.exchangeRefreshToken(mockClient, 'rt')).rejects.toThrow('already used');
      expect(oauthStore.saveRefreshToken).not.toHaveBeenCalled();
    });
  });

  describe('exchangeAuthorizationCode', () => {
    it('使用済みのコードと、別のクライアントに発行されたコードを拒否する', async () => {
      const { provider, oauthStore } = createProvider();
      await expect(provider.exchangeAuthorizationCode(mockClient, 'used')).rejects.toThrow(
        'not found or already used',
      );

      vi.mocked(oauthStore.consumeAuthCode).mockResolvedValueOnce({
        userId: 'user-1',
        clientId: 'other-client-id',
        codeChallenge: 'challenge',
        scopes: ['mcp:read'],
        redirectUri: mockClient.redirect_uris[0],
      });
      await expect(provider.exchangeAuthorizationCode(mockClient, 'stolen')).rejects.toThrow(
        'not issued to this client',
      );
      expect(oauthStore.saveRefreshToken).not.toHaveBeenCalled();
    });
  });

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
