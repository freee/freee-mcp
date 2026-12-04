# launch_company_formation

⚠ freee-mcp（リモート版） 限定: このAPIは 「freee-mcp（リモート版）」でのみ利用できます。freee_server_info の transport が stdio の場合は呼び出せません。その際はユーザーに freee-mcp（リモート版）の設定（https://support.freee.co.jp/hc/ja/articles/56390747520537）を案内してください。

launch_company_formation

## POST /hub/launch/activate — 会社設立のアクティベーション（リモート版freee-mcp限定）

freee会社設立の利用を開始します (会社設立のサインアップ)。他の会社設立 API より先に 1 度だけ呼び出します。 法人向けでない事業所アカウントでは 403、すでにサインアップ済みの場合は 409 を返します。409 の場合はそのまま他の会社設立 API を利用できます。

### パラメータ

- company_id*: integer(int64) - 事業所ID

### レスポンス

The request has succeeded and a new resource has been created as a result.

## POST /hub/launch/company_formation_survey — SU アンケートの回答（リモート版freee-mcp限定）

freee会社設立のサインアップ直後のアンケートに回答します。アクティベーションの後、他の会社設立 API より先に回答します。 回答は 1 事業所につき 1 回までで、回答済みの場合は 409 を返します。回答の修正は Web から行うようユーザーに案内してください。

### リクエストボディ*

- company_id*: integer(int64) - 事業所ID 例: `1`
- establishment_timing*: string - 設立時期についての回答(within_one_week:1週間以内, within_two_weeks:2週間以内, within_one_month:1ヶ月以内, within_two_months:2ヶ月以内, within_three_months:3ヶ月以内, within_half_year:半年以内, within_one_year:1年以内, already_established:登記済み, no_plan:設立予定なし) (選択肢: within_one_week, within_two_weeks, within_one_month, within_two_months, within_three_months, within_half_year, within_one_year, already_established, no_plan)
- company_industry*: string - 設立予定の会社の業種についての回答(undecided:まだ決まっていない, it:IT, consulting:コンサルティング業, design:デザイン/制作, leisure:レジャー/娯楽, medical:医療/福祉, restaurant:飲食, transportation:運輸/物流, education:教育/学習支援, financial:金融/保険, construction:建設, academic:士業/学術/専門技術サービス, retail:小売/卸売, life:生活関連サービス, manufacturing:製造/加工, agriculture:農林水産業/鉱業, real_estate:不動産/レンタル, other_service:その他サービス, other:その他) (選択肢: undecided, it, consulting, design, leisure, medical, restaurant, transportation, education, financial, construction, academic, retail, life, manufacturing, agriculture, real_estate, other_service, other)
- applicant_role*: string - ご自身が代表・取締役になるか、代理で手続きするかについての回答(future_representative:自分で代表・取締役になる, proxy:代表の代わりに手続きする) (選択肢: future_representative, proxy)
- prior_establishment_experience: string - 設立した経験についての回答(first_time:初めて設立する, experienced:過去に設立したことがある)。applicant_role が future_representative のとき必須。それ以外は無視する (選択肢: first_time, experienced)
- proxy_relationship_to_representative: string - 代表との関係についての回答(employee:設立する企業の従業員, friend_or_family:知人・友人・ご家族, advisor:freee認定アドバイザー, consultant:その他の士業 (会計事務所・行政書士など), other:その他)。applicant_role が proxy のとき必須。それ以外は無視する (選択肢: employee, friend_or_family, advisor, consultant, other)
- sole_proprietorship_conversion*: string - 代表が現在個人事業主として事業運営しているかについての回答(yes_from_freee_accounting:はい (会計ソフトは freee会計を使用), yes_from_other:はい (会計ソフトは他社のものを使用、もしくは使っていない), no:いいえ) (選択肢: yes_from_freee_accounting, yes_from_other, no)
- tax_accountant_engagement_status*: string - 税理士についての回答(engaged:顧問契約中, considering:契約を検討中, not_planned:契約の予定なし, undecided:分からない) (選択肢: engaged, considering, not_planned, undecided)
- post_establishment_bookkeeping_method*: string - 設立後の経理手段についての回答(tax_accountant:税理士にお願いする, freee_accounting:freee会計を利用する, other_software:他社の会計ソフトを利用する, undecided:まだ決まっていない) (選択肢: tax_accountant, freee_accounting, other_software, undecided)

