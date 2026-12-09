<!-- freeeアカウント の小さいタグをまとめたファイル。タグごとの行範囲は INDEX.md を参照し、必要な範囲だけ読むこと。 -->

# account_companies

account_companies

## GET /hub/account/companies — 事業所一覧の取得

このAPIを実行したユーザーが所属している事業所の一覧を取得します。 実行したユーザーはアクセストークンから識別します。 特定のプロダクトの利用権限を持たないユーザーでも利用できます。 招待中の事業所は含みません。 company_id を指定した場合や、事業所を選択して認可したアクセストークンでは、その事業所だけを返します。 事業所名・事業所番号は、未設定の場合 null を返します。 next_page_token が null になるまで取得を続けてください。最後のページがちょうど page_size 件の場合は、次のリクエストで空の data と null が返ります。 メンバーとしての参加とアドバイザー経由の参加など、同じ事業所に複数の経路で参加しているユーザーでは、ページをまたいで同じ事業所が返ることがあります。

### パラメータ

- company_id: integer(int64) - 事業所ID。指定した場合は、その事業所だけを返します。
- page_token: string - ページネーションのトークン。前回レスポンスの next_page_token をそのまま指定します。未指定の場合は先頭ページから取得します。
- page_size: integer(int32) - 1ページあたりの取得件数（デフォルト50、最大100）

### レスポンス

事業所一覧の取得レスポンス
- data*: array[object] - 事業所の一覧
- next_page_token*: string - 次のページを取得するためのカーソルトークン。次ページがない場合はnull

# account_users

account_users

## GET /hub/account/users/me — ユーザー情報の取得

このAPIを実行したユーザーの情報を取得します。 実行したユーザーはアクセストークンから識別します。 どの事業所にも所属していないユーザーや、特定のプロダクトの利用権限を持たないユーザーでも利用できます。 表示名・氏名・氏名（カナ）は、未設定の場合 null を返します。

### レスポンス

ユーザー情報の取得レスポンス
- id*: integer(int64) - ユーザーID
- email*: string - メールアドレス
- display_name*: string - 表示名
- first_name*: string - 名
- last_name*: string - 姓
- first_name_kana*: string - 名（カナ）
- last_name_kana*: string - 姓（カナ）
