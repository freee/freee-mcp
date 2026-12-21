---
name: freee-api-skill
description: "freee-mcp / freee-sign-mcp と連携するスキル。会計・人事労務・請求書・工数管理・販売・IT管理・固定資産・債権管理・アカウント・業務委託管理・サーベイ・開業・人事評価・従業員マスタ・申告・サイン（電子契約）の詳細APIリファレンスと使い方ガイドを提供。freee の経費精算・取引登録・勤怠打刻・給与明細・見積書・試算表・仕訳・従業員管理・工数登録・売上管理・SaaSアカウント管理・備品管理・固定資産管理・債権/入金/消込の管理・ログインユーザーの情報や所属事業所の一覧の取得・業務委託先の企業ユーザー/部門管理・サーベイ企画/実施回の取得・開業申請用データの参照/更新・会社設立の入力・人事評価結果の取得・等級制度/等級/号俸/従業員の等級の参照・登録・更新・法人税申告データや帳票の参照・電子契約の文書管理などの操作やAPI仕様を調べたいときに使う。ユーザーが freee のデータ操作、会計処理、人事労務管理、請求・見積、プロジェクト工数管理、販売管理、IT管理、固定資産管理、債権管理、アカウント、業務委託管理、サーベイ、開業、会社設立、人事評価、従業員マスタ（等級制度）、申告、電子契約について質問や操作を依頼してきた場合は、明示的に freee と言及していなくても、このスキルの利用を検討すること。サインは freee-sign-mcp のツール（sign_*）が使える場合に対応。"
license: Apache-2.0
metadata:
  author: freee_jp
  homepage: https://github.com/freee/freee-mcp
---

# freee API スキル

## 概要

freee の会計・人事労務・請求書・工数管理・販売・IT管理・固定資産・債権管理・アカウント・業務委託管理・サーベイ・開業・人事評価・従業員マスタ・申告のデータを AI から直接操作できるスキルです。

