import http from 'node:http';
import { McpServer } from '@modelcontextprotocol/server';
import express from 'express';
import { describe, expect, it, onTestFinished } from 'vitest';
import { z } from 'zod';
import { listenOnLoopback } from '../test-utils/loopback.js';
import { createMcpNodeHandler, rejectNonPostMcpRequest } from './mcp-node-handler.js';
import {
  type CanonicalLogPayload,
  RequestRecorder,
  withRequestRecorder,
} from './request-context.js';

// http-server.ts / sign-http-server.ts と同じ createMcpNodeHandler を実 HTTP で通す。
// canonical log line の記録は、tracing middleware と同じくハンドラーより前に登録した
// 'finish' リスナーで取り出して確かめる。

type RecordedErrors = CanonicalLogPayload['errors'];

async function serve(factory: () => McpServer): Promise<{
  baseUrl: string;
  recorded: RecordedErrors[];
}> {
  const recorded: RecordedErrors[] = [];
  const mcpHandler = createMcpNodeHandler(factory);
  const app = express();
  app.use((req, res, next) => {
    const recorder = new RequestRecorder({
      request_id: 'r',
      source_ip: '127.0.0.1',
      method: req.method,
      path: req.path,
    });
    res.on('finish', () => {
      // errors は recorder 内の配列そのものなので、この時点の内容をコピーして残す
      const { errors } = recorder.buildPayload({
        status: res.statusCode,
        duration_ms: 0,
        transport: 'jsonrpc',
        close_reason: 'completed',
      });
      recorded.push([...errors]);
    });
    withRequestRecorder(recorder, next);
  });
  app.post('/mcp', (req, res) => {
    void mcpHandler(req, res);
  });
  app.get('/mcp', rejectNonPostMcpRequest);
  app.delete('/mcp', rejectNonPostMcpRequest);
  const server = await listenOnLoopback(app);
  onTestFinished(server.close);
  return { baseUrl: server.baseUrl, recorded };
}

interface PostResult {
  status: number;
  contentType: string | undefined;
  body: string;
}

function post(
  baseUrl: string,
  body: string,
  headers: Record<string, string>,
  onHeaders?: () => void,
): Promise<PostResult> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      `${baseUrl}/mcp`,
      { method: 'POST', headers: { accept: 'application/json, text/event-stream', ...headers } },
      (res) => {
        onHeaders?.();
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () =>
          resolve({
            status: res.statusCode ?? 0,
            contentType: res.headers['content-type'],
            body: data,
          }),
        );
      },
    );
    req.on('error', reject);
    req.end(body);
  });
}

const json = { 'content-type': 'application/json' };

const initialize = JSON.stringify({
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 't', version: '0' },
  },
});

function emptyServer(): McpServer {
  return new McpServer({ name: 't', version: '0' });
}

describe('createMcpNodeHandler: error recording', () => {
  it('records an ordinary rejection with the status actually sent, not as 500', async () => {
    const { baseUrl, recorded } = await serve(emptyServer);

    const res = await post(baseUrl, initialize, { 'content-type': 'text/plain' });

    expect(res.status).toBe(415);
    expect(recorded).toEqual([
      [
        expect.objectContaining({
          source: 'mcp_handler',
          status_code: 415,
          error_type: 'mcp_request_rejected',
        }),
      ],
    ]);
  });

  it('records a 2025-era rejection reported through the server onerror', async () => {
    const { baseUrl, recorded } = await serve(emptyServer);

    const res = await post(baseUrl, '{not json', json);

    expect(res.status).toBe(400);
    expect(recorded).toEqual([
      [
        expect.objectContaining({
          source: 'mcp_handler',
          status_code: 400,
          error_type: 'mcp_request_rejected',
        }),
      ],
    ]);
  });

  it('keeps internal failures as 500 unhandled_exception', async () => {
    const { baseUrl, recorded } = await serve(() => {
      throw new Error('factory failed');
    });

    const res = await post(baseUrl, initialize, json);

    expect(res.status).toBe(500);
    expect(recorded).toHaveLength(1);
    expect(recorded[0]).toContainEqual(
      expect.objectContaining({
        source: 'mcp_handler',
        status_code: 500,
        error_type: 'unhandled_exception',
      }),
    );
  });

  it('records nothing for a successful request', async () => {
    const { baseUrl, recorded } = await serve(emptyServer);

    const res = await post(baseUrl, initialize, json);

    expect(res.status).toBe(200);
    expect(recorded).toEqual([[]]);
  });
});

describe('createMcpNodeHandler: slow tool calls', () => {
  const modernMeta = {
    'io.modelcontextprotocol/protocolVersion': '2026-07-28',
    'io.modelcontextprotocol/clientInfo': { name: 't', version: '0' },
    'io.modelcontextprotocol/clientCapabilities': {},
  };

  it.each([
    {
      era: '2025-era',
      body: {
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'slow', arguments: {} },
      },
      headers: { 'mcp-protocol-version': '2025-06-18' },
    },
    {
      era: '2026-07-28',
      body: {
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'slow', arguments: {}, _meta: modernMeta },
      },
      headers: {
        'mcp-protocol-version': '2026-07-28',
        'mcp-method': 'tools/call',
        'mcp-name': 'slow',
      },
    },
  ])('sends the SSE headers before the tool finishes ($era)', async ({ body, headers }) => {
    // ツールはヘッダーが届くまで終わらない。ヘッダーが結果と一緒にしか送られないなら、
    // このテストはタイムアウトする。
    let headersArrived!: () => void;
    const arrived = new Promise<void>((resolve) => {
      headersArrived = resolve;
    });
    const { baseUrl } = await serve(() => {
      const server = new McpServer({ name: 't', version: '0' });
      server.registerTool('slow', { inputSchema: z.object({}) }, async () => {
        await arrived;
        return { content: [{ type: 'text' as const, text: 'done' }] };
      });
      return server;
    });

    const res = await post(baseUrl, JSON.stringify(body), { ...json, ...headers }, headersArrived);

    expect(res.status).toBe(200);
    expect(res.contentType).toMatch(/^text\/event-stream/);
    expect(res.body).toContain('done');
  });
});

describe('rejectNonPostMcpRequest', () => {
  it.each([
    'GET',
    'DELETE',
  ])('answers %s /mcp with 405 Allow: POST and records it', async (method) => {
    const { baseUrl, recorded } = await serve(emptyServer);

    const res = await fetchRaw(`${baseUrl}/mcp`, method);

    expect(res.status).toBe(405);
    expect(res.allow).toBe('POST');
    expect(recorded).toEqual([
      [
        expect.objectContaining({
          source: 'mcp_handler',
          status_code: 405,
          error_type: 'method_not_allowed',
        }),
      ],
    ]);
  });
});

function fetchRaw(url: string, method: string): Promise<{ status: number; allow?: string }> {
  return new Promise((resolve, reject) => {
    http
      .request(url, { method }, (res) => {
        res.resume();
        res.on('end', () =>
          resolve({ status: res.statusCode ?? 0, allow: res.headers.allow as string | undefined }),
        );
      })
      .on('error', reject)
      .end();
  });
}
