import { describe, expect, it } from 'vitest';
import {
  classifyClientFamily,
  classifyRedirectUriCheck,
  classifyRedirectUriMismatch,
  isRejectedRedirectUriCheck,
} from './token-redirect-uri-check.js';

describe('classifyRedirectUriCheck', () => {
  const STORED = 'https://claude.ai/api/mcp/auth_callback';

  it.each([
    ['match', STORED, true, { result: 'match' }],
    ['match on a flag-less code', STORED, undefined, { result: 'match' }],
    ['omitted after sending it at /authorize', undefined, true, { result: 'omitted' }],
    ['omitted on both sides', undefined, false, { result: 'omitted_ok' }],
    ['omitted on a flag-less code', undefined, undefined, { result: 'omitted_ok' }],
    [
      'mismatch',
      'https://claude.ai/api/mcp/other',
      true,
      { result: 'mismatch', mismatch_type: 'path' },
    ],
    [
      'mismatch after omitting it at /authorize',
      `${STORED}/`,
      false,
      { result: 'mismatch', mismatch_type: 'trailing_slash' },
    ],
  ] as const)('%s', (_name, sent, inRequest, expected) => {
    expect(classifyRedirectUriCheck(STORED, sent, inRequest)).toEqual(expected);
  });

  it('marks only mismatch and omitted as rejected', () => {
    expect(isRejectedRedirectUriCheck({ result: 'mismatch', mismatch_type: 'host' })).toBe(true);
    expect(isRejectedRedirectUriCheck({ result: 'omitted' })).toBe(true);
    expect(isRejectedRedirectUriCheck({ result: 'match' })).toBe(false);
    expect(isRejectedRedirectUriCheck({ result: 'omitted_ok' })).toBe(false);
  });
});

describe('classifyRedirectUriMismatch', () => {
  it.each([
    [
      'trailing slash added',
      'https://a.example.com/cb',
      'https://a.example.com/cb/',
      'trailing_slash',
    ],
    ['trailing slash removed', 'https://a.example.com/', 'https://a.example.com', 'trailing_slash'],
    [
      'percent-encoding only',
      'http://127.0.0.1:3334/oauth/callback',
      'http://127.0.0.1:3334/oauth%2Fcallback',
      'encoding',
    ],
    ['loopback port (IPv4)', 'http://127.0.0.1:3334/cb', 'http://127.0.0.1:51234/cb', 'port'],
    ['loopback port (IPv6)', 'http://[::1]:3334/cb', 'http://[::1]:4000/cb', 'port'],
    ['loopback port (localhost)', 'http://localhost:3334/cb', 'http://localhost/cb', 'port'],
    [
      'non-loopback port is a different origin',
      'https://a.example.com/cb',
      'https://a.example.com:8443/cb',
      'host',
    ],
    ['scheme', 'https://a.example.com/cb', 'http://a.example.com/cb', 'scheme'],
    ['host', 'https://a.example.com/cb', 'https://b.example.com/cb', 'host'],
    ['path', 'https://a.example.com/cb', 'https://a.example.com/callback', 'path'],
    ['query', 'https://a.example.com/cb', 'https://a.example.com/cb?x=1', 'other'],
    ['unparsable', 'https://a.example.com/cb', 'not a url', 'other'],
    // When several components differ, the first in scheme → host → port → path wins.
    ['scheme beats host', 'https://a.example.com/cb', 'http://b.example.com/x', 'scheme'],
    ['host beats path', 'https://a.example.com/cb', 'https://b.example.com/x', 'host'],
    ['port beats path', 'http://127.0.0.1:1/cb', 'http://127.0.0.1:2/x', 'port'],
  ])('%s', (_name, stored, sent, expected) => {
    expect(classifyRedirectUriMismatch(stored, sent)).toBe(expected);
  });
});

describe('classifyClientFamily', () => {
  it.each([
    ['claude-code/2.1.0 (external, cli)', 'claude-code'],
    ['Claude-Desktop/0.14.1', 'claude-desktop'],
    [
      'Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Claude/0.14.1 Chrome/138 Electron/37.2.0',
      'claude-desktop',
    ],
    ['Claude-User', 'claude-ai'],
    ['codex_cli_rs/0.50.0 (Mac OS 15.6.0; arm64)', 'codex'],
    ['Mozilla/5.0 (Macintosh) Cursor/1.5.0 Chrome/132 Electron/34.0.0', 'cursor'],
    ['Mozilla/5.0 Windsurf/1.12.0 Chrome/132 Electron/34.0.0', 'windsurf'],
    ['Mozilla/5.0 (compatible; ChatGPT-User/1.0; +https://openai.com/bot)', 'chatgpt'],
    ['Mozilla/5.0 (Macintosh) Code/1.104.0 Chrome/138 Electron/37.2.3', 'vscode'],
    ['vscode/1.104.0', 'vscode'],
    ['node-fetch/1.0', 'other'],
    ['python-httpx/0.28.1', 'other'],
  ])('%s → %s', (ua, expected) => {
    expect(classifyClientFamily(ua)).toBe(expected);
  });

  it('returns unknown when the User-Agent is missing', () => {
    expect(classifyClientFamily(undefined)).toBe('unknown');
    expect(classifyClientFamily('')).toBe('unknown');
  });
});
