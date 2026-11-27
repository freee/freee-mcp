import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchAccountApi, listAccountCompanies } from './account.js';

function page(ids: number[], nextPageToken: string | null) {
  return {
    data: ids.map((id) => ({ id, display_name: `事業所${id}`, company_number: '1234567890' })),
    next_page_token: nextPageToken,
  };
}

describe('listAccountCompanies', () => {
  it('follows next_page_token until it becomes null', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce(page([1, 2], 'token-1'))
      .mockResolvedValueOnce(page([3], null));

    const companies = await listAccountCompanies(fetchPage);

    expect(companies.map((c) => c.id)).toEqual([1, 2, 3]);
    expect(fetchPage).toHaveBeenNthCalledWith(1, { page_size: '100' });
    expect(fetchPage).toHaveBeenNthCalledWith(2, { page_size: '100', page_token: 'token-1' });
  });

  it('removes companies returned again on a later page', async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce(page([1, 2], 'token-1'))
      .mockResolvedValueOnce(page([2, 3], null));

    const companies = await listAccountCompanies(fetchPage);

    expect(companies.map((c) => c.id)).toEqual([1, 2, 3]);
  });

  it('fetches only the first page when firstPageOnly is set', async () => {
    const fetchPage = vi.fn().mockResolvedValueOnce(page([1], 'token-1'));

    const companies = await listAccountCompanies(fetchPage, { firstPageOnly: true });

    expect(companies.map((c) => c.id)).toEqual([1]);
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it('stops after the maximum number of pages', async () => {
    let n = 0;
    const fetchPage = vi.fn(async () => {
      n += 1;
      return page([n], `token-${n}`);
    });

    const companies = await listAccountCompanies(fetchPage);

    expect(fetchPage).toHaveBeenCalledTimes(10);
    expect(companies).toHaveLength(10);
  });

  it('throws when the response does not match the schema', async () => {
    const fetchPage = vi.fn().mockResolvedValueOnce({ companies: [{ id: 1 }] });

    await expect(listAccountCompanies(fetchPage)).rejects.toThrow();
  });
});

describe('fetchAccountApi', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('builds the URL from the API URL, path and query, and sends the token', async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({ id: 1 }) }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await fetchAccountApi(
      'https://api.example.com/base',
      '/hub/account/companies',
      'access-token',
      { query: { page_size: '100' }, headers: { 'User-Agent': 'test' } },
    );

    expect(result).toEqual({ id: 1 });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.example.com/base/hub/account/companies?page_size=100',
      expect.objectContaining({
        headers: { 'User-Agent': 'test', Authorization: 'Bearer access-token' },
      }),
    );
  });

  it('throws when the response is not ok', async () => {
    globalThis.fetch = vi.fn(async () => ({
      ok: false,
      status: 404,
      json: async () => ({}),
    })) as unknown as typeof fetch;

    await expect(
      fetchAccountApi('https://api.example.com', '/hub/account/users/me', 'access-token'),
    ).rejects.toThrow('freee /hub/account/users/me failed: 404');
  });
});
