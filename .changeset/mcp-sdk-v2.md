---
"freee-mcp": minor
---

MCP TypeScript SDK v2 に移行し、MCP プロトコル revision 2026-07-28 に対応

- stdio / remote (HTTP) の両方で、2026-07-28 の接続（`server/discover`）と従来の 2025 年版の接続の両方を受け付けるようにした
- remote の `GET` / `DELETE /mcp` は 405（`Allow: POST`）を返すようになった。ステートレスなサーバーのため、単独の SSE ストリームとセッションは提供しない
- 公開する inputSchema の JSON Schema が draft-07 から 2020-12 になり、トップレベルの `additionalProperties: false` がなくなった。未知の引数は従来どおり取り除いてから実行するため、ツールの動作は変わらない
- 引数の検証エラーのメッセージが zod v4 の文言になった（例: `Expected number, received string` → `Invalid input: expected number, received string`）
- OAuth 認可フローは変更なし
