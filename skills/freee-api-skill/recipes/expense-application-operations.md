# 経費精算の操作

freee会計の経費精算をAPIで操作するガイド（経費の申請・取得・承認）。

## 作成前の注意

経費を申請するときに必要な経費科目ID（`expense_application_line_template_id`）は事業所ごとに異なる。推測せず、事前に `GET /api/1/expense_application_line_templates` で取得すること。

## 使用例

### 経費の申請一覧を取得

```
freee_api_get {
  "service": "accounting",
  "path": "/api/1/expense_applications",
  "query": {
    "company_id": 123456,
    "limit": 10
  }
}
```

### 経費の申請を作成

```
freee_api_post {
  "service": "accounting",
  "path": "/api/1/expense_applications",
  "body": {
    "company_id": 123456,
    "title": "交通費",
    "issue_date": "2025-01-15",
    "tag_ids": [TAG_ID],
    "purchase_lines": [
      {
        "transaction_date": "2025-01-15",
        "receipt_id": RECEIPT_ID,
        "expense_application_lines": [
          {
            "description": "新宿→渋谷",
            "amount": 400,
            "expense_application_line_template_id": EXPENSE_APPLICATION_LINE_TEMPLATE_ID
          }
        ]
      }
    ]
  }
}
```

明細はリクエストボディの最上位ではなく、`purchase_lines[]`（購入日・証憑ごとの単位）の中の `expense_application_lines[]` に入れる。`transaction_date` は `purchase_lines[]` 側で指定する。証憑を添付しない場合は `receipt_id` を省略してよい。

### 証憑を添付して経費の申請を作成する流れ

1. 証憑をファイルボックスにアップロードする。ローカルモードでは `freee_file_upload` を使う（`recipes/receipt-operations.md`）。Remote MCP では freee Web UI からアップロードし、`GET /api/1/receipts` で ID を取得する
2. アップロード結果の証憑ID（`freee_file_upload` の出力では `ファイルボックスID: {id}` と表示される）を控える
3. その ID を `purchase_lines[].receipt_id` に指定して経費の申請を作成する。補足資料を追加で紐づける場合は `purchase_lines[].sub_receipt_ids` に指定する（最大5件）

## メモタグ「freee-mcp」の付与

経費の申請を作成する際は、freee-mcp 経由で作成したデータであることを識別できるよう、メモタグ「freee-mcp」を必ず付与すること。手順は `recipes/freee-mcp-tag.md` を参照。経費の申請では `tag_ids` にタグIDを指定する。

## 作成後のWeb確認URL

作成した経費の申請は `https://secure.freee.co.jp/expense_applications/{id}` でWeb画面から確認できる。

## 注意点

- 申請経路に部門役職データ連携を使用している経費の申請はAPI経由で作成・更新できない
- 申請の削除は下書き・差戻し状態の場合のみ可能
- 領収書添付が必要な場合はファイルボックスAPIと連携する（`recipes/receipt-operations.md`）

## リファレンス

パス一覧・パラメータ・レスポンスの詳細は `references/accounting-expense-applications.md`、経費科目は `references/accounting-expense-application-line-templates.md` を参照。
