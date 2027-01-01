import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { configure } from './cli.js';
import { createAndStartServer } from './mcp/handlers.js';
import { signConfigure } from './sign/cli/index.js';
import { createAndStartSignServer } from './sign/handlers.js';

// freee-mcp / freee-sign-mcp コマンドが、引数に応じた処理を呼び分けることを確かめる。
vi.mock('./cli.js', () => ({ configure: vi.fn() }));
vi.mock('./mcp/handlers.js', () => ({ createAndStartServer: vi.fn() }));
vi.mock('./sign/cli/index.js', () => ({ signConfigure: vi.fn() }));
vi.mock('./sign/handlers.js', () => ({ createAndStartSignServer: vi.fn() }));
vi.mock('./server/logger.js', () => ({
  initLogger: vi.fn(),
  getLogger: () => ({ info: vi.fn(), fatal: vi.fn() }),
}));

describe.each([
  ['freee-mcp', () => import('./index.js'), configure, createAndStartServer],
  ['freee-sign-mcp', () => import('./sign/index.js'), signConfigure, createAndStartSignServer],
])('%s', (_name, load, configureCommand, startServer) => {
  const originalArgv = process.argv;
  const exit = vi.spyOn(process, 'exit');

  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    exit.mockImplementation(((code: number) => {
      throw new Error(`exit ${code}`);
    }) as never);
  });

  afterEach(() => {
    process.argv = originalArgv;
  });

  async function run(...args: string[]): Promise<void> {
    process.argv = ['node', 'cli', ...args];
    await load();
  }

  it.each([{ args: [] }, { args: ['client'] }])('$args でサーバーを起動する', async ({ args }) => {
    await run(...args);

    await vi.waitFor(() => expect(startServer).toHaveBeenCalledTimes(1));
    expect(configureCommand).not.toHaveBeenCalled();
  });

  it.each([
    { args: ['configure'], force: false },
    { args: ['--force', 'configure'], force: true },
  ])('$args で設定を始める', async ({ args, force }) => {
    await run(...args);

    expect(configureCommand).toHaveBeenCalledWith({ force });
    expect(startServer).not.toHaveBeenCalled();
  });

  it('不明なサブコマンドは、サーバーを起動せずに 1 で終了する', async () => {
    exit.mockImplementationOnce(((code: number) => {
      throw new Error(`exit ${code}`);
    }) as never);
    exit.mockImplementation((() => undefined) as never);

    await run('unknown');

    await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(1));
    expect(startServer).not.toHaveBeenCalled();
  });
});
