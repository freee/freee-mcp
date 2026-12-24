# Biz allocations

家事按分

## GET /api/1/biz_allocations — 家事按分一覧の取得

概要 指定した事業所・会計年度の家事按分の設定一覧を、按分前の計上額・事業分・私用分などの金額とあわせて取得します。

定義
按分仕訳: 家事按分の設定にもとづき、私用分を事業主貸（返金超過の場合は事業主借）へ振り替えるため、会計年度の末日付で作成される取引です。 needs_recalculate : 設定の変更や取引の増減により、按分仕訳の作り直しが必要かどうかを表します。true の場合は家事按分の按分仕訳の作成API（POST /api/1/biz_allocations/deals）で作り直してください。

注意点
個人事業主の事業所でのみ利用できます。 お試し期間を過ぎた無料プランの個人事業主の事業所では利用できません。 現在の会計年度と、年度締め済みの会計年度を指定できます。 fiscal_year には、会計年度の末日が属する西暦年を指定します。会計年度の期間と年度締め済みかどうかは、事業所の詳細情報の取得API（GET /api/1/companies/{id}）の fiscal_years（start_date・end_date・is_closed）で確かめてください。...

### パラメータ

- company_id*: integer(int64) - 事業所ID
- fiscal_year*: integer(int64) - 会計年度。会計年度の末日が属する西暦年 (例: 2025 年 1 月 1 日〜12 月 31 日の年度なら 2025)

### レスポンス

- data*: array[object] - 家事按分の設定。id の昇順

## POST /api/1/biz_allocations — 家事按分の作成

概要 指定した事業所の現在の会計年度に、家事按分の設定を 1 件作成します。

注意点
家事按分を作成しても、按分仕訳は作成されません。レスポンスの needs_recalculate が true の場合は、家事按分の按分仕訳の作成API（POST /api/1/biz_allocations/deals）で按分仕訳を作り直してください。 個人事業主の事業所の、現在の会計年度にだけ作成できます。 お試し期間を過ぎた無料プランの個人事業主の事業所では利用できません。 fiscal_year には、会計年度の末日が属する西暦年を指定します。会計年度の期間と年度締め済みかどうかは、事業所の詳細情報の取得API（GET /api/1/companies/{id}）の fiscal_years（start_date・end_date・is_closed）で確かめてください。 account_item_id には、勘定科目カテゴリー（勘定科目一覧の取得API（GET /api/1/account_items）の account_category）が経費・必要経費・製造経費・労務費の勘定科目だけを指...

### リクエストボディ*

- company_id*: integer(int64) - 事業所ID 例: `1` (最小: 1)
- fiscal_year*: integer(int64) - 会計年度。現在の会計年度の末日が属する西暦年 例: `2025`
- account_item_id*: integer(int64) - 按分する勘定科目のID。account_category が経費・必要経費・製造経費・労務費の勘定科目だけを指定できる。不動産所得を使わない会計年度は、不動産所得の勘定科目 (account_category が必要経費。標準の科目名は [不] で始まる) を指定できない 例: `501` (最小: 1)
- item_id: integer(int64) - 按分する品目のID。省略または null のときは勘定科目の全明細が対象 例: `601` (最小: 1)
- business_use_rate*: integer - 事業用の割合 (%)。0 以上 100 以下の整数。文字列や小数は受け付けない 例: `30` (最小: 0, 最大: 100)

### レスポンス

- id*: integer(int64) - 家事按分の設定ID
- company_id*: integer(int64) - 事業所ID
- fiscal_year*: integer(int64) - 会計年度。会計年度の末日が属する西暦年
- account_item_id*: integer(int64) - 按分する勘定科目のID
- item_id*: integer(int64) - 按分する品目のID。null のときは勘定科目の全明細が対象
- business_use_rate*: integer - 事業用の割合 (%)。0〜100 の整数
- total_amount*: integer(int64) - 按分前の計上額 (円)。年度内の承認済みの明細 (按分仕訳を除く) の合計。返金が支出を上回るとマイナス。税抜経理の事業所では税抜の額
- business_use_amount*: integer(int64) - 事業分 (円)。total_amount から、按分仕訳で振り替え済みの owner_drawing_amount を引いた額。最新の設定で計算し直した事業分ではない。税抜経理の事業所では税抜の額
- owner_drawing_amount*: integer(int64) - 按分仕訳で振り替え済みの私用分 (円)。プラスは事業主貸への振替、マイナスは事業主借への振替。税抜経理の事業所では税抜の額
- recalculated_owner_drawing_amount*: integer(int64) - 按分仕訳を作り直したときの私用分 (円)。端数は事業用に寄せる (切り捨て)。税抜経理の事業所では税抜の額
- unposted_owner_drawing_amount*: integer(int64) - まだ按分仕訳に反映していない私用分 (円)。recalculated_owner_drawing_amount から owner_drawing_amount を引いた額。マイナスは、作り直すと振り替え済みの私用分が減ることを表す (振り替えすぎのほか、返金が計上額を上回って事業主借への振り替えが残っている場合を含む)。税抜経理の事業所では税抜の額
- unposted_owner_drawing_vat*: integer(int64) - まだ按分仕訳に反映していない私用分の消費税額 (円)。税抜経理では unposted_owner_drawing_amount とは別の額、税込経理では unposted_owner_drawing_amount に含まれる内訳
- needs_recalculate*: boolean - 按分仕訳の作り直しが必要か。unposted_owner_drawing_amount と unposted_owner_drawing_vat のどちらかが 0 でなければ true。金額と消費税額の合計で判定し、税区分ごとの内訳の違いは見ない

