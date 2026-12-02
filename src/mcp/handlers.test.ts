import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAndStartServer } from './handlers.js';

vi.mock('@modelcontextprotocol/server', () => ({
  McpServer: vi.fn().mockImplementation((options) => ({
    ...options,
    connect: vi.fn(),
  })),
}));

// serveStdio invokes the factory per connection; the mock calls it once so the
// test can assert on the server the factory builds.
vi.mock('@modelcontextprotocol/server/stdio', () => ({
  serveStdio: vi.fn((factory: () => unknown) => {
    factory();
    return { close: vi.fn() };
  }),
}));

vi.mock('../config.js', () => ({
  loadConfig: vi.fn(() =>
    Promise.resolve({
      server: {
        name: 'freee',
        version: '1.0.0',
        instructions: 'freee APIと連携するMCPサーバー。',
      },
      oauth: {
        callbackPort: 54321,
      },
    }),
  ),
}));

vi.mock('./tools.js', () => ({
  addAuthenticationTools: vi.fn(),
}));

vi.mock('./file-upload-tool.js', () => ({
  addFileUploadTool: vi.fn(),
}));

vi.mock('../openapi/client-mode.js', () => ({
  generateClientModeTool: vi.fn(),
}));

describe('handlers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('createAndStartServer', () => {
    it('should create and start MCP server successfully', async () => {
      const mockMcpServer = await import('@modelcontextprotocol/server');
      const mockStdio = await import('@modelcontextprotocol/server/stdio');
      const mockAddAuthenticationTools = await import('./tools.js');
      const mockAddFileUploadTool = await import('./file-upload-tool.js');
      const mockGenerateClientModeTool = await import('../openapi/client-mode.js');

      const mockServerInstance = {
        connect: vi.fn().mockResolvedValue(undefined),
      };
      // biome-ignore lint/complexity/useArrowFunction: vitest 4+ requires a non-arrow implementation for mocks called with `new`
      vi.mocked(mockMcpServer.McpServer).mockImplementation(function () {
        return mockServerInstance as unknown as InstanceType<typeof mockMcpServer.McpServer>;
      });

      await createAndStartServer();

      expect(mockMcpServer.McpServer).toHaveBeenCalledWith(
        {
          name: 'freee',
          version: '1.0.0',
        },
        {
          instructions: expect.any(String),
          capabilities: { tools: { listChanged: false } },
        },
      );
      expect(mockAddAuthenticationTools.addAuthenticationTools).toHaveBeenCalledWith(
        mockServerInstance,
        undefined,
      );
      expect(mockAddFileUploadTool.addFileUploadTool).toHaveBeenCalledWith(mockServerInstance);
      expect(mockGenerateClientModeTool.generateClientModeTool).toHaveBeenCalledWith(
        mockServerInstance,
      );
      expect(mockStdio.serveStdio).toHaveBeenCalledTimes(1);
      // SDK は stdio の transport エラーを onerror でしか知らせないので、渡していることを確かめる
      expect(mockStdio.serveStdio).toHaveBeenCalledWith(expect.any(Function), {
        onerror: expect.any(Function),
      });
    });
  });
});
