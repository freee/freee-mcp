---
"freee-mcp": patch
---

リモート MCP サーバーのリクエストログに、前段のプロキシが付けるクライアントの TLS フィンガープリント（JA4）を `tls_fingerprint` として記録するようにしました。

- 既定では `x-amzn-waf-ja4-fingerprint` ヘッダーを読みます。別のヘッダー名は `TLS_FINGERPRINT_HEADER` で指定できます
- JA4 の形式に合わない値は記録しません
