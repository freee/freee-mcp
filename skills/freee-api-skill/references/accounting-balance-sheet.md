# Balance sheet

貸借対照表

## GET /api/1/reports/balance_sheet/trial — 試算表BS取得（比較なし）

## 概要 試算表BSデータを比較なしで取得します。 ##

注意点
- 期間指定: `fiscal_year_id` / `fiscal_year` を指定しない場合、`start_date` を指定していればその日付を含む会計年度、指定していなければ現在の会計年度が対象になります。`date` / `month` が対象の会計年度に含まれない場合はエラーになります。 - `start_date` と `end_date` は両方指定するか、両方とも省略してください。片方だけを指定するとエラーになります。 - `start_date` / `end_date` と `start_month` / `end_month` は同時に指定することはできません。 - `fiscal_year` と `fiscal_year_id` は同時に指定することはできません。 - `up_to_date` が false の場合、残高の集計が完了していません。最新の集計結果を確認したい場合は、時間を空けて再度取得してください。 - `partner_codes` と `partner_ids` は同時に...

### パラメータ

- company_id*: integer(int64) - 事業所ID
- fiscal_year_id: integer(int64) - 会計年度ID。`fiscal_year` との同時指定不可。
- fiscal_year: integer(int64) - 会計年度（開始日の属する年）。`fiscal_year_id` との同時指定不可。
- start_month: integer - 発生月で絞込：開始会計月（1-12）。対象の会計年度内の月として解釈されます。`start_date` / `end_date` との同時指定不可。
- end_month: integer - 発生月で絞込：終了会計月（1-12）。対象の会計年度内の月として解釈されます。`start_date` / `end_date` との同時指定不可。
- start_date: string(date) - 表示期間の開始日
- end_date: string(date) - 表示期間の終了日
- account_item_display_type: string - グルーピング種別。
  * `account_item` - 勘定科目
  * `group` - 決算書表示名 (選択肢: account_item, group)
- breakdown_display_type: string - タグ内訳種別。表示する内訳行の種類を指定します。

  * `default` - 内訳行なし（既定）
  * `account_item` - 勘定科目行を内訳として表示。**`account_item_display_type=group` との組み合わせでのみ有効**（決算書表示名の下に勘定科目行を展開する用途）
  * `partner` - 取引先別の内訳行を表示
  * `item` - 品目別の内訳行を表示
  * `section` - 部門別の内訳行を表示
  * `segment_tag_1` - セグメント1タグ別の内訳行を表示
  * `segment_tag_2` - セグメント2タグ別の内訳行を表示
  * `segment_tag_3` - セグメント3タグ別の内訳行を表示
  * `sub_account_item_priority_tag` - その勘定科目の補助科目優先タグ別の内訳行を表示 (選択肢: default, account_item, partner, item, section, segment_tag_1, segment_tag_2, segment_tag_3, sub_account_item_priority_tag)
- partner_ids[]: array[integer] - 絞り込み取引先ID（複数指定可、最大10件、0 で未選択）。`partner_codes` との同時指定不可。
- partner_codes[]: array[string] - 絞り込み取引先コード（複数指定可、最大10件）。`partner_ids` との同時指定不可。
- item_ids[]: array[integer] - 絞り込み品目ID（複数指定可、最大10件、0 で未選択）
- section_ids[]: array[integer] - 絞り込み部門ID（複数指定可、最大10件、0 で未選択）
- tag_ids[]: array[integer] - 絞り込みメモタグID（複数指定可、最大10件、0 で未選択）
- segment_tag_1_ids[]: array[integer] - 絞り込みセグメント1タグID（複数指定可、最大10件、0 で未選択）
- segment_tag_2_ids[]: array[integer] - 絞り込みセグメント2タグID（複数指定可、最大10件、0 で未選択）
- segment_tag_3_ids[]: array[integer] - 絞り込みセグメント3タグID（複数指定可、最大10件、0 で未選択）
- adjustment: string - 絞り込み決算整理仕訳ステータス。
  * `all` - 含める
  * `only` - 決算整理仕訳のみ
  * `without` - 決算整理仕訳を除く (選択肢: all, only, without)
