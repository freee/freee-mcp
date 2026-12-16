---
"freee-mcp": patch
---

リモート MCP サーバーで、認可リクエストに `scope` を含めないクライアント（Gemini Enterprise など）が `/mcp` を呼ぶと HTTP 500 になる問題を修正しました。`scope` 省略時は `mcp:read mcp:write` を付与し、すでに発行済みの `scope` が空のトークンもそのまま利用できます。
