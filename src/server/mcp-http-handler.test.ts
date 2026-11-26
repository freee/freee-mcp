import type { AddressInfo } from 'node:net';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { type AuthExtra, extractTokenContext } from '../storage/context.js';
import type { TokenStore } from '../storage/token-store.js';
import { realFetch } from '../test-utils/setup.js';

// http-server.ts と同じ配線 (requireBearerAuth が付けた req.auth → toNodeHandler →
// createMcpHandler → ctx.http.authInfo) を実 HTTP で通し、両プロトコル世代で
// ツールハンドラーまで認証情報が届くことを確かめる。

const tokenStore = { name: 'per-request-store' } as unknown as TokenStore;

function createServer(): McpServer {
  const server = new McpServer({ name: 'test', version: '0.0.0' });
  server.registerTool(
    'whoami',
    { description: 'returns the user id resolved from auth', inputSchema: z.object({}) },
    async (_args: unknown, ctx: AuthExtra) => {
      const tokenContext = extractTokenContext(ctx);
      return {
        content: [
          {
            type: 'text' as const,
            text: `${tokenContext.userId}:${tokenContext.tokenStore === tokenStore}`,
          },
        ],
      };
    },
  );
  return server;
}

let baseUrl: URL;
let close: () => Promise<void>;

beforeAll(async () => {
  const app = express();
  // requireBearerAuth の代わりに、検証済みトークン情報を req.auth に載せる
  app.use((req, _res, next) => {
    (req as unknown as { auth: unknown }).auth = {
      token: 't',
      clientId: 'c',
      scopes: [],
      extra: { userId: 'user-1', tokenStore },
    };
    next();
  });
  const handler = toNodeHandler(createMcpHandler(() => createServer()));
  app.all('/mcp', (req, res) => {
    void handler(req, res);
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  baseUrl = new URL(`http://127.0.0.1:${(server.address() as AddressInfo).port}/mcp`);
  close = () => new Promise<void>((resolve) => server.close(() => resolve()));
});

afterAll(async () => {
  await close();
});

describe.each([
  { mode: 'auto' as const, era: 'modern' },
  { mode: 'legacy' as const, era: 'legacy' },
])('MCP HTTP handler ($era era)', ({ mode, era }) => {
  it('negotiates the expected era and forwards req.auth to tool handlers', async () => {
    const client = new Client(
      { name: 'test-client', version: '0.0.0' },
      { versionNegotiation: { mode } },
    );
    await client.connect(new StreamableHTTPClientTransport(baseUrl, { fetch: realFetch }));
    try {
      expect(client.getProtocolEra()).toBe(era);
      const result = await client.callTool({ name: 'whoami', arguments: {} });
      expect(result.content).toEqual([{ type: 'text', text: 'user-1:true' }]);
    } finally {
      await client.close();
    }
  });
});
