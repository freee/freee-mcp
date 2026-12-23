# Profit and loss

損益計算書

## GET /api/1/reports/profit_and_loss/trial — 試算表PL取得（比較なし）

## 概要 試算表PLデータを比較なしで取得します。 ##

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
- category: string - 帳票の種類。事業所または表示期間の最後の日を含む年度で利用できない場合はエラーになります。
  * `profit_and_loss` - 損益計算書
  * `real_estate` - 不動産所得
  * `cost_report` - 製造原価報告書 (選択肢: profit_and_loss, real_estate, cost_report)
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
- cost_allocation: string - 絞り込み配賦仕訳ステータス。
  * `all` - 含める
  * `only` - 配賦仕訳のみ
  * `without` - 配賦仕訳を除く (選択肢: all, only, without)
- approval_flow_status: string - 絞り込み仕訳承認ステータス。
  * `all` - 含める
  * `without_in_progress` - 未承認を除く (選択肢: all, without_in_progress)
- tax_inclusion_mode: string - 税込・税抜の表示。
  * `tax_account_method` - 会計年度の経理方式に従う
  * `including_tax` - 税込
  * `excluding_tax` - 税抜 (選択肢: tax_account_method, including_tax, excluding_tax)
- tag_sort_key: string - タグ行の並び順（省略時は帳票ごとの既定順）。
  * `name` - 名称
  * `master_code` - マスタコード
  * `shortcut` - ショートカット
  * `shortcut_num` - ショートカット番号
  * `total` - 合計金額 (選択肢: name, master_code, shortcut, shortcut_num, total)

### レスポンス

試算表PL
- profit_and_loss_trial*: object - 試算表PL（比較なし）
- up_to_date*: boolean - 集計処理と減価償却再作成が完了しているか
- up_to_date_reasons*: array[object] - 集計が最新でない場合の要因情報。`up_to_date=false` のときのみ要因が含まれ、`up_to_date=true` のときは空配列となる。

## GET /api/1/reports/profit_and_loss/trial/two_years — 試算表PL取得（前年比較）

## 概要 試算表PLデータを前年比較で取得します。 ##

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
- category: string - 帳票の種類。事業所または表示期間の最後の日を含む年度で利用できない場合はエラーになります。
  * `profit_and_loss` - 損益計算書
  * `real_estate` - 不動産所得
  * `cost_report` - 製造原価報告書 (選択肢: profit_and_loss, real_estate, cost_report)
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
- cost_allocation: string - 絞り込み配賦仕訳ステータス。
  * `all` - 含める
  * `only` - 配賦仕訳のみ
  * `without` - 配賦仕訳を除く (選択肢: all, only, without)
- approval_flow_status: string - 絞り込み仕訳承認ステータス。
  * `all` - 含める
  * `without_in_progress` - 未承認を除く (選択肢: all, without_in_progress)
- tax_inclusion_mode: string - 税込・税抜の表示。
  * `tax_account_method` - 会計年度の経理方式に従う
  * `including_tax` - 税込
  * `excluding_tax` - 税抜 (選択肢: tax_account_method, including_tax, excluding_tax)
- tag_sort_key: string - タグ行の並び順（省略時は帳票ごとの既定順）。
  * `name` - 名称
  * `master_code` - マスタコード
  * `shortcut` - ショートカット
  * `shortcut_num` - ショートカット番号
  * `total` - 当年の期末残高（同額のときは前年期末残高） (選択肢: name, master_code, shortcut, shortcut_num, total)

### レスポンス

試算表PL（前年比較）
- profit_and_loss_trial_two_years*: object - 試算表PL（前年比較）
- up_to_date*: boolean - 集計処理と減価償却再作成が完了しているか
- up_to_date_reasons*: array[object] - 集計が最新でない場合の要因情報。`up_to_date=false` のときのみ要因が含まれ、`up_to_date=true` のときは空配列となる。

## GET /api/1/reports/profit_and_loss/trial/three_years — 試算表PL取得（3期間比較）

