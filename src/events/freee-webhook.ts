import { createHash, timingSafeEqual } from 'node:crypto';
import express, {
  type ErrorRequestHandler,
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response,
} from 'express';
import { makeErrorChain } from '../server/error-serializer.js';
import { getCurrentRecorder } from '../server/request-context.js';
import { parseFreeeNotification } from './catalog.js';
import type { RedisEventLog } from './event-log.js';

export const FREEE_WEBHOOK_PATH = '/webhooks/freee';

const BODY_LIMIT = '64kb';

interface FreeeWebhookDeps {
  /** freee アプリの Webhook 設定に表示される「検証用トークン」 */
  verificationToken: string;
  eventLog: Pick<RedisEventLog, 'append'>;
}

function reject(res: Response, status: number, errorType: string, message: string): void {
  getCurrentRecorder()?.recordError({
    source: 'middleware',
    status_code: status,
    error_type: errorType,
    chain: makeErrorChain('FreeeWebhookError', message),
  });
  res.status(status).json({ error: errorType });
}

function isSameToken(actual: string, expected: string): boolean {
  const digest = (value: string): Buffer => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(actual), digest(expected));
}

/**
 * freee Webhook の受信口。通知を蓄積できた時点で 200 を返し、配信は待たない。
 * 本文を読む前にトークンを照合する。
 */
export function createFreeeWebhookHandlers(
  deps: FreeeWebhookDeps,
): (RequestHandler | ErrorRequestHandler)[] {
  const verifyToken: RequestHandler = (req, res, next) => {
    if (!isSameToken(req.get('x-freee-token') ?? '', deps.verificationToken)) {
      reject(res, 401, 'invalid_webhook_token', 'x-freee-token does not match');
      return;
    }
    next();
  };

  const receive: RequestHandler = async (req, res) => {
    const parsed = parseFreeeNotification(req.body);
    if (parsed.kind === 'invalid') {
      reject(res, 400, 'invalid_webhook_payload', 'Unexpected notification format');
      return;
    }
    if (parsed.kind === 'ignored') {
      res.status(200).json({ status: 'ignored' });
      return;
    }

    getCurrentRecorder()?.updateContext({ company_id: String(parsed.event.data.company_id) });
    // Redis に書けないときは RedisUnavailableError が共通のエラーハンドラーに届き、503 になる
    const appended = await deps.eventLog.append(parsed.name, parsed.event);
    res.status(200).json({ status: appended ? 'accepted' : 'duplicate' });
  };

  const rejectUnreadableBody: ErrorRequestHandler = (
    err: unknown,
    _req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    const status = (err as { status?: unknown } | null)?.status;
    if (typeof status !== 'number' || status < 400 || status >= 500) {
      next(err);
      return;
    }
    reject(res, status, 'invalid_webhook_payload', 'Unreadable request body');
  };

  return [verifyToken, express.json({ limit: BODY_LIMIT }), receive, rejectUnreadableBody];
}
