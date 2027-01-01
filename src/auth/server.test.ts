import http from 'node:http';
import net from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../config.js', () => ({
  getConfig: (): {
    auth: { timeoutMs: number };
    oauth: { callbackPort: number };
  } => ({
    auth: { timeoutMs: 60_000 },
    oauth: { callbackPort: 0 },
  }),
}));

vi.mock('./oauth.js', () => ({
  exchangeCodeForTokens: vi.fn(),
}));

import { exchangeCodeForTokens } from './oauth.js';
import {
  AuthenticationManager,
  getActualRedirectUri,
  getDefaultAuthManager,
  registerAuthenticationRequest,
  startCallbackServer,
  startCallbackServerWithAutoStop,
  stopCallbackServer,
} from './server.js';
import type { TokenData } from './tokens.js';

async function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (typeof address === 'object' && address) {
        const port = address.port;
        server.close(() => resolve(port));
      } else {
        reject(new Error('Failed to obtain free port'));
      }
    });
  });
}

interface RawResponse {
  statusCode: number;
  headers: http.IncomingHttpHeaders;
  body: string;
}

async function getRaw(url: string): Promise<RawResponse> {
  return new Promise((resolve, reject) => {
    const req = http.get(url, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode ?? 0,
          headers: res.headers,
          body: Buffer.concat(chunks).toString('utf8'),
        });
      });
      res.on('error', reject);
    });
    req.on('error', reject);
  });
}

describe('CallbackServer HTML response safety', () => {
  let port: number;

  beforeEach(async () => {
    port = await findFreePort();
    await startCallbackServer(port);
  });

  afterEach(() => {
    stopCallbackServer();
    getDefaultAuthManager().clearAllPending();
  });

  it('escapes HTML in error_description to prevent reflected XSS', async () => {
    const payload = '<img src=x onerror=alert(1)>';
    const url = `http://127.0.0.1:${port}/callback?error=access_denied&error_description=${encodeURIComponent(payload)}`;

    const response = await getRaw(url);

    expect(response.statusCode).toBe(400);
    expect(response.body).not.toContain('<img src=x onerror=alert(1)>');
    expect(response.body).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });

  it('falls back to escaped error code when error_description is missing', async () => {
    const payload = '<svg/onload=alert(1)>';
    const url = `http://127.0.0.1:${port}/callback?error=${encodeURIComponent(payload)}`;

    const response = await getRaw(url);

    expect(response.statusCode).toBe(400);
    expect(response.body).not.toContain(payload);
    expect(response.body).toContain('&lt;svg/onload=alert(1)&gt;');
  });

  it('returns hardening headers (CSP, nosniff) on HTML responses', async () => {
    const response = await getRaw(`http://127.0.0.1:${port}/callback?error=foo`);

    expect(response.headers['content-type']).toBe('text/html; charset=utf-8');
    expect(response.headers['content-security-policy']).toContain("default-src 'none'");
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['referrer-policy']).toBe('no-referrer');
  });

  it('applies the same hardening headers to the index page', async () => {
    const response = await getRaw(`http://127.0.0.1:${port}/`);

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-security-policy']).toContain("default-src 'none'");
    expect(response.headers['x-content-type-options']).toBe('nosniff');
  });

  it('applies the same hardening headers to the 404 page', async () => {
    const response = await getRaw(`http://127.0.0.1:${port}/does-not-exist`);

    expect(response.statusCode).toBe(404);
    expect(response.headers['content-security-policy']).toContain("default-src 'none'");
  });
});

describe('AuthenticationManager', () => {
  it('stores caller-provided completion handlers for the callback server', () => {
    const manager = new AuthenticationManager();
    const resolve = vi.fn();
    const reject = vi.fn();
    const tokens: TokenData = {
      access_token: 'access-token',
      refresh_token: 'refresh-token',
      expires_at: Date.now() + 60_000,
      token_type: 'Bearer',
      scope: 'read write',
    };

    manager.registerAuthentication('state-1', 'verifier-1', resolve, reject);

    const pending = manager.getPendingAuthentication('state-1');
    expect(pending?.codeVerifier).toBe('verifier-1');

    pending?.resolve(tokens);
    expect(resolve).toHaveBeenCalledWith(tokens);
    expect(reject).not.toHaveBeenCalled();

    manager.removePendingAuthentication('state-1');
  });

  it('does not log state or code_verifier on registration', () => {
    const manager = new AuthenticationManager();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const state = 'sensitive-state-value-abcdef0123456789';
    const codeVerifier = 'sensitive-code-verifier-value-abcdef0123456789';

    try {
      manager.registerAuthentication(state, codeVerifier, vi.fn(), vi.fn());

      const joined = errorSpy.mock.calls.map((args) => args.join(' ')).join('\n');
      expect(joined).not.toContain(state);
      expect(joined).not.toContain(codeVerifier);
      expect(joined).not.toContain(state.substring(0, 10));
      expect(joined).not.toContain(codeVerifier.substring(0, 10));
    } finally {
      manager.removePendingAuthentication(state);
      errorSpy.mockRestore();
    }
  });
});

