<!-- 人事評価 の小さいタグをまとめたファイル。タグごとの行範囲は INDEX.md を参照し、必要な範囲だけ読むこと。 -->

# employee_evaluation_employee_evaluation_sheet_cells

⚠ freee-mcp（リモート版） 限定: このAPIは 「freee-mcp（リモート版）」でのみ利用できます。freee_server_info の transport が stdio の場合は呼び出せません。その際はユーザーに freee-mcp（リモート版）の設定（https://support.freee.co.jp/hc/ja/articles/56390747520537）を案内してください。

評価シートのセルの参照

## GET /hub/employee_evaluation/employee_evaluation_sheet_cells — 評価シートのセル一覧取得（リモート版freee-mcp限定）

評価シートに入力された値を評価シートセルIDの昇順で一覧取得します。人事評価の閲覧・編集権限がないユーザーには、自分がロールに割り当てられている開始済み（停止中を除く）の評価シートのうち、現在のステップで閲覧できるセルだけを返します。 編集中の評価イベントシートに属するセルは、人事評価の閲覧・編集権限があるユーザーにも返しません。 計算式セルの値は取得時に再計算します。人事評価の閲覧・編集権限がないユーザーには、結果の値を非表示にしている選択肢の計算式セルの値を空文字列で返します。 人事評価プランを契約していない事業所、および人事評価の閲覧・編集権限がなく、従業員情報に紐づいていないか退職済みまたは入社前のユーザーは403になります。

### パラメータ

- company_id*: integer(int64) - 事業所ID
- ids[]: array[integer] - 評価シートセルIDでのフィルタ。最大50件まで指定できます。指定しない場合は評価シートセルIDで絞り込みません。
- employee_evaluation_sheet_ids[]: array[integer] - 評価シートIDでのフィルタ。最大50件まで指定できます。指定しない場合は評価シートIDで絞り込みません。
- evaluation_cycle_sheet_cell_ids[]: array[integer] - 評価イベントシートのセルIDでのフィルタ。最大50件まで指定できます。指定しない場合は評価イベントシートのセルIDで絞り込みません。
- evaluation_cycle_ids[]: array[integer] - 評価イベントIDでのフィルタ。最大50件まで指定できます。指定しない場合は評価イベントIDで絞り込みません。
- evaluation_category_ids[]: array[integer] - 評価種別IDでのフィルタ。最大50件まで指定できます。指定しない場合は評価種別IDで絞り込みません。
- page_size: integer(int32) - 1ページあたりの取得件数（デフォルト100、最大500）
- page_token: string - 次ページ取得用トークン

### レスポンス

評価シートのセル一覧取得レスポンス
- data*: array[object] - 評価シートのセルのリスト
- next_page_token*: string - 次ページ取得用トークン。次ページがない場合は空文字列です。

# employee_evaluation_employee_evaluation_sheet_roleplayers

⚠ freee-mcp（リモート版） 限定: このAPIは 「freee-mcp（リモート版）」でのみ利用できます。freee_server_info の transport が stdio の場合は呼び出せません。その際はユーザーに freee-mcp（リモート版）の設定（https://support.freee.co.jp/hc/ja/articles/56390747520537）を案内してください。

評価シートのロール割当の参照

## GET /hub/employee_evaluation/employee_evaluation_sheet_roleplayers — 評価シートのロール割当一覧取得（リモート版freee-mcp限定）

評価シートの各ロールに割り当てられた従業員を、ロール割当IDの昇順で一覧取得します。人事評価の閲覧・編集権限がないユーザーには、自分がロールに割り当てられている開始済みの評価シートのうち、ステップを担当するロールのロール割当だけを返し、開始前の評価シートのロール割当は返しません。 人事評価の閲覧・編集権限がなく従業員情報に紐づいていないユーザーは403、退職済みの従業員は404になります。人事評価プランを契約していない事業所では403になります。

### パラメータ

