---
"freee-mcp": minor
---

ユーザーと事業所の取得に、freeeアカウント API（`/hub/account/users/me`、`/hub/account/companies`）を使うようにしました。会計・人事労務の利用権限に関係なく、所属しているすべての事業所を扱えます。事業所一覧では、正式名称は表示せず、表示名だけを表示します。freeeアカウント API の接続先は、`service: account` と同じく `FREEE_API_BASE_URL_ACCOUNT` で変えられます。