describe('CallbackServer log redaction', () => {
  let port: number;
  let errorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    port = await findFreePort();
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    await startCallbackServer(port);
  });

  afterEach(() => {
    stopCallbackServer();
    getDefaultAuthManager().clearAllPending();
    errorSpy.mockRestore();
  });

  it('does not log the raw callback URL, code, or state on callback receipt', async () => {
    const code = 'sensitive-authorization-code-abcdef0123456789';
    const state = 'sensitive-state-value-abcdef0123456789';
    const url = `http://127.0.0.1:${port}/callback?code=${encodeURIComponent(code)}&state=${encodeURIComponent(state)}`;

    await getRaw(url);

    const joined = errorSpy.mock.calls.map((args) => args.map(String).join(' ')).join('\n');
    expect(joined).not.toContain(code);
    expect(joined).not.toContain(state);
    expect(joined).not.toContain(code.substring(0, 10));
    expect(joined).not.toContain(state.substring(0, 10));
    expect(joined).not.toContain(`code=${encodeURIComponent(code)}`);
  });

  it('does not log the state value when the state is unknown', async () => {
    const state = 'unknown-state-value-abcdef0123456789';
    const code = 'arbitrary-code-abcdef0123456789';
    const url = `http://127.0.0.1:${port}/callback?code=${encodeURIComponent(code)}&state=${encodeURIComponent(state)}`;

    await getRaw(url);

    const joined = errorSpy.mock.calls.map((args) => args.map(String).join(' ')).join('\n');
    expect(joined).not.toContain(state);
  });
});