- company_id*: integer(int64) - 事業所ID
- ids[]: array[integer] - ロール割当IDでのフィルタ。最大50件まで指定できます。指定しない場合はロール割当IDで絞り込みません。
- employee_evaluation_sheet_ids[]: array[integer] - 評価シートIDでのフィルタ。最大50件まで指定できます。指定しない場合は評価シートIDで絞り込みません。
- employee_ids[]: array[integer] - ロールに割り当てられた従業員IDでのフィルタ。最大50件まで指定できます。指定しない場合は従業員IDで絞り込みません。
- evaluation_cycle_sheet_role_ids[]: array[integer] - ロールIDでのフィルタ。最大50件まで指定できます。指定しない場合はロールIDで絞り込みません。
- page_size: integer(int32) - 1ページあたりの取得件数（デフォルト100、最大500）
- page_token: string - 次ページ取得用トークン

### レスポンス

評価シートのロール割当一覧取得レスポンス
- data*: array[object] - 評価シートのロール割当のリスト
- next_page_token*: string - 次ページ取得用トークン。次ページがない場合は空文字列です。

# employee_evaluation_employee_evaluation_sheet_steps

⚠ freee-mcp（リモート版） 限定: このAPIは 「freee-mcp（リモート版）」でのみ利用できます。freee_server_info の transport が stdio の場合は呼び出せません。その際はユーザーに freee-mcp（リモート版）の設定（https://support.freee.co.jp/hc/ja/articles/56390747520537）を案内してください。

評価シートのステップの参照

## GET /hub/employee_evaluation/employee_evaluation_sheet_steps — 評価シートのステップ一覧取得（リモート版freee-mcp限定）

評価シートのステップを評価シートステップIDの昇順で一覧取得します。人事評価の閲覧・編集権限がないユーザーには、自分がロールに割り当てられている開始済みの評価シートのステップだけを返し、開始前の評価シートのステップは返しません。 人事評価の閲覧・編集権限がなく従業員情報に紐づいていないユーザーは403、退職済みの従業員は404になります。人事評価プランを契約していない事業所では403になります。

### パラメータ

- company_id*: integer(int64) - 事業所ID
- ids[]: array[integer] - 評価シートステップIDでのフィルタ。最大50件まで指定できます。指定しない場合は評価シートステップIDで絞り込みません。
- employee_evaluation_sheet_ids[]: array[integer] - 評価シートIDでのフィルタ。最大50件まで指定できます。指定しない場合は評価シートIDで絞り込みません。
- evaluation_cycle_sheet_step_ids[]: array[integer] - ステップIDでのフィルタ。最大50件まで指定できます。指定しない場合はステップIDで絞り込みません。
- page_size: integer(int32) - 1ページあたりの取得件数（デフォルト100、最大500）
- page_token: string - 次ページ取得用トークン

### レスポンス

評価シートのステップ一覧取得レスポンス
- data*: array[object] - 評価シートのステップのリスト
- next_page_token*: string - 次ページ取得用トークン。次ページがない場合は空文字列です。

# employee_evaluation_employee_evaluation_sheets

⚠ freee-mcp（リモート版） 限定: このAPIは 「freee-mcp（リモート版）」でのみ利用できます。freee_server_info の transport が stdio の場合は呼び出せません。その際はユーザーに freee-mcp（リモート版）の設定（https://support.freee.co.jp/hc/ja/articles/56390747520537）を案内してください。

評価シートの参照

## GET /hub/employee_evaluation/employee_evaluation_sheets — 評価シート一覧取得（リモート版freee-mcp限定）

評価シートを評価シートIDの昇順で一覧取得します。人事評価の閲覧・編集権限がないユーザーには、自分がロールに割り当てられている開始済みの評価シートだけを返し、開始前の評価シートは返しません。人事評価の閲覧・編集権限がなく従業員情報に紐づいていないユーザーは403、退職済みの従業員は404になります。人事評価プランを契約していない事業所では403になります。

### パラメータ

