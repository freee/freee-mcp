import type { AddressInfo } from 'node:net';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import type { McpServer } from '@modelcontextprotocol/server';
import express from 'express';
import { describe, expect, it, onTestFinished } from 'vitest';
import type { Config } from '../config.js';
import { createMcpNodeHandler } from '../server/mcp-node-handler.js';
import { createSignMcpServer } from '../sign/handlers.js';
import { realFetch } from '../test-utils/setup.js';
import { createMcpServer } from './handlers.js';

// ツール一覧は実行中に変わらないので、2026-07-28 の subscriptions/listen を開いたままにしない。
// 開いたままだと、リモート版では ingress の route timeout まで接続が残り、
// upstream のタイムアウトとして数えられる。

const config = {
  server: { name: 'freee-mcp-test', version: '0.0.0', instructions: 'test' },
} as Config;

async function serve(factory: () => McpServer): Promise<{
  url: URL;
  listenDurations: number[];
}> {
  const listenDurations: number[] = [];
  const handler = createMcpNodeHandler(factory);
  const app = express();
  app.post('/mcp', (req, res) => {
    const startedAt = Date.now();
    if (req.headers['mcp-method'] === 'subscriptions/listen') {
      res.on('close', () => listenDurations.push(Date.now() - startedAt));
    }
    void handler(req, res);
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  onTestFinished(() => new Promise<void>((resolve) => server.close(() => resolve())));
  return {
    url: new URL(`http://127.0.0.1:${(server.address() as AddressInfo).port}/mcp`),
    listenDurations,
  };
}

describe('subscriptions/listen on the remote servers', () => {
  it.each([
    { name: 'freee-mcp', create: () => createMcpServer(config, { remote: true }) },
    { name: 'freee-sign-mcp', create: () => createSignMcpServer({ remote: true }) },
  ])('advertises static tools and completes a tool list listen at once: $name', async ({
    create,
  }) => {
    const { url, listenDurations } = await serve(create);
    const client = new Client(
      { name: 'listen-test', version: '0.0.0' },
      { versionNegotiation: { mode: 'auto' } },
    );
    await client.connect(new StreamableHTTPClientTransport(url, { fetch: realFetch }));
    onTestFinished(() => client.close());

    expect(client.getProtocolEra()).toBe('modern');
    expect(client.getServerCapabilities()?.tools).toEqual({ listChanged: false });

    await client.listen({ toolsListChanged: true });
    await expect.poll(() => listenDurations.length, { timeout: 2000 }).toBe(1);
    expect(listenDurations[0]).toBeLessThan(1000);
  });
});
