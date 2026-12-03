import type { Response } from 'express';
import { serializeErrorChain } from './error-serializer.js';
import { getLogger } from './logger.js';
import { getCurrentRecorder, type RequestRecorder } from './request-context.js';

// The SDK's MCP HTTP handler reports to onerror both internal failures
// (answered with 500) and ordinary rejections of a bad request (e.g. 415 for a
// wrong Content-Type). The error alone does not say which, so hold the errors
// per request and record them once the response status is final.
const pendingErrors = new WeakMap<RequestRecorder, Error[]>();

/** `onerror` for `createMcpHandler` / `toNodeHandler`. Holds the error until the response status is known. */
export function holdMcpHandlerError(err: Error): void {
  const recorder = getCurrentRecorder();
  if (!recorder || recorder.isFlushed()) {
    // Outside a request, or after the canonical log line was flushed (timers
    // keep the request's async context): nothing left to attach it to, so log
    // it on its own instead of dropping it.
    getLogger().warn({ err }, 'MCP handler error outside a request');
    return;
  }
  const errors = pendingErrors.get(recorder);
  if (errors) {
    errors.push(err);
  } else {
    pendingErrors.set(recorder, [err]);
  }
}

function mcpHandlerErrorType(status: number): string {
  if (status >= 500) return 'unhandled_exception';
  if (status >= 400) return 'mcp_request_rejected';
  return 'mcp_handler_error';
}

/**
 * Call before handing `res` to the MCP handler. Records the held errors with
 * the final response status. The listeners are prepended so they run before
 * the tracing middleware flushes the canonical log line on the same events.
 */
export function recordMcpHandlerErrorsOnResponseEnd(res: Response): void {
  const recorder = getCurrentRecorder();
  if (!recorder) return;
  const record = (): void => {
    const errors = pendingErrors.get(recorder);
    if (!errors) return;
    pendingErrors.delete(recorder);
    const status = res.statusCode;
    for (const err of errors) {
      recorder.recordError({
        source: 'mcp_handler',
        status_code: status,
        error_type: mcpHandlerErrorType(status),
        chain: serializeErrorChain(err),
      });
    }
  };
  res.prependOnceListener('finish', record);
  res.prependOnceListener('close', record);
}