- company_id*: integer(int64) - 事業所ID
- ids[]: array[integer] - 評価シートIDでのフィルタ。最大50件まで指定できます。指定しない場合は評価シートIDで絞り込みません。
- evaluation_cycle_ids[]: array[integer] - 評価イベントIDでのフィルタ。最大50件まで指定できます。指定しない場合は評価イベントIDで絞り込みません。
- evaluation_cycle_sheet_ids[]: array[integer] - 評価イベントシートIDでのフィルタ。最大50件まで指定できます。指定しない場合は評価イベントシートIDで絞り込みません。
- employee_ids[]: array[integer] - 従業員IDでのフィルタ。最大50件まで指定できます。指定しない場合は従業員IDで絞り込みません。
- statuses[]: array[string] - 評価シートのステータスでのフィルタ。指定しない場合はステータスで絞り込みません。
- page_size: integer(int32) - 1ページあたりの取得件数（デフォルト100、最大500）
- page_token: string - 次ページ取得用トークン

### レスポンス

評価シート一覧取得レスポンス
- data*: array[object] - 評価シートのリスト
- next_page_token*: string - 次ページ取得用トークン。次ページがない場合は空文字列です。

# employee_evaluation_evaluation_cycle_sheet_cell_rules

⚠ freee-mcp（リモート版） 限定: このAPIは 「freee-mcp（リモート版）」でのみ利用できます。freee_server_info の transport が stdio の場合は呼び出せません。その際はユーザーに freee-mcp（リモート版）の設定（https://support.freee.co.jp/hc/ja/articles/56390747520537）を案内してください。

評価イベントシートのセルルールの参照

## GET /hub/employee_evaluation/evaluation_cycle_sheet_cell_rules — 評価イベントシートのセルルール一覧取得（リモート版freee-mcp限定）

評価イベントシートのセルに設定されたルール（固定値、入力できる範囲、選択肢、計算式）を一覧で取得します。セルに記入された値は含みません。人事評価の閲覧・編集権限がないユーザーには、自分がロールに割り当てられている開始済みの評価シートのうち、現在のステップで閲覧できるセルのルールだけを返します。閲覧できないセルのIDを指定した場合は、エラーにせず結果から除きます。人事評価の閲覧・編集権限があっても、閲覧範囲が部門で制限されているユーザーは、権限がないユーザーと同じ扱いです。

### パラメータ

- company_id*: integer(int64) - 事業所ID
- evaluation_cycle_sheet_cell_ids[]: array[integer] - セルIDでのフィルタ。最大50件まで指定できます。指定しない場合はセルIDで絞り込みません。
- page_size: integer(int32) - 1ページあたりの取得件数（デフォルト100、最大500）
- page_token: string - 次ページ取得用トークン

### レスポンス

評価イベントシートのセルルール一覧取得レスポンス
- data*: array[object] - 評価イベントシートのセルルールのリスト
- next_page_token*: string - 次ページ取得用トークン。次ページがない場合は空文字列です。

# employee_evaluation_evaluation_cycle_sheet_cells

⚠ freee-mcp（リモート版） 限定: このAPIは 「freee-mcp（リモート版）」でのみ利用できます。freee_server_info の transport が stdio の場合は呼び出せません。その際はユーザーに freee-mcp（リモート版）の設定（https://support.freee.co.jp/hc/ja/articles/56390747520537）を案内してください。

評価イベントシートのセルの参照

## GET /hub/employee_evaluation/evaluation_cycle_sheet_cells — 評価イベントシートのセル一覧取得（リモート版freee-mcp限定）

評価イベントシートのセルを一覧で取得します。セルに記入された値や入力ルールは含みません。人事評価の閲覧・編集権限がないユーザーには、自分がロールに割り当てられている開始済みの評価シートのうち、現在のステップで閲覧できるセルだけを返します。

### パラメータ

