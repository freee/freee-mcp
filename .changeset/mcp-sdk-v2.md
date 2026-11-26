---
"freee-mcp": minor
---

MCP TypeScript SDK v2 に移行し、MCP プロトコル revision 2026-07-28 に対応

- stdio / remote (HTTP) の両方で、2026-07-28 の接続（`server/discover`）と従来の 2025 年版の接続の両方を受け付けるようにした
- 既存ツールの挙動・OAuth 認可フローは変更なし
