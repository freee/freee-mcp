import type { OutgoingHttpHeaders, ServerResponse } from 'node:http';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler, type McpServer } from '@modelcontextprotocol/server';
import type { Request, Response } from 'express';
import { makeErrorChain } from './error-serializer.js';
import { holdMcpHandlerError, recordMcpHandlerErrorsOnResponseEnd } from './mcp-handler-errors.js';
import { getCurrentRecorder } from './request-context.js';

function contentTypeOf(args: unknown[]): string | undefined {
  const headers = args.find(
    (arg): arg is OutgoingHttpHeaders =>
      typeof arg === 'object' && arg !== null && !Array.isArray(arg),
  );
  if (!headers) return undefined;
  const entry = Object.entries(headers).find(([name]) => name.toLowerCase() === 'content-type');
  return entry ? String(entry[1]) : undefined;
}

/**
 * toNodeHandler calls `writeHead` as soon as the SDK returns its Response, but
 * Node holds the headers until the first body write. For an SSE response the
 * first write is the tool result (or the first keep-alive, 15 s later), so a
 * slow tool call would send nothing at all until then and could be cut by a
 * proxy's response-header timeout. Send the headers right away for SSE, as the
 * v1 transport did.
 */
function flushEventStreamHeaders(res: ServerResponse): void {
  const writeHead = res.writeHead;
  res.writeHead = function (this: ServerResponse, ...args: unknown[]) {
    const result = (writeHead as (...a: unknown[]) => ServerResponse).apply(this, args);
    if (contentTypeOf(args)?.startsWith('text/event-stream')) {
      this.flushHeaders();
    }
    return result;
  } as typeof res.writeHead;
}

/**
 * Builds the `/mcp` request handler shared by the freee and Sign remote servers.
 *
 * createMcpHandler serves both protocol eras from one factory: 2026-07-28
 * requests (server/discover + per-request envelope) and 2025-era requests via
 * its built-in stateless fallback. Each request gets a fresh McpServer, so the
 * remote server stays stateless either way. toNodeHandler forwards `req.auth`
 * (set by requireBearerAuth) as the handler's authInfo, which tool handlers
 * read from `ctx.http.authInfo`.
 *
 * `responseMode: 'sse'` makes 2026-07-28 responses stream like the 2025-era
 * ones, so the headers go out before a slow tool finishes (see
 * flushEventStreamHeaders).
 *
 * The SDK answers its own failures and rejections and reports them to onerror
 * (the handler-level one, or the server's for the 2025-era transport); they are
 * recorded in the canonical log line with the status actually sent (see
 * mcp-handler-errors.ts).
 */
export function createMcpNodeHandler(
  factory: () => McpServer,
): (req: Request, res: Response) => Promise<void> {
  const handler = toNodeHandler(
    createMcpHandler(
      () => {
        const server = factory();
        server.server.onerror = holdMcpHandlerError;
        return server;
      },
      { onerror: holdMcpHandlerError, responseMode: 'sse' },
    ),
    { onerror: holdMcpHandlerError },
  );
  return async (req, res) => {
    recordMcpHandlerErrorsOnResponseEnd(res);
    flushEventStreamHeaders(res);
    await handler(req, res);
  };
}

/**
 * `GET` / `DELETE /mcp` handler. The server is stateless: it opens no
 * standalone SSE stream and issues no session to delete, so both are answered
 * with 405 (as the SDK would) but recorded explicitly, instead of leaving an
 * unexplained 405 in the canonical log line for every 2025-era client that
 * probes `GET /mcp` after `initialize`.
 */
export function rejectNonPostMcpRequest(req: Request, res: Response): void {
  getCurrentRecorder()?.recordError({
    source: 'mcp_handler',
    status_code: 405,
    error_type: 'method_not_allowed',
    chain: makeErrorChain('MethodNotAllowed', `${req.method} /mcp is not supported (POST only)`),
  });
  res
    .status(405)
    .set('Allow', 'POST')
    .json({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed.' }, id: null });
}