- company_id*: integer(int64) - 事業所ID
- ids[]: array[integer] - セルIDでのフィルタ。最大50件まで指定できます。指定しない場合はセルIDで絞り込みません。
- evaluation_cycle_id: integer(int64) - 評価イベントIDでのフィルタ。指定しない場合は評価イベントIDで絞り込みません。
- evaluation_cycle_sheet_ids[]: array[integer] - 評価イベントシートIDでのフィルタ。最大50件まで指定できます。指定しない場合は評価イベントシートIDで絞り込みません。
- evaluation_cycle_sheet_section_ids[]: array[integer] - セクションIDでのフィルタ。最大50件まで指定できます。指定しない場合はセクションIDで絞り込みません。
- page_size: integer(int32) - 1ページあたりの取得件数（デフォルト100、最大500）
- page_token: string - 次ページ取得用トークン

### レスポンス

評価イベントシートのセル一覧取得レスポンス
- data*: array[object] - 評価イベントシートのセルのリスト
- next_page_token*: string - 次ページ取得用トークン。次ページがない場合は空文字列です。

# employee_evaluation_evaluation_cycle_sheet_permissions

⚠ freee-mcp（リモート版） 限定: このAPIは 「freee-mcp（リモート版）」でのみ利用できます。freee_server_info の transport が stdio の場合は呼び出せません。その際はユーザーに freee-mcp（リモート版）の設定（https://support.freee.co.jp/hc/ja/articles/56390747520537）を案内してください。

評価イベントシートの権限の参照

## GET /hub/employee_evaluation/evaluation_cycle_sheet_permissions — 評価イベントシートの権限一覧取得（リモート版freee-mcp限定）

評価イベントシートの権限を、権限IDの昇順で一覧取得します。権限は、あるステップで、あるロールが、あるセルをどう扱えるか（閲覧、編集、非表示、必須入力）を表します。 人事評価の閲覧・編集権限がないユーザーには、自分がロールに割り当てられている開始済みの評価シートについて、現在のステップでそのロールに設定された閲覧・編集・必須入力の権限だけを返します。自分が現在のステップでロールに割り当てられていない評価イベントシートは結果から除くため、空のリストになることがあります。人事評価の閲覧・編集権限があっても、閲覧範囲が部門で制限されているユーザーは、権限がないユーザーと同じ扱いです。 人事評価の閲覧・編集権限がなく従業員情報に紐づいていないユーザーは403、退職済みの従業員は404になります。人事評価プランを契約していない事業所では403になります。

### パラメータ

- company_id*: integer(int64) - 事業所ID
- ids[]: array[integer] - 権限IDでのフィルタ。最大50件まで指定できます。指定しない場合は権限IDで絞り込みません。
- evaluation_cycle_sheet_ids[]: array[integer] - 評価イベントシートIDでのフィルタ。最大50件まで指定できます。指定しない場合は評価イベントシートIDで絞り込みません。
- evaluation_cycle_sheet_cell_ids[]: array[integer] - セルIDでのフィルタ。最大50件まで指定できます。指定しない場合はセルIDで絞り込みません。
- evaluation_cycle_sheet_step_ids[]: array[integer] - ステップIDでのフィルタ。最大50件まで指定できます。指定しない場合はステップIDで絞り込みません。
- evaluation_cycle_sheet_role_ids[]: array[integer] - ロールIDでのフィルタ。最大50件まで指定できます。指定しない場合はロールIDで絞り込みません。
- page_size: integer(int32) - 1ページあたりの取得件数（デフォルト100、最大500）
- page_token: string - 次ページ取得用トークン

### レスポンス

評価イベントシートの権限一覧取得レスポンス
- data*: array[object] - 評価イベントシートの権限のリスト
- next_page_token*: string - 次ページ取得用トークン。次ページがない場合は空文字列です。

# employee_evaluation_evaluation_cycle_sheet_roles

⚠ freee-mcp（リモート版） 限定: このAPIは 「freee-mcp（リモート版）」でのみ利用できます。freee_server_info の transport が stdio の場合は呼び出せません。その際はユーザーに freee-mcp（リモート版）の設定（https://support.freee.co.jp/hc/ja/articles/56390747520537）を案内してください。