- approval_flow_status: string - 絞り込み仕訳承認ステータス。
  * `all` - 含める
  * `without_in_progress` - 未承認を除く (選択肢: all, without_in_progress)
- tag_sort_key: string - タグ行の並び順（省略時は帳票ごとの既定順）。
  * `name` - 名称
  * `master_code` - マスタコード
  * `shortcut` - ショートカット
  * `shortcut_num` - ショートカット番号
  * `total` - 合計金額 (選択肢: name, master_code, shortcut, shortcut_num, total)

### レスポンス

試算表BS
- balance_sheet_trial*: object - 試算表BS（比較なし）
- up_to_date*: boolean - 集計処理と減価償却再作成が完了しているか
- up_to_date_reasons*: array[object] - 集計が最新でない場合の要因情報。`up_to_date=false` のときのみ要因が含まれ、`up_to_date=true` のときは空配列となる。

## GET /api/1/reports/balance_sheet/trial/two_years — 試算表BS取得（前年比較）

## 概要 試算表BSデータを前年比較で取得します。 ##

注意点
- 期間指定: `fiscal_year_id` / `fiscal_year` を指定しない場合、`start_date` を指定していればその日付を含む会計年度、指定していなければ現在の会計年度が対象になります。`date` / `month` が対象の会計年度に含まれない場合はエラーになります。 - `start_date` と `end_date` は両方指定するか、両方とも省略してください。片方だけを指定するとエラーになります。 - 前年度が存在しない場合、および表示期間を1年前にずらした期間が前年度と重ならない場合はエラーになります。 - `start_date` / `end_date` と `start_month` / `end_month` は同時に指定することはできません。 - `fiscal_year` と `fiscal_year_id` は同時に指定することはできません。 - `up_to_date` が false の場合、残高の集計が完了していません。最新の集計結果を確認したい場合は、時...

### パラメータ

- company_id*: integer(int64) - 事業所ID
- fiscal_year_id: integer(int64) - 会計年度ID。`fiscal_year` との同時指定不可。
- fiscal_year: integer(int64) - 会計年度（開始日の属する年）。`fiscal_year_id` との同時指定不可。
- start_month: integer - 発生月で絞込：開始会計月（1-12）。対象の会計年度内の月として解釈されます。`start_date` / `end_date` との同時指定不可。
- end_month: integer - 発生月で絞込：終了会計月（1-12）。対象の会計年度内の月として解釈されます。`start_date` / `end_date` との同時指定不可。
- start_date: string(date) - 表示期間の開始日
- end_date: string(date) - 表示期間の終了日
- account_item_display_type: string - グルーピング種別。
  * `account_item` - 勘定科目
  * `group` - 決算書表示名 (選択肢: account_item, group)
- breakdown_display_type: string - タグ内訳種別。表示する内訳行の種類を指定します。

  * `default` - 内訳行なし（既定）
  * `account_item` - 勘定科目行を内訳として表示。**`account_item_display_type=group` との組み合わせでのみ有効**（決算書表示名の下に勘定科目行を展開する用途）
  * `partner` - 取引先別の内訳行を表示
  * `item` - 品目別の内訳行を表示
  * `section` - 部門別の内訳行を表示
  * `segment_tag_1` - セグメント1タグ別の内訳行を表示
  * `segment_tag_2` - セグメント2タグ別の内訳行を表示
  * `segment_tag_3` - セグメント3タグ別の内訳行を表示
  * `sub_account_item_priority_tag` - その勘定科目の補助科目優先タグ別の内訳行を表示 (選択肢: default, account_item, partner, item, section, segment_tag_1, segment_tag_2, segment_tag_3, sub_account_item_priority_tag)
