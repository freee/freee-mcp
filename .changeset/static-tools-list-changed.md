---
"freee-mcp": minor
---

MCP TypeScript SDK v2 への移行（MCP プロトコル revision 2026-07-28 への対応）を、0.39.0 の内容で再度取り込みました。あわせて、ツール一覧が実行中に変わらないことを宣言（`tools.listChanged: false`）するようにしました。

- 2026-07-28 のクライアントが開く `subscriptions/listen` は、すぐに完了します。リモート版で、通知の来ない長時間接続が ingress のタイムアウトまで残らなくなります
- そのほかの変更点（`GET` / `DELETE /mcp` の 405、inputSchema の JSON Schema 2020-12 化、zod v4 の検証エラーの文言）は 0.39.0 と同じです