評価イベントシートのロールの参照

## GET /hub/employee_evaluation/evaluation_cycle_sheet_roles — 評価イベントシートのロール一覧取得（リモート版freee-mcp限定）

評価イベントシートのロールをロールIDの昇順で一覧取得します。人事評価の閲覧・編集権限がないユーザーには、自分がロールに割り当てられている開始済みの評価シートの評価イベントシートのうち、ステップを担当するロールだけを返します。

### パラメータ

- company_id*: integer(int64) - 事業所ID
- ids[]: array[integer] - ロールIDでのフィルタ。最大50件まで指定できます。指定しない場合はロールIDで絞り込みません。
- evaluation_cycle_sheet_ids[]: array[integer] - 評価イベントシートIDでのフィルタ。最大50件まで指定できます。指定しない場合は評価イベントシートIDで絞り込みません。
- role_types[]: array[string] - ロールの種類でのフィルタ。指定しない場合はロールの種類で絞り込みません。
- page_size: integer(int32) - 1ページあたりの取得件数（デフォルト100、最大500）
- page_token: string - 次ページ取得用トークン

### レスポンス

評価イベントシートのロール一覧取得レスポンス
- data*: array[object] - 評価イベントシートのロールのリスト
- next_page_token*: string - 次ページ取得用トークン。次ページがない場合は空文字列です。

# employee_evaluation_evaluation_cycle_sheet_sections

⚠ freee-mcp（リモート版） 限定: このAPIは 「freee-mcp（リモート版）」でのみ利用できます。freee_server_info の transport が stdio の場合は呼び出せません。その際はユーザーに freee-mcp（リモート版）の設定（https://support.freee.co.jp/hc/ja/articles/56390747520537）を案内してください。

評価イベントシートのセクションの参照

## GET /hub/employee_evaluation/evaluation_cycle_sheet_sections — 評価イベントシートのセクション一覧取得（リモート版freee-mcp限定）

評価イベントシートのセクションを一覧で取得します。人事評価の閲覧・編集権限がないユーザーには、自分がロールに割り当てられている開始済みの評価シートのうち、現在のステップで閲覧できるセルを含むセクションだけを返します。

### パラメータ

- company_id*: integer(int64) - 事業所ID
- ids[]: array[integer] - セクションIDでのフィルタ。最大50件まで指定できます。指定しない場合はセクションIDで絞り込みません。
- evaluation_cycle_sheet_ids[]: array[integer] - 評価イベントシートIDでのフィルタ。最大50件まで指定できます。指定しない場合は評価イベントシートIDで絞り込みません。
- page_size: integer(int32) - 1ページあたりの取得件数（デフォルト100、最大500）
- page_token: string - 次ページ取得用トークン

### レスポンス

評価イベントシートのセクション一覧取得レスポンス
- data*: array[object] - 評価イベントシートのセクションのリスト
- next_page_token*: string - 次ページ取得用トークン。次ページがない場合は空文字列です。

# employee_evaluation_evaluation_cycle_sheet_steps

⚠ freee-mcp（リモート版） 限定: このAPIは 「freee-mcp（リモート版）」でのみ利用できます。freee_server_info の transport が stdio の場合は呼び出せません。その際はユーザーに freee-mcp（リモート版）の設定（https://support.freee.co.jp/hc/ja/articles/56390747520537）を案内してください。

評価イベントシートのステップの参照

## GET /hub/employee_evaluation/evaluation_cycle_sheet_steps — 評価イベントシートのステップ一覧取得（リモート版freee-mcp限定）

評価イベントシートのステップを、ステップIDの昇順で一覧取得します。人事評価の閲覧・編集権限がないユーザーには、自分がロールに割り当てられている開始済みの評価シートの評価イベントシートについて、すべてのステップを返します。人事評価の閲覧・編集権限があっても、閲覧範囲が部門で制限されているユーザーは、権限がないユーザーと同じ扱いです。 人事評価の閲覧・編集権限がなく従業員情報に紐づいていないユーザーは403、人事評価の閲覧・編集権限がない退職済みの従業員は404になります。人事評価プランを契約していない事業所では403になります。

