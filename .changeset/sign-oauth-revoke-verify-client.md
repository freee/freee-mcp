---
"freee-mcp": patch
---

freee サイン のリモート MCP サーバーの `/revoke` で、refresh token が認証した client に発行されたものかを確かめるようにしました。別の client に発行された token は失効させません (応答はこれまでどおり 200 です)。
