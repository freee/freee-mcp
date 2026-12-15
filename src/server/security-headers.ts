import type { HelmetOptions } from 'helmet';

/**
 * helmet options for the remote (HTTP) server.
 *
 * Cross-Origin-Opener-Policy is disabled. helmet sends `same-origin` by default,
 * and browsers apply it to redirect responses too. Some MCP clients run the
 * OAuth flow in a popup and pass the authorization code back to the opener
 * through `window.opener` (e.g. Gemini Enterprise). The popup goes through
 * /authorize and the freee OAuth callback, both 302 responses from this server,
 * so `same-origin` moves the popup to a new browsing context group and the
 * client page loses `window.opener` for good.
 *
 * This server returns only JSON, redirects and plain-text errors, and has no
 * HTML page that COOP would protect.
 */
export const HELMET_OPTIONS: HelmetOptions = {
  hsts: { maxAge: 31536000, preload: true },
  contentSecurityPolicy: { directives: { defaultSrc: ["'none'"] } },
  frameguard: { action: 'deny' },
  crossOriginOpenerPolicy: false,
};