### パラメータ

- company_id*: integer(int64) - 事業所ID
- ids[]: array[integer] - ステップIDでのフィルタ。最大50件まで指定できます。指定しない場合はステップIDで絞り込みません。
- evaluation_cycle_sheet_ids[]: array[integer] - 評価イベントシートIDでのフィルタ。最大50件まで指定できます。指定しない場合は評価イベントシートIDで絞り込みません。
- page_size: integer(int32) - 1ページあたりの取得件数（デフォルト100、最大500）
- page_token: string - 次ページ取得用トークン

### レスポンス

評価イベントシートのステップ一覧取得レスポンス
- data*: array[object] - 評価イベントシートのステップのリスト
- next_page_token*: string - 次ページ取得用トークン。次ページがない場合は空文字列です。

# employee_evaluation_evaluation_cycle_sheets

⚠ freee-mcp（リモート版） 限定: このAPIは 「freee-mcp（リモート版）」でのみ利用できます。freee_server_info の transport が stdio の場合は呼び出せません。その際はユーザーに freee-mcp（リモート版）の設定（https://support.freee.co.jp/hc/ja/articles/56390747520537）を案内してください。

評価イベントシートの参照

## GET /hub/employee_evaluation/evaluation_cycle_sheets — 評価イベントシート一覧取得（リモート版freee-mcp限定）

評価イベントシートを一覧で取得します。人事評価の閲覧・編集権限がないユーザーには、自分がロールに割り当てられている開始済みの評価シートの評価イベントシートだけを返します。

### パラメータ

- company_id*: integer(int64) - 事業所ID
- ids[]: array[integer] - 評価イベントシートIDでのフィルタ。最大50件まで指定できます。指定しない場合は評価イベントシートIDで絞り込みません。
- evaluation_cycle_ids[]: array[integer] - 評価イベントIDでのフィルタ。最大50件まで指定できます。指定しない場合は評価イベントIDで絞り込みません。
- page_size: integer(int32) - 1ページあたりの取得件数（デフォルト100、最大500）
- page_token: string - 次ページ取得用トークン

### レスポンス

評価イベントシート一覧取得レスポンス
- data*: array[object] - 評価イベントシートのリスト
- next_page_token*: string - 次ページ取得用トークン。次ページがない場合は空文字列です。

# employee_evaluation

⚠ freee-mcp（リモート版） 限定: このAPIは 「freee-mcp（リモート版）」でのみ利用できます。freee_server_info の transport が stdio の場合は呼び出せません。その際はユーザーに freee-mcp（リモート版）の設定（https://support.freee.co.jp/hc/ja/articles/56390747520537）を案内してください。

employee_evaluation

## GET /hub/employee_evaluation/evaluation_results — 人事評価結果一覧取得（リモート版freee-mcp限定）

人事評価結果を一覧で取得します。

### パラメータ

- company_id*: integer(int64) - 事業所ID
- ids[]: array[integer] - 人事評価結果IDでのフィルタ。最大50件まで指定できます。指定しない場合は人事評価結果IDで絞り込みません。
- employee_ids[]: array[integer] - 従業員IDでのフィルタ。最大50件まで指定できます。指定しない場合はアクセス可能な全従業員が対象です。
- start_date: string(date) - 評価イベントの開始日（yyyy-mm-dd）
- end_date: string(date) - 評価イベントの終了日（yyyy-mm-dd）
- page_size: integer(int32) - 1ページあたりの取得件数（デフォルト100、最大500）
- page_token: string - 次ページ取得用トークン

### レスポンス

人事評価結果一覧取得レスポンス
- data*: array[object] - 人事評価結果のリスト
- next_page_token*: string - 次ページ取得用トークン。次ページがない場合は空文字列です。
