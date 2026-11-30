---
"freee-mcp": minor
---

`freee_api_get` / `freee_api_bulk_get` に `fields` パラメータを追加し、レスポンスから返すフィールドを絞り込めるようにしました（Google APIs の fields と同じ文法。例: `taxes(code,name_ja,available)`）