## 概要 試算表PLデータを3期間比較で取得します。 ##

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
- category: string - 帳票の種類。事業所または表示期間の最後の日を含む年度で利用できない場合はエラーになります。
  * `profit_and_loss` - 損益計算書
  * `real_estate` - 不動産所得
  * `cost_report` - 製造原価報告書 (選択肢: profit_and_loss, real_estate, cost_report)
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
- cost_allocation: string - 絞り込み配賦仕訳ステータス。
  * `all` - 含める
  * `only` - 配賦仕訳のみ
  * `without` - 配賦仕訳を除く (選択肢: all, only, without)
- approval_flow_status: string - 絞り込み仕訳承認ステータス。
  * `all` - 含める
  * `without_in_progress` - 未承認を除く (選択肢: all, without_in_progress)
- tax_inclusion_mode: string - 税込・税抜の表示。
  * `tax_account_method` - 会計年度の経理方式に従う
  * `including_tax` - 税込
  * `excluding_tax` - 税抜 (選択肢: tax_account_method, including_tax, excluding_tax)
- tag_sort_key: string - タグ行の並び順（省略時は帳票ごとの既定順）。
  * `name` - 名称
  * `master_code` - マスタコード
  * `shortcut` - ショートカット
  * `shortcut_num` - ショートカット番号
  * `total` - 当年の期末残高（同額のときは前年期末残高、さらに同額のときは前々年期末残高） (選択肢: name, master_code, shortcut, shortcut_num, total)

### レスポンス

試算表PL（3期間比較）
- profit_and_loss_trial_three_years*: object - 試算表PL（3期間比較）
- up_to_date*: boolean - 集計処理と減価償却再作成が完了しているか
- up_to_date_reasons*: array[object] - 集計が最新でない場合の要因情報。`up_to_date=false` のときのみ要因が含まれ、`up_to_date=true` のときは空配列となる。

## GET /api/1/reports/profit_and_loss/trial/sections — 試算表PL取得（部門比較）

## 概要 試算表PLデータを部門比較で取得します。 ##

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
- category: string - 帳票の種類。事業所または表示期間の最後の日を含む年度で利用できない場合はエラーになります。
  * `profit_and_loss` - 損益計算書
  * `real_estate` - 不動産所得
  * `cost_report` - 製造原価報告書 (選択肢: profit_and_loss, real_estate, cost_report)
- breakdown_display_type: string - タグ内訳種別。表示する内訳行の種類を指定します。

  * `default` - 内訳行なし（既定）
  * `account_item` - 勘定科目行を内訳として表示。**`account_item_display_type=group` との組み合わせでのみ有効**（決算書表示名の下に勘定科目行を展開する用途）
  * `partner` - 取引先別の内訳行を表示
  * `item` - 品目別の内訳行を表示
  * `segment_tag_1` - セグメント1タグ別の内訳行を表示
  * `segment_tag_2` - セグメント2タグ別の内訳行を表示
  * `segment_tag_3` - セグメント3タグ別の内訳行を表示
  * `sub_account_item_priority_tag` - その勘定科目の補助科目優先タグ別の内訳行を表示 (選択肢: default, account_item, partner, item, segment_tag_1, segment_tag_2, segment_tag_3, sub_account_item_priority_tag)
- partner_ids[]: array[integer] - 絞り込み取引先ID（複数指定可、最大10件、0 で未選択）。`partner_codes` との同時指定不可。
- partner_codes[]: array[string] - 絞り込み取引先コード（複数指定可、最大10件）。`partner_ids` との同時指定不可。
- item_ids[]: array[integer] - 絞り込み品目ID（複数指定可、最大10件、0 で未選択）
- section_ids[]: array[integer] - 比較する部門のID（必須、1〜5件、0 で未選択）。親部門を指定すると配下の部門の合計
- tag_ids[]: array[integer] - 絞り込みメモタグID（複数指定可、最大10件、0 で未選択）
- segment_tag_1_ids[]: array[integer] - 絞り込みセグメント1タグID（複数指定可、最大10件、0 で未選択）
- segment_tag_2_ids[]: array[integer] - 絞り込みセグメント2タグID（複数指定可、最大10件、0 で未選択）
- segment_tag_3_ids[]: array[integer] - 絞り込みセグメント3タグID（複数指定可、最大10件、0 で未選択）
- adjustment: string - 絞り込み決算整理仕訳ステータス。
  * `all` - 含める
  * `only` - 決算整理仕訳のみ
  * `without` - 決算整理仕訳を除く (選択肢: all, only, without)