### レスポンス

POST /hub/launch/activate と同じ

## GET /hub/launch/company_formation — 会社設立に関する情報の取得（リモート版freee-mcp限定）

会社設立に関する情報 (入力内容と手続きの状況) を取得します。 meta.requirements に、次の操作 (ドラフト定款のプレビュー等) に進むために入力が必要な項目が返ります。

### パラメータ

POST /hub/launch/activate と同じ

### レスポンス

会社設立に関する情報の取得レスポンス
- data*: object - 会社設立に関する情報と手続きの状況
- meta*: object - 会社設立に関する情報の補足

## PATCH /hub/launch/company_formation_procedure — 手続きの操作方法の保存（リモート版freee-mcp限定）

手続きの操作方法 (法務局への提出方法) を保存します。

### リクエストボディ*

- company_id*: integer(int64) - 事業所ID 例: `1`
- moj_submission_method*: string - 法務局への提出方法(online_pc:オンライン (PC), online_mobile:オンライン (スマートフォン), in_person:窓口・郵送) (選択肢: online_pc, online_mobile, in_person)

### レスポンス

The request has succeeded.

## PATCH /hub/launch/company_formation_checklist — 備忘補助の保存（リモート版freee-mcp限定）

備忘補助のチェックリストを保存します。指定した項目だけを更新します。定款確認をアドバイザーに依頼した後も保存できます。

### リクエストボディ*

- company_id*: integer(int64) - 事業所ID 例: `1`
- has_confirmed_receipt_management: boolean - 証憑管理の方法を確認したか
- has_prepared_officer_seal_certificates: boolean - 役員の印鑑証明書を準備したか

### レスポンス

PATCH /hub/launch/company_formation_procedure と同じ

## GET /hub/launch/company_formation_business_purpose_templates — 事業目的の選択肢マスタ一覧の取得（リモート版freee-mcp限定）

事業目的の保存で選択肢として使える事業目的の一覧を取得します。

### パラメータ

POST /hub/launch/activate と同じ

### レスポンス

事業目的の選択肢マスタ一覧の取得レスポンス

## PATCH /hub/launch/company_formation/trade_name — 商号の保存（リモート版freee-mcp限定）

会社設立に関する情報の商号を保存します。指定した項目だけを更新します。

### リクエストボディ*

- company_id*: integer(int64) - 事業所ID 例: `1`
- name: string - 名称。法人の種類 (株式会社 など) を含まない固有部分。法人の種類と合わせて 25 文字以内 例: `freee`
- name_kana: string - 名称のフリガナ (全角カタカナ)。法人の種類を含まない固有部分。半角カナに変換して 24 文字以内 例: `フリー`
- entity_type: string - 法人の種類(kabushiki:株式会社, godo:合同会社) (選択肢: kabushiki, godo)
- entity_type_position: string - 法人の種類の位置(prefix:前株 (株式会社freee), suffix:後株 (freee株式会社)) (選択肢: prefix, suffix)

### レスポンス

PATCH /hub/launch/company_formation_procedure と同じ

## PATCH /hub/launch/company_formation/head_office — 本店又は主たる事務所の保存（リモート版freee-mcp限定）

会社設立に関する情報の本店又は主たる事務所を保存します。指定した項目だけを更新します。

### リクエストボディ*

