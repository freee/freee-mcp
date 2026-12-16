---
"freee-mcp": minor
---

ユーザーと事業所の取得に、freeeアカウント API（`/hub/account/users/me`、`/hub/account/companies`）を使うようにしました。会計・人事労務の利用権限に関係なく、所属しているすべての事業所を扱えます。事業所一覧では、正式名称は表示せず、表示名だけを表示します。freeeアカウント API の接続先は、`service: account` と同じく `FREEE_API_BASE_URL_ACCOUNT` で変えられます。

次の点が変わります。

- `freee_current_user` のユーザー詳細は、freeeアカウント API の users/me の形になります。これまでの会計 API の形（`{ user: { ..., companies: [...] } }`）とは違い、所属事業所の一覧と事業所ごとの権限（`role`）を含みません。所属事業所は `freee_list_companies` で取得してください。
- リモート版で、ログイン直後に自動で設定される事業所は、freeeアカウント API が返す最初の事業所になります。これまでは会計 API が返す最初の事業所でした。
