import { errors as joseErrors, jwtVerify, SignJWT } from 'jose';

interface JwtPayload {
  sub: string;
  scope: string;
  client_id: string;
  iss: string;
  iat: number;
  exp: number;
  aud?: string | string[];
}

const ACCESS_TOKEN_TTL = '1h';

/**
 * Scopes granted when an authorization request carries no `scope` parameter.
 * OAuth 2.1 lets clients omit `scope` (e.g. Gemini Enterprise / google-adk),
 * so the server falls back to everything it advertises in `scopes_supported`.
 */
export const DEFAULT_MCP_SCOPES: readonly string[] = ['mcp:read', 'mcp:write'];

/**
 * Splits a space-delimited `scope` claim into scopes, dropping empty entries
 * so that an empty claim yields `[]` instead of `['']`.
 */
export function parseScopeClaim(scope: string): string[] {
  return scope.split(' ').filter((s) => s.length > 0);
}

/**
 * Thrown when a JWT is signed and valid but lacks a claim this server needs.
 * Callers map it to `InvalidTokenError` so the client gets a 401, not a 500.
 */
export class JwtMissingClaimsError extends Error {
  constructor() {
    super('JWT missing required claims: sub, scope, client_id');
    this.name = 'JwtMissingClaimsError';
  }
}
const MIN_SECRET_LENGTH = 32;

function deriveKey(secret: string): Uint8Array {
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`JWT secret must be at least ${MIN_SECRET_LENGTH} characters`);
  }
  return new TextEncoder().encode(secret);
}

export async function signAccessToken(
  payload: { sub: string; scope: string; clientId: string },
  secret: string,
  issuer: string,
  audience: string,
): Promise<string> {
  const key = deriveKey(secret);
  return new SignJWT({ scope: payload.scope, client_id: payload.clientId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.sub)
    .setIssuer(issuer)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime(ACCESS_TOKEN_TTL)
    .sign(key);
}

export async function verifyAccessToken(
  token: string,
  secret: string,
  issuer: string,
  audience: string | undefined,
): Promise<JwtPayload> {
  const key = deriveKey(secret);
  // When `audience` is undefined we are in grace-period mode for RFC 8707:
  // accept legacy tokens that lack `aud` and any current `aud` value.
  const verifyOptions = audience !== undefined ? { issuer, audience } : { issuer };
  const { payload } = await jwtVerify(token, key, verifyOptions);

  const sub = payload.sub;
  const scope = payload.scope as string | undefined;
  const clientId = payload.client_id as string | undefined;

  // `scope` may legitimately be an empty string: tokens issued to clients that
  // omitted `scope` before DEFAULT_MCP_SCOPES existed carry `scope: ""`.
  if (!sub || typeof scope !== 'string' || !clientId) {
    throw new JwtMissingClaimsError();
  }

  // RFC 7519: aud may be a string or array of strings; pass both shapes through.
  const aud =
    typeof payload.aud === 'string' || Array.isArray(payload.aud) ? payload.aud : undefined;

  return {
    sub,
    scope,
    client_id: clientId,
    iss: issuer,
    iat: payload.iat as number,
    exp: payload.exp as number,
    aud,
  };
}

export { joseErrors };
