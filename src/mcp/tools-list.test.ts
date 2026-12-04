import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport, type McpServer } from '@modelcontextprotocol/server';
import { describe, expect, it } from 'vitest';
import type { Config } from '../config.js';
import { createSignMcpServer } from '../sign/handlers.js';
import { createMcpServer } from './handlers.js';

// 実際に配信するサーバーに tools/list を呼び、全ツールの inputSchema を JSON Schema に
// 変換できることを確かめる。アプリと SDK で zod の実体が分かれると、ここで落ちる。

const config = {
  server: { name: 'freee-mcp-test', version: '0.0.0', instructions: 'test' },
} as Config;

async function listTools(server: McpServer): ReturnType<Client['listTools']> {
  const [serverTransport, clientTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'tools-list-test', version: '0.0.0' });
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  try {
    return await client.listTools();
  } finally {
    await client.close();
  }
}

describe('tools/list on the shipped servers', () => {
  it.each([
    { name: 'freee-mcp (stdio)', create: () => createMcpServer(config) },
    { name: 'freee-mcp (remote)', create: () => createMcpServer(config, { remote: true }) },
    { name: 'freee-sign-mcp (stdio)', create: () => createSignMcpServer() },
    { name: 'freee-sign-mcp (remote)', create: () => createSignMcpServer({ remote: true }) },
  ])('lists every tool with an object inputSchema: $name', async ({ create }) => {
    const { tools } = await listTools(create());

    expect(tools.length).toBeGreaterThan(0);
    for (const tool of tools) {
      expect(tool.inputSchema, tool.name).toMatchObject({ type: 'object' });
    }
  });
});
