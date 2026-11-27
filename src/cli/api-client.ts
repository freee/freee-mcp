import { ACCOUNT_COMPANIES_PATH, fetchAccountApi, listAccountCompanies } from '../api/account.js';
import { getConfig } from '../config.js';
import { formatResponseErrorInfo } from '../utils/error.js';
import { CompaniesResponseSchema, type Company, HrUsersMeResponseSchema } from './types.js';

export async function fetchCompanies(accessToken: string): Promise<Company[]> {
  let companies: Company[] = [];
  try {
    // freee account API returns every company the user belongs to, regardless of product access
    companies = await fetchAccountCompanies(accessToken);
  } catch {
    // Account API failed - will fall back to accounting API below
  }
  if (companies.length === 0) {
    try {
      companies = await fetchAccountingCompanies(accessToken);
    } catch {
      // Accounting API failed - will fall back to HR API below
    }
  }
  if (companies.length === 0) {
    // Fall back to HR API when accounting API fails or returns no companies (e.g., HR-only users)
    try {
      companies = await fetchHrCompanies(accessToken);
    } catch {
      // HR API also failed - return empty array
    }
  }
  return companies;
}

async function fetchAccountCompanies(accessToken: string): Promise<Company[]> {
  const apiUrl = getConfig().freee.apiUrl;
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

async function fetchAccountingCompanies(accessToken: string): Promise<Company[]> {
  const response = await fetch(`${getConfig().freee.apiUrl}/api/1/companies`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const errorInfo = await formatResponseErrorInfo(response);
    throw new Error(`事業所一覧の取得に失敗しました: ${response.status} ${errorInfo}`);
  }

  const jsonData: unknown = await response.json();
  const parseResult = CompaniesResponseSchema.safeParse(jsonData);
  if (!parseResult.success) {
    throw new Error(`Invalid companies response format: ${parseResult.error.message}`);
  }
  return parseResult.data.companies || [];
}

async function fetchHrCompanies(accessToken: string): Promise<Company[]> {
  const response = await fetch(`${getConfig().freee.apiUrl}/hr/api/v1/users/me`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const errorInfo = await formatResponseErrorInfo(response);
    throw new Error(`事業所一覧の取得に失敗しました（HR API）: ${response.status} ${errorInfo}`);
  }

  const jsonData: unknown = await response.json();
  const parseResult = HrUsersMeResponseSchema.safeParse(jsonData);
  if (!parseResult.success) {
    throw new Error(`Invalid HR users/me response format: ${parseResult.error.message}`);
  }

  const hrCompanies = parseResult.data.companies || [];
  return hrCompanies.map((c) => ({
    id: c.id,
    name: c.name,
    name_kana: c.name_kana ?? null,
    // HR API's display_name is the employee's name, not the company's.
    // Use company name instead to match what accounting API returns.
    display_name: c.name || `事業所 ${c.id}`,
    role: c.role,
  }));
}
