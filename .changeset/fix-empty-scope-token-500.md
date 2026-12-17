---
"freee-mcp": patch
---

リモート MCP サーバーで、認可リクエストに `scope` を含めないクライアントが `/mcp` を呼ぶと HTTP 500 になる問題を修正しました。`scope` を省略した認可リクエストは `invalid_scope` エラーで拒否し、scope が空のトークンには 401 を返して再認可を促します。また、401 の `WWW-Authenticate` に `scope="mcp:read mcp:write"` を付けるようにしました。