- company_id*: integer(int64) - 事業所ID 例: `1`
- address_postal_code: string - 郵便番号(123-4567形式) (パターン: ^\d{3}-\d{4}$)
- address_prefecture: string - 都道府県 (選択肢: 北海道, 青森県, 岩手県, 宮城県, 秋田県, 山形県, 福島県, 茨城県, 栃木県, 群馬県, 埼玉県, 千葉県, 東京都, 神奈川県, 新潟県, 富山県, 石川県, 福井県, 山梨県, 長野県, 岐阜県, 静岡県, 愛知県, 三重県, 滋賀県, 京都府, 大阪府, 兵庫県, 奈良県, 和歌山県, 鳥取県, 島根県, 岡山県, 広島県, 山口県, 徳島県, 香川県, 愛媛県, 高知県, 福岡県, 佐賀県, 長崎県, 熊本県, 大分県, 宮崎県, 鹿児島県, 沖縄県)
- address_city: string - 市区町村。10 文字以内
- address_street_address: string - 番地以下
- address_building: string - 建物名・部屋番号。都道府県から建物名・部屋番号まで合わせて 37 文字以内。null で消す
- phone_area_code: string - 電話番号の市外局番 (パターン: ^0\d{1,4}$)
- phone_exchange_code: string - 電話番号の市内局番 (パターン: ^\d{1,4}$)
- phone_subscriber_number: string - 電話番号の加入者番号 (パターン: ^\d{4}$)
- phone_type: string - 電話番号の種別(home:自宅, office:事務所, mobile:携帯) (選択肢: home, office, mobile)

### レスポンス

PATCH /hub/launch/company_formation_procedure と同じ

## POST /hub/launch/company_formation/officers — 役職持ち・幹部・執行官の作成（リモート版freee-mcp限定）

会社設立に関する情報の役職持ち・幹部・執行官を 1 人追加します。作成した内容と ID は会社設立に関する情報の取得で確かめます。

### リクエストボディ*

- company_id*: integer(int64) - 事業所ID 例: `1`
- position: string - 役職(director:取締役 / 業務執行社員, representative_director:代表取締役 / 代表社員) (選択肢: director, representative_director)
- last_name: string - 姓 例: `山田`
- first_name: string - 名 例: `太郎`
- last_name_kana: string - 姓(カナ) 例: `ヤマダ`
- first_name_kana: string - 名(カナ) 例: `タロウ`
- birth_date: string(date) - 生年月日(yyyy-mm-dd)
- gender: string - 性別(male:男性, female:女性) (選択肢: male, female)
- address_postal_code: string - 郵便番号(123-4567形式) (パターン: ^\d{3}-\d{4}$)
- address_prefecture: string - 都道府県 (選択肢: 北海道, 青森県, 岩手県, 宮城県, 秋田県, 山形県, 福島県, 茨城県, 栃木県, 群馬県, 埼玉県, 千葉県, 東京都, 神奈川県, 新潟県, 富山県, 石川県, 福井県, 山梨県, 長野県, 岐阜県, 静岡県, 愛知県, 三重県, 滋賀県, 京都府, 大阪府, 兵庫県, 奈良県, 和歌山県, 鳥取県, 島根県, 岡山県, 広島県, 山口県, 徳島県, 香川県, 愛媛県, 高知県, 福岡県, 佐賀県, 長崎県, 熊本県, 大分県, 宮崎県, 鹿児島県, 沖縄県)
- address_city: string - 市区町村
- address_street_address: string - 番地以下
- address_building: string - 建物名・部屋番号
- capital_contribution: integer(int64) - 出資額(円) (最小: 0, 最大: 9007199254740991)

### レスポンス

POST /hub/launch/activate と同じ

## PATCH /hub/launch/company_formation/officers/{id} — 役職持ち・幹部・執行官の更新（リモート版freee-mcp限定）

会社設立に関する情報の役職持ち・幹部・執行官を更新します。指定した項目だけを更新します。存在しない ID を指定した場合は 404 を返します。

### パラメータ

- id* (path): integer(int64) - 役職持ち・幹部・執行官のID