- partner_ids[]: array[integer] - 絞り込み取引先ID（複数指定可、最大10件、0 で未選択）。`partner_codes` との同時指定不可。
- partner_codes[]: array[string] - 絞り込み取引先コード（複数指定可、最大10件）。`partner_ids` との同時指定不可。
- item_ids[]: array[integer] - 絞り込み品目ID（複数指定可、最大10件、0 で未選択）
- section_ids[]: array[integer] - 絞り込み部門ID（複数指定可、最大10件、0 で未選択）
- tag_ids[]: array[integer] - 絞り込みメモタグID（複数指定可、最大10件、0 で未選択）
- segment_tag_1_ids[]: array[integer] - 絞り込みセグメント1タグID（複数指定可、最大10件、0 で未選択）
- segment_tag_2_ids[]: array[integer] - 絞り込みセグメント2タグID（複数指定可、最大10件、0 で未選択）
- segment_tag_3_ids[]: array[integer] - 絞り込みセグメント3タグID（複数指定可、最大10件、0 で未選択）
- adjustment: string - 絞り込み決算整理仕訳ステータス。
  * `all` - 含める
  * `only` - 決算整理仕訳のみ
  * `without` - 決算整理仕訳を除く (選択肢: all, only, without)
- approval_flow_status: string - 絞り込み仕訳承認ステータス。
  * `all` - 含める
  * `without_in_progress` - 未承認を除く (選択肢: all, without_in_progress)
- tag_sort_key: string - タグ行の並び順（省略時は帳票ごとの既定順）。
  * `name` - 名称
  * `master_code` - マスタコード
  * `shortcut` - ショートカット
  * `shortcut_num` - ショートカット番号
  * `total` - 当年の期末残高（同額のときは前年期末残高） (選択肢: name, master_code, shortcut, shortcut_num, total)

### レスポンス

試算表BS（前年比較）
- balance_sheet_trial_two_years*: object - 試算表BS（前年比較）
- up_to_date*: boolean - 集計処理と減価償却再作成が完了しているか
- up_to_date_reasons*: array[object] - 集計が最新でない場合の要因情報。`up_to_date=false` のときのみ要因が含まれ、`up_to_date=true` のときは空配列となる。

## GET /api/1/reports/balance_sheet/trial/three_years — 試算表BS取得（3期間比較）

## 概要 試算表BSデータを3期間比較で取得します。 ##

注意点
- 期間指定: `fiscal_year_id` / `fiscal_year` を指定しない場合、`start_date` を指定していればその日付を含む会計年度、指定していなければ現在の会計年度が対象になります。`date` / `month` が対象の会計年度に含まれない場合はエラーになります。 - `start_date` と `end_date` は両方指定するか、両方とも省略してください。片方だけを指定するとエラーになります。 - 前年度または前々年度が存在しない場合、および表示期間を1年前・2年前にずらした期間がそれぞれ前年度・前々年度と重ならない場合はエラーになります。 - 会計年度の全期間を表示しない場合で、前々年度の開始日が当年度の終了日の2年前より後のとき（決算期変更が続き、前年度と前々年度を合わせても1年以下のときなど）はエラーになります。会計年度の全期間を指定してください。 - `start_date` / `end_date` と `start_month` / `end_month` は...

### パラメータ

- company_id*: integer(int64) - 事業所ID
- fiscal_year_id: integer(int64) - 会計年度ID。`fiscal_year` との同時指定不可。
- fiscal_year: integer(int64) - 会計年度（開始日の属する年）。`fiscal_year_id` との同時指定不可。
- start_month: integer - 発生月で絞込：開始会計月（1-12）。対象の会計年度内の月として解釈されます。`start_date` / `end_date` との同時指定不可。
- end_month: integer - 発生月で絞込：終了会計月（1-12）。対象の会計年度内の月として解釈されます。`start_date` / `end_date` との同時指定不可。
- start_date: string(date) - 表示期間の開始日
- end_date: string(date) - 表示期間の終了日
- account_item_display_type: string - グルーピング種別。
  * `account_item` - 勘定科目
  * `group` - 決算書表示名 (選択肢: account_item, group)