- cost_allocation: string - 絞り込み配賦仕訳ステータス。
  * `all` - 含める
  * `only` - 配賦仕訳のみ
  * `without` - 配賦仕訳を除く (選択肢: all, only, without)
- approval_flow_status: string - 絞り込み仕訳承認ステータス。
  * `all` - 含める
  * `without_in_progress` - 未承認を除く (選択肢: all, without_in_progress)
- tax_inclusion_mode: string - 税込・税抜の表示。
  * `tax_account_method` - 会計年度の経理方式に従う
  * `including_tax` - 税込
  * `excluding_tax` - 税抜 (選択肢: tax_account_method, including_tax, excluding_tax)
- tag_sort_key: string - タグ行の並び順（省略時は帳票ごとの既定順）。
  * `name` - 名称
  * `master_code` - マスタコード
  * `shortcut` - ショートカット
  * `shortcut_num` - ショートカット番号
  * `total` - 比較する部門の期末残高の合計 (選択肢: name, master_code, shortcut, shortcut_num, total)

### レスポンス

試算表PL（部門比較）
- profit_and_loss_trial_sections*: object - 試算表PL（部門比較）
- up_to_date*: boolean - 集計処理と減価償却再作成が完了しているか
- up_to_date_reasons*: array[object] - 集計が最新でない場合の要因情報。`up_to_date=false` のときのみ要因が含まれ、`up_to_date=true` のときは空配列となる。

## GET /api/1/reports/profit_and_loss/trial/segment_tags — 試算表PL取得（セグメント比較）

## 概要 試算表PLデータをセグメント比較で取得します。 ##

注意点
- 期間指定: `fiscal_year_id` / `fiscal_year` を指定しない場合、`start_date` を指定していればその日付を含む会計年度、指定していなければ現在の会計年度が対象になります。`date` / `month` が対象の会計年度に含まれない場合はエラーになります。 - `start_date` と `end_date` は両方指定するか、両方とも省略してください。片方だけを指定するとエラーになります。 - `start_date` / `end_date` と `start_month` / `end_month` は同時に指定することはできません。 - `fiscal_year` と `fiscal_year_id` は同時に指定することはできません。 - `up_to_date` が false の場合、残高の集計が完了していません。最新の集計結果を確認したい場合は、時間を空けて再度取得してください。 - `partner_codes` と `partner_ids` は...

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
- category: string - 帳票の種類。事業所または表示期間の最後の日を含む年度で利用できない場合はエラーになります。
  * `profit_and_loss` - 損益計算書
  * `real_estate` - 不動産所得
  * `cost_report` - 製造原価報告書 (選択肢: profit_and_loss, real_estate, cost_report)
- breakdown_display_type: string - タグ内訳種別。表示する内訳行の種類を指定します。`compare_segment` と同じセグメントは指定できません。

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
- cost_allocation: string - 絞り込み配賦仕訳ステータス。
  * `all` - 含める
  * `only` - 配賦仕訳のみ
  * `without` - 配賦仕訳を除く (選択肢: all, only, without)
- approval_flow_status: string - 絞り込み仕訳承認ステータス。
  * `all` - 含める
  * `without_in_progress` - 未承認を除く (選択肢: all, without_in_progress)
- tax_inclusion_mode: string - 税込・税抜の表示。
  * `tax_account_method` - 会計年度の経理方式に従う
  * `including_tax` - 税込
  * `excluding_tax` - 税抜 (選択肢: tax_account_method, including_tax, excluding_tax)
