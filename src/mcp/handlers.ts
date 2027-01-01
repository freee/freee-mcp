import { McpServer, type ServerExtension } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { type Config, loadConfig } from '../config.js';
import { generateClientModeTool } from '../openapi/client-mode.js';
import { getLogger } from '../server/logger.js';
import { addFileUploadTool } from './file-upload-tool.js';
import { STATIC_TOOLS_CAPABILITIES } from './server-capabilities.js';
import { addAuthenticationTools } from './tools.js';

export function createMcpServer(
  config: Config,
  options?: {
    remote?: boolean;
    extensions?: ServerExtension[];
  },
): McpServer {
  const server = new McpServer(
    {
      name: config.server.name,
      version: config.server.version,
    },
    {
      instructions: config.server.instructions,
      capabilities: STATIC_TOOLS_CAPABILITIES,
      extensions: options?.extensions,
    },
  );

  addAuthenticationTools(server, options);
  if (!options?.remote) {
    addFileUploadTool(server);
  }
  generateClientModeTool(server);

  return server;
}

export async function createAndStartServer(): Promise<void> {
  const config = await loadConfig();
  // serveStdio negotiates the protocol era per connection (2025-era initialize
  // or 2026-07-28 server/discover) and pins one instance from the factory.
  // The SDK reports transport failures (e.g. an oversized message that closes
  // the connection) only through onerror, so log them to stderr.
  serveStdio(() => createMcpServer(config), {
    onerror: (err) => getLogger().error({ err }, 'MCP stdio transport error'),
  });
  getLogger().info('Freee MCP Server running on stdio');
}
