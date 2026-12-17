import { z } from 'zod';
import { API_CONFIGS } from '../openapi/schema-loader.js';
import { getLogger } from '../server/logger.js';
import { formatResponseErrorInfo } from '../utils/error.js';

/**
 * freeeアカウント API（/hub/account/）。
 *
 * ログインユーザーの情報と、所属している事業所の一覧を返す。会計・人事労務などの API と違い、
 * プロダクトの利用権限に関係なく、所属しているすべての事業所を返す。必要なスコープも会計・人事労務の
 * users/me・companies と同じなので、ユーザーと事業所の取得にはこの API だけを使う。
 */
export const ACCOUNT_USERS_ME_PATH = '/hub/account/users/me';
export const ACCOUNT_COMPANIES_PATH = '/hub/account/companies';

const COMPANIES_PAGE_SIZE = 100;
// 所属事業所が極端に多いユーザーでも、取得が終わらなくならないようにする上限
const COMPANIES_MAX_PAGES = 10;

export const AccountUserSchema = z.object({
  id: z.number(),
});

const AccountCompanySchema = z.object({
  id: z.number(),
  display_name: z.string().nullable(),
  company_number: z.string().nullable(),
});

const AccountCompaniesPageSchema = z.object({
  data: z.array(AccountCompanySchema),
  next_page_token: z.string().nullable(),
});

export type AccountCompany = z.infer<typeof AccountCompanySchema>;

/**
 * freeeアカウント API の base URL。`service: account` と同じく、FREEE_API_BASE_URL_ACCOUNT で上書きできる。
 */
export function getAccountApiBaseUrl(): string {
  return API_CONFIGS.account.baseUrl;
}

/**
 * 事業所一覧を next_page_token が null になるまで取得する。
 *
 * 同じ事業所に複数の経路で参加しているユーザーでは、ページをまたいで同じ事業所が返ることがあるため、
 * 事業所 ID で重複を除く。
 *
 * @param fetchPage クエリを受け取り、1 ページ分のレスポンス（JSON）を返す関数
 * @param options.firstPageOnly 先頭のページだけを取得する（先頭の事業所だけが必要な場合）
 */
export async function listAccountCompanies(
  fetchPage: (query: Record<string, string>) => Promise<unknown>,
  options?: { firstPageOnly?: boolean },
): Promise<AccountCompany[]> {
  const companies = new Map<number, AccountCompany>();
  let pageToken: string | null = null;

  for (let page = 0; page < COMPANIES_MAX_PAGES; page++) {
    const query: Record<string, string> = { page_size: String(COMPANIES_PAGE_SIZE) };
    if (pageToken) {
      query.page_token = pageToken;
    }

    const parsed = AccountCompaniesPageSchema.parse(await fetchPage(query));
    for (const company of parsed.data) {
      if (!companies.has(company.id)) {
        companies.set(company.id, company);
      }
    }

    pageToken = parsed.next_page_token;
    if (!pageToken || options?.firstPageOnly) {
      return [...companies.values()];
    }
  }

  // 上限のページ数まで取得しても続きがある。返す一覧が欠けていることに気づけるようにする
  getLogger().warn(
    { maxPages: COMPANIES_MAX_PAGES, pageSize: COMPANIES_PAGE_SIZE, fetched: companies.size },
    'Company list truncated at the page limit',
  );
  return [...companies.values()];
}

/**
 * アクセストークンを直接使って freeeアカウント API を GET する。
 * makeApiRequest を通せない場面（OAuth のコールバックや CLI の初期設定）で使う。
 */
export async function fetchAccountApi(
  apiUrl: string,
  path: string,
  accessToken: string,
  options?: {
    query?: Record<string, string>;
    headers?: Record<string, string>;
    signal?: AbortSignal;
  },
): Promise<unknown> {
  // 他の呼び出しと同じく文字列でつなぐ（new URL(path, base) だと base 側の path が落ちる）
  const url = new URL(`${apiUrl}${path}`);
  for (const [key, value] of Object.entries(options?.query ?? {})) {
    url.searchParams.set(key, value);
  }

  const response = await fetch(url.toString(), {
    headers: { ...options?.headers, Authorization: `Bearer ${accessToken}` },
    signal: options?.signal,
  });
  if (!response.ok) {
    const errorInfo = await formatResponseErrorInfo(response);
    throw new Error(`freee ${path} failed: ${response.status} ${errorInfo}`);
  }
  return response.json();
}
