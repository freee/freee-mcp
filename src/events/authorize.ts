import { EventsError } from '@modelcontextprotocol/server/ext/events';
import {
  ACCOUNT_COMPANIES_PATH,
  fetchAccountApi,
  getAccountApiBaseUrl,
  listAccountCompanies,
} from '../api/account.js';
import { TokenRefreshError } from '../auth/tokens.js';
import { FETCH_TIMEOUT_API_MS } from '../constants.js';
import { API_CONFIGS } from '../openapi/schema-loader.js';
import { getUserAgent } from '../server/user-agent.js';
import type { TokenStore } from '../storage/token-store.js';
import type { FreeeEventData } from './catalog.js';

/** 購読者に見せてよいイベントかを、購読者本人の freee トークンで確かめる。 */
export interface EventAuthorizer {
  /** 事業所に所属していなければ `Forbidden` を投げる。 */
  assertCompanyMember(userId: string, companyId: number): Promise<void>;
  /**
   * 申請の詳細を取得できるかを返す。判断できないとき（429、5xx、通信エラー）は例外を投げ、
   * 呼び出し側がカーソルを進めずに再試行できるようにする。
   */
  canView(userId: string, data: FreeeEventData, signal?: AbortSignal): Promise<boolean>;
}

function reauthorizationRequired(): EventsError {
  return new EventsError('forbidden', 'freee の認証が無効です。再度認証してください。');
}

export class FreeeEventAuthorizer implements EventAuthorizer {
  constructor(private readonly tokenStore: TokenStore) {}

  async assertCompanyMember(userId: string, companyId: number): Promise<void> {
    const accessToken = await this.accessToken(userId);
    const companies = await listAccountCompanies((query) =>
      fetchAccountApi(getAccountApiBaseUrl(), ACCOUNT_COMPANIES_PATH, accessToken, {
        query,
        headers: { 'User-Agent': getUserAgent() },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_API_MS),
      }),
    );
    if (!companies.some((company) => company.id === companyId)) {
      throw new EventsError('forbidden', `事業所 ${companyId} に所属していません。`);
    }
  }

  async canView(userId: string, data: FreeeEventData, signal?: AbortSignal): Promise<boolean> {
    const accessToken = await this.accessToken(userId);
    const timeout = AbortSignal.timeout(FETCH_TIMEOUT_API_MS);
    const response = await fetch(
      `${API_CONFIGS.accounting.baseUrl}${data.detail_path}?company_id=${data.company_id}`,
      {
        headers: { Authorization: `Bearer ${accessToken}`, 'User-Agent': getUserAgent() },
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      },
    );
    await response.body?.cancel();

    if (response.ok) return true;
    if (response.status === 403 || response.status === 404) return false;
    if (response.status === 401) throw reauthorizationRequired();
    throw new Error(`Event permission check failed: HTTP ${response.status}`);
  }

  private async accessToken(userId: string): Promise<string> {
    let accessToken: string | null;
    try {
      accessToken = await this.tokenStore.getValidAccessToken(userId);
    } catch (err) {
      if (err instanceof TokenRefreshError && (err.status === 400 || err.status === 401)) {
        throw reauthorizationRequired();
      }
      throw err;
    }
    if (!accessToken) throw reauthorizationRequired();
    return accessToken;
  }
}