- breakdown_display_type: string - タグ内訳種別。表示する内訳行の種類を指定します。

  * `default` - 内訳行なし（既定）
  * `account_item` - 勘定科目行を内訳として表示。**`account_item_display_type=group` との組み合わせでのみ有効**（決算書表示名の下に勘定科目行を展開する用途）
  * `partner` - 取引先別の内訳行を表示
  * `item` - 品目別の内訳行を表示
  * `section` - 部門別の内訳行を表示
  * `segment_tag_1` - セグメント1タグ別の内訳行を表示
  * `segment_tag_2` - セグメント2タグ別の内訳行を表示
  * `segment_tag_3` - セグメント3タグ別の内訳行を表示
  * `sub_account_item_priority_tag` - その勘定科目の補助科目優先タグ別の内訳行を表示 (選択肢: default, account_item, partner, item, section, segment_tag_1, segment_tag_2, segment_tag_3, sub_account_item_priority_tag)
- partner_ids[]: array[integer] - 絞り込み取引先ID（複数指定可、最大10件、0 で未選択）。`partner_codes` との同時指定不可。
- partner_codes[]: array[string] - 絞り込み取引先コード（複数指定可、最大10件）。`partner_ids` との同時指定不可。
- item_ids[]: array[integer] - 絞り込み品目ID（複数指定可、最大10件、0 で未選択）
- section_ids[]: array[integer] - 絞り込み部門ID（複数指定可、最大10件、0 で未選択）
- tag_ids[]: array[integer] - 絞り込みメモタグID（複数指定可、最大10件、0 で未選択）
- segment_tag_1_ids[]: array[integer] - 絞り込みセグメント1タグID（複数指定可、最大10件、0 で未選択）
- segment_tag_2_ids[]: array[integer] - 絞り込みセグメント2タグID（複数指定可、最大10件、0 で未選択）
- segment_tag_3_ids[]: array[integer] - 絞り込みセグメント3タグID（複数指定可、最大10件、0 で未選択）
- adjustment: string - 絞り込み決算整理仕訳ステータス。
  * `all` - 含める
  * `only` - 決算整理仕訳のみ
  * `without` - 決算整理仕訳を除く (選択肢: all, only, without)
- approval_flow_status: string - 絞り込み仕訳承認ステータス。
  * `all` - 含める
  * `without_in_progress` - 未承認を除く (選択肢: all, without_in_progress)
- tag_sort_key: string - タグ行の並び順（省略時は帳票ごとの既定順）。
  * `name` - 名称
  * `master_code` - マスタコード
  * `shortcut` - ショートカット
  * `shortcut_num` - ショートカット番号
  * `total` - 当年の期末残高（同額のときは前年期末残高、さらに同額のときは前々年期末残高） (選択肢: name, master_code, shortcut, shortcut_num, total)

### レスポンス

試算表BS（3期間比較）
- balance_sheet_trial_three_years*: object - 試算表BS（3期間比較）
- up_to_date*: boolean - 集計処理と減価償却再作成が完了しているか
- up_to_date_reasons*: array[object] - 集計が最新でない場合の要因情報。`up_to_date=false` のときのみ要因が含まれ、`up_to_date=true` のときは空配列となる。

## GET /api/1/reports/balance_sheet/transition — 月次推移BS取得

## 概要 月次推移BSデータを取得します。表示期間の各月度の開始残高・借方金額・貸方金額・終了残高を返します。 ##

注意点
- 期間指定: `fiscal_year_id` / `fiscal_year` を指定しない場合、現在の会計年度が対象になります。表示期間は対象の会計年度の中の月度を `start_month` / `end_month`（1-12）で指定します。会計年度をまたいで指定することはできません。対象の会計年度に存在しない月度を指定した場合はエラーになります。 - `start_month` / `end_month` は片方だけを指定することもできます。省略した側は対象の会計年度の期首（`start_month`）・期末（`end_month`）になり、両方を省略すると対象の会計年度の全期間を表示します。 - `fiscal_year` と `fiscal_year_id` は同時に指定することはできません。 - `up_to_date` が false の場合、残高の集計が完了していません。最新の集計結果を確認したい場合は、時間を空けて再度取得してください。 ...

