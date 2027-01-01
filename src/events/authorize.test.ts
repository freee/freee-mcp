import { EventsError } from '@modelcontextprotocol/server/ext/events';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TokenRefreshError } from '../auth/tokens.js';
import type { TokenStore } from '../storage/token-store.js';
import { FreeeEventAuthorizer } from './authorize.js';

const data = {
  id: 10,
  company_id: 1001,
  status: 'approved',
  applicant_id: 1,
  detail_path: '/api/1/expense_applications/10',
};
const getValidAccessToken = vi.fn<TokenStore['getValidAccessToken']>();
const authorizer = new FreeeEventAuthorizer({ getValidAccessToken } as unknown as TokenStore);
const fetchMock = vi.mocked(fetch);

beforeEach(() => {
  fetchMock.mockReset();
  getValidAccessToken.mockReset().mockResolvedValue('access');
});

describe('canView', () => {
  it.each([
    [200, true],
    [403, false],
    [404, false],
  ])('maps HTTP %i to %s', async (status, expected) => {
    fetchMock.mockResolvedValue(new Response('{}', { status }));

    expect(await authorizer.canView('1', data)).toBe(expected);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.freee.co.jp/api/1/expense_applications/10?company_id=1001');
    expect(init?.headers).toMatchObject({ Authorization: 'Bearer access' });
  });

  it.each([429, 500])('throws a retryable error on HTTP %i', async (status) => {
    fetchMock.mockResolvedValue(new Response('{}', { status }));
    const error = await authorizer.canView('1', data).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(EventsError);
  });

  it('is forbidden when freee rejects the token', async () => {
    fetchMock.mockResolvedValue(new Response('{}', { status: 401 }));
    await expect(authorizer.canView('1', data)).rejects.toMatchObject({ kind: 'forbidden' });
  });

  it('is forbidden when there is no token', async () => {
    getValidAccessToken.mockResolvedValue(null);
    await expect(authorizer.canView('1', data)).rejects.toMatchObject({ kind: 'forbidden' });
  });

  it('is forbidden only when the refresh itself is refused', async () => {
    getValidAccessToken.mockRejectedValueOnce(new TokenRefreshError(400, 'invalid_grant'));
    await expect(authorizer.canView('1', data)).rejects.toMatchObject({ kind: 'forbidden' });

    getValidAccessToken.mockRejectedValueOnce(new TokenRefreshError(503, 'unavailable'));
    await expect(authorizer.canView('1', data)).rejects.toBeInstanceOf(TokenRefreshError);
  });
});

describe('assertCompanyMember', () => {
  beforeEach(() => {
    fetchMock.mockImplementation(async () =>
      Response.json({
        data: [{ id: 1001, display_name: 'A', company_number: null }],
        next_page_token: null,
      }),
    );
  });

  it('accepts a company the user belongs to', async () => {
    await expect(authorizer.assertCompanyMember('1', 1001)).resolves.toBeUndefined();
  });

  it('refuses any other company', async () => {
    await expect(authorizer.assertCompanyMember('1', 9999)).rejects.toMatchObject({
      kind: 'forbidden',
    });
  });
});
