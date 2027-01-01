# MCP Events（PoC）

freee 会計の Webhook を受け取り、MCP の Events 拡張（`io.modelcontextprotocol/events`）で購読者に届ける機能です。リモート版（Streamable HTTP）だけで動きます。`FREEE_WEBHOOK_TOKEN` を設定したときだけ有効になり、未設定なら従来と何も変わりません。

Events 拡張も、利用している SDK の API も実験的な段階です。今後、互換性のない変更が入る可能性があります。

## 届くイベント

| イベント名 | 起きたこと |
| --- | --- |
| `accounting.expense_application.created` / `.updated` | 経費精算の作成 / 更新 |
| `accounting.approval_request.created` / `.updated` | 各種申請の作成 / 更新 |
| `accounting.payment_request.created` / `.updated` | 支払依頼の作成 / 更新 |

購読の引数は次のとおりです。

- `company_id`（必須）: 購読する事業所の ID
- `status`: 申請の状態での絞り込み（例: `["approved"]`）
- `approval_action`: 行われた操作での絞り込み（例: `["approve"]`）。`updated` のみ

イベントには ID と状態だけが入ります。金額などの詳細は、`detail_path` を `freee_api_get` に渡して取得します。

## 仕組み

```mermaid
sequenceDiagram
  participant F as freee
  participant S as freee-mcp
  participant R as Redis Streams
  participant C as MCP クライアント
  C->>S: events/stream または events/poll
  F->>S: POST /webhooks/freee
  S->>R: 追記（通知 ID で重複を除く）
  S-->>F: 200
  S->>R: カーソル以降を読む
  S->>F: 購読者のトークンで申請の詳細を取得
  F-->>S: 200 なら配信、403 / 404 なら配信しない
  S->>C: イベント
```

- 配信方式は push（`events/stream`）と poll（`events/poll`）です。Events 拡張の webhook 配信には対応していません
- イベントは 7 日間保持します。サーバーの再起動や再接続のあとも、カーソルの続きから受け取れます
- 閲覧権限は配信の直前に、購読者本人のトークンで確かめます。freee が 429 や 5xx を返したときは、カーソルを進めずに次の確認で再試行します

## 手元で試す

freee のアカウントも、外部に公開した URL も要りません。freee 側だけを模擬に差し替え、freee-mcp は本番と同じ入口で起動します。必要なものは Bun と Redis（6.2 以降）です。

```bash
bun install
docker compose up -d redis

bun run events:smoke        # 起動から受信までを自動で確かめる（約 15 秒）
```

手で動かす場合は、ターミナルを 3 つ使います。

```bash
bun run events:playground   # 1. 模擬 freee と freee-mcp を起動する
bun run events:watch        # 2. 購読して、届いたイベントを表示する
bun run events:send         # 3. 「経費精算が承認された」という通知を送る
```

オプション:

- `events:watch --user 3`: 申請を閲覧できないユーザーで購読する。イベントは届かない
- `events:watch --mode poll`: poll で購読する。届くまで最大 30 秒ほどかかる
- `events:send --resource payment_request --action created`: 別の種類の通知を送る
- `events:send --approval-action feedback --status feedback`: 差戻しの通知を送る
- `events:playground --port 3100 --freee-port 4110`: ポートを変える。`watch` には `--port`、`send` には `--freee-port` を同じ値で渡す

Redis の接続先は `REDIS_URL` で変えられます。既定は `redis://localhost:6379/15` です。

### Claude Code から購読する

Claude Code 2.1.345 以降が、ベータ機能として対応しています。claude.ai の Pro、Max、Ultra プランでサインインし、対話モードで使います。条件の詳細は [Claude Code のドキュメント](https://code.claude.com/docs/en/mcp#mcp-events) を参照してください。

`events:playground` を起動した状態で次を実行し、`/mcp` から認証してください。ブラウザに模擬 freee の画面が開くので、ユーザーを選びます。

```bash
claude mcp add --transport http freee-events http://localhost:3000/mcp
CLAUDE_CODE_EXPERIMENTAL_MCP_EVENTS=1 claude
```

「事業所 1001 の経費精算が承認されたら教えて」のように頼んでから、`bun run events:send` で通知を送ります。

## テスト

```bash
bun run test:run src/events
REDIS_TEST_URL=redis://localhost:6379 bun run test:run src/events src/storage   # 実 Redis を使うテストも含める
```

## 実際の freee につなぐ

1. freee アプリの Webhook 設定で、URL に `https://<公開ホスト>/webhooks/freee` を登録する
2. 設定画面に表示される検証用トークンを `FREEE_WEBHOOK_TOKEN` に設定して起動する

実際の freee との接続は未検証です。次の点はつないで確かめる必要があります。

- freee が通知を再送する条件と、応答を待つ時間
- 申請の詳細を取得できる範囲が、画面での閲覧権限と一致するか
- 実際の通知の本文が、仕様書の例と同じ形か

既知の制限: ある申請の詳細取得が 5xx を返し続けると、その購読は回復するまで先に進みません。
