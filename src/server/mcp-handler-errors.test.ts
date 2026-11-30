import { toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import express from 'express';
import { describe, expect, it } from 'vitest';
import { requestOnLoopback } from '../test-utils/loopback.js';
import { holdMcpHandlerError, recordMcpHandlerErrorsOnResponseEnd } from './mcp-handler-errors.js';
import {
  type CanonicalLogPayload,
  RequestRecorder,
  withRequestRecorder,
} from './request-context.js';

// http-server.ts と同じ配線で、SDK が onerror に渡したエラーが実際の応答ステータスで
// canonical log line に載ることを確かめる。tracing middleware と同じく、ハンドラーより
// 前に登録した 'finish' リスナーで payload を取り出す。
async function serve(factory: () => McpServer): Promise<{
  api: Awaited<ReturnType<typeof requestOnLoopback>>;
  payloads: CanonicalLogPayload['errors'][];
}> {
  const payloads: CanonicalLogPayload['errors'][] = [];
  const handler = toNodeHandler(createMcpHandler(factory, { onerror: holdMcpHandlerError }), {
    onerror: holdMcpHandlerError,
  });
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
      payloads.push([...errors]);
    });
    withRequestRecorder(recorder, next);
  });
  app.post('/mcp', (req, res) => {
    recordMcpHandlerErrorsOnResponseEnd(res);
    void handler(req, res);
  });
  return { api: await requestOnLoopback(app), payloads };
}

const initialize = {
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 't', version: '0' },
  },
};

describe('MCP handler error recording', () => {
  it('records an ordinary rejection with the status actually sent, not as 500', async () => {
    const { api, payloads } = await serve(() => new McpServer({ name: 't', version: '0' }));

    const res = await api
      .post('/mcp')
      .set('Content-Type', 'text/plain')
      .set('Accept', 'application/json, text/event-stream')
      .send(JSON.stringify(initialize));

    expect(res.status).toBe(415);
    expect(payloads).toHaveLength(1);
    expect(payloads[0]).toEqual([
      expect.objectContaining({
        source: 'mcp_handler',
        status_code: 415,
        error_type: 'mcp_request_rejected',
      }),
    ]);
  });

  it('keeps internal failures as 500 unhandled_exception', async () => {
    const { api, payloads } = await serve(() => {
      throw new Error('factory failed');
    });

    const res = await api
      .post('/mcp')
      .set('Content-Type', 'application/json')
      .set('Accept', 'application/json, text/event-stream')
      .send(initialize);

    expect(res.status).toBe(500);
    expect(payloads).toHaveLength(1);
    expect(payloads[0]).toContainEqual(
      expect.objectContaining({
        source: 'mcp_handler',
        status_code: 500,
        error_type: 'unhandled_exception',
      }),
    );
  });

  it('records nothing for a successful request', async () => {
    const { api, payloads } = await serve(() => new McpServer({ name: 't', version: '0' }));

    const res = await api
      .post('/mcp')
      .set('Content-Type', 'application/json')
      .set('Accept', 'application/json, text/event-stream')
      .send(initialize);

    expect(res.status).toBe(200);
    expect(payloads).toEqual([[]]);
  });
});
