---
"freee-mcp": patch
---

freee サイン のリモート MCP サーバーの `/token` (authorization_code) で、認可リクエストの redirect_uri とトークンリクエストの redirect_uri を照合するようにしました。既定は計測のみ (shadow) で、照合の結果を `mcp_token_redirect_uri_check` の log に出し、交換は続けます。環境変数 `SIGN_TOKEN_REDIRECT_URI_ENFORCE=true` のときだけ、不一致や省略 (認可リクエストに redirect_uri を含めたのにトークンリクエストで省いた場合) を `invalid_grant` で拒否します。
