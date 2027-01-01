import fs from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport, type McpServer } from '@modelcontextprotocol/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDefaultAuthManager, stopCallbackServer } from '../auth/server.js';
import type { TokenData } from '../auth/tokens.js';
import { stubUpstream } from '../test-utils/remote-server.js';
import { realFetch } from '../test-utils/setup.js';
import { setupTestTempDir } from '../test-utils/temp-dir.js';
import { resetSignConfigCache } from './config.js';
import { createSignMcpServer } from './handlers.js';
import { addSignApiTools, addSignAuthenticationTools } from './tools.js';

const HOUR_MS = 60 * 60 * 1000;

function tokenData(expiresInMs: number): TokenData {
  return {
    access_token: 'sign-access',
    refresh_token: 'sign-refresh',
    expires_at: Date.now() + expiresInMs,
    token_type: 'Bearer',
    scope: 'all',
  };
}

const { setup, cleanup } = setupTestTempDir('sign-tools-test-');

describe('サインのツール（ローカル）', () => {
  let client: Client;
  let configDir: string;
  let tokenFile: string;

  beforeEach(async () => {
    const home = await setup();
    vi.stubEnv('XDG_CONFIG_HOME', home);
    vi.stubEnv('FREEE_SIGN_CLIENT_ID', undefined);
    vi.stubEnv('FREEE_SIGN_CLIENT_SECRET', undefined);
    resetSignConfigCache();
    configDir = path.join(home, 'freee-mcp');
    tokenFile = path.join(configDir, 'sign-tokens.json');
    await fs.mkdir(configDir, { recursive: true });

    client = new Client({ name: 'test', version: '0' });
    const [serverTransport, clientTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([
      createSignMcpServer().connect(serverTransport),
      client.connect(clientTransport),
    ]);
  });

  afterEach(async () => {
    await client.close();
    stopCallbackServer();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    resetSignConfigCache();
    await cleanup();
  });

  async function call(name: string, args: Record<string, unknown> = {}): Promise<string> {
    const result = await client.callTool({ name, arguments: args });
    return (result.content as { text: string }[]).map(({ text }) => text).join('\n');
  }

  const saveTokens = (tokens: TokenData): Promise<void> =>
    fs.writeFile(tokenFile, JSON.stringify(tokens));

  it('sign_auth_status は、未認証・有効・期限切れを区別して伝える', async () => {
    expect(await call('sign_auth_status')).toContain('未認証です。sign_authenticate');

    await saveTokens(tokenData(HOUR_MS));
    expect(await call('sign_auth_status')).toContain('認証済み（有効）');

    await saveTokens(tokenData(-HOUR_MS));
    expect(await call('sign_auth_status')).toContain('有効期限が切れています');
  });

  it('sign_clear_auth は、保存済みのトークンを消す', async () => {
    await saveTokens(tokenData(HOUR_MS));

    expect(await call('sign_clear_auth')).toContain('クリアしました');

    await expect(fs.access(tokenFile)).rejects.toThrow('ENOENT');
  });

  it('sign_authenticate は認証 URL を返し、コールバックを受けるとトークンを保存する', async () => {
    const probe = net.createServer();
    await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve));
    const { port } = probe.address() as net.AddressInfo;
    await new Promise((resolve) => probe.close(resolve));
    await fs.writeFile(
      path.join(configDir, 'sign-config.json'),
      JSON.stringify({ clientId: 'app-id', clientSecret: 'app-secret', callbackPort: port }),
    );
    stubUpstream({
      'ninja-sign.com/oauth/token': () =>
        Response.json({
          access_token: 'new-access',
          refresh_token: 'new-refresh',
          expires_in: 3600,
          token_type: 'Bearer',
        }),
    });

    const text = await call('sign_authenticate');
    const authUrl = new URL(text.match(/https:\S+/)?.[0] ?? '');
    expect(authUrl.searchParams.get('client_id')).toBe('app-id');
    expect(authUrl.searchParams.get('redirect_uri')).toBe(`http://127.0.0.1:${port}/callback`);

    const state = authUrl.searchParams.get('state') ?? '';
    await realFetch(
      `http://127.0.0.1:${port}/callback?${new URLSearchParams({ code: 'c', state })}`,
    );

    await vi.waitFor(() =>
      expect(getDefaultAuthManager().getCliAuthHandler(state)).toBeUndefined(),
    );
    expect(JSON.parse(await fs.readFile(tokenFile, 'utf8')).access_token).toBe('new-access');
  });

  it('sign_authenticate は、設定がなければ設定方法を案内する', async () => {
    const text = await call('sign_authenticate');

    expect(text).toContain('認証開始に失敗');
    expect(text).toContain('freee-sign-mcp configure');
  });

  it.each([
    ['sign_api_get', 'GET', undefined],
    ['sign_api_post', 'POST', { title: 't' }],
    ['sign_api_put', 'PUT', { title: 't' }],
    ['sign_api_patch', 'PATCH', { title: 't' }],
    ['sign_api_delete', 'DELETE', { user_id: 1 }],
  ])('%s は %s で送信し、応答を返す', async (tool, method, body) => {
    await saveTokens(tokenData(HOUR_MS));
    const upstream = stubUpstream({
      'ninja-sign.com/v1/documents': () => Response.json({ ok: true }),
    });

    const text = await call(tool, {
      path: '/v1/documents',
      query: { page: 2 },
      ...(body ? { body } : {}),
    });

    expect(text).toBe('{"ok":true}');
    const [url, init] = upstream.mock.calls[0];
    expect(String(url)).toBe('https://ninja-sign.com/v1/documents?page=2');
    expect(init?.method).toBe(method);
    expect(init?.body).toBe(body ? JSON.stringify(body) : undefined);
  });

  it('API ツールは、本文のない応答と失敗を文章で伝える', async () => {
    await saveTokens(tokenData(HOUR_MS));
    stubUpstream({
      'ninja-sign.com/v1/empty': () => new Response(null, { status: 204 }),
      'ninja-sign.com/v1/blank': () => new Response('', { status: 200 }),
      'ninja-sign.com/v1/html': () => new Response('<html>', { status: 200 }),
    });

    expect(await call('sign_api_delete', { path: '/v1/empty' })).toContain('レスポンスなし');
    expect(await call('sign_api_get', { path: '/v1/blank' })).toContain('レスポンスなし');
    expect(await call('sign_api_get', { path: '/v1/html' })).toContain('Failed to parse');
    expect(await call('sign_api_get', { path: '/v1/unknown' })).toContain('404');
  });

  it.each([
    'https://evil.example/v1/x',
    '//evil.example/v1/x',
    '/v2/x',
    '/v1/../x',
    '/v1/%2E%2e/x',
  ])('API ツールは、/v1/ の外へ出るパスを送信前に拒否する: %s', async (target) => {
    await saveTokens(tokenData(HOUR_MS));
    const upstream = stubUpstream({});

    const text = await call('sign_api_get', { path: target });

    expect(text).toMatch(/path は \/v1\/ から|path traversal/);
    expect(upstream).not.toHaveBeenCalled();
  });
});