[freee-mcp](https://www.npmjs.com/package/freee-mcp) (MCP サーバー) を通じて freee API と連携。

このスキルの役割:

- freee API の詳細リファレンスを提供
- freee-mcp 使用ガイドと API 呼び出し例を提供

## セットアップ

`freee_*` ツールが利用できている場合、セットアップは不要です。

以下のいずれかに該当する場合のみ `SETUP.md` を読み、ユーザーに接続手順を案内してください。

- `freee_*` ツールが1つも利用できない
- `freee_auth_status` が未認証を返し、「エラー対応」の手順でも解決しない
- ユーザーが接続方法・初期設定について質問している

接続モードは `freee_server_info` の transport フィールドで確認できます（`remote` = Remote MCP、`stdio` = ローカル）。

## リファレンス

API リファレンスが `references/` に含まれます。各リファレンスにはパラメータ、リクエストボディ、レスポンスの情報があります。

目的の API を探す手順:

1. `references/INDEX.md` を読む（service ごとのファイル名と内容の一覧）
2. 索引で特定できない場合は `references/` 内のファイルをキーワード検索する

`<service>-misc.md` は小さいタグを複数まとめたファイルで、全体を読むと不要なタグまで読み込むことになる。必ず該当タグの範囲だけを読む:

- 索引に `accounting-misc.md L120-185` のように行範囲があれば、Read に offset と limit を付けて読む（この例なら offset=120, limit=66）
- レシピなどで `references/accounting-misc.md` の `# Tags` のように見出しだけ指定されている場合は、索引で行範囲を引くか、見出し行を検索して位置を特定してから読む

リファレンスの記法:

- `名前*` は必須、無印は任意
- 見出しの `### リクエストボディ*` はリクエストボディ自体が必須であることを示す
- パラメータは特記なき限り query。`(path)` `(header)` は該当箇所に明記
- パラメータ名末尾の `[]` はパラメータ名の一部であり API 呼び出し時に省略してはいけない
- `GET /xxx と同じ` は、同じタグ内の該当エンドポイントと内容が同一であることを示す
- `（X により形が異なる: a / b）` `（次のいずれかの形: A / B）` は、値によって含まれる項目が変わる構造を示す（配列の場合は `（要素は …）`）。全形の項目を1つにまとめて記載し、一部の形にしかない項目には `（a のみ）` を付ける（その項目の `*` はその形での必須を示す）
- `string | number` は、いずれかの型の値を取ることを示す
- レスポンスはトップレベルの項目のみ記載。ネストした構造は実際に API を呼び出して確認する

法人税の帳票 XML（XTX / XBRL）の各要素と紙の帳票の項目との対応は
`tax-return-references/` にあります。索引と共通仕様は
`tax-return-references/index.md` にあり、帳票ごとのファイルは
その索引の帳票一覧から `sheet_code` で引きます（系列の別表や内訳書は
1 ファイルに複数帳票をまとめています）。

## 使い方

### MCP ツール

認証・事業所管理:

- `freee_authenticate` - OAuth 認証（Remote MCP では認証は自動処理されるため通常は不要）
- `freee_auth_status` - 認証状態確認
- `freee_clear_auth` - 認証情報クリア（ローカルモード用）
- `freee_current_user` - ログインユーザー情報取得
- `freee_list_companies` - 事業所一覧
- `freee_set_current_company` - 事業所切り替え
- `freee_get_current_company` - 現在の事業所取得

サーバー情報:

- `freee_server_info` - サーバー情報取得（バージョン、transport: remote/stdio）

ファイル操作:

- `freee_file_upload` - ファイルボックスにファイルをアップロード (POST /api/1/receipts) ※ローカルモードのみ

API 呼び出し:

- `freee_api_get` - GET リクエスト。`fields` で返すフィールドを絞れる（Google APIs の fields と同じ文法。例: `taxes(code,name_ja,available)`）。一覧が大きいときに使う
- `freee_api_post` - POST リクエスト
- `freee_api_put` - PUT リクエスト
- `freee_api_delete` - DELETE リクエスト
- `freee_api_patch` - PATCH リクエスト
- `freee_api_bulk_get` - GET を複数まとめて実行（最大20件・部分成功あり。ID一覧から詳細をまとめて取る場合など）
- `freee_api_bulk_write` - POST/PUT/PATCH/DELETE を複数まとめて実行（最大10件・既定は直列で失敗時に残りを中止）。実行前の確認は「書き込み前の確認」を参照
- `freee_api_list_paths` - 利用可能なAPIパス一覧

serviceパラメータ (必須):

- `accounting` - freee会計（取引、勘定科目、取引先など） 例: `/api/1/deals`
- `hr` - freee人事労務（従業員、勤怠など） 例: `/api/v1/employees`
- `invoice` - freee請求書（請求書、見積書、納品書） 例: `/invoices`
- `pm` - freee工数管理（プロジェクト、工数など） 例: `/projects`
- `sm` - freee販売（見積、受注、売上など） 例: `/businesses`
- `it_management` - freeeIT管理（メンバー、SaaSアカウント、アプリ、備品、部署、会社など） 例: `/hub/it_management/members`
- `fixed_asset_management` - freee固定資産（固定資産の一覧、詳細、登録、更新、削除） 例: `/hub/fixed_asset_management/fixed_assets`
- `receivable_management` - freee債権管理（債権、入金、消込、利用状況） 例: `/hub/receivable_management/receivables`
- `account` - freeeアカウント（ログインユーザーの情報、所属している事業所の一覧。company_id は不要） 例: `/hub/account/users/me`
- `partner_management` - freee業務委託管理（業務委託先の企業ユーザー・部門） 例: `/hub/partner_management/orderer/company_users`
- `survey` - freeeサーベイ（サーベイ企画、実施回）※ freee-mcp（リモート版） 限定 例: `/hub/survey/base_surveys`
- `launch` - freee開業・freee会社設立（開業申請用データの参照・更新、会社設立に関する情報の入力）※ freee-mcp（リモート版） 限定 例: `/hub/launch/kaigyo_application`, `/hub/launch/company_formation`
- `employee_evaluation` - 人事評価（人事評価結果の取得）※ freee-mcp（リモート版） 限定 例: `/hub/employee_evaluation/evaluation_results`
- `employee_master` - freee人事労務 従業員マスタ（等級制度・等級・号俸・従業員の等級の参照・登録・更新・削除）※ freee-mcp（リモート版） 限定 例: `/hub/employee_master/job_ranking_systems`, `/hub/employee_master/employee_job_ranks`
- `tax_return` - freee申告（法人税申告・帳票参照） 例: `/hub/tax_return/corporate`

### 基本ワークフロー

接続モードが不明な場合は `freee_server_info` で確認できます（transport が `remote` なら Remote MCP、`stdio` ならローカル）。Remote MCP の場合、認証は自動処理されるため手順1から開始できます。ローカルモードで未認証の場合は先に `freee_authenticate` を実行してください。

1. 事業所を確認: `freee_get_current_company` で現在の事業所IDを取得する（初回は必須。セッション内で1回取得すれば以降は使い回せる）
   - APIは事業所ごとにデータが分離されているため、正しい事業所を選択しないと意図しないデータにアクセスしてしまう
2. レシピを確認: `recipes/` 内の該当レシピを読む
   - よくある操作のパターンと注意点がまとまっているため、直接APIを叩くより効率的でミスが少ない
3. リファレンスを検索: 必要に応じて `references/INDEX.md` から該当ファイルを引く
   - レシピにない詳細なパラメータやレスポンス仕様を確認する
4. API を呼び出す: `freee_api_*` ツールを使用（company_id が必要なエンドポイントでは手順1で取得した値を使う）

注意:
- `company_id` は現在設定されている事業所と一致している必要がある。不一致の場合はエラーになる
- 事業所を変更する場合: 先に `freee_set_current_company` で切り替えてからリクエストを実行

### 書き込み前の確認

`freee_api_post` / `freee_api_put` / `freee_api_patch` / `freee_api_delete` / `freee_api_bulk_write` は freee 上の実データを変更する。呼び出す前に、対象事業所と、作成・変更する内容（更新なら変更前後の差分、削除なら対象）をユーザーに示し、確認を得てから実行する。

- `freee_api_bulk_write` では、含まれるリクエストをすべて一覧で示してから1回の確認で実行する。確認後にリクエストを追加・変更した場合は、改めて確認を得る
- メモタグ「freee-mcp」を付与する場合は、そのこともあわせて伝える（`recipes/freee-mcp-tag.md`）
- 各レシピに書き込み前の確認手順がある場合は、その手順に従う

### レシピ

よくある操作のユースケースサンプルとTipsは以下を参照:

- `recipes/expense-application-operations.md` - 経費精算（経費の申請・取得・承認）
- `recipes/deal-operations.md` - 取引（収入・支出）。登録済みの取引の振替（+更新）と、振替が済んでいない明細行の探し方を含む
- `recipes/manual-journal-operations.md` - 振替伝票（取引に紐づかない振替）
- `recipes/payment-request-operations.md` - 支払依頼
- `recipes/hr-employee-operations.md` - 人事労務（従業員・給与）
- `recipes/hr-attendance-operations.md` - 勤怠（出退勤・打刻・休憩の登録）
- `recipes/invoice-operations.md` - 請求書・見積書・納品書
- `recipes/receipt-operations.md` - ファイルボックス（証憑ファイルのアップロード・管理）
- `recipes/pm-operations.md` - 工数管理（プロジェクト・工数実績）
- `recipes/pm-workload-registration.md` - 工数の安全な登録（PM・HR連携ワークフロー）
- `recipes/sm-operations.md` - 販売管理（案件・受注）
- `recipes/partner-management-operations.md` - 業務委託管理（パートナー・企業ユーザー・部門・プロジェクト・タスクの参照）
- `recipes/it-management-operations.md` - IT管理（メンバー・SaaSアカウント・アプリ・備品・部署・会社など）
- `recipes/survey-operations.md` - サーベイ（サーベイ企画・実施回の取得）
- `recipes/launch-operations.md` - 開業（開業申請用データの参照・更新）
- `recipes/company-formation-operations.md` - 会社設立（利用開始から定款のプレビュー前までの入力）
- `recipes/company-formation-consultation.md` - 会社設立の相談（会社形態・資本金・株式・事業目的の考え方、専門項目の設定の提案）
- `recipes/fixed-asset-management-operations.md` - 固定資産管理（安全な更新・削除判断・Web画面への引き継ぎ）
- `recipes/receivable-management-operations.md` - 債権管理（消込・取引反映の確認・取引反映の取消と解除の判断）
- `recipes/corporate-tax-return-operations.md` - 申告（法人税申告・帳票の参照）
- `recipes/report-operations.md` - 試算表・総勘定元帳（レポート取得・未承認仕訳の確認）
- `recipes/freee-mcp-tag.md` - メモタグ「freee-mcp」の付与ガイド

## freee サイン（電子契約）

freee サインは別の MCP サーバー（`freee-sign-mcp`）で提供されます。
`sign_api_get` 等のサインツールが利用可能な場合は `SIGN-GUIDE.md` を参照してください。

## データの可視化

freee のデータをグラフ・表・HTML 等で可視化する場合は `COLORS.md` を読み、そこで指定された配色を使うこと。

## エラー対応

- バージョン確認: `VERSION.md` を読んでスキルのバージョンを確認し（ファイルが存在しない場合は開発版を使用中）、`freee_server_info` でサーバーバージョンを確認してください。スキルのバージョンがサーバーより古い場合、スキルの情報が最新のサーバーに対応していない可能性があります。スキルを最新版に更新してから再度お試しください。
- 認証エラー（Remote MCP）: MCP クライアント（Claude Desktop 等）が自動的に再認証を促します。解決しない場合はカスタムコネクタを一度削除し、再度追加してください。
- 認証エラー（ローカル）: `freee_auth_status` で確認 → `freee_clear_auth` → `freee_authenticate`
- 事業所エラー: `freee_list_companies` → `freee_set_current_company`
- 詳細: `troubleshooting/INDEX.md` 参照（症状別に auth / company / expense-errors / support へ分かれています）

## freee-mcp（リモート版） 限定のエンドポイントについて

一部のAPIエンドポイントは freee-mcp（リモート版）でのみ利用可能で、ローカルモードでは利用できない。該当する `recipes/` `references/` には「⚠ freee-mcp（リモート版） 限定」の注記がある。

該当エンドポイントを呼び出す前に `freee_server_info` で transport を確認し、`stdio`（ローカルモード）の場合は呼び出さず、ユーザーに freee-mcp（リモート版）への切り替え（[設定方法](https://support.freee.co.jp/hc/ja/articles/56390747520537)）を案内すること。

## API の機能制限について

freee API 自体の機能制限に起因する問題は freee-mcp では解決できません。詳細は `troubleshooting/support.md` を参照してください。
