import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import prompts, { type PromptObject } from 'prompts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addFreeeMcpConfig, getMcpConfigPath } from '../config/mcp-config.js';
import { stubUpstream } from '../test-utils/remote-server.js';
import { setupTestTempDir } from '../test-utils/temp-dir.js';
import { collectCredentials, configureMcpIntegration, selectCompany } from './prompts.js';

// MCP 設定の読み書きは、ホームディレクトリを一時ディレクトリに向けて本物を使う。差し替えるのは入力だけ。
vi.mock('prompts', () => ({ default: vi.fn() }));

const { setup, cleanup } = setupTestTempDir('cli-prompts-test-');

beforeEach(async () => {
  const home = await setup();
  vi.spyOn(os, 'homedir').mockReturnValue(home);
  vi.stubEnv('XDG_CONFIG_HOME', path.join(home, 'xdg'));
});

afterEach(async () => {
  vi.mocked(prompts).mockReset();
  vi.mocked(os.homedir).mockRestore();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  await cleanup();
});

describe('configureMcpIntegration', () => {
  /** 質問の対象（表示名）と種類を受け取り、回答を返す */
  function answer(
    reply: (target: string, kind: 'shouldAdd' | 'action') => boolean | string | undefined,
  ): void {
    vi.mocked(prompts).mockImplementation((async ({ name, message }: PromptObject) => {
      const target = String(message).split(' に ')[0];
      return { [String(name)]: reply(target, name as 'shouldAdd' | 'action') };
    }) as never);
  }

  const servers = async (target: 'claude-code' | 'claude-desktop'): Promise<unknown> =>
    JSON.parse(await fs.readFile(getMcpConfigPath(target), 'utf8')).mcpServers;
  const output = (): string => vi.mocked(console.log).mock.calls.flat().join('\n');

  beforeEach(() => {
    vi.mocked(console.log).mockClear();
  });

  it('追加を選んだクライアントだけに設定し、そのスキル導入手順だけを案内する', async () => {
    answer((target) => target === 'Claude Desktop');

    await configureMcpIntegration();

    expect(await servers('claude-desktop')).toEqual({
      'freee-mcp': { command: 'npx', args: ['freee-mcp'] },
    });
    await expect(fs.access(getMcpConfigPath('claude-code'))).rejects.toThrow('ENOENT');
    expect(output()).toContain('[Claude Desktop]');
    expect(output()).not.toContain('[Claude Code]');
  });

  it('設定済みなら、選択に応じて残すか削除する', async () => {
    await addFreeeMcpConfig('claude-code');
    await addFreeeMcpConfig('claude-desktop');
    answer((target, kind) => {
      expect(kind).toBe('action');
      return target === 'Claude Code' ? 'keep' : 'remove';
    });

    await configureMcpIntegration();

    expect(await servers('claude-code')).toHaveProperty('freee-mcp');
    expect((await servers('claude-desktop')) ?? {}).not.toHaveProperty('freee-mcp');
    expect(output()).toContain('[Claude Code]');
    expect(output()).not.toContain('[Claude Desktop]');
  });

  it('どちらにも追加しなければ、スキルの導入手順は出さない', async () => {
    answer(() => false);

    await configureMcpIntegration();

    expect(output()).not.toContain('Skill (API リファレンス) のインストール');
  });
});

describe('collectCredentials', () => {
  it('設定済みの値を初期値にし、空欄にした client_secret は元の値を引き継ぐ', async () => {
    vi.stubEnv('FREEE_CLIENT_ID', 'before');
    vi.stubEnv('FREEE_CLIENT_SECRET', 'before');
    vi.stubEnv('FREEE_CALLBACK_PORT', 'before');
    const configDir = path.join(process.env.XDG_CONFIG_HOME as string, 'freee-mcp');
    await fs.mkdir(configDir, { recursive: true });
    await fs.writeFile(
      path.join(configDir, 'config.json'),
      JSON.stringify({
        clientId: 'old-id',
        clientSecret: 'old-secret',
        callbackPort: 50001,
        defaultCompanyId: '0',
        currentCompanyId: '0',
        companies: {},
      }),
    );
    vi.mocked(prompts).mockResolvedValue({
      clientId: ' new-id ',
      clientSecret: ' ',
      callbackPort: ' 50002 ',
    });

    expect(await collectCredentials()).toEqual({
      clientId: 'new-id',
      clientSecret: 'old-secret',
      callbackPort: 50002,
    });

    const questions = vi.mocked(prompts).mock.calls[0][0] as {
      initial: unknown;
      validate: (value: string) => string | boolean;
    }[];
    expect(questions.map(({ initial }) => initial)).toEqual(['old-id', undefined, '50001']);
    expect(questions[1].validate('')).toBe(true);
  });

  it('空の認証情報と範囲外のポートを受け付けない', async () => {
    vi.mocked(prompts).mockResolvedValue({});
    await expect(collectCredentials()).rejects.toThrow('キャンセル');
    const questions = vi.mocked(prompts).mock.calls[0][0] as {
      validate: (value: string) => string | boolean;
    }[];
    const [clientId, clientSecret, callbackPort] = questions.map(({ validate }) => validate);

    expect(clientId(' ')).toBe('CLIENT_ID は必須です');
    expect(clientId('id')).toBe(true);
    expect(clientSecret(' ')).toBe('CLIENT_SECRET は必須です');
    expect(clientSecret('secret')).toBe(true);
    for (const valid of ['1', '65535', ' 54321 ']) expect(callbackPort(valid)).toBe(true);
    for (const invalid of ['0', '65536', 'abc', '']) {
      expect(callbackPort(invalid)).toContain('有効なポート番号');
    }
  });
});

describe('selectCompany', () => {
  it('所属する事業所を選択肢に出し、選んだ事業所と全事業所を返す', async () => {
    stubUpstream({
      'api.freee.co.jp/hub/account/companies': () =>
        Response.json({
          data: [
            { id: 1, display_name: '事業所A', company_number: null },
            { id: 2, display_name: '事業所B', company_number: null },
          ],
          next_page_token: null,
        }),
    });
    vi.mocked(prompts).mockResolvedValue({ companyId: 2 });

    const { selected, all } = await selectCompany('access-token');

    const [question] = vi.mocked(prompts).mock.calls[0] as [{ choices: unknown }];
    expect(question.choices).toEqual([
      { title: '事業所A (ID: 1)', value: 1 },
      { title: '事業所B (ID: 2)', value: 2 },
    ]);
    expect(selected).toMatchObject({ id: 2, displayName: '事業所B' });
    expect(all.map(({ id }) => id)).toEqual([1, 2]);
  });

  it('選択をやめたら失敗する', async () => {
    stubUpstream({
      'api.freee.co.jp/hub/account/companies': () =>
        Response.json({
          data: [{ id: 1, display_name: '事業所A', company_number: null }],
          next_page_token: null,
        }),
    });
    vi.mocked(prompts).mockResolvedValue({});

    await expect(selectCompany('access-token')).rejects.toThrow('キャンセル');
  });
});
