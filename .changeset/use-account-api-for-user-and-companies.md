---
"freee-mcp": minor
---

ユーザーと事業所の取得に、freeeアカウント API（`/hub/account/users/me`、`/hub/account/companies`）を先に使うようにしました。会計の利用権限が無い事業所も、事業所の設定と一覧で扱えます。事業所一覧は、会計の API の結果に freeeアカウント API だけが返した事業所を足して表示するため、これまでより減りません。freeeアカウント API が使えない場合は、これまでどおり会計・人事労務の API を使います。
