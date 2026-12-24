# freee-mcp

## 0.43.0

### Minor Changes

- [`f793014`](https://github.com/freee/freee-mcp/commit/f793014361aa70e50934307df2abd9537b888de7): Remote モードで、ドメイン所有確認用のテキストを `/.well-known/` 配下で返せるようにする
  
  - 環境変数 `WELL_KNOWN_FILES` に、パスと本文の対応を JSON で設定する（未設定なら何も返さない）
  - 設定したパスと完全に一致する GET / HEAD だけに、認証なしの `text/plain` で返す

### Patch Changes

- [`112603d`](https://github.com/freee/freee-mcp/commit/112603d19a85165387f065c2c3a96624f2233320): freee-api-skill の取引のレシピに、+更新の一括作成・一括更新・一括削除の使い方を足しました。
  
  - 同じ明細行に 2 件以上作るとき、同じ取引で 2 件以上を更新・削除するときは一括の API でまとめる。1 件なら 1 件ずつの API でもよい
  - 一括の API で扱えない更新・+更新は、件数によらず 1 件ずつの API で呼ぶ
  - API の上限までは分けずに 1 回で送り、超えるときは分けて順に呼ぶ
  - 一括の API が失敗したとき・応答が返らなかったときの扱いと、削除の前に一緒に消える 2 回目以降を示すことを書いた
- [`b79a4f9`](https://github.com/freee/freee-mcp/commit/b79a4f96ab537229f2290e9e3f7bdde6873de09e): OpenAPIスキーマを最新版に同期 ( 3 files changed, 26584 insertions(+), 9849 deletions(-))

## 0.42.0

### Minor Changes

- [`46a4c61`](https://github.com/freee/freee-mcp/commit/46a4c615a2349e711d32f15f48474784678e0b14): freee人事労務の従業員マスタ（等級制度・等級・号俸・従業員の等級）API を `freee_api_*` の `service: "employee_master"` として追加しました。freee-mcp（リモート版）限定で、パスは `/hub/employee_master/` 配下です。接続先は `FREEE_API_BASE_URL_EMPLOYEE_MASTER` で上書きできます。
- [`caf27a2`](https://github.com/freee/freee-mcp/commit/caf27a2a868c5d293b76fb0ee7d52e0a122a7704): `freee_api_get` / `freee_api_bulk_get` に `fields` パラメータを追加し、レスポンスから返すフィールドを絞り込めるようにしました（Google APIs の fields と同じ文法。例: `taxes(code,name_ja,available)`）

### Patch Changes

- [`266c55a`](https://github.com/freee/freee-mcp/commit/266c55af4a4ec46df5bf4b75a35afdab88fdbb46): リモート版のコンテナの Bun を 1.5 系に上げる
- [`52a020d`](https://github.com/freee/freee-mcp/commit/52a020d9157f1a655d8eeed2698a35a4e3cefa77): 会社設立のレシピで、ユーザーへの返答の伝え方を見直した
  
  - API のパスやステータスコードを出さず、会社設立を「開業」と呼ばない
  - 質問を並べるより、案を示して確認する進め方にする
  - MCP で続けられないときは、Web で続けるか登記おまかせプランを使うかを選んでもらう
  - freee のアカウント登録では法人を選ぶよう案内する
- [`cc8e3c6`](https://github.com/freee/freee-mcp/commit/cc8e3c6086519ccd1137f8d94cee1c3b7eccb6ad): API が JSON ではない本文で 403 を返した場合に、権限設定の確認や再認証を促す誤解を招くメッセージを出さず、freee API に到達する前に拒否された可能性があることと対処方法を案内するようにしました。
- [`bb29b73`](https://github.com/freee/freee-mcp/commit/bb29b73f7afae64f6dd701d97aea9f8deeed3e1f): リモート MCP サーバーのリクエストログに、前段のプロキシが付けるクライアントの TLS フィンガープリント（JA4）を `tls_fingerprint` として記録するようにしました。
  
  - 既定では `x-amzn-waf-ja4-fingerprint` ヘッダーを読みます。別のヘッダー名は `TLS_FINGERPRINT_HEADER` で指定できます
  - JA4 の形式に合わない値は記録しません

## 0.41.1

### Patch Changes

- [`39ad2d9`](https://github.com/freee/freee-mcp/commit/39ad2d97020f0febb375e359f36a959e101e08f3): リモート MCP サーバーで、認可リクエストに `scope` を含めないクライアントが `/mcp` を呼ぶと HTTP 500 になる問題を修正しました。`scope` を省略した認可リクエストは `invalid_scope` エラーで拒否し、scope が空のトークンには 401 を返して再認可を促します。また、401 の `WWW-Authenticate` に `scope="mcp:read mcp:write"` を付けるようにしました。
- [`3da7f7d`](https://github.com/freee/freee-mcp/commit/3da7f7d7103e6fe3db5b71a7bc34a6c4e8f7a1a1): freee サイン のリモート MCP サーバーの `/revoke` で、refresh token が認証した client に発行されたものかを確かめるようにしました。別の client に発行された token は失効させません (応答はこれまでどおり 200 です)。
- [`501bfb0`](https://github.com/freee/freee-mcp/commit/501bfb03b9109ad406424687a2ee201d26bd1078): freee サイン のリモート MCP サーバーの `/token` (authorization_code) で、認可リクエストの redirect_uri とトークンリクエストの redirect_uri を照合するようにしました。既定は計測のみ (shadow) で、照合の結果を `mcp_token_redirect_uri_check` の log に出し、交換は続けます。環境変数 `SIGN_TOKEN_REDIRECT_URI_ENFORCE=true` のときだけ、不一致や省略 (認可リクエストに redirect_uri を含めたのにトークンリクエストで省いた場合) を `invalid_grant` で拒否します。

## 0.41.0

### Minor Changes

- [`ed4d13a`](https://github.com/freee/freee-mcp/commit/ed4d13adae632014d2ab73403f17830ccd29ae78): ユーザーと事業所の取得に、freeeアカウント API（`/hub/account/users/me`、`/hub/account/companies`）を使うようにしました。会計・人事労務の利用権限に関係なく、所属しているすべての事業所を扱えます。事業所一覧では、正式名称は表示せず、表示名だけを表示します。freeeアカウント API の接続先は、`service: account` と同じく `FREEE_API_BASE_URL_ACCOUNT` で変えられます。
  
  次の点が変わります。
  
  - `freee_current_user` のユーザー詳細は、freeeアカウント API の users/me の形になります。これまでの会計 API の形（`{ user: { ..., companies: [...] } }`）とは違い、所属事業所の一覧と事業所ごとの権限（`role`）を含みません。所属事業所は `freee_list_companies` で取得してください。
  - リモート版で、ログイン直後に自動で設定される事業所は、freeeアカウント API が返す最初の事業所になります。これまでは会計 API が返す最初の事業所でした。

### Patch Changes

- [`161a5c7`](https://github.com/freee/freee-mcp/commit/161a5c72ac0157058512ed51cdfa6d3ef50737db): `freee_set_current_company`・`freee_get_current_company`・`freee_current_user` で、正式名称が無い事業所を「(未設定)」と表示せず、`freee_list_companies` と同じく表示名だけを表示するようにしました。

## 0.40.0

### Minor Changes

- [`6c34a0b`](https://github.com/freee/freee-mcp/commit/6c34a0b9af2d951d6ee5df4f2fdc2237406cf28a): freeeアカウント Public API（ログインユーザーの情報、所属している事業所の一覧）に対応しました。`service: account` で呼び出せます。

### Patch Changes

- [`4b22d47`](https://github.com/freee/freee-mcp/commit/4b22d47058cb7cf06d42067df97a3f7883b2b9ba): OpenAPIスキーマを最新版に同期 ( 6 files changed, 208 insertions(+), 36 deletions(-))

## 0.39.7

### Patch Changes

- [`ffeb12f`](https://github.com/freee/freee-mcp/commit/ffeb12f5bfe15e5e5fd5fc7d4f5327e9eda9ebba): Codex プラグイン定義に、ChatGPT / Codex のプラグインディレクトリ向け掲載情報（表示名・説明・開発元・カテゴリ・各種 URL）を追加
- [`00b7672`](https://github.com/freee/freee-mcp/commit/00b767298be482e0c415b3bfd613da89639307ee): 会社設立のレシピで、入力が揃ったときは固定の URL ではなく API が返す案内文と案内先を伝えるようにし、入力が足りているかの判定を API の実際の挙動に合わせた
- [`c4c845d`](https://github.com/freee/freee-mcp/commit/c4c845d017e281a2a9eda3c7ebf39e890f614d9c): Codex プラグイン定義に、プラグインディレクトリの審査用テストケースとリリースノートを追加
- [`1f8f40f`](https://github.com/freee/freee-mcp/commit/1f8f40f18d0c368742eb60e522781cf4b8f2ceb2): ChatGPT / Codex のプラグインディレクトリに提出する ZIP を作るスクリプト `scripts/build-openai-plugin-zip.sh` を追加
- [`80dfd32`](https://github.com/freee/freee-mcp/commit/80dfd321e2d2773c5a37131faf7d93ec3d745612): リモート版で、ポップアップと `window.opener` で OAuth の認可コードを受け取るクライアント（Gemini Enterprise など）が認可を完了できない問題を修正

## 0.39.6

### Patch Changes

- [`80b7ac1`](https://github.com/freee/freee-mcp/commit/80b7ac108e5520198e60eb47eafe9403f7568ecd): 取引のレシピ `recipes/deal-operations.md` に、振替（+更新）が済んでいない明細行を探す手順を追加しました。
  
  - 勘定科目と発生日で取引を絞って全ページを読み、振替可能な残高が残っている明細行を一覧にします
  - 勘定科目や期間の指定が無いときの既定の範囲と、件数が多いときに読む前にユーザーへ確認することを示します

## 0.39.5

### Patch Changes

- [`fda33c5`](https://github.com/freee/freee-mcp/commit/fda33c5ce709ad77f54b8892136ae1bbd06b09d8): ツール一覧が実行中に変わらないことを宣言（`tools.listChanged: false`）し、2026-07-28 のクライアントが開く `subscriptions/listen` がすぐ完了するようにしました。
  
  - リモート版で、通知の来ない長時間接続が ingress のタイムアウトまで残らなくなります
  - 0.39.0 の変更点の補足: 存在しないツール名の `tools/call` は、`isError: true` のツール結果ではなく JSON-RPC のエラー（-32602）で返ります（MCP 仕様どおりの扱い）
  - 0.39.0 の変更点の補足: inputSchema の `additionalProperties: false` は、入れ子のオブジェクト（bulk ツールの `requests` の各要素）からもなくなりました。`query` / `body` には `propertyNames` が付きます
- [`c3534cb`](https://github.com/freee/freee-mcp/commit/c3534cba08720237882ff2d197499101968c93e5): OpenAPIスキーマを最新版に同期 ( 5 files changed, 409 insertions(+), 6 deletions(-))
- [`bbfe93b`](https://github.com/freee/freee-mcp/commit/bbfe93bdff5d0ac475c4c58f21ed69f2d9cd8601): リモート版で、レートリミットとログに使うクライアント IP がリバースプロキシのアドレスになることがある問題を修正

## 0.39.4

### Patch Changes

- [`7607040`](https://github.com/freee/freee-mcp/commit/7607040b68e83db782dd5f6511afcbb78816d4e0): OpenAPIスキーマを最新版に同期 ( 6 files changed, 2274 insertions(+), 1851 deletions(-))

## 0.39.3

### Patch Changes

- [`d6611e6`](https://github.com/freee/freee-mcp/commit/d6611e6643c3d87cbce7c57594b2e3ccabed5f3c): 会社設立（freee会社設立）のレシピ `recipes/company-formation-operations.md`・`recipes/company-formation-consultation.md` とリファレンスを追加しました（freee-mcp リモート版限定）。
  
  - 利用開始の前にユーザーへ確認すること、手元のメモを読み解いてまとまりごとに確認・保存しながら入力を進める流れを案内します
  - 会社形態・資本金・株式・事業目的などの相談には、断定せず一般的な考え方を示します
  - ドラフト定款のプレビュー以降は Web 画面へ案内します

## 0.39.2

### Patch Changes

- [`363105d`](https://github.com/freee/freee-mcp/commit/363105d0ab581daa0bd01fdf3aa30777ea279ee4): `freee_file_upload` の失敗時のレスポンスに `isError: true` を設定するよう修正

## 0.39.1

### Patch Changes

- [`6d66c0c`](https://github.com/freee/freee-mcp/commit/6d66c0c7f81c51f82abbf8a39844424c397ec15c): 経費精算レシピの作成例を OpenAPI スキーマに合わせて修正（明細を `purchase_lines[].expense_application_lines[]` にネストし、証憑を `receipt_id` で添付する流れを追記）

## 0.39.0

### Minor Changes

- [`c246362`](https://github.com/freee/freee-mcp/commit/c246362ab8cdd57c928d1fda48154f5f2a54af83): MCP TypeScript SDK v2 に移行し、MCP プロトコル revision 2026-07-28 に対応
  
  - stdio / remote (HTTP) の両方で、2026-07-28 の接続（`server/discover`）と従来の 2025 年版の接続の両方を受け付けるようにした
  - remote の `GET` / `DELETE /mcp` は 405（`Allow: POST`）を返すようになった。ステートレスなサーバーのため、単独の SSE ストリームとセッションは提供しない
  - 公開する inputSchema の JSON Schema が draft-07 から 2020-12 になり、トップレベルの `additionalProperties: false` がなくなった。未知の引数は従来どおり取り除いてから実行するため、ツールの動作は変わらない
  - 引数の検証エラーのメッセージが zod v4 の文言になった（例: `Expected number, received string` → `Invalid input: expected number, received string`）
  - OAuth 認可フローは変更なし

### Patch Changes

- [`b51c689`](https://github.com/freee/freee-mcp/commit/b51c6894b21a97e14977e5800ec0fcd4b055a307): Claude プラグインに、プラグインが宣言していないローカル MCP サーバーの追加手順を含めないように変更
  
  - サイン（電子契約）のセットアップ手順を SIGN-GUIDE.md から SETUP.md に移動
  - Claude プラグインでは SETUP.md をプラグイン用（Remote MCP のみ）に差し替え、README からローカル MCP の案内を削除
- [`0a329b3`](https://github.com/freee/freee-mcp/commit/0a329b325ae284c1ca5f8c510c232b39c7a653cd): 取引のレシピの +更新で、エラー時の扱いと、振替伝票で振り替えてきた取引の確かめ方を追加
  
  - タイムアウト・通信エラーはすぐに呼び直さず、時間を置いて登録済みの分を確かめる。認証・権限・利用制限のエラーや取引が見つからないときは呼び直さず、登録済みの分を示して止める
  - 振替可能な残高を求めたら、これまで振替伝票で振り替えてきていないかを振替伝票の一覧で確かめ、振り替えてきた場合はどちらで続けるかをユーザーに確かめる
- [`d143681`](https://github.com/freee/freee-mcp/commit/d143681a35248ba7dbe1082276ece03653d9f7c4): 取引のレシピに +更新（renews）による振替の手順を追加
  
  - 登録済みの取引の金額を別の勘定科目へ振り替えるときは +更新を使うことと、その組み立て方（一部だけの振替、月割り、振替可能な残高の求め方）を追加
  - 振替伝票のレシピに、取引に紐づく振替は +更新を使うという使い分けを追加し、例の摘要を取引に紐づかない振替に変更
  - SKILL.md のレシピ一覧で、取引の振替（+更新）と振替伝票の使い分けを示すように変更
  - 振替伝票を使う場合（振替元が振替伝票や開始残高、ユーザーの指定）と、債権・債務の振替はこのレシピの手順の対象外であることを明記
- [`75bcd1c`](https://github.com/freee/freee-mcp/commit/75bcd1cb322af68f241fb9956f7c08f7c3bbda42): 依存パッケージを更新（OpenTelemetry SDK 3.x、TypeScript 7、Vitest 5 など）
- [`e66f656`](https://github.com/freee/freee-mcp/commit/e66f656d355cacfbeb12251f338020680e91d7b4): OpenAPIスキーマを最新版に同期 ( 6 files changed, 4902 insertions(+), 1372 deletions(-))

## 0.38.7

### Patch Changes

- [`c61792d`](https://github.com/freee/freee-mcp/commit/c61792d700ef6c4bd6e637d12def6c8759c2775d): API ツールの path パラメータのうち、integer と宣言されたものを数字のみ許可するように検証した。あわせて、path に含まれる事業所 ID（`/api/1/companies/{id}` など）が現在の事業所と異なる場合は、query / body の `company_id` と同様にリクエストを送る前に拒否する
- [`b3f49aa`](https://github.com/freee/freee-mcp/commit/b3f49aa9fbd146b48b6f9c7b7cd447351362cc9e): freee API へのリクエストの path の検証を強化しました。

  - `.` / `..` の segment (`%2e` などのエンコードされたものや、`..%2f`・`foo%2f..` のようにエンコードされた `/` / `\` で区切られたものを含む) と `\` を含む path を、URL を組み立てる前に拒否するようにしました。`/api/1/partners/code/A%2FB` のように、dot-segment にならないエンコードされた `/` / `\` は通します
  - URL を組み立てた後の path が、API の base URL の origin と path の下に留まっていることを確かめるようにしました
  - タブ・改行などの制御文字とスペースを含む path を拒否するようにしました (URL パーサーがこれらを取り除くため、`.\t.` や `.. ` が組み立てた後に `..` になっていました)
  - URL を組み立てた後の path が、base URL の path と指定した path を (percent-encode の差を除いて) そのままつないだものと一致することを確かめるようにしました
  - リクエストログの `path_pattern` を、URL を組み立てた後の実際に送る path から作るようにしました

## 0.38.6

### Patch Changes

- [`b059926`](https://github.com/freee/freee-mcp/commit/b0599264b27b42a9b671674346f12e926a8b9f96): サーベイ API レシピの配信回一覧の絞り込み説明を year から start_date / end_date に更新し、権限と部門制御、従業員詳細一覧（ListEmployeeDetails）の説明を追加

## 0.38.5

### Patch Changes

- [`3e2c412`](https://github.com/freee/freee-mcp/commit/3e2c41292a1ced4f013806c81b5f7342817a0a54): OpenAPI スキーマを最新版に同期 ( 4 files changed, 177 insertions(+), 8 deletions(-))

## 0.38.4

### Patch Changes

- [`3c23f17`](https://github.com/freee/freee-mcp/commit/3c23f170e67f5cbc07f87b4513a8155b5c7385d9): OpenAPI スキーマを最新版に同期 ( 5 files changed, 367 insertions(+), 94 deletions(-))

## 0.38.3

### Patch Changes

- [`edd1f4f`](https://github.com/freee/freee-mcp/commit/edd1f4f36bd9ad9cdb75d295d0fa9b6b11d86bfa): Claude プラグインのレビューでいただいた提案を反映しました。

  - 支払依頼・取引・振替伝票・勤怠のレシピと、SKILL.md の `freee_api_bulk_write` に、書き込み前にユーザーへ内容を示して確認する手順を追加しました
  - サイン文書のレシピから、トークンファイルを読んで API を直接呼び出す手順を削除し、プラグインにも同梱するようにしました（SIGN-GUIDE.md から GitHub 上のレシピへのリンクがなくなります）
  - SETUP.md と SIGN-GUIDE.md の `npx` コマンドを、リリースごとにそのバージョンへ固定するようにしました
  - Claude が作成したデータにメモタグ「freee-mcp」が付くことを、プラグインの README とレシピで案内するようにしました
  - plugin.json・marketplace.json とプラグインの README に、短い英語の説明を追加しました

## 0.38.2

### Patch Changes

- [`4956465`](https://github.com/freee/freee-mcp/commit/4956465f3106d4aa64cdc73dda674ff42bb949f8): 申告リファレンス（別表一）の「同非区分」のコード値対応表を修正（1=同族会社, 3=非同族会社, 4=特定同族会社）

## 0.38.1

### Patch Changes

- [`785a202`](https://github.com/freee/freee-mcp/commit/785a202d61d2258ab4095600436e974acd5f8e7d): OpenAPI スキーマを最新版に同期 ( 8 files changed, 185 insertions(+), 44 deletions(-))

## 0.38.0

### Minor Changes

- [`b42f775`](https://github.com/freee/freee-mcp/commit/b42f7750846af850c4bba53ee4ee254d37dd8a55): freee 債権管理 Public API（債権・入金・消込・利用状況）に対応しました。`service: receivable_management` で呼び出せます。
- [`68bd350`](https://github.com/freee/freee-mcp/commit/68bd350242e2b8db81301362f0f91a3538f2f69d): 複数の API リクエストをまとめて実行する `freee_api_bulk_get` / `freee_api_bulk_write` ツールを追加

  - `freee_api_bulk_get`: GET を最大 20 件まで並列実行（読み取り専用）。一部が失敗しても残りの結果を返す
  - `freee_api_bulk_write`: POST/PUT/PATCH/DELETE を最大 10 件まで実行。既定では直列実行し、失敗した時点で残りを中止する
  - レートリミット（429、または freee がアクセス過多の制限に使う 403）を受けた場合は、未実行のリクエストを中止する

- [`3aa8bd2`](https://github.com/freee/freee-mcp/commit/3aa8bd2b73015e085a34b10379e244f84ecf9226): Skill の API リファレンスで小さいタグを service ごとに 1 ファイルへまとめ、skill のファイル数を上限（200）内に収めた

  - 索引（INDEX.md）に行範囲を載せ、該当タグの部分だけを読めるようにした

### Patch Changes

- [`3eebdde`](https://github.com/freee/freee-mcp/commit/3eebdde2b93e114266958aa7f1aaf767db753133): freee 債権管理の消込、取引反映の確認、取引反映の取消と解除の判断を行うレシピを追加しました。
- [`70afc07`](https://github.com/freee/freee-mcp/commit/70afc0774828553760ddfb2c429437fd1e7f5e5f): ローカルモード（stdio）の `freee_api_list_paths` から、freee-mcp（リモート版）限定で呼び出せないエンドポイントを除外するように修正
- [`a18167a`](https://github.com/freee/freee-mcp/commit/a18167a08c50ff8e5492d0f76892d05c09fae297): README の「Agent Skills の内容」表のファイル数を、リファレンス生成時に自動で更新するようにしました。あわせて現在のファイル数に修正しました。
- [`0252ced`](https://github.com/freee/freee-mcp/commit/0252cedad485e4ec2958625a07e1af5fcceccf3f): freee_api_get / post / put / delete / patch ツールの説明を、service 値の列挙から各ツールの用途（取得・新規作成・更新・削除・部分更新）の説明に置き換えました。service の値と製品名の対応は引数の説明に移し、サーバー説明の対応ドメインに固定資産・申告を追加しました。

## 0.37.12

### Patch Changes

- [`f7c7f1a`](https://github.com/freee/freee-mcp/commit/f7c7f1a4fd94ce4feb328dcc948d2bbe82d30bae): OpenAPI スキーマを最新版に同期 ( 2 files changed, 1000 insertions(+), 15 deletions(-))

## 0.37.11

### Patch Changes

- [`4e56692`](https://github.com/freee/freee-mcp/commit/4e56692a8d3ea31d8e67109562d28d41e582ed67): API リファレンス生成で `$ref` と `oneOf` / `anyOf` を解決し、データ構造を正しく表示するよう修正

  - 販売 API で欠落していたレスポンスを出力するようにした
  - 工数管理 API などで `object` とだけ表示されていた項目の説明を出力するようにした
  - 人事労務 API の一部で無関係な項目が展開されていた誤りを修正した
  - 配列要素の型（`array[string]` など）や複数型の値（`string | number`）を正しく表示するようにした
  - 値によって形が変わる構造（販売 API の明細行など）の項目を、どの形にある項目かの注記付きで表示するようにした

## 0.37.10

### Patch Changes

- [`e993c0c`](https://github.com/freee/freee-mcp/commit/e993c0c3f3deff0c45ea4439f9efda4f41c6468c): OpenAPI スキーマを最新版に同期 ( 4 files changed, 353 insertions(+))

## 0.37.9

### Patch Changes

- [`59649e7`](https://github.com/freee/freee-mcp/commit/59649e77e470d197c77786d38feebe5d691c8370): Claude プラグインディレクトリの掲載情報として、`plugin.json` にアイコン・ドキュメント・サポートの URL とライセンスを設定する
- [`c5dea91`](https://github.com/freee/freee-mcp/commit/c5dea916b50c51b887b3feb33d2a484730a468c2): OpenAPI スキーマを最新版に同期 ( 5 files changed, 687 insertions(+), 198 deletions(-))

## 0.37.8

### Patch Changes

- [`95dccde`](https://github.com/freee/freee-mcp/commit/95dccdec1b93b6fb0467422bb760d46bfbba63a1): OpenAPI スキーマを最新版に同期 ( 3 files changed, 3922 insertions(+), 2270 deletions(-))

## 0.37.7

### Patch Changes

- [`ab23b36`](https://github.com/freee/freee-mcp/commit/ab23b361f5d81959d6305c2300cd34ed7bc02e55): Claude プラグインディレクトリが「プライバシーポリシーの URL がない」と警告するため、`plugin.json` に `privacyPolicyUrl` を戻す

## 0.37.6

### Patch Changes

- [`2846e03`](https://github.com/freee/freee-mcp/commit/2846e03dd0f5b3108a122f903df104451cda64e4): Claude プラグインディレクトリの警告を解消するため、プラグインに freee のロゴのアイコンを追加し、ディレクトリが認識しない `plugin.json` のフィールドを `homepage` に置き換える

## 0.37.5

### Patch Changes

- [`c85c193`](https://github.com/freee/freee-mcp/commit/c85c1930b7c017b3137c39e9b7de9e36ebf1770c): リモート版のコンテナの Bun を 1.4 系に上げ、鍵が漏洩した eMudhra の中間 CA を含む証明書チェーンを拒否するようにする
- [`95ff80c`](https://github.com/freee/freee-mcp/commit/95ff80ca1c1a9994b821ef777105cdd2bf1ad8a3): `claude-plugin` ブランチから freee サインの文書操作レシピを除外する（main と npm のスキルには引き続き含まれ、SIGN-GUIDE.md からは GitHub 上のレシピへリンクする）
- [`e5fc493`](https://github.com/freee/freee-mcp/commit/e5fc493c41a23b25e3957e0fdc5f4d009fc72b87): Claude Code のマーケットプレース経由でインストールするプラグインを `claude-plugin` ブランチから取得するように変更し、ローカル MCP サーバーが含まれないようにする

  - README のローカル MCP（`freee-mcp`、`freee-sign-mcp`）の手順を「ローカル MCP を使う場合」にまとめる

## 0.37.4

### Patch Changes

- [`44c3ad0`](https://github.com/freee/freee-mcp/commit/44c3ad0f321a993cfe0518b889b99feba63fce79): Claude プラグインディレクトリ向けに、プラグインに必要なファイルだけを持つ `claude-plugin` ブランチをリリースごとに生成する

  - プラグイン用 README と、プライバシーポリシー・ドキュメント・サポートの URL を追加

## 0.37.3

### Patch Changes

- [`1f4dd02`](https://github.com/freee/freee-mcp/commit/1f4dd028928e885c3a8b864c2361e80647b08fba): リモート版の CIMD (Client ID Metadata Document) 取得で、client_id の URL が名前解決した先のアドレスも検査し、検査したアドレスにだけ接続することで private / link-local / metadata などへの SSRF (DNS rebinding を含む) を防ぐ

## 0.37.2

### Patch Changes

- [`09c812b`](https://github.com/freee/freee-mcp/commit/09c812bd2a4145d818eeba5aaf00986590a82a2f): OpenAPI スキーマを最新版に同期 ( 5 files changed, 849 insertions(+), 800 deletions(-))

## 0.37.1

### Patch Changes

- [`1a3547a`](https://github.com/freee/freee-mcp/commit/1a3547a070ef5fe929b616630d3d644aeb43ec5a): OpenAPI スキーマを最新版に同期 ( 6 files changed, 3209 insertions(+), 259 deletions(-))

## 0.37.0

### Minor Changes

- [`9afcc3f`](https://github.com/freee/freee-mcp/commit/9afcc3f72ec63dedae02b3784e8f0aa3308b4dca): freeeIT 管理 API に会社・役職・システムアカウントの 3 リソース（それぞれ CRUD）のサポートを追加

  - BREAKING: IT 管理 API の部署・アプリの所属会社のフィールド名が `company` から `product_company` に、アプリの部分更新で会社を指定するフィールドが `it_management_company_id` から `product_company_id` に変わりました

### Patch Changes

- [`3ab71d9`](https://github.com/freee/freee-mcp/commit/3ab71d9715aa2ce2a24895531925ea5d3a660590): freeeIT 管理のレシピのエラーの説明を、現在の API に合わせて修正し、再認証では解決しない IT 管理固有の 401 / 403 を追記

## 0.36.6

### Patch Changes

- [`9aa9288`](https://github.com/freee/freee-mcp/commit/9aa928807020277f07235380c07e7d78ecc57a52): OpenAPI スキーマを最新版に同期 ( 7 files changed, 1226 insertions(+), 29 deletions(-))

## 0.36.5

### Patch Changes

- [`8ffa809`](https://github.com/freee/freee-mcp/commit/8ffa8097720299c0d91574fdfc131f788c55ae3d): OpenAPI スキーマを最新版に同期 ( 9 files changed, 4700 insertions(+), 571 deletions(-))

## 0.36.4

### Patch Changes

- [`b18138f`](https://github.com/freee/freee-mcp/commit/b18138f920624ba77d42e6ff55690d1766f350e0): API レスポンスを minified JSON で返すようにし、コンテキストのトークン消費を削減
- [`9290dd3`](https://github.com/freee/freee-mcp/commit/9290dd3f522e6731422a6ab853abc9e931cc3843): OpenAPI スキーマを最新版に同期 ( 5 files changed, 725 insertions(+), 109 deletions(-))

## 0.36.3

### Patch Changes

- [`bb6a00b`](https://github.com/freee/freee-mcp/commit/bb6a00bbbf60890443ab2432317ea6e05383886f): 工数管理スキルのレシピにプロジェクトタグ（pm-project-tag-groups）リファレンスへのリンクを追加
- [`e1eb779`](https://github.com/freee/freee-mcp/commit/e1eb779649c6baeadc939fa080bcf4c2b5f45cfc): 業務委託管理 API のレシピを追加。`company_id` をクエリで明示指定する必要があること、および 403「事業所を作成してください。」が `company_id` 指定漏れで発生しうることと復旧手順を記載した。

## 0.36.2

### Patch Changes

- [`8fd3dff`](https://github.com/freee/freee-mcp/commit/8fd3dff6a7426a1858723bbe36b7f11405f20b29): OpenAPI スキーマを最新版に同期 ( 11 files changed, 2228 insertions(+), 116 deletions(-))

## 0.36.1

### Patch Changes

- [`58e04f9`](https://github.com/freee/freee-mcp/commit/58e04f934c572e47aa7d5da8739ffcc60be12832): 全ツールで MCP ツールアノテーション（`readOnlyHint` / `destructiveHint` / `openWorldHint`）を明示するようにしました。未指定時は MCP 仕様の既定値（破壊的・open world）として扱われるため、読み取り専用ツールも含めて実際の性質どおりに宣言します。freee-sign-mcp の `sign_api_*` ツールも同様です。

## 0.36.0

### Minor Changes

- [`2355e23`](https://github.com/freee/freee-mcp/commit/2355e232c5b65be2b9c9747cf2cd7e67b784809a): freeeIT 管理 API に備品ステータス・備品種別・部署の 3 リソース（それぞれ CRUD）のサポートを追加
- [`6c39175`](https://github.com/freee/freee-mcp/commit/6c3917500841de399169e7ad19b5e734f33de605): OpenAI Plugin Directory のドメイン所有確認用エンドポイント `/.well-known/openai-apps-challenge` を追加

  - 環境変数 `OPENAI_APPS_CHALLENGE_TOKEN` に設定されたトークンを、認証なしの GET に対して `text/plain` で返す
  - トークンはプラグインのドラフトごとに変わるため環境変数で注入する。未設定の環境では 404 を返す

### Patch Changes

- [`5e2e867`](https://github.com/freee/freee-mcp/commit/5e2e8670cce4feeab9bfb8e08fc75fea4b6f9579): OpenAPI スキーマを最新版に同期 ( 9 files changed, 3742 insertions(+), 429 deletions(-))

## 0.35.2

### Patch Changes

- [`3305587`](https://github.com/freee/freee-mcp/commit/33055879177a15e79117cbd039ba009c5d8d750f): 工数管理スキルのレシピに受注ステータス（pm-sales-order-statuses）リファレンスへのリンクを追加
- [`f5d1212`](https://github.com/freee/freee-mcp/commit/f5d1212d2e739db834bd15d12cb4cae8146439c3): スキルのアップロード上限（200 ファイル）に収めるため、freee-api-skill のファイル数を削減

  - `tax-return-references/` は別表の系列・内訳書・税務代理権限証書を 1 ファイルにまとめた。`index.md` の帳票一覧から `sheet_code` で引く

- [`f5e26ce`](https://github.com/freee/freee-mcp/commit/f5e26ced16dfaa36ea0ed69fc07e4669a7141dca): OpenAPI スキーマを最新版に同期 ( 7 files changed, 1722 insertions(+), 236 deletions(-))

## 0.35.1

### Patch Changes

- [`cc66a65`](https://github.com/freee/freee-mcp/commit/cc66a659a4e4fe0016f17e36873a86acf2d8ff27): 申告帳票マッピングのドキュメント記載を整理した

  - `tax-return-references/index.md` の「出典と注意事項」を出典・対象様式バージョン・テンプレートである旨の 3 点に集約
  - 決算書カスタム項目の説明から不要な補足を削除
  - レシピ側の重複記述を削除し、注意事項は `index.md` への参照に一本化

## 0.35.0

### Minor Changes

- [`70ed5f9`](https://github.com/freee/freee-mcp/commit/70ed5f97b0e4a3fff890b04223a89d130fa9cf2c): mcp-only API のサービスをドメインごとに分割し、freee 開業（`launch`）と人事評価（`employee_evaluation`）を `freee_api_*` の `service` として追加しました。

  mcp-only なエンドポイントはドメイン横断で 1 つのスキーマに集約されて配信されるため、これまで `survey` サービスがその全体を掴んでおり、開業・人事評価のエンドポイントが `service: "survey"` として扱われていました。各サービスがスキーマ内の担当パス範囲だけを見るようになり、以下が変わります。

  - `service: "launch"` / `service: "employee_evaluation"` を指定できるようになりました
  - `service: "survey"` で開業・人事評価のパスを呼ぶとパス検証エラーになります（従来は通っていました）
  - `freee_api_list_paths` が各ドメインを正しいサービス名の下に列挙します
  - `FREEE_API_BASE_URL_SURVEY` が開業・人事評価の向き先まで変えてしまう問題が解消し、`FREEE_API_BASE_URL_LAUNCH` / `FREEE_API_BASE_URL_EMPLOYEE_EVALUATION` で個別に指定できます

  Agent Skills 側では、リファレンスのファイル名がサービスに揃います。

  - `survey-launch-kaigyo-application.md` → `launch-kaigyo-application.md`
  - `survey-employee-evaluation-evaluation-results.md` → `employee-evaluation-evaluation-results.md`

  あわせて開業のレシピ `recipes/launch-operations.md` を追加しました（`family_employees` が全件置き換えである点など、PATCH の注意点を含みます）。

  いずれも freee-mcp（リモート版）限定のエンドポイントで、ローカル（stdio）モードでの扱いは変わりません。

### Patch Changes

- [`184baa3`](https://github.com/freee/freee-mcp/commit/184baa3c17e063a3a1e893d404bc1be0c35dc4b3): freee-api-skill のレシピの API 呼び出し例に、必須の `company_id` を追加

  - 会計・人事労務の 11 例で `company_id` が抜けており、そのまま実行すると失敗していた
  - 人事労務では欠落時に権限エラー扱いの 401 が返り原因を取り違えやすいため、レシピに注意事項を追記

- [`a84f495`](https://github.com/freee/freee-mcp/commit/a84f4950383dc7c15e467fbcdf459f797f4f868b): freee 開業のレシピを拡充し、開業の eval と mcp-only ゲートのテストを追加しました。

  - `recipes/launch-operations.md` に、`completion_hint` を使った入力補完の流れ、提出が Web 画面限定であること、422 の `invalid_fields[]` によるエラー処理、e-Tax の文字数制限、電話番号・住所を組み合わせで送る必要があることを追記
  - `company_id` の指定場所が GET（クエリ）と PATCH（ボディ）で異なる点を明記
  - 開業の eval ケースを 3 件追加

## 0.34.3

### Patch Changes

- [`bff3871`](https://github.com/freee/freee-mcp/commit/bff387163a1529ed73eba053831fbcc52be42730): OpenAPI スキーマを最新版に同期 ( 8 files changed, 1161 insertions(+), 178 deletions(-))

## 0.34.2

### Patch Changes

- [`87b79b4`](https://github.com/freee/freee-mcp/commit/87b79b474e44b807901b015f140d4777f0be6da4): README を更新

  - Agent Skills の内容一覧に固定資産・サーベイ・申告を追加し、IT 管理・業務委託管理のファイル数を実態に合わせて修正
  - Contributors に未反映だった 19 名を追加

- [`114c279`](https://github.com/freee/freee-mcp/commit/114c27951e737a26fd0d663bad817c9d2d1ae5fd): OpenAPI スキーマを最新版に同期 ( 5 files changed, 53 insertions(+), 497 deletions(-))

## 0.34.1

### Patch Changes

- [`da88719`](https://github.com/freee/freee-mcp/commit/da8871950aa7feb00c82799d797bfef54d90eb28): README の対応操作数をスキーマから自動更新するようにした

  - `bun run generate:references` が OpenAPI スキーマの操作数（パス × HTTP メソッド）を数え、README の該当箇所を書き換える
  - スキーマ更新時に件数を手で数え直す必要がなくなった

## 0.34.0

### Minor Changes

- [`6897248`](https://github.com/freee/freee-mcp/commit/6897248ee0b1233c51479809e61908a6cc3d8ef5): freee 固定資産 Public API を追加し、安全な更新、削除判断、Web 画面への引き継ぎを行うレシピを追加しました。
- [`77b42c3`](https://github.com/freee/freee-mcp/commit/77b42c33098131bdbe96447fe8f290e0bfda5640): freee 申告の法人税申告・帳票参照 API を追加し、UTF-8 検証と 1 MiB の安全上限を適用した XML 帳票をテキストとして取得できるようにしました。

### Patch Changes

- [`32a291c`](https://github.com/freee/freee-mcp/commit/32a291cad231effa3a4e3ae775df1e05d3c85304): プロジェクトルートの bin/.keep を削除し、claude.ai の組織プラグインとしての同期が失敗する問題を修正

  - bin/ はビルド成果物だけを置くディレクトリになり、追跡ファイルを持たなくなった
  - bin/ に追跡ファイルが復活しないことを CI で検証するようにした

- [`907cda8`](https://github.com/freee/freee-mcp/commit/907cda8c08b371003322650c0fb31b2ef3f0530e): OpenAPI スキーマを最新版に同期 ( 6 files changed, 2003 insertions(+), 1293 deletions(-))
- [`2d74d67`](https://github.com/freee/freee-mcp/commit/2d74d674ad412251d1ac3d84bde3e79b3430be6b): freee-api-skill の法人税申告レシピを、帳票取得 API の実レスポンス形式に合わせて修正しました。

  - 帳票 3 種は`application/xml`を要求するが、freee API 側の状況により非推奨の JSON 形式で返ることがある旨を明記
  - JSON で返った場合のフィールドコードと xpath マッピング表との対応関係（中間グループ要素の扱い）を追記

- [`8c2727b`](https://github.com/freee/freee-mcp/commit/8c2727b6be3ca5ed689f9ef636921219d5d8c627): freee-api-skill に法人税申告の帳票項目マッピング（`tax-return-references/`）を追加しました。

  - 帳票 XML の要素・xpath と紙の帳票の項目名の対応表を帳票ごとに収録
  - XTX/XBRL の要素名から項目の意味を調べる手順をレシピに追記

## 0.33.2

### Patch Changes

- [`7789f1b`](https://github.com/freee/freee-mcp/commit/7789f1b491f5eee296514d531b869c494b2f2f1b): サーベイ API レシピのリソース一覧表に、結果・サマリー系エンドポイントへの案内行を追加

## 0.33.1

### Patch Changes

- [`8f83ce5`](https://github.com/freee/freee-mcp/commit/8f83ce54eaa3c4488b8ac234d0cae88c58d55060): freee-api-skill に、末尾が `[]` のパラメータ名を API 呼び出し時に省略しない注意事項を追加
- [`8f5d470`](https://github.com/freee/freee-mcp/commit/8f5d4706484f527d7d56c243cbb1339bdabde4c3): freee-mcp（リモート版）のサーベイ API に GetSurveyQuestions エンドポイントのスキーマを取り込み

## 0.33.0

### Minor Changes

- [`a75cf91`](https://github.com/freee/freee-mcp/commit/a75cf91897f73aabbb0b9586d93247395cc6b243): freee 業務委託管理 API をサポート

  - `partner_management` service を追加（`/hub/partner_management/` 配下のエンドポイント）
  - 業務委託管理 API のリファレンス（企業ユーザー・部門）を追加

- [`efa5148`](https://github.com/freee/freee-mcp/commit/efa51482cfa3750b68329afb599c41aa3142c9c7): freee サーベイ API に全社平均・サーベイ結果・AI 個人分析の取得エンドポイントを追加

  - `list_survey_company_survey_results` / `list_survey_employee_survey_results` / `list_survey_result_summaries` の 3 エンドポイントが利用可能になりました
  - いずれも参照系（GET）のみで、作成・更新・削除には対応していません
  - サーベイ API は freee-mcp（リモート版）でのみ利用できます。ローカルモードでは呼び出せません

### Patch Changes

- [`fb502f3`](https://github.com/freee/freee-mcp/commit/fb502f31b5664b224fc7e13931e7931c7cd1c9c1): スキーマ定義の `anyOf` がリファレンス生成時に解決されず `object` になってしまう問題を修正
- [`8a73d7e`](https://github.com/freee/freee-mcp/commit/8a73d7ee175eb967cee95bf53dc943a029332283): OpenAPI スキーマの定義に従ってクエリパラメータをシリアライズするように修正

  - 配列型のクエリパラメータに単一値を渡した場合、API リクエストを送信する前にエラーを返すように変更
  - 単一値を取るクエリパラメータに要素が 1 件だけの配列を渡した場合も、配列を暗黙に単一値へ変換せず、API リクエストを送信する前にエラーを返すように変更

- [`f536a85`](https://github.com/freee/freee-mcp/commit/f536a852b4b02fcd362a30478963450e1bfdc858): OpenAPI スキーマを最新版に同期 ( 7 files changed, 1647 insertions(+), 489 deletions(-))

## 0.32.6

### Patch Changes

- [`7dfb758`](https://github.com/freee/freee-mcp/commit/7dfb7586c81b4487f5d982cfb48d03e356122045): OpenAPI スキーマを最新版に同期 ( 2 files changed, 188 insertions(+), 230 deletions(-))

## 0.32.5

### Patch Changes

- [`a3f287a`](https://github.com/freee/freee-mcp/commit/a3f287a1246344732dbd210e38839b3727e17105): freee-api-skill のリファレンス索引を追加し、SKILL.md を整理

  - `references/INDEX.md` を自動生成するようにした（service・ファイル名・主なパスの対応表）
  - セットアップ手順を `SETUP.md`、配色定義を `COLORS.md` に分離し、SKILL.md からは必要なときだけ参照する形にした

- [`ce1f28d`](https://github.com/freee/freee-mcp/commit/ce1f28ddb70ebdd429212fe1d5b4e43646c6622a): Skill レシピを整理してコンテキスト量を削減

  - テーブル表現を廃止し、箇条書きに統一
  - リファレンスと重複するパス一覧・パラメータ・レスポンスの記述を削除
  - トラブルシューティングを `troubleshooting/` 配下に分割（INDEX / 認証 / 事業所 / 経費申請 / サポート）
  - 実在しないパスの記載を修正（給与明細・税区分）

## 0.32.4

### Patch Changes

- [`337d68e`](https://github.com/freee/freee-mcp/commit/337d68e9df4ab4f332b021bcb39381aade001baa): OpenAPI スキーマを最新版に同期 ( 8 files changed, 5901 insertions(+), 3471 deletions(-))

## 0.32.3

### Patch Changes

- [`e0610a2`](https://github.com/freee/freee-mcp/commit/e0610a2616640c06c21feeebeff1614bfc577a89): Remote モードで DCR クライアントの client_secret が 30 日で失効し、認可後の `/token` で `invalid_client: Client secret has expired` となる問題を修正。

  - 発行する client_secret を無期限化（登録レコードの寿命と揃える）
  - `/register` の dedup が失効済み client_secret を持つ登録を返さないようにした。失効時はヒットしなかったものとして扱い、fingerprint インデックスを削除して新規登録を発行する

  claude.ai 等のベンダー経由クライアントは 1 つの登録を全ユーザーで共有するため、失効すると全ユーザーが同時に接続不能になっていた。さらに再登録しても metadata が同一で dedup が同じ失効登録を返すため、クライアント側からは復旧できなかった。修正前に発行済みの失効クライアントも、次回登録時に手動オペなしで自動回復する。

- [`2ae0880`](https://github.com/freee/freee-mcp/commit/2ae0880e3634a13397daffdee5ca462a3ea00a3a): API リファレンスの冗長な表現を削減し、トークン消費を約 52% 削減しました。あわせて販売管理・サイン API のリファレンスで欠落・誤りがあった項目を修正しています。

  軽量化:

  - パラメータを markdown テーブルから箇条書きに変更
  - 必須・任意の表記を `名前*`（必須）に簡素化。リクエストボディ自体の必須性は見出しの `### リクエストボディ*` で表現
  - レスポンスをトップレベルの項目のみに簡略化（詳細は API を呼び出して確認）
  - 同一ファイル内で内容が同一のブロックを初出への参照に置き換え
  - description に残っていた HTML タグを除去

  修正:

  - `components.requestBodies` への `$ref` を解決するようにし、販売管理 API の 40 エンドポイントで丸ごと欠落していたリクエストボディを出力
  - 複数要素の `allOf` を合成するようにし、サイン API などで `object` と誤表示されていた型・例・制約を正しく出力

## 0.32.2

### Patch Changes

- [`c90a69c`](https://github.com/freee/freee-mcp/commit/c90a69c08b35dad0e0141c25b3f23260e9992bde): invoice-operations レシピに支払通知書（/payment_notices）の操作を追記

  - パス一覧・作成例・取消/復元・Web 確認 URL・リファレンスに支払通知書を追加
  - 支払通知書はメモタグ（lines[].tag_ids）非対応であることを明記

## 0.32.1

### Patch Changes

- [`5520400`](https://github.com/freee/freee-mcp/commit/552040061cb9831f009800a1fcf15e5329b544af): [工数管理] pm-operations レシピの利用可能なパス表に不足していたエンドポイントを追加 ([#241](https://github.com/freee/freee-mcp/pull/241))

  - `/workload_tag_groups`（工数タグ）
  - `/labor_budgets`（人件費予算一覧）
  - `/labor_budgets/projects/{project_id}/people/{person_id}/year_month/{year_month}`（人件費予算の更新）

- [`848761b`](https://github.com/freee/freee-mcp/commit/848761b15d623c6629a81294fee15a8e14fc51e6): OpenAPI スキーマを最新版に同期 ( 3 files changed, 17348 insertions(+), 14627 deletions(-))

## 0.32.0

### Minor Changes

- [`ae0ba95`](https://github.com/freee/freee-mcp/commit/ae0ba95057b944208d9bf740f9da5db0f6109056): freee サーベイ API (`service: "survey"`) をサポートしました。 ([#233](https://github.com/freee/freee-mcp/pull/233))

  - サーベイ企画一覧・実施回一覧・実施回詳細（回答対象者含む）の取得が可能です
  - 現時点では参照系（GET）のみで、作成・更新・削除には対応していません
  - サーベイ API は freee-mcp（リモート版）でのみ利用できます。ローカルモードでは呼び出せません

### Patch Changes

- [`2145c35`](https://github.com/freee/freee-mcp/commit/2145c35e990e776f03a041f53a82875759a866f1): Remote モードの CORS 設定に MCP のリクエストメタデータヘッダーを追加 ([#237](https://github.com/freee/freee-mcp/pull/237))

  - `Mcp-Protocol-Version`（spec 2025-06-18 以降必須）が preflight で拒否され、ブラウザ経由のクライアントが接続できない問題を修正
  - spec 2026-07-28 で Streamable HTTP の POST に必須となる `Mcp-Method` / `Mcp-Name` も先行して許可
  - 対象は freee MCP サーバーと freee サイン MCP サーバーの両方

- [`3e0cd28`](https://github.com/freee/freee-mcp/commit/3e0cd28f4ba0e11d19b76db817dd271df13017a3): 販売(sm)の前受金 API リリースに追従し、レシピ・リファレンス・スキーマを同期 ([#236](https://github.com/freee/freee-mcp/pull/236))

  - 前受金(`/advance_receipts`)の一覧・詳細・取消・取崩・定期取崩を追加
  - 売上予定(`/sales_schedules`)・定期売上(`/periodic_sales`)・発注(`/purchase_orders`)・仕入(`/procurements`)をパス一覧に追記
  - 各リソースの取消・復元・ステータス変更のサブパスを網羅し、仕入登録の使用例を追加

- [`d6b5021`](https://github.com/freee/freee-mcp/commit/d6b502184a7bbd11d3ad96dc18c8e439ff0cedce): OpenAPI スキーマを最新版に同期 ( 9 files changed, 3247 insertions(+), 289 deletions(-)) ([#229](https://github.com/freee/freee-mcp/pull/229))

## 0.31.0

### Minor Changes

- [`1cf7eef`](https://github.com/freee/freee-mcp/commit/1cf7eef0500181dbe15fdbd47b30a8e35577f850): サインのファイルアップロード対応とガイド整備 ([#210](https://github.com/freee/freee-mcp/pull/210))

  - sign_file_upload ツールを追加（ローカルファイルから文書を作成）
  - サイン文書作成のレシピを追加（エンドポイントの使い分け・uploader_id の取得・大容量ファイルの注意）
  - SIGN-GUIDE.md に API ベース URL と大容量ファイルの送信制限を追記

### Patch Changes

- [`b97f8bc`](https://github.com/freee/freee-mcp/commit/b97f8bc42ec2c5f659882931584435a68b2adca3): OpenAPI スキーマを最新版に同期 ( 11 files changed, 9567 insertions(+), 5321 deletions(-)) ([#223](https://github.com/freee/freee-mcp/pull/223))

## 0.30.4

### Patch Changes

- [`6725488`](https://github.com/freee/freee-mcp/commit/67254885da857bba7b399dc40fa578660611e41b): Remote モードの OAuth エンドポイント (/token /authorize /register /revoke) で、MCP SDK が直接返すエラー応答の `error` / `error_description` を canonical log に記録するようにしました。 ([#208](https://github.com/freee/freee-mcp/pull/208))

  - これまでは SDK が `recordError` を経由せずに 4xx を返すため、ログには `unrecorded` フォールバックしか残らず実際の失敗理由が分かりませんでした。
  - これにより `invalid_grant` / `invalid_client` / `invalid_request` などの区別がログから可能になります。
  - 記録するのはサーバー生成の OAuth エラー項目のみ (スクラブ適用)。リクエストボディ (認可コード・client_secret・PKCE verifier) は読み取りません。

- [`289e0de`](https://github.com/freee/freee-mcp/commit/289e0de5bcb76a4effe2ed616ef5f716d990ef63): configure / stdio モードでも `FREEE_*` エンドポイントの env 上書きを尊重するよう `loadConfig` を修正しました。 ([#212](https://github.com/freee/freee-mcp/pull/212))

  - これまで env を読むのは serve モードのみで、`loadConfig` は本番定数をハードコードしていたため、`.envrc` でローカルの authlete/accounts エンドポイントを指定しても configure が本番エンドポイントを開いてしまうバグがありました。
  - `FREEE_AUTHORIZATION_ENDPOINT` / `FREEE_TOKEN_ENDPOINT` / `FREEE_API_BASE_URL`（末尾スラッシュ除去）/ `FREEE_SCOPE` を上書き可能にし、未設定時は本番定数へフォールバック（`loadRemoteServerConfig` と同一挙動）します。
  - あわせて CLI の事業所取得を `FREEE_API_URL` 直参照から `getConfig().freee.apiUrl` 経由に統一し、ランタイム API クライアントと挙動を揃えました。

- [`80923b4`](https://github.com/freee/freee-mcp/commit/80923b496f9e15f04821ce9f146de6a61d1120ad): Remote モードの rate limit パラメータをエンドポイント単位の設定オブジェクトに集約 ([#209](https://github.com/freee/freee-mcp/pull/209))

  - 散在していた WINDOW/MAX/IP-MAX の定数を `RATE_LIMITS` にまとめ、各エンドポイントの二段構成（coarse per-IP + fine per-credential/state/user）を一箇所で見通せるように整理（挙動は不変）

- [`80923b4`](https://github.com/freee/freee-mcp/commit/80923b496f9e15f04821ce9f146de6a61d1120ad): Remote モードの rate limit を共有 egress IP 環境向けに修正 ([#209](https://github.com/freee/freee-mcp/pull/209))

  - OAuth トークン発行・更新とコールバックをユーザー / セッション単位でカウントするよう変更し、多数のユーザーが同一 egress IP を共有する環境での 429 を解消
  - 認証済み MCP リクエストのユーザー単位の上限を引き上げ
  - rate limit 発動時にどの limiter・キーで制限されたかを canonical log に記録

- [`60f47c8`](https://github.com/freee/freee-mcp/commit/60f47c83d98afd6afca7175da92c374e68d10708): OpenAPI スキーマを最新版に同期 ( 8 files changed, 4442 insertions(+), 978 deletions(-)) ([#211](https://github.com/freee/freee-mcp/pull/211))

## 0.30.3

### Patch Changes

- [`edd0ee7`](https://github.com/freee/freee-mcp/commit/edd0ee7462c7b61bb063713085e51e04f87077ba): OpenAPI スキーマを最新版に同期 ( 7 files changed, 5737 insertions(+), 3149 deletions(-)) ([#205](https://github.com/freee/freee-mcp/pull/205))

## 0.30.2

### Patch Changes

- [`fa60c7c`](https://github.com/freee/freee-mcp/commit/fa60c7cafe01ccec0044597aa851e4c04f2dc638): `freee_file_upload` の fetch に AbortSignal タイムアウト（120 秒）を設定し、上流 API が応答しないケースで abort されるように修正 ([#198](https://github.com/freee/freee-mcp/pull/198))
- [`da2d7f8`](https://github.com/freee/freee-mcp/commit/da2d7f8502223c9e4ec4a76151752fae59ec9a46): MCP server instructions の対応 API 列挙から漏れていた IT 管理 API を追加 ([#196](https://github.com/freee/freee-mcp/pull/196))
- [`ddcf382`](https://github.com/freee/freee-mcp/commit/ddcf38241a5e3b5792d5bfc213cecfe6a0d8db40): 請求書 API（freee 請求書）の帳票（請求書・見積書・納品書・領収書・発注書）の取消・復元エンドポイントに対応 ([#192](https://github.com/freee/freee-mcp/pull/192))

  - `skills/freee-api-skill/recipes/invoice-operations.md` に取消(cancel)・復元(uncancel)のパスと使用例を追記
  - 公開スキーマ最新化に伴い各帳票のリファレンスを再生成
  - README の請求書の対応帳票に領収書・発注書が反映されていなかったため修正

- [`6366230`](https://github.com/freee/freee-mcp/commit/6366230435342b72d08b14921d83316b717d5456): OAuth callback サーバーのログから `code` / `state` / `code_verifier` を redact。callback リクエストの URL や parsed URL、登録時の state/code_verifier prefix、unknown state 時の state 値などを presence のみのログに置き換え、OAuth artifact が stderr / MCP client log に残らないようにした。 ([#197](https://github.com/freee/freee-mcp/pull/197))
- [`80d3e70`](https://github.com/freee/freee-mcp/commit/80d3e70e33ed93d3152dbae9ffe5d81f05a28749): OpenAPI スキーマを最新版に同期 ( 3 files changed, 1518 insertions(+), 80 deletions(-)) ([#193](https://github.com/freee/freee-mcp/pull/193))

## 0.30.1

### Patch Changes

- [`bb1d6c2`](https://github.com/freee/freee-mcp/commit/bb1d6c21cd7e8c1ead74dd761ecb3d4ff0841bd6): 販売(sm)管理レシピを最新化 ([#186](https://github.com/freee/freee-mcp/pull/186))

  - GET を含む全リクエストで company_id が必須であることと、指定場所（GET=query / POST・PATCH=body）を明記
  - 見積・納品・売上・原価予算・その他原価などのパスと、ドメイン用語（案件=businesses 等）の対応を追記
  - 受注作成サンプルを実際に通る形へ修正し、明細(lines)や請求作成方法・入金方法の enum 値を記載
  - 取消/ロック/復元の違い、ULID 形式の ID、ページネーションの Tips を追加

- [`d8f0a06`](https://github.com/freee/freee-mcp/commit/d8f0a0683ddedb744e041d5a88968df4bdc2c5ba): OpenAPI スキーマを最新版に同期 ( 2 files changed, 7 insertions(+), 6 deletions(-)) ([#187](https://github.com/freee/freee-mcp/pull/187))
- [`9d9ca5b`](https://github.com/freee/freee-mcp/commit/9d9ca5ba3a04cf4b7c388369dd8522c0c9a63917): 工数管理スキルのレシピとワークフローガイドを改善 ([#185](https://github.com/freee/freee-mcp/pull/185))

  - pm-operations: `/projects/{id}` を GET のみに修正（PUT/DELETE/PATCH は非対応）、`/workloads/{id}` に PATCH/DELETE を追加
  - pm-operations: 使用例セクションにリファレンス確認を促す注意書きを追加
  - pm-workload-registration: `payroll_employee_id`・`employee_id` がともに null の場合（HR 未利用ユーザー）のスキップ手順を追記

## 0.30.0

### Minor Changes

- [`fb2d04c`](https://github.com/freee/freee-mcp/commit/fb2d04c8c23655502aa23d7076e75291ccbdbd37): Codex プラグイン定義を追加 ([#176](https://github.com/freee/freee-mcp/pull/176))

  - `.codex-plugin/plugin.json` を追加し、OpenAI Codex のプラグインとして MCP サーバーと Agent Skills をまとめて利用可能に
  - `.agents/plugins/marketplace.json`（Codex マーケットプレースカタログ）を追加
  - README に Codex でのインストール手順を追記

- [`54031da`](https://github.com/freee/freee-mcp/commit/54031da6ad8849542e8f51e836354ddcbccdec7d): 請求書 API（freee 請求書）の発注書(purchase_order)操作に対応 ([#181](https://github.com/freee/freee-mcp/pull/181))

  - `skills/freee-api-skill/recipes/invoice-operations.md` に発注書のパス・作成例・Web 確認 URL・リファレンス参照を追記
  - `skills/freee-api-skill/references/invoice-purchase-orders.md` を公開スキーマから生成して追加
  - あわせて領収書(receipts)のレシピ記載漏れを補完
  - `fetch:schemas` / `generate:references` の再実行で生じた他 API（会計・IT 管理・サイン）の公開スキーマ最新化差分を反映

### Patch Changes

- [`48e9800`](https://github.com/freee/freee-mcp/commit/48e9800cf42b3b29dfad806d082a3380d89da40b): npm パッケージを最新版に更新 ([#175](https://github.com/freee/freee-mcp/pull/175))
- [`83bf657`](https://github.com/freee/freee-mcp/commit/83bf6575758ac1c4d93352e73eee9e4399fcb5df): IT 管理 API スキーマを更新し、一覧取得の検索パラメーターを追加 ([#182](https://github.com/freee/freee-mcp/pull/182))

  - メンバー一覧: 雇用形態 ID・入社日/退職日の範囲での絞り込みに対応
  - アカウント一覧: アカウントホルダーのメンバー ID での絞り込みに対応
  - 備品一覧: 利用者のメンバー ID での絞り込みに対応

- [`df31caf`](https://github.com/freee/freee-mcp/commit/df31caffe75e9af40bccce640e7c942965445060): knip 設定を整理し、未使用のコードと依存を削除 ([#177](https://github.com/freee/freee-mcp/pull/177))

  - `knip.json` を最小構成に整理（sign エントリを追加、stale な ignore を削除）
  - 未使用の `@opentelemetry/semantic-conventions` 依存を削除
  - 未使用ファイル `src/storage/index.ts` を削除
  - 内部参照のみの export を非公開化して公開 API 表面を縮小

## 0.29.0

### Minor Changes

- [`2a9a82c`](https://github.com/freee/freee-mcp/commit/2a9a82c620485b70cb87f8e27d263f8d1d5a730f): freeeIT 管理 API（メンバー・SaaS アカウント・備品）をサポート対象に追加。`service: it_management` で `freee_api_*` ツールから呼び出せるようになり、freee-api-skill にもエンドポイントリファレンスと操作レシピを同梱。 ([#135](https://github.com/freee/freee-mcp/pull/135))

  - `company_id` は必須（GET / DELETE はクエリ、POST はボディ。PATCH は不要）
  - IT 管理 API はオープンベータのため、必須ヘッダ `freee-using-beta: true` をサーバーが自動付与

### Patch Changes

- [`582cbf0`](https://github.com/freee/freee-mcp/commit/582cbf0d6f0a719fff2dc44e984aeeabe20c6fc7): sign API リファレンスを最新スキーマに更新（対面契約・文書コメント・パスワード機能の追加） ([#168](https://github.com/freee/freee-mcp/pull/168))

## 0.28.0

### Minor Changes

- [`a79b638`](https://github.com/freee/freee-mcp/commit/a79b6387f4fa76b680e37a91c4995b48f3ba7fd5): `/health` エンドポイント (transitional alias) を削除し、liveness は `/livez`、readiness は `/readyz` のみで提供。 ([#162](https://github.com/freee/freee-mcp/pull/162))

  - BREAKING (operator-facing): アップグレード前に liveness / readiness probe を `/livez` / `/readyz` へ移行してください。`/health` への probe は 404 を返します。

### Patch Changes

- [`1361282`](https://github.com/freee/freee-mcp/commit/1361282528995ae4a9d95c9111c8442c45301e65): readiness probe で Redis 疎通確認に用いるタイムアウトが確実にクリーンアップされるように修正した。 ([#163](https://github.com/freee/freee-mcp/pull/163))
- [`dea5e2c`](https://github.com/freee/freee-mcp/commit/dea5e2c32405b520c2a1e06d52a628976d795c18): serve モードの HTTP server タイムアウトを明示設定。long-lived な MCP Streamable-HTTP / SSE 接続に合わせて Node.js の `requestTimeout` / `headersTimeout` / `keepAliveTimeout` をデフォルト 10m / 65s / 60s に固定し、それぞれ `HTTP_REQUEST_TIMEOUT_MS` / `HTTP_HEADERS_TIMEOUT_MS` / `HTTP_KEEP_ALIVE_TIMEOUT_MS` 環境変数で上書き可能にした。Node デフォルト (5m / 60s / 5s) では中間プロキシのストリームアイドルタイムアウトと衝突して MCP セッション中の長時間接続が切れるケースがあったため。 ([#134](https://github.com/freee/freee-mcp/pull/134))
- [`7881ebd`](https://github.com/freee/freee-mcp/commit/7881ebdbdc3acae36ded50b9643567a4bb4a9961): freee public API リクエストに `x-freee-company-id` ヘッダーを付与。WAF の ApiCompositeRateLimit が (IP + company_id) の composite key でレートリミットできるようになり、共有 IP 経由で複数事業所が利用する際の誤 BLOCK を防ぐ。companyId 未設定時は従来どおりヘッダーを付与しない。 ([#139](https://github.com/freee/freee-mcp/pull/139))

## 0.27.1

### Patch Changes

- [`472bfb9`](https://github.com/freee/freee-mcp/commit/472bfb97c6418d00c307f9b106b0f10b99feb3a4): OpenAPI スキーマを最新版に同期 ( 10 files changed, 6069 insertions(+), 3161 deletions(-)) ([#160](https://github.com/freee/freee-mcp/pull/160))

## 0.27.0

### Minor Changes

- [`f7182b3`](https://github.com/freee/freee-mcp/commit/f7182b39358e9f42d5220745a1fa27bdd413035f): vendor 経由のトラフィック (claude.ai 等) で OAuth/MCP エンドポイントの rate limit が誤って発火する問題を修正 (#439)。 ([#140](https://github.com/freee/freee-mcp/pull/140))

  - `/register`: クライアント metadata から fingerprint を計算し、同一 fingerprint の重複登録は既存の client_id を返す (RFC 7591 §3.2.1)。rate limit カウンタも消費しない
  - `/authorize`: PKCE `state` ベースの制限と緩い IP ベースの安全網を併用し、同一 vendor IP から並行する異なるユーザーセッションを分離
  - `/mcp`: 認証前は緩い IP ベースの安全網、認証後は検証済み user ID ベースの制限に分離し、署名検証前の JWT payload は rate limit key に使わない
  - SDK 内蔵の `/register` rate limit (1h/20) を無効化し、freee-mcp 側の Redis ベースの limit に一本化

### Patch Changes

- [`e513e28`](https://github.com/freee/freee-mcp/commit/e513e28bab5e6fe2cbcf6122ade62d3db33c3905): freee*api*\* の全 API リクエストにヘッダー `freee-using-beta: true` を常時付与するようにしました。 ([#156](https://github.com/freee/freee-mcp/pull/156))

  - 今後提供予定の OpenBeta 区分 API はこのヘッダーがないと呼び出せない仕様になります
  - OpenBeta API はスキーマに破壊的変更が告知なく入る可能性がありますが、MCP 経由の利用は呼び出し時にスキーマを参照するため影響を受けにくく、無条件で有効化します
  - 対象: `makeApiRequest` 経由の全リクエスト（stdio / remote 両モードから共通利用される）

- [`82a517e`](https://github.com/freee/freee-mcp/commit/82a517ee5345ca7db0e84274de60c8aedaef3c2d): 上流 freee API への呼び出しが 2xx 以外で返ってきたとき、MCP ツール応答に `isError: true` を立てるようにしました。 ([#472](https://github.com/freee/freee-mcp/pull/472))

  - MCP 仕様 (Tools - Error Handling) ではツール実行に伴う失敗は `CallToolResult.isError` で報告することが推奨されています
  - これまでは 4xx/5xx もテキスト応答のみで返していたため、LLM やクライアントが成功応答と区別できませんでした
  - 対象: 4xx/5xx 応答に加え、ネットワークエラー・タイムアウト等 `makeApiRequest` から例外が投げられる全ケース
  - canonical log の `api_calls[].status_code` / `errors[]` 側は変更ありません

## 0.26.7

### Patch Changes

- [`65e486c`](https://github.com/freee/freee-mcp/commit/65e486cc87f384533492a8c7aed625ab6d17ec74): OpenAPI スキーマを最新版に同期 ( 5 files changed, 3753 insertions(+), 1249 deletions(-)) ([#465](https://github.com/freee/freee-mcp/pull/465))

## 0.26.6

### Patch Changes

- [`033d7d5`](https://github.com/freee/freee-mcp/commit/033d7d574593948a8caa76f4036200614585367f): リファレンス生成スクリプトで `allOf` でラップされた `$ref` が解決されない問題を修正 ([#459](https://github.com/freee/freee-mcp/pull/459))
- [`5f36b18`](https://github.com/freee/freee-mcp/commit/5f36b18ab15c833449c12c3886721ebaed6b3cc8): OpenAPI スキーマを最新版に同期 ( 1 file changed, 137 insertions(+), 1 deletion(-)) ([#458](https://github.com/freee/freee-mcp/pull/458))

## 0.26.5

### Patch Changes

- [`4cd986a`](https://github.com/freee/freee-mcp/commit/4cd986ac219084a81d5c211960b39b0c132f034f): freee と freee サインの MCP ツール周りのリファクタ。 ([#456](https://github.com/freee/freee-mcp/pull/456))

  - HTTP メソッド →`ToolAnnotations` のマッピングを共通ユーティリティに抽出し、freee／サイン両方のツール登録で共有
  - `CliAuthHandler` インターフェースから未使用の `codeVerifier` フィールドを除去（コールバックハンドラ内で参照されておらず Sign は PKCE 非対応）
  - `sign_api_delete` で body を許可している理由のコメントを補足

- [`3b549f9`](https://github.com/freee/freee-mcp/commit/3b549f97480c6ad26a1fdbb76eec1ee71b217cd4): エラーメッセージのプライバシースクラブ強化、POST/PUT/PATCH/DELETE ツールへの destructiveHint 付与、その他コード品質改善。 ([#454](https://github.com/freee/freee-mcp/pull/454))

## 0.26.4

### Patch Changes

- [`f0dbc73`](https://github.com/freee/freee-mcp/commit/f0dbc7376455a5121072d966ee58056fde5c7450): `freee_api_*` の body/query が JSON 文字列で届くケースで、一部の MCP クライアントによる送信前バリデーションで弾かれていた問題を修正した。 ([#450](https://github.com/freee/freee-mcp/pull/450))

## 0.26.3

### Patch Changes

- [`dc38067`](https://github.com/freee/freee-mcp/commit/dc380677658b044d5aead7c4d7640f36ba09c400): CLI 認証コールバックページの reflected XSS を修正 ([#448](https://github.com/freee/freee-mcp/pull/448))

  - `error_description` 等の OAuth エラーパラメータを HTML エスケープしてから埋め込むように変更
  - 127.0.0.1 上で返す HTML レスポンスに CSP / `X-Content-Type-Options` / `Referrer-Policy` を付与

- [`5d6995b`](https://github.com/freee/freee-mcp/commit/5d6995ba43c53fd9f125c8add123cd2f99c2290c): freee_set_current_company の company_id にプロトタイプ汚染を引き起こす予約キーを渡せる脆弱性を修正 ([#446](https://github.com/freee/freee-mcp/pull/446))

  - `__proto__` / `constructor` / `prototype` を弾くガードを追加
  - companies レコードのルックアップを `Object.hasOwn` ベースに変更
  - MCP ツールの入力スキーマに数字のみを受け付ける regex 検証を追加

- [`b538462`](https://github.com/freee/freee-mcp/commit/b538462defd398cbcd427c0a3465295339fa5613): API path に埋め込まれたクエリ文字列で company_id 整合チェックをすり抜け、監査ログ上の事業所と実 API 呼び出し先がずれる問題を修正。 ([#447](https://github.com/freee/freee-mcp/pull/447))

  権限昇格ではなく監査・整合性の問題で、freee API 側の per-company 権限はそのまま有効。影響を受けるのは複数事業所のアクセス権を正規に持つユーザー。

  - API path に `?` / `#` を含むリクエストはエラーで拒否
  - 構築後の URL に対して company_id の一致を再検証

## 0.26.2

### Patch Changes

- [`a1ebc00`](https://github.com/freee/freee-mcp/commit/a1ebc00f2844fda08d4eb5279206b469ddfa90cf): skill レシピを修正: `/api/v1/users/me` 呼び出し時に `company_id` を付与すると 403 になる問題を反映し、人事労務・工数管理レシピのサンプルから `company_id` パラメータを削除 ([#444](https://github.com/freee/freee-mcp/pull/444))

## 0.26.1

### Patch Changes

- [`ff9aff2`](https://github.com/freee/freee-mcp/commit/ff9aff221a9957fe9d61499611c4bfb8a14ae383): リファレンス生成で `$ref` のパラメータが空欄になっていた問題を修正 ([#441](https://github.com/freee/freee-mcp/pull/441))
- [`02e3cad`](https://github.com/freee/freee-mcp/commit/02e3cadc27bd93b9fdf59d2e8341cda989bcbe42): OpenAPI スキーマを最新版に同期 ( 2 files changed, 189 insertions(+), 128 deletions(-)) ([#436](https://github.com/freee/freee-mcp/pull/436))

## 0.26.0

### Minor Changes

- [`cf85553`](https://github.com/freee/freee-mcp/commit/cf85553d62444deac41245e51e3058732f5fae46): serve モードの環境変数バリデーションを zod ベースで強化し、`RATE_LIMIT_ENABLED` をデフォルト `true`（secure-by-default）に変更 ([#426](https://github.com/freee/freee-mcp/pull/426))

  - BREAKING: 明示的に `RATE_LIMIT_ENABLED=false` / `SIGN_RATE_LIMIT_ENABLED=false` を設定しない限り rate limit が有効化される
  - 必須環境変数 (ISSUER_URL / JWT_SECRET / FREEE_CLIENT_ID / FREEE_CLIENT_SECRET 等) が未設定・URL 形式不正・LOG_LEVEL 不正値の場合に起動時失敗
  - 起動時に解決済み設定をログ出力（jwtSecret / clientSecret はマスク）

- [`06c4f32`](https://github.com/freee/freee-mcp/commit/06c4f32c3a1cdd93090bdc51d4c6e70bde46b99c): ヘルスチェックエンドポイントを `/livez` (liveness) と `/readyz` (readiness) に分離 ([#427](https://github.com/freee/freee-mcp/pull/427))

  - `/livez`: プロセス生存のみを確認。外部依存 (Redis 等) をチェックしないため、Redis の一時的な不調で Pod が再起動されない
  - `/readyz`: Redis 到達性を確認し、未到達時は 503 を返してトラフィックを切り離す
  - `/health`: 後方互換のため残し、`/readyz` と同じ挙動

### Patch Changes

- [`e21c2bd`](https://github.com/freee/freee-mcp/commit/e21c2bd53f5897c57919448089358657e0107a1a): リモート (HTTP) モードでリクエスト認証コンテキストが欠落している場合に、ローカル単一ユーザー用の `FileTokenStore` へフォールバックせず `InvalidTokenError` を投げて失敗するよう修正（fail-closed）。 ([#428](https://github.com/freee/freee-mcp/pull/428))

  - マルチテナント環境で他テナントのトークンが流用される潜在的なリスクを排除
  - stdio モードではこれまで通りローカルファイルストアへのフォールバックを維持

## 0.25.5

### Patch Changes

- [`70a7dae`](https://github.com/freee/freee-mcp/commit/70a7dae2f8cef8bad9afd617e200562dc678d722): ローカル開発用途で loopback の OIDC URL を受け入れるオプションを追加。 ([#429](https://github.com/freee/freee-mcp/pull/429))

  - dev/test 環境かつ Kubernetes Pod 外でのみ、`http://localhost` / `127.0.0.1` / `[::1]` の `client_id` を許可
  - 同条件で loopback の `https://` self-signed cert も受け入れ（mkcert 等のローカル検証向け）
  - それ以外（production / NODE_ENV 未設定 / Kubernetes Pod 内 / プライベート IP / 公開 HTTP）は引き続き拒否
  - 運用注意: Kubernetes 以外で本番運用する場合は `NODE_ENV=production` を必ず明示すること

- [`2680500`](https://github.com/freee/freee-mcp/commit/26805007ca93d73cc63fdfaef9eb8094b42e919a): OAuth トークン/取消エンドポイントが HTTP Basic 認証を受理するよう修正 (RFC 6749 §2.3.1 準拠) ([#418](https://github.com/freee/freee-mcp/pull/418))

  - `/.well-known/oauth-authorization-server` の `token_endpoint_auth_methods_supported` / `revocation_endpoint_auth_methods_supported` に `client_secret_basic` を追加
  - `Authorization: Basic` ヘッダー付きトークン要求を受理。失敗時は 401 + `WWW-Authenticate: Basic ...`
  - ヘッダーとリクエストボディの両方に資格情報がある場合は 400 invalid_request で拒否（RFC 6749 §2.3）

- [`3571649`](https://github.com/freee/freee-mcp/commit/3571649aa3ac7586aafc1d7ce9b21b33d33675b8): canonical log line の top-level に `company_id` を追加。`tools/list` のように外向き API call を発火しないリクエストでも company コンテキストが残るようになり、Datadog の `@company_id:<id>` facet で 1 ログ行から検索可能になる。 ([#425](https://github.com/freee/freee-mcp/pull/425))
- [`db90b31`](https://github.com/freee/freee-mcp/commit/db90b317a222bc1dfd3a7e246ae7b3b925307c82): JWT access token に `aud` claim を追加 (RFC 8707 Resource Indicators 準拠) ([#421](https://github.com/freee/freee-mcp/pull/421))

  - `signAccessToken` / `verifyAccessToken` に audience 引数を追加
  - `MCP_JWT_AUDIENCE` / `MCP_JWT_AUDIENCE_ENFORCE` env で grace period 制御 (default は enforce=false)

- [`213185c`](https://github.com/freee/freee-mcp/commit/213185c08e1fd2266abdbb8e73bb464cfc80144f): freee API の 429 (rate limit) レスポンスを明示ハンドリング ([#423](https://github.com/freee/freee-mcp/pull/423))

  - makeApiRequest に 429 専用分岐を追加し canonical log line に `error_type: 'rate_limit'` を記録
  - Retry-After をエラーメッセージに含める
  - 自動 retry/backoff は別 PR で検討

- [`e3abfa6`](https://github.com/freee/freee-mcp/commit/e3abfa6cf385e4fa186df56b076fd82434ec9814): OAuth callback の redirect_uri 検証を fail-closed に変更 (深層防御) ([#422](https://github.com/freee/freee-mcp/pull/422))

  - clientStore.getClient 等の例外発生時に 400 を返すよう変更
  - これまでは catch 節で warn ログのみで処理継続 (fail-open) だった

- [`b8c1b3f`](https://github.com/freee/freee-mcp/commit/b8c1b3fb4347d8d74a87d8c083f238bdd6be8acf): `src/server/client-auth-basic.ts` の `reject401` / `reject400` ヘルパーシグネチャを整理 (PR #418 のフォローアップ整理、外部動作変更なし) ([#420](https://github.com/freee/freee-mcp/pull/420))

  - `errorTypeForLog` 引数を削除: ヘルパー本体でハードコードする `error` フィールド (`invalid_client` / `invalid_request`) と常に同値だったため、構造的に重複していた
  - `reject401` の `errorName` をデフォルト値 `'InvalidClientError'` に変更 (動的値が必要な catch ブロックのみ明示指定)
  - `reject400` の `errorName` (`'InvalidRequestError'`) は固定でハードコード化
  - `req.body` への重複キャストを named local `reqBody` に集約

  レスポンスコード / `WWW-Authenticate` ヘッダー / JSON 本文 / canonical log の shape はすべて PR #418 マージ直後と同一。テストファイルの修正なし、669 件すべて green。

## 0.25.4

### Patch Changes

- [`8fde431`](https://github.com/freee/freee-mcp/commit/8fde431942f104b12018068a890cc2adaa33e845): Remote モードで W3C `traceparent` を抽出して上流ゲートウェイの trace に server span を接続するようにし、SSE と JSON-RPC を区別できる観測ラベルを追加。 ([#416](https://github.com/freee/freee-mcp/pull/416))

  - middleware で `propagation.extract` を呼び、サーバー span を上流（Envoy/Istio）の child として紐付け
  - span 名を `http.server.request` に変更（Datadog operation 命名に整合）
  - `http.transport` (`sse` | `jsonrpc`)、`http.response.close_reason` (`completed` | `client_disconnect`) を span attribute と canonical log に追加
  - 新ヒストグラム `mcp.sse.connection.duration` を追加 — SSE 接続寿命を専用バケットで観測
  - propagator を `CompositePropagator([W3CTraceContext, W3CBaggage])` に拡張、resource に `deployment.environment` を付与

## 0.25.3

### Patch Changes

- [`76b03c0`](https://github.com/freee/freee-mcp/commit/76b03c0711d5233ee3e1315822afaf1456a77908): `freee_api_*` の query/body が JSON 文字列で届いた場合に、先頭の UTF-8 BOM が含まれていれば BOM 検出専用のエラーメッセージを返すようにした（OS によって挙動が分かれないよう自動除去はしない）。それ以外のパース不能ケースのエラーメッセージはペイロード本体を含めず文字列長のみを含む形にし、業務データが応答やログに漏れないようにした。 ([#414](https://github.com/freee/freee-mcp/pull/414))
- [`0df88e0`](https://github.com/freee/freee-mcp/commit/0df88e0458eadaea134268f24adec39e3c334873): OpenAPI スキーマを最新版に同期 ( 2 files changed, 20 insertions(+), 12 deletions(-)) ([#411](https://github.com/freee/freee-mcp/pull/411))

## 0.25.2

### Patch Changes

- [`cce0c0d`](https://github.com/freee/freee-mcp/commit/cce0c0da9d0831bd4d55477fa8a55ca1f52b5e52): Remote モードで期限切れアクセストークンが 500 ではなく 401 を返すように修正 ([#398](https://github.com/freee/freee-mcp/pull/398))

  - jose のトークン検証例外を `InvalidTokenError` に変換し、`WWW-Authenticate: Bearer error="invalid_token"` 付き HTTP 401 を返す
  - これにより RFC 6750 準拠クライアント（Anthropic Managed Agents Vault など）の `refresh_token` 自動再発行が動作するようになる

## 0.25.1

### Patch Changes

- [`d6bc31c`](https://github.com/freee/freee-mcp/commit/d6bc31ceabd595a91ccae22dbdcf83017757d27a): freee API のベース URL を環境変数 `FREEE_API_BASE_URL` で上書きできるように対応。OAuth コールバック内で利用される API URL もこの環境変数を参照する。 ([#407](https://github.com/freee/freee-mcp/pull/407))

## 0.25.0

### Minor Changes

- [`4aa21b1`](https://github.com/freee/freee-mcp/commit/4aa21b15f0041dd8bb00676a58e63fb2e5d3ab76): `freee_file_upload` ツールに `company_id` 必須引数を追加。通常の `freee_api_*` ツールと同様にコンテキストで解決された事業所 ID と一致しない場合はエラーを返し、誤った事業所へのファイルアップロードを防止。 ([#401](https://github.com/freee/freee-mcp/pull/401))
- [`f7f0553`](https://github.com/freee/freee-mcp/commit/f7f05538664cf886ce9f5aa9ef6df338dca5eaee): Sign Remote MCP サーバー（`freee-sign-remote-mcp`）を追加。freee 本体と同一構成で OAuth 2.1 AS + Streamable HTTP transport + Redis トークンストア + canonical log line + OTel tracing をサポート。`sign_api_*` ツールの path を `/v1/` 始まりに制限し SSRF / path traversal を防止。 ([#395](https://github.com/freee/freee-mcp/pull/395))

### Patch Changes

- [`b7ffe3c`](https://github.com/freee/freee-mcp/commit/b7ffe3cf8bce5dd945b9a2e6c7dc59e00d4648fb): GitHub CLI の `gh skill` コマンド（v2.90.0 以降）経由でのスキルインストールをサポート ([#397](https://github.com/freee/freee-mcp/pull/397))
- [`25acba0`](https://github.com/freee/freee-mcp/commit/25acba0adae6d6c612ab6f1609e079ed06c28877): Microsoft の [Agent Package Manager (APM)](https://github.com/microsoft/apm) による配布に対応。`apm install freee/freee-mcp/skills/freee-api-skill` でインストール可能 ([#396](https://github.com/freee/freee-mcp/pull/396))
- [`20a6ec9`](https://github.com/freee/freee-mcp/commit/20a6ec9f555b1b86d64550c5084b2bbc3ea17673): Sign Remote MCP の Redis 既定 DB 番号指定を撤廃。Valkey 分離方式を「DB 番号」から「key prefix + RBAC」に変更（cluster mode 互換性のため） ([#403](https://github.com/freee/freee-mcp/pull/403))
- [`ca1a324`](https://github.com/freee/freee-mcp/commit/ca1a3246b27c3d2bcdc6692bbf6a75ec4aef874a): リリース時に `skills/freee-api-skill/apm.yml` の `version` フィールドを `package.json` に自動追従させるよう publish ワークフローを拡張 ([#402](https://github.com/freee/freee-mcp/pull/402))

## 0.24.0

### Minor Changes

- [`186ffec`](https://github.com/freee/freee-mcp/commit/186ffecf7b0a740d9d2fbf46f9e6088d57a31dff): Remote モードの canonical log line を Datadog の status マッピングと整合するよう改善。HTTP status に応じて pino log level を `info`/`warn`/`error` に分岐し、Datadog Status Remapper が追加設定なしで認識できるよう変更。synthetic error にも stack trace を付与。 ([#390](https://github.com/freee/freee-mcp/pull/390))
- [`06c5d06`](https://github.com/freee/freee-mcp/commit/06c5d060b81155fadc14668d58b004424d95cb9d): Remote モードの canonical log payload を `http` / `mcp` / `api` の 3 セクション構成に整理。tool / HTTP method / inbound HTTP route 別の比率を指定できる head-based custom sampler `RuleBasedSampler` を追加。 ([#391](https://github.com/freee/freee-mcp/pull/391))

  BREAKING (Datadog ログ検索のみ): `@api_calls.*` / `@api_call_count` / `@mcp.tool_calls.api_method` 等を facet している既存ダッシュボードは `@api.calls.*` / `@api.call_count` / `@api.calls.method` への移行が必要。

### Patch Changes

- [`40dd52c`](https://github.com/freee/freee-mcp/commit/40dd52c9a54a81da62cd5888f9ccdd3f73a2b8ea): Canonical log の `errors[]` が 4xx/5xx 応答で空になる問題を修正。`flush()` の universal fallback で `source: "response"` の placeholder ErrorInfo を合成し、Datadog でドリルダウン情報を確保。 ([#392](https://github.com/freee/freee-mcp/pull/392))

## 0.23.0

### Minor Changes

- [`a38d2be`](https://github.com/freee/freee-mcp/commit/a38d2be7717d624d30824a3f0e45ba0fb29a80f9): Remote モードのロギングを canonical log line パターンに再構成。1 HTTP リクエスト = 1 ログ行 = 1 trace の形式で request_id / http / mcp.tool_calls / api_calls / errors を 1 本の JSON に集約。query 値や request body などユーザー入力はログに含めない（型システムと pino.redact で強制）。 ([#385](https://github.com/freee/freee-mcp/pull/385))

### Patch Changes

- [`a38d2be`](https://github.com/freee/freee-mcp/commit/a38d2be7717d624d30824a3f0e45ba0fb29a80f9): canonical log line に inbound `user_agent` フィールドを追加し、外部 freee API への outbound User-Agent に transport mode (`stdio` / `remote`) を含めた。Datadog で MCP クライアント別の分析が可能に。 ([#385](https://github.com/freee/freee-mcp/pull/385))

## 0.22.1

### Patch Changes

- [`9883703`](https://github.com/freee/freee-mcp/commit/988370358b2a02527bd2fe5791a8e5cc384bf945): freee-api-skill の SKILL.md にカラールールセクションを追加 ([#383](https://github.com/freee/freee-mcp/pull/383))

## 0.22.0

### Minor Changes

- [`2a75c12`](https://github.com/freee/freee-mcp/commit/2a75c12e5c208e5726b68d091d3bcabc292c8674): 試算表・総勘定元帳の操作レシピを追加し、未承認仕訳（approval_flow_status）の確認フローを導入 ([#380](https://github.com/freee/freee-mcp/pull/380))

## 0.21.1

### Patch Changes

- [`61c0168`](https://github.com/freee/freee-mcp/commit/61c01686a56becdce4ddcd532eb190d282f127d2): OpenAPI スキーマを最新版に同期 ( 5 files changed, 2950 insertions(+), 753 deletions(-)) ([#378](https://github.com/freee/freee-mcp/pull/378))

## 0.21.0

### Minor Changes

- [`160b717`](https://github.com/freee/freee-mcp/commit/160b7176696e5fde79c0c8de2a12ff274f052fb9): freee サイン（電子契約）の MCP サーバーサポートを追加。`freee-sign-mcp` コマンドでサイン専用 MCP サーバーを起動し、OAuth2 認証・文書 CRUD などのサイン Public API を MCP 経由で操作可能に。 ([#375](https://github.com/freee/freee-mcp/pull/375))

## 0.20.0

### Minor Changes

- [`4b1306e`](https://github.com/freee/freee-mcp/commit/4b1306e93409d402762c4743862c13a26730559a): freee-api-skill の改善と reference 自動生成の修正 ([#369](https://github.com/freee/freee-mcp/pull/369))

  - SKILL.md にワークフローの WHY 補足と概要の価値提案追加、description の undertrigger 防止
  - レシピにメモタグ「freee-mcp」の付与ガイドを追加（freee-mcp-tag.md を新規作成）
  - 取引・経費申請・請求書などの作成例に tag_ids を追加
  - レシピの重複内容を削減し reference への参照に置き換え
  - レシピのマスタ ID ハードコードを事前取得の指示に置き換え
  - reference 自動生成の改善（空の概要フォールバック、壊れたリンク除去、description の改行改善）

## 0.19.1

### Patch Changes

- [`1eba6fc`](https://github.com/freee/freee-mcp/commit/1eba6fc76518687653447c0ce1622b61a3536a3f): OpenAPI スキーマを最新版に同期 ( 3 files changed, 2013 insertions(+), 1 deletion(-)) ([#366](https://github.com/freee/freee-mcp/pull/366))

## 0.19.0

### Minor Changes

- [`799e201`](https://github.com/freee/freee-mcp/commit/799e201ffad8158173499bb2578fdeccbd648b69): OAuth 認証完了時にデフォルト事業所を自動設定するようにした。初回認証後に current company が未設定(ID: 0)の場合、会計 API（または HR API）から事業所一覧を取得し、最初の事業所を自動で設定する。 ([#362](https://github.com/freee/freee-mcp/pull/362))

### Patch Changes

- [`546273e`](https://github.com/freee/freee-mcp/commit/546273eed194207861715f14921d8c22f6d2f348): MCP クライアントがオブジェクト型パラメータ(query/body)を JSON 文字列として送信した場合にバリデーションエラーになる問題を修正 ([#364](https://github.com/freee/freee-mcp/pull/364))

## 0.18.0

### Minor Changes

- [`03c661f`](https://github.com/freee/freee-mcp/commit/03c661fa24d412d8055c98a0f2940eb3ae2f852f): OpenTelemetry 分散トレーシングサポートを追加 ([#357](https://github.com/freee/freee-mcp/pull/357))

  - OTEL_ENABLED=true で有効化、globalThis.fetch パッチで自動計測
  - Express リクエスト/Redis 操作の span を生成
  - W3C traceparent ヘッダー伝搬
  - ParentBasedSampler によるサンプリングレート制御
  - Jaeger を docker compose で利用可能

- [`d13c0c5`](https://github.com/freee/freee-mcp/commit/d13c0c529868dccdd3dde8ea31e371f7348c2236): ロガーの強化: API リクエスト・MCP ツール実行の構造化ログを追加 ([#355](https://github.com/freee/freee-mcp/pull/355))

  - API リクエスト成功時に method/path/status/duration_ms/user_id/company_id をログ出力
  - MCP ツール呼び出し時に tool 名/service/path/duration_ms/user_id をログ出力
  - エラー時の HTTP ステータスコードとエラー種別(error_type)を構造化ログに追加
  - sanitizePath()によりクエリパラメータ値・ユーザー入力データはログに記録しない

- [`caa2db2`](https://github.com/freee/freee-mcp/commit/caa2db29e583cdebf4bf3455256de11a7ffafa16): OpenTelemetry メトリクス計測を追加（HTTP リクエスト duration/エラー、MCP ツール duration/エラー）。開発環境に OTel Collector + Prometheus + Grafana を追加。 ([#359](https://github.com/freee/freee-mcp/pull/359))
- [`6879a2a`](https://github.com/freee/freee-mcp/commit/6879a2a0f8b2cb27d802489cdf3c0d4561c180e0): MCP ツール実行に OpenTelemetry span を追加（`mcp.tool {toolName}` として Jaeger で可視化） ([#358](https://github.com/freee/freee-mcp/pull/358))

### Patch Changes

- [`b267666`](https://github.com/freee/freee-mcp/commit/b26766694c4e2f4ded99697b850b29b3443189ec): Ctrl+C 終了時に ioredis の"Connection is closed"エラーが出る問題を修正。 ([#354](https://github.com/freee/freee-mcp/pull/354))

  - シャットダウン関数に再入防止フラグを追加し、SIGINT が複数回発火しても二重実行を防止
  - シャットダウン順序を変更：HTTP サーバーを先にクローズしてから Redis をクローズすることで、処理中リクエストが閉じた接続を参照しないよう対応
  - `closeRedisClient` に quit 失敗時の disconnect フォールバックを追加

- [`4228b9e`](https://github.com/freee/freee-mcp/commit/4228b9e1d0eaa48b4ffe35c4fe8619c7c9a835af): TokenContext に companyId キャッシュを追加し Redis 重複呼び出しを最適化 ([#356](https://github.com/freee/freee-mcp/pull/356))

  - resolveCompanyId() ヘルパーで companyId を TokenContext にキャッシュ
  - 同一リクエスト内での重複 Redis GET 呼び出しを排除
  - アクセスログから company_id Redis 参照を削除（ツールログで既に記録済み）

## 0.17.1

### Patch Changes

- [`ab41118`](https://github.com/freee/freee-mcp/commit/ab411186be5070be2ad0a4427e9f5212bf591d5a): MCP SDK 1.28.0 の registerTool で引数なしツールの extra が正しく渡らない問題を修正 ([#344](https://github.com/freee/freee-mcp/pull/344))

## 0.17.0

### Minor Changes

- [`97baa3c`](https://github.com/freee/freee-mcp/commit/97baa3c98d0658ea4cae7b723802327bd5e608cf): MCP ツール定義に tool annotations を追加 ([#330](https://github.com/freee/freee-mcp/pull/330))
- [`8177270`](https://github.com/freee/freee-mcp/commit/817727010525fe5477c11f2d5dbc7fefe2718ca3): バイナリレスポンスを MIME タイプに応じて適切な MCP コンテンツタイプで返却するように改善。画像(JPEG/PNG/GIF/WebP)は ImageContent、PDF は EmbeddedResource、CSV はテキスト、その他はエラーメッセージを返却。 ([#334](https://github.com/freee/freee-mcp/pull/334))
- [`18371be`](https://github.com/freee/freee-mcp/commit/18371be729a985f657f6cd6520297092fac1a412): プラグイン名を freee-mcp に変更し、Remote MCP サーバーをプラグインに追加 ([#341](https://github.com/freee/freee-mcp/pull/341))
- [`04f9425`](https://github.com/freee/freee-mcp/commit/04f94252faafe24fc95d0cba240eb97a1d2f367d): バイナリレスポンスをファイル保存せず MCP ImageContent (base64) としてインライン返却 ([#331](https://github.com/freee/freee-mcp/pull/331))
- [`aa8097b`](https://github.com/freee/freee-mcp/commit/aa8097bf1c848d4a158f5e406d57b275f3a4fd95): @modelcontextprotocol/sdk を 1.28.0 にアップデートし、deprecated な server.tool() を server.registerTool() に移行。全ツールに title フィールドを追加。 ([#335](https://github.com/freee/freee-mcp/pull/335))

### Patch Changes

- [`60cd954`](https://github.com/freee/freee-mcp/commit/60cd954d2d97f137863a9970333dc608f7ab88b0): HTTP モードのエラーレスポンス (500/503) ログにアクセスログと同じセキュリティ関連フィールド (source_ip, session_id, company_id, user_id, method, path) を追加 ([#333](https://github.com/freee/freee-mcp/pull/333))
- [`e216516`](https://github.com/freee/freee-mcp/commit/e216516543f4f32e35d2022b01495491cb6034c8): freee_list_companies で事業所名が null の場合にバリデーションエラーになる問題を修正 ([#332](https://github.com/freee/freee-mcp/pull/332))
- [`e178099`](https://github.com/freee/freee-mcp/commit/e17809916e26fb7df9ea8be52fa79e202259e64c): README の Claude Code プラグインインストール手順を修正（marketplace 追加 → プラグインインストールの 2 段階手順に更新） ([#340](https://github.com/freee/freee-mcp/pull/340))
- [`f21ae2d`](https://github.com/freee/freee-mcp/commit/f21ae2ddc52dae9effc4a7fa22c37db69346f3d3): Remote モードで freee_authenticate ツールを非表示にする ([#338](https://github.com/freee/freee-mcp/pull/338))
- [`0d98ca3`](https://github.com/freee/freee-mcp/commit/0d98ca3f46f56ae1318b5457df8734641f3c0da5): freee_server_info にトランスポート情報(remote/stdio)を追加 ([#336](https://github.com/freee/freee-mcp/pull/336))
- [`2e09352`](https://github.com/freee/freee-mcp/commit/2e09352bd7ae18d644725168761264397b8990b8): Agent Skill のドキュメントを Remote MCP 対応に更新 ([#337](https://github.com/freee/freee-mcp/pull/337))

## 0.16.0

### Minor Changes

- [`f552919`](https://github.com/freee/freee-mcp/commit/f552919f9a1ca2c9c148f2867606f8c0e686b2b9): HTTP モードの /mcp エンドポイントに構造化アクセスログを追加（source_ip, session_id, company_id, user_id） ([#327](https://github.com/freee/freee-mcp/pull/327))

## 0.15.2

### Patch Changes

- [`2e3d530`](https://github.com/freee/freee-mcp/commit/2e3d53088b6e6f7286ed26cd4d9fb806d97d4a2f): MCP セッションをステートレス化し、マルチ Pod 環境での 404 エラーを解消 ([#325](https://github.com/freee/freee-mcp/pull/325))

## 0.15.1

### Patch Changes

- [`c03aec1`](https://github.com/freee/freee-mcp/commit/c03aec121618a73faae7f5ce43aa1594fb46ae5f): OpenAPI スキーマ同期ワークフローを修正: Claude Code ステップを廃止しシェルスクリプトに置換、リファレンス再生成・README ファイル数テーブル自動更新ステップを追加 ([#318](https://github.com/freee/freee-mcp/pull/318))
- [`9237ba6`](https://github.com/freee/freee-mcp/commit/9237ba60c9a60dcfaacfcd501daa62b001aab538): OpenAPI スキーマを最新版に同期 ( 6 files changed, 4397 insertions(+), 1922 deletions(-)) ([#319](https://github.com/freee/freee-mcp/pull/319))

## 0.15.0

### Minor Changes

- [`6c128fb`](https://github.com/freee/freee-mcp/commit/6c128fb): リモート MCP サーバー機能を追加（実験的） ([#302](https://github.com/freee/freee-mcp/pull/302))

  - `freee-mcp --remote` で Express ベースの StreamableHTTP MCP サーバーを起動可能に
  - MCP OAuth 2.1 AS 統合: mcpAuthRouter による /.well-known/\*, /authorize, /token, /register, /revoke エンドポイント
  - JWT 署名・検証モジュール（jose + HS256）、requireBearerAuth による /mcp エンドポイント保護
  - Redis ベース OAuth 状態管理（セッション、認可コード、リフレッシュトークン）とマルチテナントトークン管理
  - クライアントストア（CIMD + DCR デュアルサポート）
  - freee OAuth コールバックハンドラー（/oauth/freee-callback）
  - プロダクション強化: Redis 接続復元力、セキュリティヘッダー (helmet)、CORS、レート制限、リクエストタイムアウト、構造化ログ (pino)
  - Dockerfile、compose.yaml 追加

  注意: この機能は実験的であり、今後のリリースで破壊的変更が入る可能性があります。

- [`e947547`](https://github.com/freee/freee-mcp/commit/e947547): stdio モードと HTTP リモートサーバーモードのバイナリを分離: `bin/cli.js` → `bin/freee-mcp.js` + `bin/freee-remote-mcp.js` ([#306](https://github.com/freee/freee-mcp/pull/306))

## 0.14.0

### Minor Changes

- [`89a26b5`](https://github.com/freee/freee-mcp/commit/89a26b5): freee_server_info ツールを追加。サーバーの情報（バージョンなど）を取得できるようになりました。リリース時にスキル ZIP に VERSION.md を同梱し、スキルとサーバーのバージョン比較が可能に。 ([#299](https://github.com/freee/freee-mcp/pull/299))

## 0.13.1

### Patch Changes

- [`0e194ff`](https://github.com/freee/freee-mcp/commit/0e194ff): package.json に prepare スクリプトを追加し、GitHub リポジトリから直接インストール時に自動ビルドが実行されるようにした ([#296](https://github.com/freee/freee-mcp/pull/296))
- [`a26ecfb`](https://github.com/freee/freee-mcp/commit/a26ecfb): `freee-mcp configure` 実行時のバナーにバージョン番号を表示するようにした ([#295](https://github.com/freee/freee-mcp/pull/295))

## 0.13.0

### Minor Changes

- [`c7d55a3`](https://github.com/freee/freee-mcp/commit/c7d55a3): `configure --force` オプションを追加。保存済みのログイン情報（トークン・設定ファイル）をリセットして再設定できるようにした。 ([#290](https://github.com/freee/freee-mcp/pull/290))
- [`37edff1`](https://github.com/freee/freee-mcp/commit/37edff1): 開発ツールチェーンを bun に移行: パッケージマネージャ (pnpm → bun)、バンドラ (esbuild → Bun.build)、スクリプト実行 (tsx → bun)。テストは vitest を維持。CI/CD を bun ベースに更新。 ([#283](https://github.com/freee/freee-mcp/pull/283))

### Patch Changes

- [`6ca07dc`](https://github.com/freee/freee-mcp/commit/6ca07dc): configure コマンドでポート番号に不正な値を入力した場合に、次回 configure が起動しなくなるバグを修正。入力時のバリデーション追加と、config.json の読み込み時に null 値を許容するよう修正。 ([#291](https://github.com/freee/freee-mcp/pull/291))
- [`5903d74`](https://github.com/freee/freee-mcp/commit/5903d74): TokenStore インターフェースを導入。将来のリモートデプロイ（Redis 等）に向けた内部構造の改善で、stdio モードの動作変更はありません。 ([#289](https://github.com/freee/freee-mcp/pull/289))

## 0.12.1

### Patch Changes

- [`f8873e4`](https://github.com/freee/freee-mcp/commit/f8873e4): エラーハンドリングの共通ヘルパー関数抽出とスキーマパス検証の regex キャッシュ化によるリファクタリング ([#281](https://github.com/freee/freee-mcp/pull/281))
- [`ff3e506`](https://github.com/freee/freee-mcp/commit/ff3e506): freee_api_delete が HTTP 204 No Content レスポンスで JSON パースエラーとなる問題を修正 ([#284](https://github.com/freee/freee-mcp/pull/284))
- [`83251cb`](https://github.com/freee/freee-mcp/commit/83251cb): freee-api-skill の description に具体的な操作キーワードを追加してトリガー率を改善 ([#280](https://github.com/freee/freee-mcp/pull/280))
- [`fb11574`](https://github.com/freee/freee-mcp/commit/fb11574): ESLint + Prettier を Biome に移行 ([#286](https://github.com/freee/freee-mcp/pull/286))

## 0.12.0

### Minor Changes

- [`441d1e4`](https://github.com/freee/freee-mcp/commit/441d1e4): --remote オプションを追加。リモート MCP サーバーとして動作させる際にファイルアップロード機能を無効化 ([#278](https://github.com/freee/freee-mcp/pull/278))
- [`564777b`](https://github.com/freee/freee-mcp/commit/564777b): configure コマンドで会計 API から事業所一覧を取得できない場合に、人事労務 API へフォールバックするように改善。人事労務のみ利用しているユーザーでも事業所を選択できるようになりました。 ([#277](https://github.com/freee/freee-mcp/pull/277))

### Patch Changes

- [`42255f2`](https://github.com/freee/freee-mcp/commit/42255f2): configure コマンドの事業所選択プロンプトに操作ヒント（↑↓ で選択、Enter で確定）を追加し、表現を「操作対象の事業所」に統一 ([#273](https://github.com/freee/freee-mcp/pull/273))

## 0.11.2

### Patch Changes

- [`bc135be`](https://github.com/freee/freee-mcp/commit/bc135be): API 要望の案内先を freee サポートページから freee Public API リクエストフォームに変更 ([#270](https://github.com/freee/freee-mcp/pull/270))

## 0.11.1

### Patch Changes

- [`8c964bf`](https://github.com/freee/freee-mcp/commit/8c964bf): API の機能制限に関する問い合わせを freee プロダクトのフィードバックに誘導するガイダンスを SKILL とトラブルシューティングに追加 ([#268](https://github.com/freee/freee-mcp/pull/268))

## 0.11.0

### Minor Changes

- [`32fab73`](https://github.com/freee/freee-mcp/commit/32fab73): 工数管理レシピの拡充: 全 PM エンドポイントのカバレッジ追加と、PM・HR 連携による安全な工数登録ワークフローレシピの新規追加 ([#262](https://github.com/freee/freee-mcp/pull/262))

### Patch Changes

- [`cc24426`](https://github.com/freee/freee-mcp/commit/cc24426): MCP サーバーに instructions を追加し、全ツールの description に freee-api-skill skill へのガイド参照を追加 ([#257](https://github.com/freee/freee-mcp/pull/257))
- [`ace37e0`](https://github.com/freee/freee-mcp/commit/ace37e0): PM/SM API 操作レシピを追加し company_id 指定方法を明記、取引 URL フォーマットを修正 ([#259](https://github.com/freee/freee-mcp/pull/259))
- [`cc24426`](https://github.com/freee/freee-mcp/commit/cc24426): publish workflow の skill zip ファイル名を freee-api-skill.zip に修正 ([#257](https://github.com/freee/freee-mcp/pull/257))
- [`cc24426`](https://github.com/freee/freee-mcp/commit/cc24426): サーバーバージョンをハードコードから package.json の値に同期するよう変更 ([#257](https://github.com/freee/freee-mcp/pull/257))

## 0.10.0

### Minor Changes

- [`d93e78b`](https://github.com/freee/freee-mcp/commit/d93e78b): ファイルボックスへのファイルアップロード用カスタムツール (freee_file_upload) を追加 ([#252](https://github.com/freee/freee-mcp/pull/252))

### Patch Changes

- [`78d94ed`](https://github.com/freee/freee-mcp/commit/78d94ed): Claude Desktop のスキルアップロード手順の UI パスを最新のものに更新 ([#253](https://github.com/freee/freee-mcp/pull/253))
- [`b94976d`](https://github.com/freee/freee-mcp/commit/b94976d): Fix `claude plugin add` to `claude plugin install` in README and publish workflow ([#254](https://github.com/freee/freee-mcp/pull/254))
- [`87abec4`](https://github.com/freee/freee-mcp/commit/87abec4): Windows Store (MSIX) 版 Claude Desktop の設定ファイルパスに対応。Store 版のパッケージディレクトリが存在する場合、自動的に正しいパスを使用します。 ([#247](https://github.com/freee/freee-mcp/pull/247))

## 0.9.1

### Patch Changes

- [`69622a3`](https://github.com/freee/freee-mcp/commit/69622a3): スキルドキュメントを整理し company_id の扱いを明確化 ([#242](https://github.com/freee/freee-mcp/pull/242))

## 0.9.0

### Minor Changes

- [`3fb6f22`](https://github.com/freee/freee-mcp/commit/3fb6f22): 人事労務(有給申請)・工数管理・販売 API のリファレンスドキュメントを追加し、リファレンス生成スクリプトを改善 ([#240](https://github.com/freee/freee-mcp/pull/240))

### Patch Changes

- [`dab48e3`](https://github.com/freee/freee-mcp/commit/dab48e3): ツールの説明文や使用例から invoice API の例示を deal 一覧取得の例に置き換え ([#239](https://github.com/freee/freee-mcp/pull/239))

## 0.8.1

### Patch Changes

- [`62e8483`](https://github.com/freee/freee-mcp/commit/62e8483): CSV レスポンスが JSON として処理される不整合を修正。isBinaryContentType に text/csv を追加し、CSV レスポンスが正しくファイルとして保存されるようにしました。 ([#229](https://github.com/freee/freee-mcp/pull/229))
- [`aa42fef`](https://github.com/freee/freee-mcp/commit/aa42fef): refresh_token が欠落している場合に空文字列を保存する代わりにエラーを返すようにし、再認証を促すメッセージを表示するようにした ([#230](https://github.com/freee/freee-mcp/pull/230))
- [`cb2e717`](https://github.com/freee/freee-mcp/commit/cb2e717): 環境変数の部分設定（FREEE_CLIENT_ID または FREEE_CLIENT_SECRET の片方のみ）でエラーを返すように修正 ([#231](https://github.com/freee/freee-mcp/pull/231))
- [`3a3346e`](https://github.com/freee/freee-mcp/commit/3a3346e): FREEE_CALLBACK_PORT の値検証を追加し、不正な値（NaN、範囲外）の場合はデフォルトポートにフォールバックするようにした

## 0.8.0

### Minor Changes

- [`806aa41`](https://github.com/freee/freee-mcp/commit/806aa41): 各サービスの API ベース URL を環境変数で切り替え可能にする機能を追加。FREEE*API_BASE_URL*{SERVICE}（ACCOUNTING, HR, INVOICE, PM, SM）環境変数でサービスごとの接続先を上書きできます。

### Patch Changes

- [`93222c3`](https://github.com/freee/freee-mcp/commit/93222c3): スキルの docs/ ディレクトリを recipes/ にリネーム（ユースケースサンプル集であることを明確化）
- [`d615b70`](https://github.com/freee/freee-mcp/commit/d615b70): README.md の skills インストーラー CLI の参照を `add-skill` から `skills` に更新

## 0.7.3

### Patch Changes

- [`7d84fd6`](https://github.com/freee/freee-mcp/commit/7d84fd6): 勤怠操作ガイド(hr-attendance-operations.md)を新設し、hr-operations.md を hr-employee-operations.md にリネーム・整理

## 0.7.2

### Patch Changes

- [`1ea4571`](https://github.com/freee/freee-mcp/commit/1ea4571): npm publish を Trusted Publishing (OIDC) に移行し、NPM_TOKEN シークレットを不要に

## 0.7.1

### Patch Changes

- [`3f3fe54`](https://github.com/freee/freee-mcp/commit/3f3fe54): npm パッケージ名を @him0/freee-mcp から freee-mcp に変更したことに伴い、全ファイルの参照を更新

## 0.7.0

### Minor Changes

- [`c47692c`](https://github.com/freee/freee-mcp/commit/c47692c): configure 完了後に Skill インストールの案内を表示するように改善。Claude Code には `npx add-skill` コマンド、Claude Desktop には Releases から freee-skill.zip をダウンロードする手順を案内。

### Patch Changes

- [`e91f75f`](https://github.com/freee/freee-mcp/commit/e91f75f): configure コマンドでコールバック URL を分かりやすく表示するように改善

## 0.6.7

### Patch Changes

- [`a3766e0`](https://github.com/freee/freee-mcp/commit/a3766e0): OpenAPI スキーマを最新版に更新: 会計 API に経費申請制限事項とテンプレート ID フィールド追加、人事労務 API に所定休日労働時間フィールド追加、販売 API に案件更新・受注更新エンドポイント追加

## 0.6.6

### Patch Changes

- [`d2147d3`](https://github.com/freee/freee-mcp/commit/d2147d3): freee API が name: null の事業所を返す場合に configure コマンドが失敗する問題を修正
- [`d055c47`](https://github.com/freee/freee-mcp/commit/d055c47): fix: トークン交換の失敗をブラウザに正しく表示

  トークン交換を待ってから結果に応じてブラウザに応答を返すように修正。エラー時は「認証エラー」（HTTP 500）を表示し、エラーがサイレントに無視されないようにした。

## 0.6.5

### Patch Changes

- [`988121f`](https://github.com/freee/freee-mcp/commit/988121f): Add User-Agent header to OAuth token refresh and token exchange requests

## 0.6.4

### Patch Changes

- [`74a2f5b`](https://github.com/freee/freee-mcp/commit/74a2f5b): fix: エラーメッセージ内の誤ったツール名を修正 (freee_set_company → freee_set_current_company, 旧ツール名 → freee_api_get)

## 0.6.3

### Patch Changes

- [`8b27a9f`](https://github.com/freee/freee-mcp/commit/8b27a9f): freee-agent パッケージを private に設定し、npm publish 対象から除外

## 0.6.2

### Patch Changes

- [`9ab8bc6`](https://github.com/freee/freee-mcp/commit/9ab8bc6): 0.6.2 リリース: 1/17 以降の変更を含む

  このリリースには以下の改善が含まれています（CHANGELOG 0.6.1 に既に記載済みの内容）:

  - 外部 API へのリクエストに User-Agent ヘッダーを追加
  - 外部 API レスポンスの Zod バリデーション追加
  - OAuth コールバックサーバーのエラーハンドリング改善
  - 403 エラーのハンドリング改善（レートリミット対応）
  - トークンエラーハンドリングの改善（Result 型パターン）
  - OAuth コールバックサーバーのオンデマンド起動
  - ポート使用中時のエラーメッセージ改善

## 0.6.1

### Patch Changes

- [`4b941b6`](https://github.com/freee/freee-mcp/commit/4b941b6): 外部 API へのリクエストに User-Agent ヘッダーを追加し、MCP サーバーからのリクエストであることを識別可能に
- [`a803a3e`](https://github.com/freee/freee-mcp/commit/a803a3e): Add Zod validation for external API responses to prevent silent failures from invalid response formats
- [`f79175d`](https://github.com/freee/freee-mcp/commit/f79175d): fix: improve error handling for OAuth callback server startup failures

  - Add explicit error messages when OAuth callback server fails to start
  - Log when server is already running instead of silently returning
  - Clean up server state properly on error

- [`a6b4a4c`](https://github.com/freee/freee-mcp/commit/a6b4a4c): fix: 403 エラーのハンドリングを改善し、レートリミットの可能性を示すメッセージを追加
- [`230cbf8`](https://github.com/freee/freee-mcp/commit/230cbf8): fix: improve token error handling with Result type pattern

  - Replace safeParseJson with parseJsonResponse that returns a Result type, preserving error context instead of silently returning empty object
  - Propagate token refresh errors in getValidAccessToken instead of returning null, allowing callers to understand failure reasons
  - Add comprehensive tests for parseJsonResponse and token refresh failure scenarios

- [`b2ac012`](https://github.com/freee/freee-mcp/commit/b2ac012): OAuth コールバックサーバーを MCP サーバー起動時ではなく、認証時にオンデマンドで起動するように変更
- [`d4f96c0`](https://github.com/freee/freee-mcp/commit/d4f96c0): ポートが使用中の場合にフォールバックせず、具体的な解決方法を含むエラーメッセージを表示するように変更
