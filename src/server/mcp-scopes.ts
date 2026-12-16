import { InvalidScopeError } from '@modelcontextprotocol/sdk/server/auth/errors.js';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { makeErrorChain } from './error-serializer.js';
import { getCurrentRecorder } from './request-context.js';

/**
 * Scopes advertised in `scopes_supported` (Protected Resource Metadata and
 * Authorization Server Metadata) by the freee and Sign remote servers.
 */
export const MCP_SCOPES_SUPPORTED: readonly string[] = ['mcp:read', 'mcp:write'];

const SCOPE_PARAM = MCP_SCOPES_SUPPORTED.join(' ');

/**
 * Splits a space-delimited scope string, dropping empty entries so that `''`
 * (or `scope=` with no value, which the SDK passes as `['']`) yields `[]`.
 */
export function parseScopes(scope: string | readonly string[] | undefined): string[] {
  const parts = typeof scope === 'string' ? scope.split(' ') : (scope ?? []);
  return parts.filter((s) => s.length > 0);
}

/**
 * Enforces that an authorization request carries a non-empty `scope`.
 *
 * RFC 6749 §3.3 leaves an omitted `scope` to the authorization server: apply a
 * documented default, or fail with `invalid_scope`. This server fails, so that
 * a token's scope always reflects what the client explicitly asked for. MCP
 * clients are expected to request `scopes_supported` from the Protected
 * Resource Metadata (MCP authorization spec, Scope Selection Strategy).
 *
 * Throwing `InvalidScopeError` from `provider.authorize` makes the SDK redirect
 * back to the client with `error=invalid_scope`. That is a 302, which
 * `captureOAuthErrorResponse` does not see, so the reason is recorded here.
 */
export function requireRequestedScopes(scopes: readonly string[] | undefined): string[] {
  const requested = parseScopes(scopes);
  if (requested.length === 0) {
    const message = `The scope parameter is required. Request scope="${SCOPE_PARAM}".`;
    getCurrentRecorder()?.recordError({
      source: 'auth',
      status_code: 302,
      error_type: 'invalid_scope',
      chain: makeErrorChain('OAuthError:invalid_scope', message),
    });
    throw new InvalidScopeError(message);
  }
  return requested;
}

/**
 * Adds `scope="mcp:read mcp:write"` to the `WWW-Authenticate` challenge that
 * the SDK's `requireBearerAuth` sends with a 401.
 *
 * The MCP authorization spec says servers SHOULD include `scope` in the
 * challenge so clients know what to request; clients use it before falling
 * back to `scopes_supported`. `requireBearerAuth` only emits `scope` for
 * `requiredScopes`, which would also enforce them, so the header is amended
 * here instead without changing what a token is allowed to do.
 */
export function withScopeChallenge(bearerAuth: RequestHandler): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const originalSetHeader = res.setHeader.bind(res);
    res.setHeader = ((name: string, value: number | string | readonly string[]) => {
      if (
        name.toLowerCase() === 'www-authenticate' &&
        typeof value === 'string' &&
        value.startsWith('Bearer ') &&
        !/[\s,]scope="/.test(value)
      ) {
        return originalSetHeader(name, `${value}, scope="${SCOPE_PARAM}"`);
      }
      return originalSetHeader(name, value);
    }) as Response['setHeader'];
    return bearerAuth(req, res, next);
  };
}
