/**
 * Classification helpers for the `/token` authorization-code redirect_uri
 * check (RFC 6749 §4.1.3).
 *
 * The check runs in shadow mode by default (`MCP_TOKEN_REDIRECT_URI_ENFORCE`
 * unset): every exchange emits one `mcp_token_redirect_uri_check` log line so
 * we can measure how often real clients would be rejected, and in which way,
 * before turning enforcement on. These functions are pure so the categories
 * can be unit-tested without the OAuth provider.
 *
 * Nothing returned here contains the redirect_uri itself or the raw
 * User-Agent: only fixed category labels leave the process.
 */

export const TOKEN_REDIRECT_URI_CHECK_EVENT = 'mcp_token_redirect_uri_check';

/**
 * - `match`: the token request sent redirect_uri and it equals the one stored
 *   with the authorization code.
 * - `mismatch`: the token request sent a different redirect_uri.
 * - `omitted`: the authorization request carried redirect_uri but the token
 *   request left it out.
 * - `omitted_ok`: the token request left it out and that is allowed, either
 *   because the authorization request also omitted it or because the code was
 *   saved before the flag existed.
 */
type RedirectUriCheckResult = 'match' | 'mismatch' | 'omitted' | 'omitted_ok';

type RedirectUriMismatchType =
  | 'trailing_slash'
  | 'port'
  | 'encoding'
  | 'scheme'
  | 'host'
  | 'path'
  | 'other';

interface RedirectUriCheck {
  result: RedirectUriCheckResult;
  /** Present only when `result` is `mismatch`. */
  mismatch_type?: RedirectUriMismatchType;
}

/** True when the check result is one that enforcement would reject. */
export function isRejectedRedirectUriCheck(check: RedirectUriCheck): boolean {
  return check.result === 'mismatch' || check.result === 'omitted';
}

/**
 * Compare the token request's redirect_uri against the value stored with the
 * authorization code.
 *
 * @param stored redirect_uri the SDK resolved at /authorize (always set; the
 *   SDK fills in the single registered URI when the client omitted it)
 * @param sent redirect_uri from the /token request, if any
 * @param inRequest whether the /authorize request itself carried redirect_uri;
 *   `undefined` for codes saved before this flag was recorded
 */
export function classifyRedirectUriCheck(
  stored: string,
  sent: string | undefined,
  inRequest: boolean | undefined,
): RedirectUriCheck {
  if (sent === undefined) {
    return { result: inRequest === true ? 'omitted' : 'omitted_ok' };
  }
  if (sent === stored) {
    return { result: 'match' };
  }
  return { result: 'mismatch', mismatch_type: classifyRedirectUriMismatch(stored, sent) };
}

const LOOPBACK_HOSTS = new Set(['127.0.0.1', '[::1]', 'localhost']);

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function stripTrailingSlash(value: string): string {
  return value.endsWith('/') ? value.slice(0, -1) : value;
}

/**
 * Name the way two differing redirect_uri values differ.
 *
 * The "only this differs" categories are tested on the raw strings first:
 * - `trailing_slash`: equal once one trailing `/` is removed from each side
 * - `encoding`: equal once both sides are percent-decoded
 *
 * Otherwise both are parsed as URLs and the first differing component wins,
 * in the order scheme → host → port → path. Anything left (query, fragment,
 * userinfo, host case, unparsable input) is `other`.
 *
 * A port difference is reported as `port` only when both sides are loopback
 * hosts. RFC 8252 §7.3 lets native apps pick an ephemeral loopback port, so
 * that variation is a candidate for tolerance. On any other host a different
 * port is a different origin (a different listener, possibly a different
 * party), so it is grouped with `host` to keep the `port` bucket limited to
 * the case we might allow.
 */
export function classifyRedirectUriMismatch(stored: string, sent: string): RedirectUriMismatchType {
  if (stripTrailingSlash(stored) === stripTrailingSlash(sent)) {
    return 'trailing_slash';
  }
  if (safeDecode(stored) === safeDecode(sent)) {
    return 'encoding';
  }

  let a: URL;
  let b: URL;
  try {
    a = new URL(stored);
    b = new URL(sent);
  } catch {
    return 'other';
  }

  if (a.protocol !== b.protocol) return 'scheme';
  if (a.hostname !== b.hostname) return 'host';
  if (a.port !== b.port) {
    return LOOPBACK_HOSTS.has(a.hostname) ? 'port' : 'host';
  }
  if (a.pathname !== b.pathname) return 'path';
  return 'other';
}

type ClientFamily =
  | 'claude-code'
  | 'claude-desktop'
  | 'claude-ai'
  | 'codex'
  | 'cursor'
  | 'chatgpt'
  | 'vscode'
  | 'windsurf'
  | 'mcp-inspector'
  | 'unknown'
  | 'other';

/**
 * Patterns are checked in order; the first hit wins. More specific products
 * come before the generic ones they may embed (e.g. Cursor and Windsurf are
 * VS Code forks, Claude Desktop runs on Electron).
 */
const CLIENT_FAMILY_PATTERNS: ReadonlyArray<readonly [ClientFamily, RegExp]> = [
  ['claude-code', /claude[-_ ]?code|claude-cli/],
  ['claude-desktop', /claude[-_ ]?desktop|claude\/[\d.]+.*electron|electron.*\bclaude\//],
  ['claude-ai', /claude[-_ ]?user|claude\.ai|claudebot|anthropic/],
  ['codex', /codex/],
  ['cursor', /cursor/],
  ['windsurf', /windsurf|codeium/],
  ['chatgpt', /chatgpt|openai/],
  ['vscode', /vscode|visual studio code|code\/[\d.]+.*electron/],
  ['mcp-inspector', /mcp-inspector/],
];

/**
 * Round a User-Agent header to a small, fixed set of client families so the
 * log can be grouped without carrying the full UA string. A missing UA is
 * `unknown`; a present but unrecognized one is `other`.
 */
export function classifyClientFamily(userAgent: string | undefined): ClientFamily {
  if (!userAgent) return 'unknown';
  const ua = userAgent.toLowerCase();
  for (const [family, pattern] of CLIENT_FAMILY_PATTERNS) {
    if (pattern.test(ua)) return family;
  }
  return 'other';
}
