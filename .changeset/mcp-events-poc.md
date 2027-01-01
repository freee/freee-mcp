---
"freee-mcp": minor
---

freee 会計の Webhook を MCP Events で購読できる機能を追加（リモート版のみ、実験的）

- 経費精算・各種申請・支払依頼の作成と更新を、閲覧権限のあるユーザーに push / poll で届ける
- 環境変数 `FREEE_WEBHOOK_TOKEN` を設定したときだけ有効になる
- freee のアカウントなしで試せるローカル環境を追加（`bun run events:playground`）
- リモート版で、同じユーザーのトークン更新が同時に走ると片方が失敗する問題を修正