describe('サインのツール（リモート）', () => {
  const store = {
    loadTokens: vi.fn(),
    clearTokens: vi.fn(),
    getValidAccessToken: vi.fn(),
  };
  const authenticated = {
    http: { authInfo: { extra: { userId: 'user-1', tokenStore: store } } },
  };
  type Handler = (...args: unknown[]) => Promise<{ content: { text: string }[] }>;
  const handlers = new Map<string, Handler>();

  beforeEach(() => {
    vi.resetAllMocks();
    const server = {
      registerTool: (name: string, _config: unknown, handler: Handler) =>
        handlers.set(name, handler),
    } as unknown as McpServer;
    addSignAuthenticationTools(server, { remote: true });
    addSignApiTools(server, { remote: true });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function call(name: string, ...args: unknown[]): Promise<string> {
    return (await handlers.get(name)?.(...args))?.content[0].text ?? '';
  }

  it('sign_auth_status は、そのユーザーのトークンの状態を伝える', async () => {
    store.loadTokens.mockResolvedValueOnce(null);
    expect(await call('sign_auth_status', authenticated)).toContain('MCP OAuth で認証');

    store.loadTokens.mockResolvedValueOnce(tokenData(HOUR_MS));
    expect(await call('sign_auth_status', authenticated)).toContain('認証済み（有効）');

    store.loadTokens.mockResolvedValueOnce(tokenData(-HOUR_MS));
    expect(await call('sign_auth_status', authenticated)).toContain('有効期限が切れています');
    expect(store.loadTokens.mock.calls).toEqual([['user-1'], ['user-1'], ['user-1']]);
  });

  it('sign_clear_auth は、そのユーザーのトークンだけを消す', async () => {
    await call('sign_clear_auth', authenticated);

    expect(store.clearTokens.mock.calls).toEqual([['user-1']]);
  });

  it('認証情報がなければ、サーバー上のトークンを使わずに失敗する', async () => {
    const upstream = stubUpstream({});

    for (const text of [
      await call('sign_auth_status', undefined),
      await call('sign_clear_auth', undefined),
      await call('sign_api_get', { path: '/v1/documents' }, undefined),
    ]) {
      expect(text).toContain('認証コンテキストが取得できませんでした');
    }
    expect(store.clearTokens).not.toHaveBeenCalled();
    expect(upstream).not.toHaveBeenCalled();
  });
});
