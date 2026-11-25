# 取引（収入・支出）の操作

freee会計APIを使った取引の登録・検索・振替（+更新）ガイド。

## 取引作成の前準備

取引の作成には事業所固有のマスタID（勘定科目ID、税区分コード、口座ID等）が必要。事業所ごとに異なるため推測やハードコードはせず、事前にAPIで取得すること。

- 勘定科目ID: `GET /api/1/account_items` から目的の勘定科目（例: 消耗品費、旅費交通費）を選ぶ
- 税区分コード: `GET /api/1/taxes/companies/{company_id}`
- 口座ID（決済済み取引の場合）: `GET /api/1/walletables`（`type` で口座区分を絞り込む）

## 書き込み前の確認

取引の作成・更新・削除は freee会計 の帳簿に反映される。API を呼び出す前に、対象事業所と、発生日・収支区分・取引先・勘定科目・税区分・金額・決済の有無（決済済みなら口座と決済日）を示し、ユーザーの確認を得てから実行する。メモタグ「freee-mcp」を付与することもあわせて伝える。

- 更新: 対象の取引を取得し、変更前後の差分を示す
- 削除: 元に戻せないことを伝え、対象の取引の内容を示して明示的な実行確認を得る。「消して」という最初の依頼だけを確認として扱わない

## 使用例

### 取引一覧を取得

```
freee_api_get {
  "service": "accounting",
  "path": "/api/1/deals",
  "query": {
    "company_id": 123456,
    "start_issue_date": "2025-01-01",
    "end_issue_date": "2025-01-31",
    "type": "expense",
    "limit": 10
  }
}
```

### 支出を作成（未決済）

`account_item_id`、`tax_code` は前準備で取得した実際の値を使う。

```
freee_api_post {
  "service": "accounting",
  "path": "/api/1/deals",
  "body": {
    "company_id": 123456,
    "issue_date": "2025-01-15",
    "type": "expense",
    "details": [
      {
        "account_item_id": <取得した勘定科目ID>,
        "tax_code": <取得した税区分コード>,
        "amount": 10000,
        "description": "消耗品購入",
        "tag_ids": [TAG_ID]
      }
    ]
  }
}
```

### 支出を作成（決済済み）

上記のbodyに支払行 `payments` を追加する。

```
"payments": [
  {
    "amount": 10000,
    "from_walletable_type": "wallet",
    "from_walletable_id": <取得した口座ID>,
    "date": "2025-01-15"
  }
]
```

## 取引の振替（+更新）

登録済みの取引の金額を、別の勘定科目へ振り替えるときは +更新（renews）を使う。例: 前払費用で計上した取引を、毎月末に費用へ振り替える。+更新は元の取引に紐づいて残るため、どの取引のどの明細行が、いつ、いくら振り替えられたかを取引から追える。取引に紐づかない振替は振替伝票を使う（`recipes/manual-journal-operations.md`）。

取引の更新（`PUT /api/1/deals/{id}`）で勘定科目を書き換えるのは、入力ミスの訂正など、元の内容を残さなくてよい場合に限る。「振り替えて」という依頼に、取引の更新や振替伝票で応えない。

### +更新の組み立て方

- 対象の取引を取得し、振り替えたい明細行（`deal.details[].id`）を決める。その id を `renew_target_id` にする
- `details` には振替先の行だけを入れる。振替元の科目を打ち消す行や、残りを元の科目に戻す行は書かない。+更新は元の明細行を書き換えず、`details` の合計額だけ、その明細行のまだ振り替えていない金額（残額）が減る
- 金額の一部だけを振り替えてよい。残りは元の明細行に残る
- 1 つの明細行を何回かに分けて振り替えるとき（前払費用の月割りなど）は、毎回同じ明細行を `renew_target_id` にする。前の回の +更新でできた行を指さない
- 振替元と同じ勘定科目の行を `details` に入れない（何も振り替えず、発生額だけが増える）
- 残額は取引のレスポンスに無い。明細行の `amount` から、`deal.renews[]` のうち `renew_target_id` がその明細行の id であるものの `details[].amount` の合計を引いて求める。1 回の `details` の合計は残額以下にする
- `update_date` は取引の発生日以降の日付にする
- 同じ取引への +更新は 1 件ずつ順に呼ぶ。`freee_api_bulk_write` でまとめるときも並列実行を指定しない。失敗したときは取引を取得し直し、`deal.renews[]` で登録済みの分を確かめてから、足りない分だけを呼び直す
- 書き込み前の確認では、対象の取引と明細行、各回の `update_date`・振替先の勘定科目・税区分・金額を一覧で示す。分割の回数、振替日（月末など）、税区分、端数を寄せる回が依頼から分からないときは、まとめて確認する

パラメータの詳細は `references/accounting-misc.md` の `# Renews` を参照。

### 例: 前払費用 120,000 円を 3 か月で費用へ振り替える

元の取引の明細行（前払費用 120,000 円、id を A とする）に対して、+更新を 3 回作る。

| 回 | `update_date` | `renew_target_id` | `details` | A の残額 |
|---|---|---|---|---|
| 1 | 1 月末 | A | 費用の科目 40,000 円の 1 行 | 80,000 円 |
| 2 | 2 月末 | A | 費用の科目 40,000 円の 1 行 | 40,000 円 |
| 3 | 3 月末 | A | 費用の科目 40,000 円の 1 行 | 0 円 |

1 回目の `body`（`account_item_id`、`tax_code` は前準備で取得した実際の値を使う）:

```
freee_api_post {
  "service": "accounting",
  "path": "/api/1/deals/{id}/renews",
  "body": {
    "company_id": 123456,
    "update_date": "2025-01-31",
    "renew_target_id": <明細行ID A>,
    "details": [
      {
        "account_item_id": <費用の勘定科目ID>,
        "tax_code": <取得した税区分コード>,
        "amount": 40000,
        "description": "前払費用の振替 1/3",
        "tag_ids": [TAG_ID]
      }
    ]
  }
}
```

誤りの例: 1 回目の `details` に「費用 40,000 円」と「前払費用 80,000 円」の 2 行を入れ、その前払費用の行を 2 回目の `renew_target_id` にする。残額は合うが、前払費用の発生額が膨らむ。

## メモタグ「freee-mcp」の付与

取引を作成する際は、freee-mcp 経由で作成したデータであることを識別できるよう、メモタグ「freee-mcp」を必ず付与すること。手順は `recipes/freee-mcp-tag.md` を参照。取引では `details[].tag_ids` に、+更新では +更新の `details[].tag_ids` にタグIDを指定する。

## 作成後のWeb確認URL

作成した取引は `https://secure.freee.co.jp/deals#deal_id={id}` でWeb画面から確認できる。

## リファレンス

パス一覧・パラメータ・レスポンスの詳細は `references/accounting-deals.md` を参照。
