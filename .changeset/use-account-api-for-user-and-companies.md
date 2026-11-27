---
"freee-mcp": minor
---

ユーザーと事業所の取得に、freeeアカウント API（`/hub/account/users/me`、`/hub/account/companies`）を先に使うようにしました。会計の利用権限が無いユーザーでも、所属しているすべての事業所が一覧に出ます。freeeアカウント API が使えない場合は、これまでどおり会計・人事労務の API を使います。
