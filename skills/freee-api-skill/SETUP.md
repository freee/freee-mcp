# freee-mcp セットアップ

freee-mcp（MCP サーバー）が未接続・未認証の場合の確認手順です。
すでに `freee_*` ツールが使えている場合、このファイルを読む必要はありません。

このスキルは freee プラグインに含まれています。プラグインには freee が運用する Remote MCP サーバー `freee`（`https://mcp.freee.co.jp/mcp`）が含まれており、ほかの MCP サーバーを追加する必要はありません。

## `freee_*` ツールが使えない・未認証の場合

1. Claude Code で `/mcp` を開き、`freee` サーバーが表示されているか確認する。表示されない場合は `/plugin` で freee プラグインが有効になっているか確認する
2. `freee` サーバーを選んで認証する。ブラウザで freee アカウントにログインし、連携を許可する
3. 認証に失敗する場合は `troubleshooting/auth.md` の「Remote MCP での認証」を参照する

## freee サイン（電子契約）

freee サインの API は、このプラグインの Remote MCP サーバーでは提供していません。サインのツール（`sign_*`）が利用できない場合は、サインの操作はできないことをユーザーに伝えてください。

## 関連リンク

- [freee API ドキュメント](https://developer.freee.co.jp/docs)
- Remote MCP サーバー: `https://mcp.freee.co.jp/mcp`
