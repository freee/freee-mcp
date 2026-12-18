<!-- freee人事労務（従業員マスタ） の小さいタグをまとめたファイル。タグごとの行範囲は INDEX.md を参照し、必要な範囲だけ読むこと。 -->

# employee_master_employee_job_ranks

⚠ freee-mcp（リモート版） 限定: このAPIは 「freee-mcp（リモート版）」でのみ利用できます。freee_server_info の transport が stdio の場合は呼び出せません。その際はユーザーに freee-mcp（リモート版）の設定（https://support.freee.co.jp/hc/ja/articles/56390747520537）を案内してください。

従業員に付与した等級・号俸

## GET /hub/employee_master/employee_job_ranks — 従業員の等級一覧取得（リモート版freee-mcp限定）

従業員の等級の一覧をカーソルページネーションで取得します。アクセス可能な従業員の等級のみ返します。等級の閲覧権限がない従業員は、自分の等級のみ取得できます。

### パラメータ

- company_id*: integer(int64) - 事業所ID
- page_size: integer(int32) - 1ページあたりの取得件数（デフォルト50、最大100）
- page_token: string - 次ページ取得用トークン。前回のレスポンスの next_page_token を指定する
- employee_ids[]: array[integer] - 絞り込み対象の従業員ID。最大50件まで指定できる。省略するとアクセス可能な全従業員。アクセスできない従業員IDを含むとエラーを返す

### レスポンス

従業員の等級一覧取得レスポンス
- data*: array[object] - 従業員の等級の一覧
- next_page_token*: string - 次ページ取得用トークン。前回のレスポンスの next_page_token をそのまま指定する。次ページがない場合は null

## POST /hub/employee_master/employee_job_ranks — 従業員の等級付与（リモート版freee-mcp限定）

従業員に等級を付与します。直前の等級が無期限なら、その適用終了日を新しい適用開始日の前日に変更します。

### リクエストボディ*

- company_id*: integer(int64) - 事業所ID 例: `1`
- employee_id*: integer(int64) - 従業員ID 例: `101`
- company_job_rank_id*: integer(int64) - 等級ID 例: `10`
- company_salary_step_id*: integer(int64) - 号俸ID。等級と同じ等級制度に属する号俸のみ指定できる。号俸なしなら null 例: `100`
- apply_from*: string(date) - 適用開始日。従業員の入社日以降かつ退職日以前であること。直前の等級が無期限なら、その適用終了日をこの前日に自動で変更する。その変更後の状態で、同じ従業員の他の等級の適用期間と重複しないこと 例: `2026-04-01`
- apply_until*: string(date) - 適用終了日。無期限なら null。直前の無期限の等級を自動で終了した後の状態で、同じ従業員の他の等級の適用期間と重複しないこと 例: `2027-03-31`

### レスポンス

従業員の等級付与レスポンス
- id*: integer(int64) - 従業員の等級ID
- employee_id*: integer(int64) - 従業員ID
- company_job_ranking_system_id*: integer(int64) - 等級・号俸が属する等級制度ID
- company_job_ranking_system_name*: string - 等級制度名
- company_job_ranking_system_job_rank_name_prefix*: string - 等級名の前に付ける呼び方（例：「G1〜G10」の「G」）
- company_job_rank_id*: integer(int64) - 等級ID
- company_job_rank_name*: string - 等級名
- company_salary_step_id*: integer(int64) - 号俸ID。号俸なしなら null
- company_salary_step_name*: string - 号俸名。号俸なしなら null
- apply_from*: string(date) - 適用開始日
- apply_until*: string(date) - 適用終了日。無期限なら null

## PATCH /hub/employee_master/employee_job_ranks/{id} — 従業員の等級部分更新（リモート版freee-mcp限定）

従業員の等級を部分更新します。指定した項目のみ更新し、他の等級は変更しません。

### パラメータ

- id* (path): integer(int64) - 従業員の等級ID

### リクエストボディ*

- company_id*: integer(int64) - 事業所ID 例: `1`
- company_job_rank_id: integer(int64) - 等級ID。更新後の等級と号俸は同じ等級制度に属すること。別の等級制度の等級に変更する場合は、company_salary_step_id にその等級制度の号俸か null を同時に指定しないとエラーになる 例: `10`
- company_salary_step_id: integer(int64) - 号俸ID。等級と同じ等級制度に属する号俸のみ指定できる。null を指定すると号俸を解除する 例: `100`
- apply_from: string(date) - 適用開始日。従業員の入社日以降かつ退職日以前で、同じ従業員の他の等級の適用期間と重複しないこと 例: `2026-04-01`
- apply_until: string(date) - 適用終了日。同じ従業員の他の等級の適用期間と重複しないこと。null を指定すると無期限にする 例: `2027-03-31`

### レスポンス

