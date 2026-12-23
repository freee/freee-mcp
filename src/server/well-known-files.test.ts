import express, { type Express } from 'express';
import { describe, expect, it } from 'vitest';
import { requestOnLoopback } from '../test-utils/loopback.js';
import { createWellKnownFilesHandler } from './well-known-files.js';

const PATH = '/.well-known/example-challenge/token-1';
const BODY = 'example-challenge=token-1';

// Mirrors http-server.ts: the handler sits in front of an auth-protected remainder.
function buildApp(files: Record<string, string>): Express {
  const app = express();
  app.get(/^\/\.well-known\//, createWellKnownFilesHandler(files));
  app.get('/.well-known/oauth-authorization-server', (_req, res) => {
    res.json({ issuer: 'https://mcp.example.com' });
  });
  return app;
}

describe('createWellKnownFilesHandler', () => {
  it('serves the configured text verbatim, without credentials or a redirect', async () => {
    const api = await requestOnLoopback(buildApp({ [PATH]: BODY }));
    const res = await api.get(PATH);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/^text\/plain/);
    expect(res.headers.location).toBeUndefined();
    expect(res.text).toBe(BODY);
  });

  it('answers HEAD with the same status and type', async () => {
    const api = await requestOnLoopback(buildApp({ [PATH]: BODY }));
    const res = await api.head(PATH);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/^text\/plain/);
  });

  it.each([
    ['another token', '/.well-known/example-challenge/token-2'],
    ['the parent path', '/.well-known/example-challenge'],
    ['a longer path', `${PATH}/extra`],
    ['a trailing slash', `${PATH}/`],
    ['another letter case', '/.well-known/example-challenge/TOKEN-1'],
  ])('responds 404 for %s', async (_label, path) => {
    const api = await requestOnLoopback(buildApp({ [PATH]: BODY }));

    expect((await api.get(path)).status).toBe(404);
  });

  it('does not answer other methods', async () => {
    const api = await requestOnLoopback(buildApp({ [PATH]: BODY }));

    expect((await api.post(PATH)).status).toBe(404);
  });

  it('leaves other /.well-known routes alone', async () => {
    const api = await requestOnLoopback(buildApp({ [PATH]: BODY }));
    const res = await api.get('/.well-known/oauth-authorization-server');

    expect(res.body).toEqual({ issuer: 'https://mcp.example.com' });
  });

  it('serves nothing when no file is configured', async () => {
    const api = await requestOnLoopback(buildApp({}));

    expect((await api.get(PATH)).status).toBe(404);
  });
});
