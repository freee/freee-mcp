import {
  ACCOUNT_COMPANIES_PATH,
  fetchAccountApi,
  getAccountApiBaseUrl,
  listAccountCompanies,
} from '../api/account.js';
import type { Company } from './types.js';

/**
 * Lists every company the user belongs to from the freee account API,
 * regardless of which products the user can use.
 */
export async function fetchCompanies(accessToken: string): Promise<Company[]> {
  const apiUrl = getAccountApiBaseUrl();
  const companies = await listAccountCompanies((query) =>
    fetchAccountApi(apiUrl, ACCOUNT_COMPANIES_PATH, accessToken, {
      query,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
  // freee account API has neither the official name (name) nor the user's role
  return companies.map((c) => ({
    id: c.id,
    name: null,
    display_name: c.display_name || `事業所 ${c.id}`,
  }));
}