従業員の等級部分更新レスポンス
- id*: integer(int64) - 従業員の等級ID
- employee_id*: integer(int64) - 従業員ID
- company_job_ranking_system_id*: integer(int64) - 等級・号俸が属する等級制度ID
- company_job_ranking_system_name*: string - 等級制度名
- company_job_ranking_system_job_rank_name_prefix*: string - 等級名の前に付ける呼び方（例：「G1〜G10」の「G」）
- company_job_rank_id*: integer(int64) - 等級ID
- company_job_rank_name*: string - 等級名
- company_salary_step_id*: integer(int64) - 号俸ID。号俸なしなら null
- company_salary_step_name*: string - 号俸名。号俸なしなら null
- apply_from*: string(date) - 適用開始日
- apply_until*: string(date) - 適用終了日。無期限なら null

## DELETE /hub/employee_master/employee_job_ranks/{id} — 従業員の等級削除（リモート版freee-mcp限定）

従業員の等級を削除します。前後の等級の適用期間は変更しません。

### パラメータ

- company_id*: integer(int64) - 事業所ID
- id* (path): integer(int64) - 従業員の等級ID

### レスポンス

従業員の等級削除レスポンス

# employee_master_job_ranking_systems

⚠ freee-mcp（リモート版） 限定: このAPIは 「freee-mcp（リモート版）」でのみ利用できます。freee_server_info の transport が stdio の場合は呼び出せません。その際はユーザーに freee-mcp（リモート版）の設定（https://support.freee.co.jp/hc/ja/articles/56390747520537）を案内してください。

等級・号俸をまとめる等級制度

## GET /hub/employee_master/job_ranking_systems — 等級制度一覧取得（リモート版freee-mcp限定）

等級制度の一覧をカーソルページネーションで取得します。

### パラメータ

- company_id*: integer(int64) - 事業所ID
- page_size: integer(int32) - 1ページあたりの取得件数（デフォルト50、最大100）
- page_token: string - 次ページ取得用トークン。前回のレスポンスの next_page_token を指定する
- ids[]: array[integer] - 絞り込み対象の等級制度ID。省略すると全件

### レスポンス

等級制度一覧取得レスポンス
- data*: array[object] - 等級制度の一覧
- next_page_token*: string - 次ページ取得用トークン。前回のレスポンスの next_page_token をそのまま指定する。次ページがない場合は null

## POST /hub/employee_master/job_ranking_systems — 等級制度作成（リモート版freee-mcp限定）

等級制度を新規作成します。

### リクエストボディ*

- company_id*: integer(int64) - 事業所ID 例: `1`
- name*: string - 等級制度名（事業所内で一意） 例: `総合職`
- job_rank_name_prefix: string - 等級名の前に付ける呼び方（例：「G1〜G10」の「G」）。省略すると空文字列として登録する 例: `G`
- description: string - 備考。省略すると空文字列として登録する 例: `2026年度から適用する等級制度`
- is_available*: boolean - 利用可能かどうか。false の等級制度は、従業員への等級の新規付与や、別の等級制度からの付け替えに使えない。付与済みの従業員の等級はそのまま残り、同じ等級制度の中での変更はできる。false でも等級制度と配下の等級・号俸は編集できる 例: `true`

### レスポンス

等級制度作成レスポンス
- id*: integer(int64) - 等級制度ID
- name*: string - 等級制度名（事業所内で一意）
- job_rank_name_prefix*: string - 等級名の前に付ける呼び方（例：「G1〜G10」の「G」）
- description*: string - 備考
- is_available*: boolean - 利用可能かどうか。false の等級制度は、従業員への等級の新規付与や、別の等級制度からの付け替えに使えない。付与済みの従業員の等級はそのまま残り、同じ等級制度の中での変更はできる。false でも等級制度と配下の等級・号俸は編集できる
- updated_at*: string(date-time) - 最終更新日時

## PATCH /hub/employee_master/job_ranking_systems/{id} — 等級制度部分更新（リモート版freee-mcp限定）

等級制度を部分更新します。指定した項目のみ更新し、省略した項目と配下の等級・号俸は変更しません。

### パラメータ

- id* (path): integer(int64) - 等級制度ID

### リクエストボディ*

- company_id*: integer(int64) - 事業所ID 例: `1`
- name: string - 等級制度名（事業所内で一意） 例: `総合職`
- job_rank_name_prefix: string - 等級名の前に付ける呼び方（例：「G1〜G10」の「G」） 例: `G`
- description: string - 備考 例: `2026年度から適用する等級制度`
- is_available: boolean - 利用可能かどうか。false の等級制度は、従業員への等級の新規付与や、別の等級制度からの付け替えに使えない。付与済みの従業員の等級はそのまま残り、同じ等級制度の中での変更はできる。false でも等級制度と配下の等級・号俸は編集できる 例: `true`

### レスポンス

等級制度部分更新レスポンス
- id*: integer(int64) - 等級制度ID
- name*: string - 等級制度名（事業所内で一意）
- job_rank_name_prefix*: string - 等級名の前に付ける呼び方（例：「G1〜G10」の「G」）
- description*: string - 備考
- is_available*: boolean - 利用可能かどうか。false の等級制度は、従業員への等級の新規付与や、別の等級制度からの付け替えに使えない。付与済みの従業員の等級はそのまま残り、同じ等級制度の中での変更はできる。false でも等級制度と配下の等級・号俸は編集できる
- updated_at*: string(date-time) - 最終更新日時

