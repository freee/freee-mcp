import { withRedis } from '../server/errors.js';
import { getLogger } from '../server/logger.js';
import type { Redis } from '../storage/redis-client.js';
import { type StoredEvent, storedEventSchema } from './catalog.js';

const KEY_PREFIX = 'freee-mcp:events:';
const RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * 新しいイベントがないときに、カーソルを現在時刻からどれだけ手前まで進めるか。
 * ストリーム ID は Redis の時計で振られる。フェイルオーバーなどで時計が少し戻っても、
 * 進めすぎたカーソルより古い ID のイベントが追記されて読み飛ばされないよう余裕を持たせる。
 */
const CURSOR_LAG_MS = 60_000;

// 通知 ID の確認と追記を 1 つのスクリプトにし、片方だけが成功する状態を作らない
const APPEND_SCRIPT = `
local retention = tonumber(ARGV[2])
if not redis.call('SET', KEYS[1], '1', 'NX', 'PX', retention) then
  return 0
end
local oldest = tonumber(redis.call('TIME')[1]) * 1000 - retention
redis.call('XADD', KEYS[2], 'MINID', '~', string.format('%.0f', oldest), '*', 'event', ARGV[1])
redis.call('PEXPIRE', KEYS[2], retention)
return 1
`;

const CURSOR_PATTERN = /^\d{1,16}-\d{1,20}$/;

export interface EventLogEntry {
  /** このイベントまで読み終えた位置を表すカーソル */
  cursor: string;
  event: StoredEvent;
}

interface EventLogPage {
  entries: EventLogEntry[];
  /** このページを読み終えた後の位置 */
  cursor: string;
  hasMore: boolean;
  /** カーソルが保持期間より古く、読めなかったイベントがあるかもしれない */
  truncated: boolean;
}

export function isValidCursor(cursor: string): boolean {
  return CURSOR_PATTERN.test(cursor);
}

function compareCursors(a: string, b: string): number {
  const [aMs, aSeq] = a.split('-').map(BigInt);
  const [bMs, bSeq] = b.split('-').map(BigInt);
  if (aMs !== bMs) return aMs < bMs ? -1 : 1;
  if (aSeq === bSeq) return 0;
  return aSeq < bSeq ? -1 : 1;
}

function laterCursor(a: string, b: string): string {
  return compareCursors(a, b) >= 0 ? a : b;
}

function parseEntry(cursor: string, fields: string[]): EventLogEntry | null {
  try {
    return { cursor, event: storedEventSchema.parse(JSON.parse(fields[1] ?? '')) };
  } catch {
    getLogger().error({ cursor }, 'Skipped an unreadable entry in the event log');
    return null;
  }
}

/**
 * freee の通知を事業所・イベント種別ごとの Redis Stream に蓄積する。
 * ストリーム ID をそのまま MCP Events のカーソルに使うので、サーバーの再起動や
 * 別の台への接続をまたいで続きから読める。
 */
export class RedisEventLog {
  constructor(private readonly redis: Redis) {}

  /** @returns 追記したら true、同じ通知 ID を受信済みなら false */
  async append(name: string, event: StoredEvent): Promise<boolean> {
    const companyId = event.data.company_id;
    const appended = await withRedis('appendEvent', () =>
      this.redis.eval(
        APPEND_SCRIPT,
        2,
        `${this.companyPrefix(companyId)}seen:${event.eventId}`,
        this.streamKey(companyId, name),
        JSON.stringify(event),
        RETENTION_MS,
      ),
    );
    return appended === 1;
  }

  /** 「今から」を表すカーソル。これまでのイベントは含まない。 */
  async head(companyId: number, name: string): Promise<string> {
    return withRedis('eventLogHead', async () => {
      const now = await this.now();
      const last = await this.redis.xrevrange(
        this.streamKey(companyId, name),
        '+',
        '-',
        'COUNT',
        1,
      );
      const settled = this.settledCursor(now);
      return last[0] ? laterCursor(last[0][0], settled) : settled;
    });
  }

  async read(
    companyId: number,
    name: string,
    cursor: string,
    limit: number,
  ): Promise<EventLogPage> {
    return withRedis('readEvents', async () => {
      const now = await this.now();
      const rows = await this.redis.xrange(
        this.streamKey(companyId, name),
        `(${cursor}`,
        '+',
        'COUNT',
        limit,
      );
      const hasMore = rows.length === limit;
      const lastRead = rows.at(-1)?.[0] ?? cursor;
      return {
        entries: rows
          .map(([id, fields]) => parseEntry(id, fields))
          .filter((entry) => entry !== null),
        cursor: hasMore ? lastRead : laterCursor(lastRead, this.settledCursor(now)),
        hasMore,
        truncated: Number(cursor.split('-')[0]) < now - RETENTION_MS,
      };
    });
  }

  private async now(): Promise<number> {
    const [seconds, micros] = await this.redis.time();
    return Number(seconds) * 1000 + Math.floor(Number(micros) / 1000);
  }

  private settledCursor(now: number): string {
    return `${now - CURSOR_LAG_MS}-0`;
  }

  // 波括弧は Redis Cluster の hash tag。スクリプトが触る 2 つのキーを同じスロットに置く
  private companyPrefix(companyId: number): string {
    return `${KEY_PREFIX}{${companyId}}:`;
  }

  private streamKey(companyId: number, name: string): string {
    return `${this.companyPrefix(companyId)}${name}`;
  }
}
