import { randomUUID } from 'node:crypto';
import type { OAuthRegisteredClientsStore } from '@modelcontextprotocol/sdk/server/auth/clients.js';
import { InvalidGrantError } from '@modelcontextprotocol/sdk/server/auth/errors.js';
import type {
  AuthorizationParams,
  OAuthServerProvider,
} from '@modelcontextprotocol/sdk/server/auth/provider.js';
import type { AuthInfo } from '@modelcontextprotocol/sdk/server/auth/types.js';
import type {
  OAuthClientInformationFull,
  OAuthTokenRevocationRequest,
  OAuthTokens,
} from '@modelcontextprotocol/sdk/shared/auth.js';
import type { Response } from 'express';
import type { RedisClientStore } from '../../server/client-store.js';
import { signAccessToken, verifyAccessToken as verifyJwt } from '../../server/jwt.js';
import { getLogger } from '../../server/logger.js';
import { parseScopes, requireRequestedScopes } from '../../server/mcp-scopes.js';
import type { OAuthStateStore } from '../../server/oauth-store.js';
import { getCurrentRecorder } from '../../server/request-context.js';
import {
  classifyClientFamily,
  classifyRedirectUriCheck,
  isRejectedRedirectUriCheck,
  TOKEN_REDIRECT_URI_CHECK_EVENT,
} from '../../server/token-redirect-uri-check.js';
import { SIGN_CALLBACK_PATH } from '../config.js';
import type { SignTokenStore } from './sign-redis-token-store.js';

interface SignOAuthProviderDeps {
  clientStore: RedisClientStore;
  oauthStore: OAuthStateStore;
  tokenStore: SignTokenStore;
  jwtSecret: string;
  issuerUrl: string;
  signClientId: string;
  signAuthorizationEndpoint: string;
  signScope: string;
  callbackBaseUrl: string;
  /**
   * When false (default), the /token redirect_uri check runs in shadow mode:
   * the result is logged and the exchange proceeds. SIGN_TOKEN_REDIRECT_URI_ENFORCE.
   */
  tokenRedirectUriEnforce?: boolean;
}

const ACCESS_TOKEN_EXPIRES_IN = 3600;

export class SignOAuthProvider implements OAuthServerProvider {
  private readonly deps: SignOAuthProviderDeps;

  constructor(deps: SignOAuthProviderDeps) {
    this.deps = deps;
  }

  get clientsStore(): OAuthRegisteredClientsStore {
    return this.deps.clientStore;
  }

  async authorize(
    client: OAuthClientInformationFull,
    params: AuthorizationParams,
    res: Response,
  ): Promise<void> {
    const scopes = requireRequestedScopes(params.scopes);
    const sessionId = randomUUID();

    // Sign は PKCE 非対応。callback で読まれないため空文字列で型を通すだけ
    await this.deps.oauthStore.saveSession(sessionId, {
      clientId: client.client_id,
      redirectUri: params.redirectUri,
      redirectUriInRequest: hasRedirectUriParam(res),
      codeChallenge: params.codeChallenge,
      state: params.state || '',
      scopes: scopes,
      freeePkceVerifier: '',
      resource: params.resource?.href,
    });

    const signCallbackUri = `${this.deps.callbackBaseUrl}${SIGN_CALLBACK_PATH}`;
    const signParams = new URLSearchParams({
      response_type: 'code',
      client_id: this.deps.signClientId,
      redirect_uri: signCallbackUri,
      scope: this.deps.signScope,
      state: sessionId,
    });

    res.redirect(302, `${this.deps.signAuthorizationEndpoint}?${signParams.toString()}`);
  }

  async challengeForAuthorizationCode(
    _client: OAuthClientInformationFull,
    authorizationCode: string,
  ): Promise<string> {
    const codeData = await this.deps.oauthStore.getAuthCode(authorizationCode);
    if (!codeData) {
      throw new InvalidGrantError('Authorization code not found or expired');
    }
    return codeData.codeChallenge;
  }

  async exchangeAuthorizationCode(
    client: OAuthClientInformationFull,
    authorizationCode: string,
    _codeVerifier?: string,
    redirectUri?: string,
    _resource?: URL,
  ): Promise<OAuthTokens> {
    const codeData = await this.deps.oauthStore.consumeAuthCode(authorizationCode);
    if (!codeData) {
      throw new InvalidGrantError('Authorization code not found or already used');
    }

    if (codeData.clientId !== client.client_id) {
      throw new InvalidGrantError('Authorization code was not issued to this client');
    }

    // RFC 6749 §4.1.3: redirect_uri is required when it was included in the
    // authorization request, and when present it must be identical to the
    // value used there. Codes saved before this check existed have no flag,
    // so for them redirect_uri is only compared when the client sends it.
    //
    // Rejection is gated by SIGN_TOKEN_REDIRECT_URI_ENFORCE (default off). In
    // shadow mode every exchange is logged (match included, as the
    // denominator) and continues, so the impact can be measured first.
    const check = classifyRedirectUriCheck(
      codeData.redirectUri,
      redirectUri,
      codeData.redirectUriInRequest,
    );
    const enforced = this.deps.tokenRedirectUriEnforce === true;
    getLogger().info(
      {
        event: TOKEN_REDIRECT_URI_CHECK_EVENT,
        client_id: client.client_id,
        result: check.result,
        mismatch_type: check.mismatch_type,
        client_family: classifyClientFamily(getCurrentRecorder()?.userAgent),
        enforced,
      },
      'mcp token redirect_uri check',
    );
    if (enforced && isRejectedRedirectUriCheck(check)) {
      throw new InvalidGrantError(
        check.result === 'omitted'
          ? 'redirect_uri is required for this authorization code'
          : 'redirect_uri does not match the authorization request',
      );
    }

    return this.issueTokens(codeData.userId, client.client_id, codeData.scopes);
  }

