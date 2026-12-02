import type { ServerCapabilities } from '@modelcontextprotocol/server';

/**
 * Capabilities shared by the freee and Sign servers.
 *
 * The tool list is fixed when the server is built and never changes at
 * runtime, and nothing sends `notifications/tools/list_changed`. McpServer
 * advertises `tools.listChanged: true` unless told otherwise, so a 2026-07-28
 * client that opens `subscriptions/listen` for tool list changes would get a
 * stream that is kept open with keep-alives but never carries a notification.
 * On the remote server such a stream is held until the route timeout of the
 * ingress cuts it, which shows up as an upstream request timeout. Advertising
 * `listChanged: false` lets the SDK acknowledge the listen request with an
 * empty set and complete it right away.
 */
export const STATIC_TOOLS_CAPABILITIES = {
  tools: { listChanged: false },
} as const satisfies ServerCapabilities;
