---
"freee-mcp": patch
---

ツール一覧が実行中に変わらないことを宣言（`tools.listChanged: false`）し、2026-07-28 のクライアントが開く `subscriptions/listen` がすぐ完了するようにしました。

- リモート版で、通知の来ない長時間接続が ingress のタイムアウトまで残らなくなります
- 0.39.0 の変更点の補足: 存在しないツール名の `tools/call` は、`isError: true` のツール結果ではなく JSON-RPC のエラー（-32602）で返ります（MCP 仕様どおりの扱い）
- 0.39.0 の変更点の補足: inputSchema の `additionalProperties: false` は、入れ子のオブジェクト（bulk ツールの `requests` の各要素）からもなくなりました。`query` / `body` には `propertyNames` が付きます