  async exchangeRefreshToken(
    client: OAuthClientInformationFull,
    refreshToken: string,
    scopes?: string[],
    _resource?: URL,
  ): Promise<OAuthTokens> {
    // Read first (non-destructive) to validate before consuming
    const tokenData = await this.deps.oauthStore.getRefreshToken(refreshToken);
    if (!tokenData) {
      throw new InvalidGrantError('Invalid or expired refresh token');
    }

    if (tokenData.clientId !== client.client_id) {
      throw new InvalidGrantError('Refresh token was issued to a different client');
    }

    // Refresh tokens issued before `/authorize` began requiring `scope` carry
    // no scope. Reject them before consuming so the client re-authorizes
    // instead of receiving an access token that verifyAccessToken rejects.
    if (parseScopes(tokenData.scopes).length === 0) {
      throw new InvalidGrantError('Refresh token has no scope; re-authorization is required');
    }

    if (scopes && !scopes.every((s) => tokenData.scopes.includes(s))) {
      throw new InvalidGrantError('Requested scopes exceed originally granted scopes');
    }

    // Consume only after validation passes
    const consumed = await this.deps.oauthStore.consumeRefreshToken(refreshToken);
    if (!consumed) {
      throw new InvalidGrantError('Refresh token already used');
    }

    const grantedScopes = scopes || tokenData.scopes;
    return this.issueTokens(tokenData.userId, client.client_id, grantedScopes);
  }

  async verifyAccessToken(token: string): Promise<AuthInfo> {
    // Sign tokens omit audience enforcement; verify accepts any `aud`.
    const payload = await verifyJwt(token, this.deps.jwtSecret, this.deps.issuerUrl, undefined);
    return {
      token,
      clientId: payload.client_id,
      scopes: parseScopes(payload.scope),
      expiresAt: payload.exp,
      extra: {
        userId: payload.sub,
        tokenStore: this.deps.tokenStore,
      },
    };
  }

  async revokeToken(
    client: OAuthClientInformationFull,
    request: OAuthTokenRevocationRequest,
  ): Promise<void> {
    // RFC 7009 §2.1: only revoke tokens issued to the authenticated client.
    // A token issued to another client is treated like an unknown token and
    // the endpoint still answers 200 (§2.2), so a client cannot learn whether
    // a token it does not own exists.
    const tokenData = await this.deps.oauthStore.getRefreshToken(request.token);
    if (!tokenData || tokenData.clientId !== client.client_id) {
      return;
    }
    await this.deps.oauthStore.revokeRefreshToken(request.token);
  }

  private async issueTokens(
    userId: string,
    clientId: string,
    scopes: string[],
  ): Promise<OAuthTokens> {
    // Defense in depth: never sign a token verifyAccessToken would reject.
    if (parseScopes(scopes).length === 0) {
      throw new InvalidGrantError('No scope was granted; re-authorization is required');
    }
    const scope = scopes.join(' ');
    // Sign tokens use the issuer URL as a self-audience (defense in depth).
    const jwt = await signAccessToken(
      { sub: userId, scope, clientId },
      this.deps.jwtSecret,
      this.deps.issuerUrl,
      this.deps.issuerUrl,
    );

    const refreshToken = randomUUID();
    await this.deps.oauthStore.saveRefreshToken(refreshToken, {
      userId,
      clientId,
      scopes,
    });

    return {
      access_token: jwt,
      token_type: 'bearer',
      expires_in: ACCESS_TOKEN_EXPIRES_IN,
      scope,
      refresh_token: refreshToken,
    };
  }
}

// The SDK resolves an omitted redirect_uri to the client's only registered URI
// before calling authorize(), so read the raw request to know whether the client
// actually sent it. The SDK parses the body for POST and the query otherwise.
function hasRedirectUriParam(res: Response): boolean {
  const req = res.req;
  if (!req) return false;
  const raw: unknown = req.method === 'POST' ? req.body : req.query;
  if (typeof raw !== 'object' || raw === null) return false;
  return typeof (raw as Record<string, unknown>).redirect_uri === 'string';
}
