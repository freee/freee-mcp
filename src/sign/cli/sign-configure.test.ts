import fs from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import open from 'open';
import prompts, { type PromptObject } from 'prompts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDefaultAuthManager, stopCallbackServer } from '../../auth/server.js';
import { getMcpConfigPath } from '../../config/mcp-config.js';
import { stubUpstream } from '../../test-utils/remote-server.js';
import { realFetch } from '../../test-utils/setup.js';
import { setupTestTempDir } from '../../test-utils/temp-dir.js';
import { resetSignConfigCache } from '../config.js';
import { signConfigure } from './index.js';

// 設定ファイル、コールバックサーバー、MCP 設定の書き込みは本物を使い、ホームディレクトリを
// 一時ディレクトリに向けて実行する。差し替えるのは、利用者の入力・ブラウザ・サイン API だけ。
vi.mock('prompts', () => ({ default: vi.fn() }));
vi.mock('open', () => ({ default: vi.fn() }));

type Question = PromptObject & {
  validate?: (value: string) => string | boolean;
  initial?: unknown;
};

const { setup, cleanup } = setupTestTempDir('sign-configure-test-');

async function findFreePort(): Promise<number> {
  const server = net.createServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as net.AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

const readJson = async (file: string): Promise<unknown> =>
  JSON.parse(await fs.readFile(file, 'utf8'));

describe('signConfigure', () => {
  let configFile: string;
  let tokenFile: string;
  let port: number;
  let answers: Record<string, string | undefined>;
  let addTo: (message: string) => boolean;
  let asked: Question[];
  let upstream: ReturnType<typeof stubUpstream>;

  beforeEach(async () => {
    const home = await setup();
    vi.spyOn(os, 'homedir').mockReturnValue(home);
    vi.stubEnv('XDG_CONFIG_HOME', path.join(home, 'xdg'));
    vi.stubEnv('FREEE_SIGN_CLIENT_ID', undefined);
    vi.stubEnv('FREEE_SIGN_CLIENT_SECRET', undefined);
    resetSignConfigCache();
    configFile = path.join(home, 'xdg', 'freee-mcp', 'sign-config.json');
    tokenFile = path.join(home, 'xdg', 'freee-mcp', 'sign-tokens.json');
    port = await findFreePort();
    answers = { clientId: ' new-id ', clientSecret: ' new-secret ', callbackPort: String(port) };
    addTo = () => false;
    asked = [];

    vi.mocked(prompts).mockImplementation((async (input: Question | Question[]) => {
      if (!Array.isArray(input)) return { shouldAdd: addTo(String(input.message)) };
      asked = input;
      return answers;
    }) as never);
    browserReturns({ code: 'sign-code' });
    upstream = stubUpstream({
      'ninja-sign.com/oauth/token': () =>
        Response.json({
          access_token: 'sign-access',
          refresh_token: 'sign-refresh',
          expires_in: 3600,
          token_type: 'Bearer',
        }),
    });
  });

  afterEach(async () => {
    stopCallbackServer();
    vi.mocked(open).mockReset();
    vi.unstubAllGlobals();
    vi.mocked(os.homedir).mockRestore();
    vi.unstubAllEnvs();
    resetSignConfigCache();
    await cleanup();
  });

  /** ブラウザで認可を終えて、コールバック URL に戻ってくる動きを再現する */
  function browserReturns(params: Record<string, string>): void {
    vi.mocked(open).mockImplementation((async (target: string) => {
      const url = new URL(target);
      const state = url.searchParams.get('state') ?? '';
      void (async () => {
        await vi.waitFor(() =>
          expect(getDefaultAuthManager().getCliAuthHandler(state)).toBeDefined(),
        );
        await realFetch(
          `${url.searchParams.get('redirect_uri')}?${new URLSearchParams({ ...params, state })}`,
        );
      })();
    }) as never);
  }

  it('入力した認証情報とトークンを保存し、選んだクライアントだけに MCP 設定を追加する', async () => {
    addTo = (message) => message.startsWith('Claude Code');

    await signConfigure();

    expect(await readJson(configFile)).toEqual({
      clientId: 'new-id',
      clientSecret: 'new-secret',
      callbackPort: port,
    });
    expect(await readJson(tokenFile)).toMatchObject({
      access_token: 'sign-access',
      refresh_token: 'sign-refresh',
    });
    const body = upstream.mock.calls[0]?.[1]?.body as URLSearchParams;
    expect(Object.fromEntries(body)).toMatchObject({
      client_id: 'new-id',
      client_secret: 'new-secret',
      code: 'sign-code',
      redirect_uri: `http://127.0.0.1:${port}/callback`,
    });
    expect(await readJson(getMcpConfigPath('claude-code'))).toEqual({
      mcpServers: {
        'freee-sign-mcp': {
          command: 'npx',
          args: ['--package=freee-mcp', '--', 'freee-sign-mcp'],
        },
      },
    });
    await expect(fs.access(getMcpConfigPath('claude-desktop'))).rejects.toThrow('ENOENT');
  });

  it('設定済みなら、空欄にした client_secret は元の値を引き継ぐ', async () => {
    await fs.mkdir(path.dirname(configFile), { recursive: true });
    await fs.writeFile(
      configFile,
      JSON.stringify({ clientId: 'old-id', clientSecret: 'old-secret', callbackPort: port }),
    );
    answers = { clientId: 'old-id', clientSecret: '', callbackPort: String(port) };

    await signConfigure();

    expect(asked.map(({ initial }) => initial)).toEqual(['old-id', undefined, String(port)]);
    expect(asked[1].validate?.('')).toBe(true);
    expect(await readJson(configFile)).toMatchObject({
      clientId: 'old-id',
      clientSecret: 'old-secret',
    });
  });

  it('--force では、保存済みの認証情報とトークンを消してから始める', async () => {
    await fs.mkdir(path.dirname(configFile), { recursive: true });
    await fs.writeFile(configFile, JSON.stringify({ clientId: 'old', clientSecret: 'old' }));
    await fs.writeFile(tokenFile, '{}');
    answers = {};

    await expect(signConfigure({ force: true })).rejects.toThrow('キャンセル');

    expect(asked[0].initial).toBeUndefined();
    expect(await readJson(configFile)).toEqual({});
    await expect(fs.access(tokenFile)).rejects.toThrow('ENOENT');
  });

  it('入力値を検証する', async () => {
    answers = {};
    await expect(signConfigure()).rejects.toThrow('キャンセル');
    const [clientId, clientSecret, callbackPort] = asked.map(({ validate }) => validate);

    expect(clientId?.(' ')).toBe('CLIENT_ID は必須です');
    expect(clientId?.('id')).toBe(true);
    expect(clientSecret?.(' ')).toBe('CLIENT_SECRET は必須です');
    expect(clientSecret?.('secret')).toBe(true);
    for (const valid of ['1', '65535', ' 54322 ']) expect(callbackPort?.(valid)).toBe(true);
    for (const invalid of ['0', '65536', 'abc', '']) {
      expect(callbackPort?.(invalid)).toContain('有効なポート番号');
    }
    expect(open).not.toHaveBeenCalled();
  });

  it('ブラウザで拒否されたら失敗し、トークンを保存しない', async () => {
    browserReturns({ error: 'access_denied', error_description: 'denied' });

    await expect(signConfigure()).rejects.toThrow('OAuth error: access_denied - denied');

    expect(upstream).not.toHaveBeenCalled();
    await expect(fs.access(tokenFile)).rejects.toThrow('ENOENT');
  });
});
