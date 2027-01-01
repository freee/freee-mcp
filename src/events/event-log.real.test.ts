import { expect, it } from 'vitest';
import { describeWithRedis, useRealRedis } from '../test-utils/redis.js';
import type { StoredEvent } from './catalog.js';
import { RedisEventLog } from './event-log.js';

const DAY_MS = 24 * 60 * 60 * 1000;

describeWithRedis('RedisEventLog', () => {
  const ctx = useRealRedis();

  // キーの後片付けは namespace で行われるので、イベント名に含める
  function setup(label: string) {
    const name = `${ctx.namespace}-${label}`;
    const companyId = 1001;
    const event = (eventId: string): StoredEvent => ({
      eventId: `${name}-${eventId}`,
      timestamp: '2027-01-01T00:00:00.000Z',
      data: {
        id: 1,
        company_id: companyId,
        status: 'approved',
        applicant_id: 1,
        detail_path: '/api/1/expense_applications/1',
      },
    });
    const log = new RedisEventLog(ctx.redis);
    const read = async (cursor: string, limit = 10) => {
      const page = await log.read(companyId, name, cursor, limit);
      return { ...page, ids: page.entries.map((e) => e.event.eventId.replace(`${name}-`, '')) };
    };
    return { companyId, name, event, log, read, key: `freee-mcp:events:{${companyId}}:${name}` };
  }

  it('returns events appended after the cursor, page by page', async () => {
    const { companyId, name, event, log, read } = setup('pages');
    await log.append(name, event('old'));
    const head = await log.head(companyId, name);
    for (const id of ['a', 'b', 'c']) await log.append(name, event(id));

    const first = await read(head, 2);
    expect(first).toMatchObject({ ids: ['a', 'b'], hasMore: true, truncated: false });
    const second = await read(first.cursor, 2);
    expect(second).toMatchObject({ ids: ['c'], hasMore: false });
    expect((await read(second.cursor)).ids).toEqual([]);
  });

  it('reads the first event of a stream that was empty at subscribe time', async () => {
    const { companyId, name, event, log, read } = setup('empty');
    const head = await log.head(companyId, name);
    await log.append(name, event('a'));
    expect((await read(head)).ids).toEqual(['a']);
  });

  it('keeps a notification only once', async () => {
    const { companyId, name, event, log, read } = setup('duplicate');
    const head = await log.head(companyId, name);
    expect(await log.append(name, event('a'))).toBe(true);
    expect(await log.append(name, event('a'))).toBe(false);
    expect((await read(head)).ids).toEqual(['a']);
  });

  it('advances a quiet cursor, and reports one older than the retention', async () => {
    const { read } = setup('retention');
    const sixDaysAgo = await read(`${Date.now() - 6 * DAY_MS}-0`);
    expect(sixDaysAgo.truncated).toBe(false);
    expect(Number(sixDaysAgo.cursor.split('-')[0])).toBeGreaterThan(Date.now() - 2 * 60_000);

    const eightDaysAgo = await read(`${Date.now() - 8 * DAY_MS}-0`);
    expect(eightDaysAgo.truncated).toBe(true);
    expect((await read(eightDaysAgo.cursor)).truncated).toBe(false);
  });

  it('trims old entries and expires idle streams', async () => {
    const { name, event, log, key } = setup('trim');
    const old = Date.now() - 8 * DAY_MS;
    for (let i = 0; i < 300; i++) await ctx.redis.xadd(key, `${old}-${i}`, 'event', '{}');
    await log.append(name, event('a'));
    expect(await ctx.redis.xlen(key)).toBeLessThan(150);
    expect(await ctx.redis.pttl(key)).toBeGreaterThan(6 * DAY_MS);
  });

  it('skips an unreadable entry', async () => {
    const { companyId, name, event, log, read, key } = setup('broken');
    const head = await log.head(companyId, name);
    await ctx.redis.xadd(key, '*', 'event', 'not json');
    await log.append(name, event('a'));
    expect((await read(head)).ids).toEqual(['a']);
  });
});
