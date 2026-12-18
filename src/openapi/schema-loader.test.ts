import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import type { MinimalSchema } from './minimal-types.js';
import {
  _resetApiConfigs,
  API_CONFIGS,
  type ApiType,
  isMcpOnlyPath,
  listAllAvailablePaths,
  validatePathForService,
} from './schema-loader.js';

describe('schema-loader', () => {
  describe('API_CONFIGS', () => {
    const apiTypes: ApiType[] = [
      'accounting',
      'hr',
      'invoice',
      'pm',
      'sm',
      'it_management',
      'fixed_asset_management',
      'receivable_management',
      'account',
      'partner_management',
      'survey',
      'launch',
      'employee_evaluation',
      'employee_master',
      'tax_return',
    ];

    it.each(apiTypes)('should return config for %s API', (apiType) => {
      const config = API_CONFIGS[apiType];

      expect(config).toBeDefined();
      expect(config.schema).toBeDefined();
      expect(config.schema.paths).toBeDefined();
      expect(config.baseUrl).toMatch(/^https:\/\/api\.freee\.co\.jp/);
      // 表示名は原則 freee 接頭辞付きだが、プロダクト名が無いドメイン（人事評価）は
      // 接頭辞を付けない。共通する形は末尾の ' API' のみ。
      expect(config.name).toMatch(/ API$/);
    });

    it('should return undefined for unknown API type', () => {
      // biome-ignore lint/suspicious/noExplicitAny: testing access with unknown key
      const config = (API_CONFIGS as any).unknown;
      expect(config).toBeUndefined();
    });

    it('should enumerate all API types with Object.keys', () => {
      const keys = Object.keys(API_CONFIGS);
      expect(keys).toEqual(expect.arrayContaining(apiTypes));
      expect(keys.length).toBe(apiTypes.length);
    });
  });

  describe('validatePathForService', () => {
    it('should validate existing path in accounting API', () => {
      const result = validatePathForService('GET', '/api/1/deals', 'accounting');

      expect(result.isValid).toBe(true);
      expect(result.apiType).toBe('accounting');
      expect(result.baseUrl).toBe('https://api.freee.co.jp');
    });

    it('should validate path with parameters', () => {
      const result = validatePathForService('GET', '/api/1/deals/123', 'accounting');

      expect(result.isValid).toBe(true);
      expect(result.actualPath).toBe('/api/1/deals/123');
    });

    it('should return invalid for non-existent path', () => {
      const result = validatePathForService('GET', '/api/1/nonexistent', 'accounting');

      expect(result.isValid).toBe(false);
      expect(result.message).toContain('not found');
    });

    it('should search across all APIs when service is not specified', () => {
      const result = validatePathForService('GET', '/api/1/deals');

      expect(result.isValid).toBe(true);
      expect(result.apiType).toBe('accounting');
    });

    it('should validate HR API paths', () => {
      const result = validatePathForService('GET', '/api/v1/employees', 'hr');

      expect(result.isValid).toBe(true);
      expect(result.apiType).toBe('hr');
      expect(result.baseUrl).toBe('https://api.freee.co.jp/hr');
    });

    it('should validate IT management API paths', () => {
      const result = validatePathForService('GET', '/hub/it_management/members', 'it_management');

      expect(result.isValid).toBe(true);
      expect(result.apiType).toBe('it_management');
      expect(result.baseUrl).toBe('https://api.freee.co.jp');
    });

    it('should validate fixed asset management API paths', () => {
      const result = validatePathForService(
        'GET',
        '/hub/fixed_asset_management/fixed_assets/123',
        'fixed_asset_management',
      );

      expect(result.isValid).toBe(true);
      expect(result.apiType).toBe('fixed_asset_management');
      expect(result.baseUrl).toBe('https://api.freee.co.jp');
    });

    it('should validate receivable management API paths', () => {
      const result = validatePathForService(
        'GET',
        '/hub/receivable_management/receivables/123',
        'receivable_management',
      );

      expect(result.isValid).toBe(true);
      expect(result.apiType).toBe('receivable_management');
      expect(result.baseUrl).toBe('https://api.freee.co.jp');
    });

    it('should validate receivable management allocation post action', () => {
      const result = validatePathForService(
        'POST',
        '/hub/receivable_management/allocations/123/post',
        'receivable_management',
      );

      expect(result.isValid).toBe(true);
      expect(result.apiType).toBe('receivable_management');
    });

    it('should validate account API paths', () => {
      const usersMe = validatePathForService('GET', '/hub/account/users/me', 'account');
      expect(usersMe.isValid).toBe(true);
      expect(usersMe.apiType).toBe('account');
      expect(usersMe.baseUrl).toBe('https://api.freee.co.jp');

      const companies = validatePathForService('GET', '/hub/account/companies', 'account');
      expect(companies.isValid).toBe(true);
      expect(companies.apiType).toBe('account');
    });

    it('should return serialization metadata for referenced IT management parameters', () => {
      const result = validatePathForService(
        'GET',
        '/hub/it_management/application_accounts',
        'it_management',
      );

      expect(result.operation?.parameters).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            name: 'page_token',
            in: 'query',
            type: 'string',
            explode: false,
          }),
        ]),
      );
    });

    it('should return serialization metadata for array parameters', () => {
      const result = validatePathForService('GET', '/api/1/journals', 'accounting');

      expect(result.operation?.parameters).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            name: 'visible_tags[]',
            in: 'query',
            type: 'array',
            style: 'form',
            explode: true,
          }),
        ]),
      );
    });

    it('should validate survey API paths', () => {
      const result = validatePathForService('GET', '/hub/survey/base_surveys', 'survey');

      expect(result.isValid).toBe(true);
      expect(result.apiType).toBe('survey');
      expect(result.baseUrl).toBe('https://api.freee.co.jp');
    });

    it('should validate launch API paths', () => {
      const result = validatePathForService('GET', '/hub/launch/kaigyo_application', 'launch');

      expect(result.isValid).toBe(true);
      expect(result.apiType).toBe('launch');
      expect(result.baseUrl).toBe('https://api.freee.co.jp');
    });

    it('should validate the launch PATCH operation', () => {
      const result = validatePathForService('PATCH', '/hub/launch/kaigyo_application', 'launch');

      expect(result.isValid).toBe(true);
      expect(result.apiType).toBe('launch');
    });

    it('should validate employee evaluation API paths', () => {
      const result = validatePathForService(
        'GET',
        '/hub/employee_evaluation/evaluation_results',
        'employee_evaluation',
      );

      expect(result.isValid).toBe(true);
      expect(result.apiType).toBe('employee_evaluation');
      expect(result.baseUrl).toBe('https://api.freee.co.jp');
    });

    it.each([
      ['survey', '/hub/launch/kaigyo_application'],
      ['survey', '/hub/employee_evaluation/evaluation_results'],
      ['launch', '/hub/survey/base_surveys'],
      ['employee_evaluation', '/hub/survey/base_surveys'],
    ] as [
      ApiType,
      string,
    ][])('should not resolve %s against another mcp-only domain path %s', (service, path) => {
      const result = validatePathForService('GET', path, service);

      expect(result.isValid).toBe(false);
    });

    it.each([
      '/hub/tax_return/corporate',
      '/hub/tax_return/corporate/office_info/10',
      '/hub/tax_return/corporate/sheet/national/10/schedule_1_blue',
      '/hub/tax_return/corporate/sheet/local/10/local_form_6/13000/13109',
      '/hub/tax_return/corporate/sheet/financial_statements/10/bs',
    ])('should validate tax return API path %s', (path) => {
      const result = validatePathForService('GET', path, 'tax_return');

      expect(result.isValid).toBe(true);
      expect(result.apiType).toBe('tax_return');
      expect(result.baseUrl).toBe('https://api.freee.co.jp');
    });

    it.each([
      '/hub/tax_return/corporate/sheet/national/10/10100100',
      '/hub/tax_return/corporate/sheet/local/10/206000000/13000/13109',
      '/hub/tax_return/corporate/sheet/financial_statements/10/balance_sheet',
    ])('should attach XML accept metadata to tax return sheet path %s', (path) => {
      const sheet = validatePathForService('GET', path, 'tax_return');
      expect(sheet.operation?.accept).toBe('application/xml');
    });

    it.each([
      '/hub/tax_return/corporate',
      '/hub/tax_return/corporate/office_info/10',
    ])('should not attach XML accept metadata to JSON tax return path %s', (path) => {
      const result = validatePathForService('GET', path, 'tax_return');

      expect(result.operation?.accept).toBeUndefined();
    });

    it('should reject unsupported write methods for tax return API', () => {
      const result = validatePathForService('POST', '/hub/tax_return/corporate', 'tax_return');

      expect(result.isValid).toBe(false);
    });

    it('should be case-insensitive for HTTP methods', () => {
      const result = validatePathForService('get', '/api/1/deals', 'accounting');

      expect(result.isValid).toBe(true);
    });

    it('should reject path containing smuggled query string', () => {
      const result = validatePathForService(
        'GET',
        '/api/1/deals/123?company_id=99999',
        'accounting',
      );

      expect(result.isValid).toBe(false);
      expect(result.message).toContain('not found');
    });

    it('should reject path containing fragment', () => {
      const result = validatePathForService('GET', '/api/1/deals/123#frag', 'accounting');

      expect(result.isValid).toBe(false);
    });

    it('should reject smuggled query string when searching across all APIs', () => {
      const result = validatePathForService('GET', '/api/1/deals/123?company_id=99999');

      expect(result.isValid).toBe(false);
    });
  });

  describe('validatePathForService - path parameter validation', () => {
    it.each([
      ['encoded traversal', '/api/1/companies/..%2f2002'],
      ['dot segment', '/api/1/deals/..'],
      ['encoded dot segment', '/api/1/deals/%2e%2e'],
      ['non-numeric value', '/api/1/deals/abc'],
      ['signed number', '/api/1/deals/-1'],
    ])('should reject an integer path parameter with %s', (_label, path) => {
      const result = validatePathForService('GET', path, 'accounting');

      expect(result.isValid).toBe(false);
      expect(result.message).toContain('must contain digits only');
    });

    it('should reject a malformed path parameter when searching across all APIs', () => {
      const result = validatePathForService('GET', '/api/1/companies/..%2f2002');

      expect(result.isValid).toBe(false);
      expect(result.message).toContain("Path parameter 'id'");
    });

    it.each([
      ['encoded slash', '/api/1/partners/code/a%2fb'],
      ['encoded backslash', '/api/1/partners/code/a%5cb'],
      ['encoded dot segment', '/api/1/partners/code/%2E%2E'],
    ])('should not restrict a string path parameter with %s', (_label, path) => {
      // The freee API accepts these in `{code}` ('/api/1/partners/code/{code}' only supports PUT),
      // so rejecting them would be a breaking change. Dot segments are rejected in makeApiRequest.
      expect(validatePathForService('PUT', path, 'accounting').isValid).toBe(true);
    });

    it('should accept ordinary string path parameters', () => {
      expect(
        validatePathForService('PUT', '/api/1/partners/code/P-001', 'accounting').isValid,
      ).toBe(true);
      expect(
        validatePathForService(
          'PUT',
          '/api/1/partners/code/%E5%8F%96%E5%BC%95%E5%85%88',
          'accounting',
        ).isValid,
      ).toBe(true);
      expect(
        validatePathForService('GET', '/api/v1/employees/1/work_records/2026-11-18', 'hr').isValid,
      ).toBe(true);
    });

    it('should not treat a schema template as a concrete path', () => {
      const result = validatePathForService('GET', '/api/1/deals/{id}', 'accounting');

      expect(result.isValid).toBe(false);
    });
  });

  describe('validatePathForService - companyIdInPath', () => {
    it.each([
      ['/api/1/companies/{id}', '/api/1/companies/1001', 'accounting'],
      ['/api/1/taxes/companies/{company_id}', '/api/1/taxes/companies/1001', 'accounting'],
      ['/api/v1/companies/{company_id}/employees', '/api/v1/companies/1001/employees', 'hr'],
    ] as const)('should extract the company id from %s', (_schemaPath, path, service) => {
      const result = validatePathForService('GET', path, service);

      expect(result.isValid).toBe(true);
      expect(result.companyIdInPath).toBe('1001');
    });

    it('should not report a company id for paths whose id is not a company', () => {
      expect(validatePathForService('GET', '/api/1/deals/1001', 'accounting').companyIdInPath).toBe(
        undefined,
      );
      expect(
        validatePathForService('GET', '/hub/it_management/product_companies/abc', 'it_management')
          .companyIdInPath,
      ).toBe(undefined);
    });
  });

  describe('resolveBaseUrl (env var overrides)', () => {
    const envVarNames = [
      'FREEE_API_BASE_URL_ACCOUNTING',
      'FREEE_API_BASE_URL_HR',
      'FREEE_API_BASE_URL_INVOICE',
      'FREEE_API_BASE_URL_PM',
      'FREEE_API_BASE_URL_SM',
      'FREEE_API_BASE_URL_IT_MANAGEMENT',
      'FREEE_API_BASE_URL_FIXED_ASSET_MANAGEMENT',
      'FREEE_API_BASE_URL_RECEIVABLE_MANAGEMENT',
      'FREEE_API_BASE_URL_ACCOUNT',
      'FREEE_API_BASE_URL_PARTNER_MANAGEMENT',
      'FREEE_API_BASE_URL_SURVEY',
      'FREEE_API_BASE_URL_LAUNCH',
      'FREEE_API_BASE_URL_EMPLOYEE_EVALUATION',
      'FREEE_API_BASE_URL_TAX_RETURN',
    ];

    afterEach(() => {
      for (const name of envVarNames) {
        delete process.env[name];
      }
      _resetApiConfigs();
    });

    it('should use default base URL when no env vars are set', () => {
      _resetApiConfigs();
      expect(API_CONFIGS.accounting.baseUrl).toBe('https://api.freee.co.jp');
      expect(API_CONFIGS.hr.baseUrl).toBe('https://api.freee.co.jp/hr');
      expect(API_CONFIGS.invoice.baseUrl).toBe('https://api.freee.co.jp/iv');
      expect(API_CONFIGS.pm.baseUrl).toBe('https://api.freee.co.jp/pm');
      expect(API_CONFIGS.sm.baseUrl).toBe('https://api.freee.co.jp/sm');
      expect(API_CONFIGS.it_management.baseUrl).toBe('https://api.freee.co.jp');
      expect(API_CONFIGS.fixed_asset_management.baseUrl).toBe('https://api.freee.co.jp');
      expect(API_CONFIGS.receivable_management.baseUrl).toBe('https://api.freee.co.jp');
      expect(API_CONFIGS.account.baseUrl).toBe('https://api.freee.co.jp');
      expect(API_CONFIGS.tax_return.baseUrl).toBe('https://api.freee.co.jp');
    });

    it('should override with per-service env var', () => {
      process.env.FREEE_API_BASE_URL_HR = 'https://staging.example.com/hr';
      _resetApiConfigs();
      expect(API_CONFIGS.hr.baseUrl).toBe('https://staging.example.com/hr');
    });

    it('should not affect other services when one is overridden', () => {
      process.env.FREEE_API_BASE_URL_HR = 'https://staging.example.com/hr';
      _resetApiConfigs();
      expect(API_CONFIGS.accounting.baseUrl).toBe('https://api.freee.co.jp');
      expect(API_CONFIGS.invoice.baseUrl).toBe('https://api.freee.co.jp/iv');
      expect(API_CONFIGS.pm.baseUrl).toBe('https://api.freee.co.jp/pm');
      expect(API_CONFIGS.sm.baseUrl).toBe('https://api.freee.co.jp/sm');
      expect(API_CONFIGS.it_management.baseUrl).toBe('https://api.freee.co.jp');
      expect(API_CONFIGS.fixed_asset_management.baseUrl).toBe('https://api.freee.co.jp');
      expect(API_CONFIGS.receivable_management.baseUrl).toBe('https://api.freee.co.jp');
      expect(API_CONFIGS.account.baseUrl).toBe('https://api.freee.co.jp');
    });

    it('should override receivable management base URL with its env var', () => {
      process.env.FREEE_API_BASE_URL_RECEIVABLE_MANAGEMENT = 'https://staging.example.com';
      _resetApiConfigs();
      expect(API_CONFIGS.receivable_management.baseUrl).toBe('https://staging.example.com');
      expect(API_CONFIGS.fixed_asset_management.baseUrl).toBe('https://api.freee.co.jp');
    });

    it('should override account base URL with its env var', () => {
      process.env.FREEE_API_BASE_URL_ACCOUNT = 'https://staging.example.com';
      _resetApiConfigs();
      expect(API_CONFIGS.account.baseUrl).toBe('https://staging.example.com');
      expect(API_CONFIGS.receivable_management.baseUrl).toBe('https://api.freee.co.jp');
    });

    it('should strip trailing slashes from env var values', () => {
      process.env.FREEE_API_BASE_URL_ACCOUNTING = 'https://staging.example.com/';
      _resetApiConfigs();
      expect(API_CONFIGS.accounting.baseUrl).toBe('https://staging.example.com');
    });

    it('should propagate overridden baseUrl through validatePathForService', () => {
      process.env.FREEE_API_BASE_URL_ACCOUNTING = 'https://staging.example.com';
      _resetApiConfigs();
      const result = validatePathForService('GET', '/api/1/deals', 'accounting');
      expect(result.isValid).toBe(true);
      expect(result.baseUrl).toBe('https://staging.example.com');
    });

    it('should override the tax return API with its per-service env var', () => {
      process.env.FREEE_API_BASE_URL_TAX_RETURN = 'https://staging.example.com/tax-return/';
      _resetApiConfigs();

      expect(API_CONFIGS.tax_return.baseUrl).toBe('https://staging.example.com/tax-return');
    });
  });

  describe('listAllAvailablePaths', () => {
    it('should return paths for all APIs', () => {
      const paths = listAllAvailablePaths();

      expect(paths).toContain('freee会計 API');
      expect(paths).toContain('freee人事労務 API');
      expect(paths).toContain('freee請求書 API');
      expect(paths).toContain('freee工数管理 API');
      expect(paths).toContain('freee販売 API');
      expect(paths).toContain('freee固定資産 API');
      expect(paths).toContain('freee債権管理 API');
      expect(paths).toContain('freeeアカウント API');
      expect(paths).toContain('freee申告 API');
    });

    it('should include HTTP methods', () => {
      const paths = listAllAvailablePaths();

      expect(paths).toMatch(/GET|POST|PUT|DELETE|PATCH/);
    });

    it('should include API paths', () => {
      const paths = listAllAvailablePaths();

      expect(paths).toContain('/api/1/deals');
    });

    it('should include mcp-only paths by default', () => {
      const paths = listAllAvailablePaths();

      expect(paths).toContain('/hub/survey/base_surveys');
      expect(paths).toContain('/hub/launch/kaigyo_application');
      expect(paths).toContain('/hub/employee_evaluation/evaluation_results');
    });

    it('should exclude mcp-only paths and their now-empty sections when excludeMcpOnly is set', () => {
      const paths = listAllAvailablePaths({ excludeMcpOnly: true });

      expect(paths).not.toContain('/hub/survey/');
      expect(paths).not.toContain('/hub/launch/');
      expect(paths).not.toContain('/hub/employee_evaluation/');
      expect(paths).not.toContain('freeeサーベイ API');
      // mcp-only 以外は残る
      expect(paths).toContain('/api/1/deals');
      expect(paths).toContain('/hub/it_management/');
      expect(paths).toContain('/hub/tax_return/');
    });

    it('should cache each variant independently', () => {
      const excluded = listAllAvailablePaths({ excludeMcpOnly: true });
      const all = listAllAvailablePaths();

      expect(all).not.toBe(excluded);
      expect(all).toContain('/hub/survey/base_surveys');
      expect(listAllAvailablePaths({ excludeMcpOnly: true })).toBe(excluded);
    });
  });

  describe('isMcpOnlyPath', () => {
    it('should return true for mcp-only survey paths', () => {
      expect(isMcpOnlyPath('/hub/survey/base_surveys')).toBe(true);
    });

    // mcp-only 判定は service ではなくパス単位。pathPrefix でサービスを分けても
    // mcponly ソース全体が対象であり続けることを担保する。
    it('should return true for every mcp-only domain, not just survey', () => {
      expect(isMcpOnlyPath('/hub/launch/kaigyo_application')).toBe(true);
      expect(isMcpOnlyPath('/hub/employee_evaluation/evaluation_results')).toBe(true);
    });

    it('should match mcp-only paths with path parameters', () => {
      expect(isMcpOnlyPath('/hub/survey/surveys/10')).toBe(true);
      expect(isMcpOnlyPath('/hub/survey/base_surveys/1/surveys')).toBe(true);
    });

    it('should return false for non-mcp-only paths', () => {
      expect(isMcpOnlyPath('/api/1/deals')).toBe(false);
      expect(isMcpOnlyPath('/hub/it_management/members')).toBe(false);
      expect(isMcpOnlyPath('/hub/fixed_asset_management/fixed_assets')).toBe(false);
      expect(isMcpOnlyPath('/hub/receivable_management/receivables')).toBe(false);
      expect(isMcpOnlyPath('/hub/account/users/me')).toBe(false);
      expect(isMcpOnlyPath('/hub/tax_return/corporate')).toBe(false);
    });

    it('should not match query-smuggling attempts against mcp-only paths', () => {
      expect(isMcpOnlyPath('/hub/survey/surveys/10?company_id=999')).toBe(false);
    });
  });

  describe('mcponly schema source coverage', () => {
    const mcponly: MinimalSchema = JSON.parse(
      readFileSync(new URL('../../openapi/minimal/mcponly.json', import.meta.url), 'utf-8'),
    );
    const mcpOnlySchemaPaths = Object.keys(mcponly.paths);

    function servicesClaiming(schemaPath: string): ApiType[] {
      return (Object.keys(API_CONFIGS) as ApiType[]).filter(
        (apiType) => schemaPath in API_CONFIGS[apiType].schema.paths,
      );
    }

    it('should have at least one path to check', () => {
      expect(mcpOnlySchemaPaths.length).toBeGreaterThan(0);
    });

    it.each(mcpOnlySchemaPaths)('should have exactly one service claiming %s', (schemaPath) => {
      expect(servicesClaiming(schemaPath)).toHaveLength(1);
    });
  });
});
