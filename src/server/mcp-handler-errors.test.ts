import type { Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { holdMcpHandlerError, recordMcpHandlerErrorsOnResponseEnd } from './mcp-handler-errors.js';
import { RequestRecorder, withRequestRecorder } from './request-context.js';

const warn = vi.fn();
vi.mock('./logger.js', () => ({ getLogger: () => ({ warn }) }));

const http = {
  status: 200,
  duration_ms: 1,
  transport: 'jsonrpc',
  close_reason: 'completed',
} as const;

function newRecorder(): RequestRecorder {
  return new RequestRecorder({
    request_id: 'r1',
    source_ip: '127.0.0.1',
    method: 'POST',
    path: '/mcp',
  });
}

describe('holdMcpHandlerError', () => {
  it('holds the error until the response ends, without logging it', () => {
    warn.mockClear();
    const recorder = newRecorder();
    const listeners: Record<string, () => void> = {};
    const res = {
      statusCode: 500,
      prependOnceListener: (event: string, fn: () => void) => {
        listeners[event] = fn;
      },
    } as unknown as Response;

    withRequestRecorder(recorder, () => {
      recordMcpHandlerErrorsOnResponseEnd(res);
      holdMcpHandlerError(new Error('early'));
    });
    expect(warn).not.toHaveBeenCalled();

    listeners.finish();
    expect(recorder.buildPayload(http).errors).toHaveLength(1);
  });

  it('logs an error that arrives after the canonical log line was flushed', async () => {
    warn.mockClear();
    const recorder = newRecorder();
    const err = new Error('late');

    await withRequestRecorder(recorder, async () => {
      recorder.flushOnce();
      await new Promise<void>((resolve) =>
        setImmediate(() => {
          holdMcpHandlerError(err);
          resolve();
        }),
      );
    });

    expect(warn).toHaveBeenCalledWith({ err }, expect.any(String));
    expect(recorder.buildPayload(http).errors).toHaveLength(0);
  });
});