### パラメータ

- company_id*: integer(int64) - 事業所ID
- fiscal_year_id: integer(int64) - 会計年度ID。`fiscal_year` との同時指定不可。
- fiscal_year: integer(int64) - 会計年度（開始日の属する年）。`fiscal_year_id` との同時指定不可。
- start_month: integer - 表示期間の開始会計月（1-12）。対象の会計年度内の月度として解釈されます。
- end_month: integer - 表示期間の終了会計月（1-12）。対象の会計年度内の月度として解釈されます。
- account_item_display_type: string - グルーピング種別。
  * `account_item` - 勘定科目
  * `group` - 決算書表示名 (選択肢: account_item, group)
- breakdown_display_type: string - タグ内訳種別。表示する内訳行の種類を指定します。

  * `default` - 内訳行なし（既定）
  * `account_item` - 勘定科目行を内訳として表示。**`account_item_display_type=group` との組み合わせでのみ有効**（決算書表示名の下に勘定科目行を展開する用途）
  * `partner` - 取引先別の内訳行を表示
  * `item` - 品目別の内訳行を表示
  * `section` - 部門別の内訳行を表示
  * `segment_tag_1` - セグメント1タグ別の内訳行を表示
  * `segment_tag_2` - セグメント2タグ別の内訳行を表示
  * `segment_tag_3` - セグメント3タグ別の内訳行を表示
  * `sub_account_item_priority_tag` - その勘定科目の補助科目優先タグ別の内訳行を表示 (選択肢: default, account_item, partner, item, section, segment_tag_1, segment_tag_2, segment_tag_3, sub_account_item_priority_tag)
- partner_ids[]: array[integer] - 絞り込み取引先ID（複数指定可、最大10件、0 で未選択）。`partner_codes` との同時指定不可。
- partner_codes[]: array[string] - 絞り込み取引先コード（複数指定可、最大10件）。`partner_ids` との同時指定不可。
- item_ids[]: array[integer] - 絞り込み品目ID（複数指定可、最大10件、0 で未選択）
- section_ids[]: array[integer] - 絞り込み部門ID（複数指定可、最大10件、0 で未選択）
- tag_ids[]: array[integer] - 絞り込みメモタグID（複数指定可、最大10件、0 で未選択）
- segment_tag_1_ids[]: array[integer] - 絞り込みセグメント1タグID（複数指定可、最大10件、0 で未選択）
- segment_tag_2_ids[]: array[integer] - 絞り込みセグメント2タグID（複数指定可、最大10件、0 で未選択）
- segment_tag_3_ids[]: array[integer] - 絞り込みセグメント3タグID（複数指定可、最大10件、0 で未選択）
- adjustment: string - 絞り込み決算整理仕訳ステータス。
  * `all` - 含める
  * `only` - 決算整理仕訳のみ
  * `without` - 決算整理仕訳を除く (選択肢: all, only, without)
- approval_flow_status: string - 絞り込み仕訳承認ステータス。
  * `all` - 含める
  * `without_in_progress` - 未承認を除く (選択肢: all, without_in_progress)
- tag_sort_key: string - タグ行の並び順（省略時は帳票ごとの既定順）。
  * `name` - 名称
  * `master_code` - マスタコード
  * `shortcut` - ショートカット
  * `shortcut_num` - ショートカット番号
  * `total` - 表示期間の最終月度の終了残高 (選択肢: name, master_code, shortcut, shortcut_num, total)

### レスポンス

月次推移BS
- balance_sheet_transition*: object - 月次推移BS
- up_to_date*: boolean - 集計処理と減価償却再作成が完了しているか
- up_to_date_reasons*: array[object] - 集計が最新でない場合の要因情報。`up_to_date=false` のときのみ要因が含まれ、`up_to_date=true` のときは空配列となる。
