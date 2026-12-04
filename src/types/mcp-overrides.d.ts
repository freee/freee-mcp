// Type overrides to prevent OOM during type checking
// The complex type inference between Zod and the MCP SDK causes excessive memory usage
// This file simplifies the McpServer.registerTool method signature to avoid deep type inference

import '@modelcontextprotocol/server';
import type { ToolAnnotations } from '@modelcontextprotocol/server';

declare module '@modelcontextprotocol/server' {
  interface McpServer {
    // Override registerTool method with simplified signature to avoid OOM
    registerTool(
      name: string,
      config: {
        title?: string;
        description?: string;
        // biome-ignore lint/suspicious/noExplicitAny: intentional override to prevent deep type inference OOM
        inputSchema?: any;
        annotations?: ToolAnnotations;
      },
      // biome-ignore lint/suspicious/noExplicitAny: intentional override to prevent deep type inference OOM
      handler: any,
    ): void;
  }
}