### リクエストボディ*

POST /hub/launch/company_formation/officers と同じ

### レスポンス

PATCH /hub/launch/company_formation_procedure と同じ

## DELETE /hub/launch/company_formation/officers/{id} — 役職持ち・幹部・執行官の削除（リモート版freee-mcp限定）

会社設立に関する情報の役職持ち・幹部・執行官を削除します。存在しない ID を指定した場合は 404 を返します。

### パラメータ

- id* (path): integer(int64) - 役職持ち・幹部・執行官のID
- company_id*: integer(int64) - 事業所ID

### レスポンス

PATCH /hub/launch/company_formation_procedure と同じ

## PUT /hub/launch/company_formation/business_purposes — 事業目的の保存（リモート版freee-mcp限定）

会社設立に関する情報の事業目的の一覧を、指定した一覧で丸ごと置き換えます。

### リクエストボディ*

- company_id*: integer(int64) - 事業所ID 例: `1`
- business_purposes*: array[string] - 事業目的の一覧。並び順は配列の順。1 件以上で重複不可、各 255 文字以内。末尾に自動で追加される「前各号に附帯関連する一切の事業」は含めない 例: `["ソフトウェアの開発及び販売"]`

### レスポンス

PATCH /hub/launch/company_formation_procedure と同じ

## PATCH /hub/launch/company_formation/public_notice_regulations — 公告の規程の保存（リモート版freee-mcp限定）

会社設立に関する情報の公告の規程を保存します。株式会社のみ保存でき、合同会社では 409 を返します。

### リクエストボディ*

- company_id*: integer(int64) - 事業所ID 例: `1`
- notice_method*: string - 公告の方法(official_gazette:官報, electronic_by_freee:freee電子公告, electronic_by_self:自社ホームページの電子公告) (選択肢: official_gazette, electronic_by_freee, electronic_by_self)
- electronic_public_notice_url: string - 電子公告を掲載するURL。electronic_by_self では必須で 255 文字以内。それ以外の方法で指定すると 400

### レスポンス

PATCH /hub/launch/company_formation_procedure と同じ

## PATCH /hub/launch/company_formation/share_regulations — 株式の規程の保存（リモート版freee-mcp限定）

会社設立に関する情報の株式の規程を保存します。指定した項目だけを更新します。株式会社のみ保存でき、合同会社では 409 を返します。

### リクエストボディ*

- company_id*: integer(int64) - 事業所ID 例: `1`
- price_per_share: integer(int64) - 1株の価額 (円) (最小: 1, 最大: 9007199254740991)
- total_authorized_shares: integer(int64) - 発行可能株式総数 (最小: 1, 最大: 9007199254740991)
- transfer_approver: string - 株式の譲渡を承認する機関(shareholders_meeting:株主総会, representative_director:代表取締役) (選択肢: shareholders_meeting, representative_director)

### レスポンス

PATCH /hub/launch/company_formation_procedure と同じ

## PATCH /hub/launch/company_formation/director_regulations — 役員の規程の保存（リモート版freee-mcp限定）

会社設立に関する情報の役員の規程 (取締役の任期) を保存します。役員の規程は株式会社のみの項目です。

### リクエストボディ*

- company_id*: integer(int64) - 事業所ID 例: `1`
- director_term_years: integer(int32) - 取締役の任期 (年)

### レスポンス

PATCH /hub/launch/company_formation_procedure と同じ

## PATCH /hub/launch/company_formation/fiscal_year_regulations — 会計年度の規程の保存（リモート版freee-mcp限定）

会社設立に関する情報の会計年度の規程 (決算月) を保存します。

### リクエストボディ*

- company_id*: integer(int64) - 事業所ID 例: `1`
- fiscal_year_end_month: integer(int32) - 決算月(1-12) (最小: 1, 最大: 12)

### レスポンス

PATCH /hub/launch/company_formation_procedure と同じ