describe('CallbackServer のコールバック処理', () => {
  const tokens: TokenData = {
    access_token: 'access-token',
    refresh_token: 'refresh-token',
    expires_at: 0,
    token_type: 'Bearer',
    scope: 'read write',
  };
  let port: number;

  beforeEach(async () => {
    vi.mocked(exchangeCodeForTokens).mockReset();
    port = await findFreePort();
    await startCallbackServer(port);
  });

  afterEach(() => {
    stopCallbackServer();
  });

  const callback = (query: Record<string, string>): Promise<RawResponse> =>
    getRaw(`http://127.0.0.1:${port}/callback?${new URLSearchParams(query)}`);

  it('認可コードを登録時の code_verifier で交換し、終わってから完了を表示する', async () => {
    const manager = getDefaultAuthManager();
    const resolve = vi.fn();
    manager.registerAuthentication('state-1', 'verifier-1', resolve, vi.fn());
    vi.mocked(exchangeCodeForTokens).mockResolvedValue(tokens);

    const response = await callback({ code: 'code-1', state: 'state-1' });

    expect(exchangeCodeForTokens).toHaveBeenCalledWith(
      'code-1',
      'verifier-1',
      `http://127.0.0.1:${port}/callback`,
    );
    expect(response.statusCode).toBe(200);
    expect(response.body).toContain('認証完了');
    expect(resolve).toHaveBeenCalledWith(tokens);
    expect(manager.getPendingAuthentication('state-1')).toBeUndefined();

    const replayed = await callback({ code: 'code-1', state: 'state-1' });
    expect(replayed.statusCode).toBe(400);
    expect(exchangeCodeForTokens).toHaveBeenCalledTimes(1);
  });

  it('交換に失敗したら、エスケープした理由を表示して待機中の認証を失敗させる', async () => {
    const manager = getDefaultAuthManager();
    const reject = vi.fn();
    const error = new Error('<b>invalid_grant</b>');
    manager.registerAuthentication('state-1', 'verifier-1', vi.fn(), reject);
    vi.mocked(exchangeCodeForTokens).mockRejectedValue(error);

    const response = await callback({ code: 'code-1', state: 'state-1' });

    expect(response.statusCode).toBe(500);
    expect(response.body).toContain('&lt;b&gt;invalid_grant&lt;/b&gt;');
    expect(reject).toHaveBeenCalledWith(error);
    expect(manager.getPendingAuthentication('state-1')).toBeUndefined();
  });

  it('利用者が拒否したら、待機中の認証を失敗させる', async () => {
    const manager = getDefaultAuthManager();
    const reject = vi.fn();
    manager.registerAuthentication('state-1', 'verifier-1', vi.fn(), reject);

    await callback({ error: 'access_denied', error_description: 'denied', state: 'state-1' });

    expect(reject).toHaveBeenCalledWith(new Error('OAuth error: access_denied - denied'));
    expect(manager.getPendingAuthentication('state-1')).toBeUndefined();
    expect(exchangeCodeForTokens).not.toHaveBeenCalled();
  });

  it('CLI の認証にはコードをそのまま渡し、エラーも伝える', async () => {
    const manager = getDefaultAuthManager();
    const handler = { resolve: vi.fn(), reject: vi.fn() };
    manager.registerCliAuthHandler('cli-state', handler);
    try {
      const response = await callback({ code: 'cli-code', state: 'cli-state' });
      expect(response.statusCode).toBe(200);
      expect(handler.resolve).toHaveBeenCalledWith('cli-code');
      expect(exchangeCodeForTokens).not.toHaveBeenCalled();

      await callback({ error: 'access_denied', error_description: 'denied', state: 'cli-state' });
      expect(handler.reject).toHaveBeenCalledWith(new Error('OAuth error: access_denied - denied'));
    } finally {
      manager.removeCliAuthHandler('cli-state');
    }
  });

  it.each([
    { code: 'code-1' },
    { state: 'state-1' },
  ])('code と state が揃っていなければ 400 を返す: %o', async (query) => {
    const response = await callback(query as Record<string, string>);

    expect(response.statusCode).toBe(400);
    expect(response.body).toContain('不足');
  });

  it('起動中に再度起動しても、元のポートで動き続ける', async () => {
    await startCallbackServer(await findFreePort());

    expect(getActualRedirectUri()).toBe(`http://127.0.0.1:${port}/callback`);
  });

  it('停止すると、待機中の認証を失敗させてポートを解放する', async () => {
    const reject = vi.fn();
    getDefaultAuthManager().registerAuthentication('state-1', 'verifier-1', vi.fn(), reject);

    stopCallbackServer();

    expect(reject).toHaveBeenCalledWith(new Error('Server shutdown'));
    expect(getDefaultAuthManager().pendingCount).toBe(0);
    expect(() => getActualRedirectUri()).toThrow('not started');
    await startCallbackServer(port);
    expect(getActualRedirectUri()).toBe(`http://127.0.0.1:${port}/callback`);
  });
});

describe('CallbackServer の起動と期限', () => {
  afterEach(() => {
    vi.useRealTimers();
    stopCallbackServer();
  });

  it('ポートが使用中なら、対処方法を示して起動に失敗する', async () => {
    const port = await findFreePort();
    const occupant = net.createServer();
    await new Promise<void>((resolve) => occupant.listen(port, '127.0.0.1', resolve));
    try {
      await expect(startCallbackServer(port)).rejects.toThrow(
        `ポート ${port} は既に使用されています`,
      );
      expect(() => getActualRedirectUri()).toThrow('not started');
    } finally {
      await new Promise((resolve) => occupant.close(resolve));
    }
  });

  it('指定した時間が過ぎると自動で停止し、再起動で期限が延びる', async () => {
    const port = await findFreePort();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await startCallbackServerWithAutoStop(1000, port);
    vi.advanceTimersByTime(900);
    await startCallbackServerWithAutoStop(1000, port);
    vi.advanceTimersByTime(900);
    expect(getActualRedirectUri()).toContain(String(port));

    vi.advanceTimersByTime(100);

    expect(() => getActualRedirectUri()).toThrow('not started');
  });

  it('認証を待つ期限（設定値の 60 秒）が過ぎたら、待機を取り消す', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    registerAuthenticationRequest('state-1', 'verifier-1');
    vi.advanceTimersByTime(59_999);
    expect(getDefaultAuthManager().getPendingAuthentication('state-1')).toBeDefined();

    vi.advanceTimersByTime(1);

    expect(getDefaultAuthManager().getPendingAuthentication('state-1')).toBeUndefined();
  });
});