## DELETE /hub/employee_master/job_ranking_systems/{id} — 等級制度削除（リモート版freee-mcp限定）

等級制度を、配下の等級・号俸とあわせて削除します。配下の等級・号俸を使っている従業員の等級が1件でもあれば削除できずエラーを返します。

### パラメータ

- company_id*: integer(int64) - 事業所ID
- id* (path): integer(int64) - 等級制度ID

### レスポンス

等級制度削除レスポンス

# employee_master_job_ranks

⚠ freee-mcp（リモート版） 限定: このAPIは 「freee-mcp（リモート版）」でのみ利用できます。freee_server_info の transport が stdio の場合は呼び出せません。その際はユーザーに freee-mcp（リモート版）の設定（https://support.freee.co.jp/hc/ja/articles/56390747520537）を案内してください。

等級制度に属する等級

## GET /hub/employee_master/job_ranking_systems/{company_job_ranking_system_id}/job_ranks — 等級一覧取得（リモート版freee-mcp限定）

等級制度に属する等級の一覧を取得します。人事設定の閲覧・編集、または従業員の等級の閲覧の権限がない従業員は、自分が所属する等級制度の等級のみ取得できます。

### パラメータ

- company_id*: integer(int64) - 事業所ID
- company_job_ranking_system_id* (path): integer(int64) - 等級制度ID

### レスポンス

等級一覧取得レスポンス
- data*: array[object] - 等級制度に属する等級の全件。display_order の昇順

## PUT /hub/employee_master/job_ranking_systems/{company_job_ranking_system_id}/job_ranks — 等級全置換（リモート版freee-mcp限定）

等級制度の等級を全件置き換えます。配列に含まれない既存の等級は削除されます。従業員の等級に使われている等級を配列から外すと削除できずエラーを返します。

### パラメータ

- company_job_ranking_system_id* (path): integer(int64) - 等級制度ID

### リクエストボディ*

- company_id*: integer(int64) - 事業所ID 例: `1`
- company_job_ranks*: array[object] - 置換後の等級の全件
  配列の要素:
    - id: integer(int64) - 既存の等級のID。省略時は新規作成。この等級制度に属さない等級のIDを指定した場合はエラーを返す 例: `10`
    - name*: string - 等級名。等級制度内で一意 例: `1`
    - description*: string - 等級の定義・期待値 例: `指示を受けて定型業務を遂行できる`
    - display_order*: integer(int32) - 並び順。等級制度内で一意 例: `1` (最小: 1)

### レスポンス

等級全置換レスポンス
- data*: array[object] - 置換後の等級の全件。display_order の昇順

# employee_master_salary_steps

⚠ freee-mcp（リモート版） 限定: このAPIは 「freee-mcp（リモート版）」でのみ利用できます。freee_server_info の transport が stdio の場合は呼び出せません。その際はユーザーに freee-mcp（リモート版）の設定（https://support.freee.co.jp/hc/ja/articles/56390747520537）を案内してください。

等級制度に属する号俸

## GET /hub/employee_master/job_ranking_systems/{company_job_ranking_system_id}/salary_steps — 号俸一覧取得（リモート版freee-mcp限定）

等級制度に属する号俸の一覧を取得します。人事設定の閲覧・編集、または従業員の等級の閲覧の権限がない従業員は、自分が所属する等級制度の号俸のみ取得できます。

### パラメータ

- company_id*: integer(int64) - 事業所ID
- company_job_ranking_system_id* (path): integer(int64) - 等級制度ID

### レスポンス

号俸一覧取得レスポンス
- data*: array[object] - 等級制度に属する号俸の全件。display_order の昇順

## PUT /hub/employee_master/job_ranking_systems/{company_job_ranking_system_id}/salary_steps — 号俸全置換（リモート版freee-mcp限定）

等級制度の号俸を全件置き換えます。配列に含まれない既存の号俸は削除されます。従業員の等級に使われている号俸を配列から外すと削除できずエラーを返します。

### パラメータ

- company_job_ranking_system_id* (path): integer(int64) - 等級制度ID

### リクエストボディ*

- company_id*: integer(int64) - 事業所ID 例: `1`
- company_salary_steps*: array[object] - 置換後の号俸の全件
  配列の要素:
    - id: integer(int64) - 既存の号俸のID。省略時は新規作成。この等級制度に属さない号俸のIDを指定した場合はエラーを返す 例: `100`
    - name*: string - 号俸名。等級制度内で一意 例: `1号`
    - description*: string - 備考 例: `初任給相当`
    - display_order*: integer(int32) - 並び順。等級制度内で一意 例: `1` (最小: 1)

### レスポンス

号俸全置換レスポンス
- data*: array[object] - 置換後の号俸の全件。display_order の昇順
