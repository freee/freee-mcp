import { randomUUID } from 'node:crypto';
import { Redis } from 'ioredis';
import { afterAll, beforeAll, describe } from 'vitest';

/**
 * 実 Redis に接続するテスト用のヘルパー。
 *
 * `REDIS_TEST_URL` が設定されているときだけ実行する（例: `redis://localhost:6379`）。
 * ローカルでは `docker compose up -d redis` で起動した Redis に向けて実行できる。
 * CI（`CI=true`）では未設定のまま黙ってスキップされないよう、未設定ならエラーにする。
 *
 * テストごとに一意な namespace を払い出し、後片付けはその namespace を含む key だけを
 * 削除する。開発用 Redis を指していても他のデータを消さないよう、FLUSHDB は使わない。
 */
const REDIS_TEST_URL = process.env.REDIS_TEST_URL;

if (!REDIS_TEST_URL && process.env.CI === 'true') {
  throw new Error('REDIS_TEST_URL must be set in CI to run real Redis tests');
}

export const describeWithRedis = describe.skipIf(!REDIS_TEST_URL);

export interface RealRedisContext {
  /** 実 Redis に接続した ioredis クライアント */
  readonly redis: Redis;
  /** key に含めることで後片付けの対象になる、テストファイル単位で一意な文字列 */
  readonly namespace: string;
}

/**
 * `describeWithRedis` の中で呼び出し、実 Redis クライアントと namespace を用意する。
 * 返り値のプロパティは beforeAll 実行後に参照すること。
 */
export function useRealRedis(): RealRedisContext {
  let redis: Redis | undefined;
  const namespace = `test-${randomUUID()}`;

  beforeAll(async () => {
    redis = new Redis(REDIS_TEST_URL as string, { maxRetriesPerRequest: 1 });
    await redis.ping();
  });

  afterAll(async () => {
    if (!redis) return;
    await deleteKeysMatching(redis, `*${namespace}*`);
    await redis.quit();
  });

  return {
    get redis(): Redis {
      if (!redis) throw new Error('Redis client is not ready; access it inside a test or hook');
      return redis;
    },
    namespace,
  };
}

async function deleteKeysMatching(redis: Redis, pattern: string): Promise<void> {
  let cursor = '0';
  do {
    const [next, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 1000);
    if (keys.length > 0) await redis.del(...keys);
    cursor = next;
  } while (cursor !== '0');
}
