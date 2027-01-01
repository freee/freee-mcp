import {
  type CheckContext,
  EventsError,
  EventsExtension,
  type EventsOptions,
} from '@modelcontextprotocol/server/ext/events';
import { getLogger } from '../server/logger.js';
import type { EventAuthorizer } from './authorize.js';
import { FREEE_EVENT_TYPES, type FreeeEventArguments, matchesArguments } from './catalog.js';
import { type EventLogEntry, isValidCursor, type RedisEventLog } from './event-log.js';

// 1 件ごとに freee API で権限を確かめるので、1 回に読む件数を抑える
const MAX_PAGE_SIZE = 20;

interface FreeeEventsDeps {
  eventLog: Pick<RedisEventLog, 'head' | 'read'>;
  authorizer: EventAuthorizer;
  /** テスト用。push が蓄積を読みに行く間隔 */
  checkIntervalMs?: number;
}

function requirePrincipal(ctx: { principal: string | null }): string {
  if (!ctx.principal) throw new EventsError('forbidden', '認証が必要です。');
  return ctx.principal;
}

/**
 * 蓄積した freee の通知を MCP Events で配信する拡張。
 * 購読の状態を持つので、リクエストごとに作らずプロセスで 1 つを共有する。
 */
export function createFreeeEventsExtension(deps: FreeeEventsDeps): EventsExtension {
  const { eventLog, authorizer, checkIntervalMs } = deps;

  const options: EventsOptions = {
    getPrincipal: (ctx) => {
      const userId = ctx.http?.authInfo?.extra?.userId;
      return typeof userId === 'string' ? userId : null;
    },
    onerror: (err) => getLogger().warn({ err }, 'MCP Events error'),
  };
  if (checkIntervalMs !== undefined) options.checkIntervalMs = checkIntervalMs;
  const extension = new EventsExtension(options);

  async function check(
    name: string,
    ctx: CheckContext,
    args: FreeeEventArguments,
    cursor: string | null,
  ) {
    const userId = requirePrincipal(ctx);
    if (cursor === null) {
      return { events: [], cursor: await eventLog.head(args.company_id, name) };
    }
    if (!isValidCursor(cursor)) {
      throw new EventsError('invalidParams', 'cursor の形式が不正です。');
    }

    const limit = Math.min(ctx.maxEvents ?? MAX_PAGE_SIZE, MAX_PAGE_SIZE);
    const page = await eventLog.read(args.company_id, name, cursor, limit);
    const events: EventLogEntry['event'][] = [];
    let position = cursor;
    for (const entry of page.entries) {
      try {
        if (
          matchesArguments(entry.event.data, args) &&
          (await authorizer.canView(userId, entry.event.data, ctx.signal))
        ) {
          events.push(entry.event);
        }
      } catch (err) {
        // 確かめ終えた分だけを返し、失敗したイベントは次の check で読み直す
        if (position === cursor || err instanceof EventsError) throw err;
        getLogger().warn({ err }, 'Event permission check failed; will retry');
        return { events, cursor: position, truncated: page.truncated };
      }
      position = entry.cursor;
    }
    return { events, cursor: page.cursor, hasMore: page.hasMore, truncated: page.truncated };
  }

  for (const { name, description, inputSchema, payloadSchema } of FREEE_EVENT_TYPES) {
    extension.registerEvent(name, {
      description,
      inputSchema,
      payloadSchema,
      onSubscribe: (ctx, args) =>
        authorizer.assertCompanyMember(requirePrincipal(ctx), args.company_id),
      check: (ctx, args, cursor) => check(name, ctx, args, cursor),
    });
  }
  return extension;
}