## POST /api/1/biz_allocations/deals — 家事按分の按分仕訳の作成

概要 指定した会計年度の按分仕訳をすべて削除し、現在の家事按分の設定と取引から作り直します。レスポンスは、作り直した後の家事按分の設定一覧です。

定義
按分仕訳: 家事按分の設定にもとづき、私用分を事業主貸（返金超過の場合は事業主借）へ振り替えるため、会計年度の末日付で作成される取引です。家事按分の設定ごと・税区分ごとに 1 件ずつ作成します。私用分が 0 円になる設定・税区分には按分仕訳を作成しません。

注意点
一部の家事按分だけを作り直すことはできません。 按分仕訳の取引IDは、作り直すたびに変わります。按分仕訳の取引IDを保存して参照しないでください。 個人事業主の事業所の、現在の会計年度だけを作り直せます。 お試し期間を過ぎた無料プランの個人事業主の事業所では利用できません。 会計年度の末日を含む月が月締め・仮月締め済みの場合や、按分仕訳が更新処理中の場合は 400 を返します。このとき、元の按分仕訳はそのまま残ります。

### リクエストボディ*

- company_id*: integer(int64) - 事業所ID 例: `1` (最小: 1)
- fiscal_year*: integer(int64) - 会計年度。現在の会計年度の末日が属する西暦年 例: `2025`

### レスポンス

GET /api/1/biz_allocations と同じ

## PATCH /api/1/biz_allocations/{id} — 家事按分の更新

概要 指定した家事按分の設定を更新します。リクエストボディで指定した項目だけを更新し、省略した項目は変更しません。

注意点
item_id に null を指定すると、品目の指定がなくなります。 家事按分を更新しても、按分仕訳は作り直されません。レスポンスの needs_recalculate が true の場合は、家事按分の按分仕訳の作成API（POST /api/1/biz_allocations/deals）で按分仕訳を作り直してください。 account_item_id か item_id を変更した場合は、 needs_recalculate が false でも按分仕訳を作り直してください。変更前の勘定科目・品目で作成された按分仕訳は needs_recalculate の判定に含まれず、作り直すまで残ります。 個人事業主の事業所の、現在の会計年度の家事按分だけを更新できます。 お試し期間を過ぎた無料プランの個人事業主の事業所では利用できません。 account_item_id に指定できる勘定科目と、勘定科目・品目の組み合わせの制約は、家事按分の作成と同じです。ただし、...

### パラメータ

- id* (path): integer(int64) - 更新する家事按分の設定ID

### リクエストボディ*

- company_id*: integer(int64) - 事業所ID 例: `1` (最小: 1)
- fiscal_year*: integer(int64) - 会計年度。現在の会計年度の末日が属する西暦年 例: `2025`
- account_item_id: integer(int64) - 按分する勘定科目のID。account_category が経費・必要経費・製造経費・労務費の勘定科目だけを指定できる。不動産所得を使わない会計年度は、不動産所得の勘定科目 (account_category が必要経費。標準の科目名は [不] で始まる) を指定できない。今の値と同じ勘定科目は、これらの制約によらず指定できる。省略すると変えない 例: `501` (最小: 1)
- item_id: integer(int64) - 按分する品目のID。省略すると変えず、null を送ると品目なし (勘定科目の全明細が対象) になる 例: `601` (最小: 1)
- business_use_rate: integer - 事業用の割合 (%)。0 以上 100 以下の整数。文字列や小数は受け付けない。省略すると変えない 例: `40` (最小: 0, 最大: 100)

### レスポンス

POST /api/1/biz_allocations と同じ

## DELETE /api/1/biz_allocations/{id} — 家事按分の削除

概要 指定した家事按分の設定と、その設定から作成された按分仕訳を削除します。他の家事按分の設定から作成された按分仕訳は削除しません。

注意点
個人事業主の事業所の、現在の会計年度の家事按分だけを削除できます。 お試し期間を過ぎた無料プランの個人事業主の事業所では利用できません。 按分仕訳が月締め・仮月締め済みの期間にある場合、按分仕訳が更新処理中の場合、按分仕訳の日付を会計年度の末日から変更している場合は 400 を返します。このとき、家事按分の設定も按分仕訳も削除しません。

### パラメータ

- id* (path): integer(int64) - 削除する家事按分の設定ID
- company_id*: integer(int64) - 事業所ID
- fiscal_year*: integer(int64) - 会計年度。現在の会計年度の末日が属する西暦年