- compare_segment*: integer - 比較するセグメントの番号（1〜3）。`compare_segment=N` のとき `segment_tag_N_ids` が比較するセグメントタグのID（必須、1〜5件、0 で未選択）になり、それ以外の `segment_tag_N_ids` は絞り込みになります。
- tag_sort_key: string - タグ行の並び順（省略時は帳票ごとの既定順）。
  * `name` - 名称
  * `master_code` - マスタコード
  * `shortcut` - ショートカット
  * `shortcut_num` - ショートカット番号
  * `total` - 比較するセグメントタグの期末残高の合計 (選択肢: name, master_code, shortcut, shortcut_num, total)

### レスポンス

試算表PL（セグメント比較）
- profit_and_loss_trial_segment_tags*: object - 試算表PL（セグメント比較）
- up_to_date*: boolean - 集計処理と減価償却再作成が完了しているか
- up_to_date_reasons*: array[object] - 集計が最新でない場合の要因情報。`up_to_date=false` のときのみ要因が含まれ、`up_to_date=true` のときは空配列となる。

## GET /api/1/reports/profit_and_loss/transition — 月次推移PL取得

## 概要 月次推移PLデータを取得します。表示期間の各月度の開始残高・借方金額・貸方金額・終了残高を返します。 ##

注意点
- 期間指定: `start_year_month` / `end_year_month`（`YYYY-MM` 形式、例: `2027-01`）で表示期間を指定します。`start_year_month` は開始月度、`end_year_month` は終了月度で、同じ年月を指定することもできます。両方を省略した場合は現在の会計年度の期首から期末までを表示します。片方だけを指定するとエラーになります。 - `start_year_month` / `end_year_month` は締め日で区切った月度の呼び名です（締め日が属する月）。暦月とは限りません（例: 20 日締めの `2026-11` は 2026-10-21 から 2026-11-20 までの月度）。 - 表示期間は最大 12 か月で、会計年度をまたいで指定できます。`start_year_month` が `end_year_month` より後の場合や、12 か月を超える場合、最新の会計年度の...

### パラメータ

- company_id*: integer(int64) - 事業所ID
- start_year_month: string - 表示期間の開始月度（YYYY-MM）。締め日で区切った月度の呼び名を指定する。`end_year_month` と両方指定するか、両方とも省略する
- end_year_month: string - 表示期間の終了月度（YYYY-MM）。締め日で区切った月度の呼び名を指定する。`start_year_month` と両方指定するか、両方とも省略する
- account_item_display_type: string - グルーピング種別。
  * `account_item` - 勘定科目
  * `group` - 決算書表示名 (選択肢: account_item, group)
- category: string - 帳票の種類。事業所または表示期間の最後の日を含む年度で利用できない場合はエラーになります。
  * `profit_and_loss` - 損益計算書
  * `real_estate` - 不動産所得
  * `cost_report` - 製造原価報告書 (選択肢: profit_and_loss, real_estate, cost_report)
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
- cost_allocation: string - 絞り込み配賦仕訳ステータス。
  * `all` - 含める
  * `only` - 配賦仕訳のみ
  * `without` - 配賦仕訳を除く (選択肢: all, only, without)
- approval_flow_status: string - 絞り込み仕訳承認ステータス。
  * `all` - 含める
  * `without_in_progress` - 未承認を除く (選択肢: all, without_in_progress)
- tax_inclusion_mode: string - 税込・税抜の表示。
  * `tax_account_method` - 会計年度の経理方式に従う
  * `including_tax` - 税込
  * `excluding_tax` - 税抜 (選択肢: tax_account_method, including_tax, excluding_tax)
- tag_sort_key: string - タグ行の並び順（省略時は帳票ごとの既定順）。
  * `name` - 名称
  * `master_code` - マスタコード
  * `shortcut` - ショートカット
  * `shortcut_num` - ショートカット番号
  * `total` - 表示期間の発生額の合計（同額のときは後ろの月度の発生額から順に比べる） (選択肢: name, master_code, shortcut, shortcut_num, total)

### レスポンス

月次推移PL
- profit_and_loss_transition*: object - 月次推移PL
- up_to_date*: boolean - 集計処理と減価償却再作成が完了しているか
- up_to_date_reasons*: array[object] - 集計が最新でない場合の要因情報。`up_to_date=false` のときのみ要因が含まれ、`up_to_date=true` のときは空配列となる。
