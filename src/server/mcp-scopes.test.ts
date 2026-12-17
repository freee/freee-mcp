import {
  InvalidScopeError,
  InvalidTokenError,
} from '@modelcontextprotocol/sdk/server/auth/errors.js';
import { requireBearerAuth } from '@modelcontextprotocol/sdk/server/auth/middleware/bearerAuth.js';
import express, { type Express } from 'express';
import { describe, expect, it } from 'vitest';
import { requestOnLoopback } from '../test-utils/loopback.js';
import {
  MCP_SCOPES_SUPPORTED,
  parseScopes,
  requireRequestedScopes,
  withScopeChallenge,
} from './mcp-scopes.js';
import { RequestRecorder, withRequestRecorder } from './request-context.js';

describe('parseScopes', () => {
  it('splits a space-delimited string', () => {
    expect(parseScopes('mcp:read mcp:write')).toEqual(['mcp:read', 'mcp:write']);
  });

  it('returns [] for an empty string, an empty entry, or undefined', () => {
    expect(parseScopes('')).toEqual([]);
    expect(parseScopes([''])).toEqual([]);
    expect(parseScopes(undefined)).toEqual([]);
  });
});

describe('requireRequestedScopes', () => {
  it('returns the requested scopes', () => {
    expect(requireRequestedScopes(['mcp:read', 'mcp:write'])).toEqual(['mcp:read', 'mcp:write']);
  });

  it.each([
    ['omitted', undefined],
    ['empty', []],
    ['an empty value (scope=)', ['']],
  ])('throws InvalidScopeError when scope is %s', (_label, scopes) => {
    expect(() => requireRequestedScopes(scopes)).toThrow(InvalidScopeError);
  });

  it('names the scopes to request in the error and records it', () => {
    const recorder = new RequestRecorder({
      request_id: 'test-req',
      source_ip: '127.0.0.1',
      method: 'GET',
      path: '/authorize',
    });

    let thrown: unknown;
    withRequestRecorder(recorder, () => {
      try {
        requireRequestedScopes(undefined);
      } catch (err) {
        thrown = err;
      }
    });

    expect((thrown as Error).message).toContain('scope="mcp:read mcp:write"');
    const { errors } = recorder.buildPayload({
      status: 302,
      duration_ms: 0,
      transport: 'jsonrpc',
      close_reason: 'completed',
    });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ source: 'auth', error_type: 'invalid_scope' });
  });
});

describe('withScopeChallenge', () => {
  function buildApp(verify: (token: string) => Promise<never>): Express {
    const app = express();
    app.post(
      '/mcp',
      withScopeChallenge(
        requireBearerAuth({
          verifier: { verifyAccessToken: verify },
          resourceMetadataUrl: 'https://mcp.example.com/.well-known/oauth-protected-resource/mcp',
        }),
      ),
      (_req, res) => {
        res.json({ ok: true });
      },
    );
    return app;
  }

  const rejectToken = async (): Promise<never> => {
    throw new InvalidTokenError('Token has expired');
  };

  it('adds scope to the 401 challenge for a missing Authorization header', async () => {
    const res = await (await requestOnLoopback(buildApp(rejectToken))).post('/mcp');

    expect(res.status).toBe(401);
    const challenge = String(res.headers['www-authenticate']);
    expect(challenge).toMatch(/^Bearer error="invalid_token"/);
    expect(challenge).toContain('resource_metadata="https://mcp.example.com/');
    expect(challenge).toContain(`scope="${MCP_SCOPES_SUPPORTED.join(' ')}"`);
  });

  it('adds scope to the 401 challenge for a rejected token', async () => {
    const res = await (await requestOnLoopback(buildApp(rejectToken)))
      .post('/mcp')
      .set('Authorization', 'Bearer some-token');

    expect(res.status).toBe(401);
    expect(String(res.headers['www-authenticate'])).toContain('scope="mcp:read mcp:write"');
  });
});
