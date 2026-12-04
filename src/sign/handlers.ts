import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { PACKAGE_VERSION } from '../constants.js';
import { STATIC_TOOLS_CAPABILITIES } from '../mcp/server-capabilities.js';
import { SIGN_SERVER_INSTRUCTIONS } from './config.js';
import { addSignFileUploadTool } from './file-upload-tool.js';
import { addSignApiTools, addSignAuthenticationTools } from './tools.js';

export function createSignMcpServer(options?: { remote?: boolean }): McpServer {
  const server = new McpServer(
    {
      name: 'freee-sign',
      version: PACKAGE_VERSION,
    },
    {
      instructions: SIGN_SERVER_INSTRUCTIONS,
      capabilities: STATIC_TOOLS_CAPABILITIES,
    },
  );

  addSignAuthenticationTools(server, options);
  // Remote モードではサーバー上にクライアントのローカルファイルが存在しないため stdio 限定。
  // options を渡してツール側でも remote 時は認証コンテキスト欠落で明示 throw する二段構え
  if (!options?.remote) {
    addSignFileUploadTool(server, options);
  }
  addSignApiTools(server, options);

  return server;
}

export async function createAndStartSignServer(): Promise<void> {
  // serveStdio negotiates the protocol era per connection (2025-era initialize
  // or 2026-07-28 server/discover) and pins one instance from the factory.
  // The SDK reports transport failures (e.g. an oversized message that closes
  // the connection) only through onerror, so log them to stderr.
  serveStdio(() => createSignMcpServer(), {
    onerror: (err) => console.error('MCP stdio transport error:', err),
  });
  console.error('Freee Sign MCP Server running on stdio');
}
