import type { OAuthClientInformationFull } from '@modelcontextprotocol/sdk/shared/auth.js';
import express from 'express';
import { describe, expect, it, vi } from 'vitest';
import type { TokenData } from '../auth/tokens.js';
import { REFRESH_TOKEN_TTL_SECONDS } from '../constants.js';
import { computeClientFingerprint, RedisClientStore } from '../server/client-store.js';
import { createRedisRateLimitStoreFactory, setupRateLimiting } from '../server/http-server.js';
import { OAuthStateStore } from '../server/oauth-store.js';
import { requestOnLoopback } from '../test-utils/loopback.js';
import { describeWithRedis, useRealRedis } from '../test-utils/redis.js';
import { RedisTokenStore } from './redis-token-store.js';

// 実 Redis に対して Redis を使う各 store を動かすテスト。
// 他のテストは ioredis をモックしているため、コマンドの引数（EX の指定、GETDEL、
// HSET の object 形式など）や rate-limit-redis の Lua script が実際の Redis で
// 期待どおりに動くかはここでしか確認できない。REDIS_TEST_URL が無ければスキップする。
describeWithRedis('real Redis', () => {
  const ctx = useRealRedis();

  describe('RedisTokenStore', () => {
    const oauthConfig = {
      clientId: 'test-client-id',
      clientSecret: 'test-client-secret',
      tokenEndpoint: 'https://test.freee.co.jp/token',
      scope: 'read write',
    };
    const tokens: TokenData = {
      access_token: 'access',
      refresh_token: 'refresh',
      expires_at: Date.now() + 60 * 60 * 1000,
      token_type: 'Bearer',
      scope: 'read write',
    };

    it('saves tokens with the refresh token TTL and loads them back', async () => {
      const store = new RedisTokenStore(ctx.redis, oauthConfig);
      const userId = `${ctx.namespace}-tokens`;

      await store.saveTokens(userId, tokens);

      expect(await store.loadTokens(userId)).toEqual(tokens);
      expect(await store.getValidAccessToken(userId)).toBe('access');
      const ttl = await ctx.redis.ttl(`freee-mcp:tokens:${userId}`);
      expect(ttl).toBeGreaterThan(REFRESH_TOKEN_TTL_SECONDS - 60);
      expect(ttl).toBeLessThanOrEqual(REFRESH_TOKEN_TTL_SECONDS);
    });

    it('refreshes an expired token once for concurrent callers', async () => {
      const userId = `${ctx.namespace}-refresh`;
      const fetchMock = vi.mocked(fetch).mockImplementation(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
        return Response.json({
          access_token: 'refreshed',
          refresh_token: 'next-refresh',
          token_type: 'Bearer',
          expires_in: 3600,
        });
      });
      // Two stores stand in for two server processes.
      const stores = [1, 2].map(() => new RedisTokenStore(ctx.redis, oauthConfig));
      await stores[0].saveTokens(userId, { ...tokens, expires_at: Date.now() - 1000 });

      const results = await Promise.all(stores.map((store) => store.getValidAccessToken(userId)));

      expect(results).toEqual(['refreshed', 'refreshed']);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(await ctx.redis.exists(`freee-mcp:tokens:refresh-lock:${userId}`)).toBe(0);
      fetchMock.mockReset();
    });

    it('stores the current company and its dictionary entry', async () => {
      const store = new RedisTokenStore(ctx.redis, oauthConfig);
      const userId = `${ctx.namespace}-company`;

      expect(await store.getCurrentCompanyId(userId)).toBe('0');

      await store.setCurrentCompany(userId, '123', 'Company A', 'desc', 'A');
      await store.setCurrentCompany(userId, '456', 'Company B');
      // 既存エントリを name なしで更新しても、既存の値は残る
      await store.setCurrentCompany(userId, '123');

      expect(await store.getCurrentCompanyId(userId)).toBe('123');
      expect(await store.getCompanyInfo(userId, '123')).toMatchObject({
        id: '123',
        name: 'Company A',
        display_name: 'A',
        description: 'desc',
      });
      expect(await store.getCompanyInfo(userId, '456')).toMatchObject({
        id: '456',
        name: 'Company B',
      });
      expect(await store.getCompanyInfo(userId, '789')).toBeNull();
    });

    it('falls back to the legacy hash and backfills the dictionary', async () => {
      const store = new RedisTokenStore(ctx.redis, oauthConfig);
      const userId = `${ctx.namespace}-legacy`;
      await ctx.redis.hset(`freee-mcp:company:${userId}`, {
        currentCompanyId: '999',
        name: 'Legacy',
        updatedAt: '1700000000000',
      });

      expect(await store.getCurrentCompanyId(userId)).toBe('999');
      expect(await store.getCompanyInfo(userId, '999')).toMatchObject({
        id: '999',
        name: 'Legacy',
        addedAt: 1700000000000,
      });
      const backfilled = await ctx.redis.hget(`freee-mcp:company:dict:${userId}`, '999');
      expect(JSON.parse(backfilled as string)).toMatchObject({ name: 'Legacy' });
    });

    it('clears tokens and every company key', async () => {
      const store = new RedisTokenStore(ctx.redis, oauthConfig);
      const userId = `${ctx.namespace}-clear`;
      await store.saveTokens(userId, tokens);
      await store.setCurrentCompany(userId, '123', 'Company A');

      await store.clearTokens(userId);

      expect(await store.loadTokens(userId)).toBeNull();
      expect(await store.getCurrentCompanyId(userId)).toBe('0');
      expect(await ctx.redis.keys(`freee-mcp:*${userId}`)).toEqual([]);
    });
  });

  describe('OAuthStateStore', () => {
    const store = () => new OAuthStateStore(ctx.redis, `${ctx.namespace}:oauth`);

    it('consumes a session exactly once', async () => {
      const session = {
        clientId: 'client',
        redirectUri: 'https://app.example.com/cb',
        codeChallenge: 'challenge',
        state: 'state',
        scopes: ['mcp:read'],
        freeePkceVerifier: 'verifier',
      };
      await store().saveSession('sess-1', session);

      expect(await store().consumeSession('sess-1')).toEqual(session);
      expect(await store().consumeSession('sess-1')).toBeNull();
    });

    it('reads an auth code repeatedly but consumes it once', async () => {
      const code = {
        userId: 'user',
        clientId: 'client',
        codeChallenge: 'challenge',
        scopes: ['mcp:read'],
        redirectUri: 'https://app.example.com/cb',
      };
      await store().saveAuthCode('code-1', code);

      expect(await store().getAuthCode('code-1')).toEqual(code);
      expect(await store().consumeAuthCode('code-1')).toEqual(code);
      expect(await store().getAuthCode('code-1')).toBeNull();
      expect(await store().consumeAuthCode('code-1')).toBeNull();
    });

    it('saves, rotates and revokes refresh tokens', async () => {
      const data = { userId: 'user', clientId: 'client', scopes: ['mcp:read'] };
      await store().saveRefreshToken('rt-1', data);
      await store().saveRefreshToken('rt-2', data);

      expect(await ctx.redis.ttl(`${ctx.namespace}:oauth:refresh:rt-1`)).toBeGreaterThan(0);
      expect(await store().getRefreshToken('rt-1')).toEqual(data);
      expect(await store().consumeRefreshToken('rt-1')).toEqual(data);
      expect(await store().getRefreshToken('rt-1')).toBeNull();

      await store().revokeRefreshToken('rt-2');
      expect(await store().getRefreshToken('rt-2')).toBeNull();
    });
  });

  describe('RedisClientStore', () => {
    const metadata = {
      redirect_uris: ['https://app.example.com/cb'],
      client_name: 'Example',
      scope: 'mcp:read mcp:write',
      token_endpoint_auth_method: 'client_secret_basic',
    };

    it('registers a client and finds it by id and fingerprint', async () => {
      const store = new RedisClientStore({ redis: ctx.redis, prefix: `${ctx.namespace}:oauth` });
      const client = {
        ...metadata,
        client_id: 'live-client',
        client_id_issued_at: 1700000000,
        client_secret: 'secret',
        client_secret_expires_at: 0,
      } as OAuthClientInformationFull;

      await store.registerClient(client);

      expect(await store.getClient('live-client')).toMatchObject({ client_id: 'live-client' });
      expect(await store.findClientByFingerprint(computeClientFingerprint(client))).toMatchObject({
        client_id: 'live-client',
      });
      expect(await store.getClient('unknown-client')).toBeUndefined();
    });

    it('drops the fingerprint pointer when the secret has expired', async () => {
      const prefix = `${ctx.namespace}:oauth-expired`;
      const store = new RedisClientStore({ redis: ctx.redis, prefix });
      const client = {
        ...metadata,
        client_id: 'expired-client',
        client_id_issued_at: 1700000000,
        client_secret: 'secret',
        client_secret_expires_at: Math.floor(Date.now() / 1000) - 60,
      } as OAuthClientInformationFull;
      const fp = computeClientFingerprint(client);

      await store.registerClient(client);

      expect(await store.findClientByFingerprint(fp)).toBeUndefined();
      expect(await ctx.redis.exists(`${prefix}:client-fp:${fp}`)).toBe(0);
    });

    it('removes corrupt client data', async () => {
      const prefix = `${ctx.namespace}:oauth-corrupt`;
      const store = new RedisClientStore({ redis: ctx.redis, prefix });
      await ctx.redis.set(`${prefix}:client:broken`, 'not-json');

      expect(await store.getClient('broken')).toBeUndefined();
      expect(await ctx.redis.exists(`${prefix}:client:broken`)).toBe(0);
    });
  });

  describe('rate limiting with rate-limit-redis', () => {
    it('throttles repeated use of the same credential on /token', async () => {
      const app = express();
      const logger = {
        info: () => {},
        warn: () => {},
        error: () => {},
        debug: () => {},
      } as unknown as Parameters<typeof setupRateLimiting>[3];
      const clientStore = new RedisClientStore({
        redis: ctx.redis,
        prefix: `${ctx.namespace}:oauth-rl`,
      });
      await setupRateLimiting(app, ctx.redis, clientStore, logger, {
        // 本番と同じ RedisStore を、実行ごとに独立した key prefix で使う
        createStore: await createRedisRateLimitStoreFactory(ctx.redis, `rl-${ctx.namespace}`),
      });
      app.post('/token', (_req, res) => {
        res.status(200).json({ ok: true });
      });

      const api = await requestOnLoopback(app);
      const statuses: number[] = [];
      for (let i = 0; i < 11; i++) {
        const res = await api
          .post('/token')
          .type('form')
          .send({ grant_type: 'refresh_token', refresh_token: 'same-token' });
        statuses.push(res.status);
      }

      // RATE_LIMITS.token.max (10) まで通り、11 回目で 429
      expect(statuses.slice(0, 10)).toEqual(Array(10).fill(200));
      expect(statuses[10]).toBe(429);
      expect(await ctx.redis.keys(`rl-${ctx.namespace}:token:*`)).not.toHaveLength(0);
    });
  });
});
