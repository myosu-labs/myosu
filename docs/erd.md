# ERD 초안

묘수 메인 데이터베이스의 초안이다. 마이그레이션 스크립트가 아니다.

앱은 React Native, Expo, Expo Router, TypeScript다. 메인 API는 Kotlin, Spring Boot, Spring MVC, Hibernate다. 장 마감 후 확정 시계열은 Spring Batch가 JDBC batch와 jOOQ로 넣는다. 실시간 시세는 별도 Spring WebFlux 서비스다. 이 문서는 메인 DB만 다룬다. 틱은 저장하지 않는다.

데이터베이스는 PostgreSQL 하나다. TimescaleDB와 pgvector는 그 클러스터의 확장이다.

금액과 수량의 컬럼 타입은 `numeric`이다. `float`를 쓰지 않는다.

## 저장소

| 테이블 | 저장소 | 쓰는 쪽 |
| --- | --- | --- |
| `users`, `auth_identities`, `refresh_tokens`, `password_reset_tokens`, `user_profiles`, `user_theme_interests` | PostgreSQL | Hibernate |
| `watchlists`, `watchlist_items` | PostgreSQL | Hibernate |
| `markets`, `market_holidays`, `stocks`, `instrument_codes`, `macro_assets` | PostgreSQL | Hibernate. 종목 마스터는 배치가 upsert |
| `themes`, `theme_memberships` | PostgreSQL | Hibernate. 멤버십 변경도 배치가 쓸 수 있다 |
| `sectors`, `sector_memberships` | PostgreSQL | Hibernate. 멤버십 변경도 배치가 쓸 수 있다 |
| `filings` | PostgreSQL | 배치가 적재, API는 Hibernate로 읽기 |
| `financial_facts` | PostgreSQL | 배치 |
| `fx_rates` | PostgreSQL | 배치. 행이 하루 한 건이라 하이퍼테이블로 두지 않았다 |
| `tag_definitions`, `tag_explanations` | PostgreSQL | 설명은 배치가 바뀔 때만 insert |
| `hypotheses`, `hypothesis_evaluations` | PostgreSQL | 사용자 규모라 하이퍼테이블로 두지 않았다 |
| `chat_sessions`, `chat_messages` | PostgreSQL | Hibernate |
| `mock_accounts`, `mock_orders`, `mock_positions`, `mock_fills`, `mock_cash_entries` | PostgreSQL | Hibernate |
| `plans`, `subscriptions`, `payments`, `payment_events` | PostgreSQL | Hibernate |
| `tag_explanation_embeddings`, `filing_embeddings`, `hypothesis_embeddings` | PostgreSQL, `vector` 컬럼 | 배치와 설명 작업. `vector(1536)`은 자리표시라 마이그레이션하지 않는다 |
| `daily_candles`, `investor_flows`, `daily_indicators`, `stock_daily_tags`, `theme_daily_metrics`, `sector_daily_metrics`, `macro_daily` | TimescaleDB 하이퍼테이블 | jOOQ, JDBC batch |

하이퍼테이블의 유니크 인덱스는 시간 컬럼을 포함해야 한다. 아래 PK가 그 조건이다.

`trade_date`와 `bucket`은 시장 현지 날짜다. UTC 날짜로 자르지 않는다. 국내 시장은 `Asia/Seoul`이다. 미국 시장은 `America/New_York`이다.

## 관계

시세, 공시, 테마, 섹터는 한 그림이다. `fx_rates`는 FK가 없다. 임베딩은 대상 테이블마다 있고 FK가 있다.

```mermaid
erDiagram
  markets ||--o{ market_holidays : closes
  markets ||--o{ stocks : lists
  stocks ||--o{ instrument_codes : maps
  stocks ||--o{ daily_candles : prints
  stocks ||--o{ investor_flows : flows
  stocks |o--o{ filings : files
  stocks ||--o{ financial_facts : reports
  filings |o--o{ financial_facts : sources
  stocks ||--o{ daily_indicators : computes
  tag_definitions ||--o{ stock_daily_tags : defines
  stocks ||--o{ stock_daily_tags : tagged
  tag_definitions ||--o{ tag_explanations : explains
  stocks ||--o{ tag_explanations : explains
  tag_explanations ||--o{ tag_explanation_embeddings : embeds
  filings ||--o{ filing_embeddings : embeds
  themes ||--o{ theme_memberships : includes
  stocks ||--o{ theme_memberships : member
  themes ||--o{ theme_daily_metrics : aggregates
  sectors ||--o{ sector_memberships : includes
  stocks ||--o{ sector_memberships : member
  sectors ||--o{ sector_daily_metrics : rotates
  macro_assets ||--o{ macro_daily : prints
```

사용자, 대화, 모의투자, 구독은 다음 그림이다.

```mermaid
erDiagram
  users ||--o{ auth_identities : signs_in
  users ||--o{ refresh_tokens : refreshes
  users ||--o{ password_reset_tokens : resets
  users ||--o| user_profiles : profiles
  users ||--o{ user_theme_interests : follows
  themes ||--o{ user_theme_interests : interest
  users ||--o{ watchlists : owns
  watchlists ||--o{ watchlist_items : contains
  stocks ||--o{ watchlist_items : watched
  users ||--o{ hypotheses : writes
  stocks |o--o{ hypotheses : about
  themes |o--o{ hypotheses : about
  hypotheses ||--o{ hypothesis_evaluations : checked
  hypotheses ||--o{ hypothesis_embeddings : embeds
  users ||--o{ chat_sessions : opens
  chat_sessions ||--o{ chat_messages : holds
  users ||--o| mock_accounts : practices
  mock_accounts ||--o{ mock_orders : places
  stocks ||--o{ mock_orders : for
  mock_orders ||--o| mock_fills : fills
  mock_accounts ||--o{ mock_cash_entries : journals
  mock_orders |o--o{ mock_cash_entries : moves
  mock_fills |o--o| mock_cash_entries : settles
  mock_accounts ||--o{ mock_positions : holds
  stocks ||--o{ mock_positions : in
  users ||--o{ subscriptions : subscribes
  plans ||--o{ subscriptions : offers
  users ||--o{ payments : pays
  plans ||--o{ payments : prices
  subscriptions |o--o{ payments : bills
  payments |o--o{ payment_events : records
```

## 사용자와 인증

### `users`

계정의 주인이다.

저장소: PostgreSQL. Hibernate.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `email` | `text` | not null | 로그인 식별자 |
| `display_name` | `text` | null | |
| `status` | `text` | not null | `active`, `suspended` |
| `created_at` | `timestamptz` | not null | |
| `updated_at` | `timestamptz` | not null | |

인덱스: `users_email_lower_uidx` unique on `lower(email)`.

TODO: 이메일 외에 소셜 로그인을 둘지 정한다. TODO: `citext`를 쓸지 정한다.

### `auth_identities`

한 사용자의 로그인 수단이다. 비밀번호 해시는 여기에만 둔다. API 응답에 넣지 않는다.

저장소: PostgreSQL. Hibernate.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `user_id` | `uuid` | FK `users.id`, not null | |
| `provider` | `text` | not null | 초안은 `email`만 |
| `provider_subject` | `text` | not null | 이메일이면 소문자 이메일 |
| `password_hash` | `text` | null | `email`일 때만 |
| `created_at` | `timestamptz` | not null | |

인덱스: `auth_identities_provider_uidx` unique (`provider`, `provider_subject`).

TODO: `apple`, `google`, `kakao`를 넣을지 정한다.

### `refresh_tokens`

리프레시 토큰은 해시만 저장한다. 액세스 토큰은 저장하지 않는다. 초안의 액세스 토큰은 JWT다.

저장소: PostgreSQL. Hibernate.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `user_id` | `uuid` | FK `users.id`, not null | |
| `token_hash` | `text` | not null | |
| `expires_at` | `timestamptz` | not null | |
| `revoked_at` | `timestamptz` | null | |
| `created_at` | `timestamptz` | not null | |

인덱스: `refresh_tokens_hash_uidx` unique (`token_hash`). `refresh_tokens_user_idx` (`user_id`, `created_at` desc).

액세스 JWT 클레임은 `sub`, `sid`, `jti`, `iat`, `exp`다. `sub`는 `users.id`다. `sid`는 이 표의 `id`다. `jti`는 액세스 토큰마다 새로 만드는 id이고 저장하지 않는다. 로그아웃은 `sid`로 이 행의 `revoked_at`을 찍는다. 리프레시 원문은 바디에 다시 받지 않는다. `sub`만으로는 어느 기기 세션인지 알 수 없다.

초안 기본값: 리프레시 회전은 의무다. 갱신하면 기존 행을 폐기하고 새 행을 넣는다. 새 액세스의 `sid`는 새 행이다. 비밀번호 재설정에 성공하면 그 사용자의 리프레시 행을 모두 폐기한다.

TODO: 액세스 토큰 수명과 리프레시 수명.

### `password_reset_tokens`

재설정 토큰은 해시만 저장한다. 응답과 로그에 원문을 남기지 않는다.

저장소: PostgreSQL. Hibernate.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `user_id` | `uuid` | FK `users.id`, not null | |
| `token_hash` | `text` | not null | |
| `expires_at` | `timestamptz` | not null | |
| `used_at` | `timestamptz` | null | 쓰면 다시 받지 않는다 |
| `created_at` | `timestamptz` | not null | |

인덱스: `password_reset_tokens_hash_uidx` unique (`token_hash`). `password_reset_tokens_user_idx` (`user_id`, `created_at` desc).

TODO: 메일을 누가 보내는지. 초안은 토큰 원문을 API 응답에 넣지 않는다.

### `user_profiles`

온보딩에서 고른 투자 성향이다. 행은 온보딩을 마친 뒤에 생긴다.

저장소: PostgreSQL. Hibernate.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `user_id` | `uuid` | PK, FK `users.id` | |
| `investment_style` | `text` | null | 허용 값은 아직 없다 |
| `onboarded_at` | `timestamptz` | null | |

TODO: 투자 성향의 보기.

### `user_theme_interests`

온보딩에서 고른 관심 테마다.

저장소: PostgreSQL. Hibernate.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `user_id` | `uuid` | PK, FK `users.id` | |
| `theme_id` | `uuid` | PK, FK `themes.id` | |
| `created_at` | `timestamptz` | not null | |

## 관심종목

### `watchlists`

사용자 관심 목록이다. 홈 카드는 `is_primary`인 목록을 쓴다.

저장소: PostgreSQL. Hibernate.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `user_id` | `uuid` | FK `users.id`, not null | |
| `name` | `text` | not null | |
| `is_primary` | `boolean` | not null | 홈이 읽는 목록 |
| `created_at` | `timestamptz` | not null | |

인덱스: `watchlists_one_primary_uidx` unique (`user_id`) where `is_primary`. `watchlists_user_idx` (`user_id`).

TODO: 목록을 여러 개 둘지, 기본 하나만 둘지.

### `watchlist_items`

저장소: PostgreSQL. Hibernate.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `watchlist_id` | `uuid` | PK, FK `watchlists.id` | |
| `stock_id` | `uuid` | PK, FK `stocks.id` | |
| `position` | `integer` | not null | 정렬 |
| `created_at` | `timestamptz` | not null | |

## 종목과 시장

### `markets`

저장소: PostgreSQL. Hibernate.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `code` | `text` | PK | `KR`, `US` |
| `name` | `text` | not null | |
| `timezone` | `text` | not null | IANA 이름 |
| `currency` | `text` | not null | `KRW`, `USD` |
| `quote_delay_seconds` | `integer` | not null | 국내는 0. 미국 무료 시세는 900 |

### `market_holidays`

그 시장이 쉬는 날이다. 토·일은 넣지 않아도 쉰다.

저장소: PostgreSQL. 배치가 읽고, 운영이 넣는다.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `market_code` | `text` | PK, FK `markets.code` | |
| `holiday_date` | `date` | PK | 현지 날짜 |
| `name` | `text` | null | |

배치가 도는 날은 월–금에서 이 표의 날짜를 뺀 날이다. 국내와 미국을 따로 둔다.

TODO: 날짜를 누가 넣는지.

### `stocks`

종목 마스터다. 금, 비트코인, 채권 지수 자체는 여기 넣지 않는다. 그건 `macro_assets`다.

저장소: PostgreSQL. 배치는 upsert, API는 Hibernate로 읽기.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `market_code` | `text` | FK `markets.code`, not null | |
| `symbol` | `text` | not null | 화면 티커. 국내 예는 `005930` |
| `name` | `text` | not null | |
| `name_en` | `text` | null | |
| `currency` | `text` | not null | |
| `asset_class` | `text` | not null | 초안은 `equity` |
| `status` | `text` | not null | `listed`, `halted`, `delisted` |
| `created_at` | `timestamptz` | not null | |
| `updated_at` | `timestamptz` | not null | |

인덱스: `stocks_market_symbol_uidx` unique (`market_code`, `symbol`).

### `instrument_codes`

외부 시스템의 종목 코드다. KIS 코드, DART `corp_code`, EDGAR CIK는 티커와 다를 수 있다.

저장소: PostgreSQL. 배치.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `stock_id` | `uuid` | PK, FK `stocks.id` | |
| `vendor` | `text` | PK | `kis`, `dart`, `edgar` |
| `code` | `text` | not null | |

인덱스: `instrument_codes_vendor_uidx` unique (`vendor`, `code`).

TODO: KIS 미국 종목코드 필드 이름. TODO: 한 종목에 벤더 코드가 둘 이상이면 PK를 바꾼다.

### `macro_assets`

큰 그림 지도의 자산군이다. 주식, 금, 비트코인, 채권.

저장소: PostgreSQL.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `code` | `text` | PK | 예: `EQUITY_KR`, `GOLD`, `BTC`, `BOND_KR` |
| `name` | `text` | not null | |
| `asset_class` | `text` | not null | `equity_index`, `gold`, `crypto`, `bond` |
| `currency` | `text` | not null | |
| `source` | `text` | null | 비어 있으면 출처가 없다 |

TODO: 금, 비트코인, 채권의 시계열을 KIS에서 받을 수 있는지. 안 되면 이 표의 `source`를 비워 두고 홈 카드에서 뺀다. 0으로 채우지 않는다.

### `macro_daily`

자산군 하루 값이다.

저장소: TimescaleDB 하이퍼테이블. 시간 컬럼은 `bucket`. 배치.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `asset_code` | `text` | PK, FK `macro_assets.code` | |
| `bucket` | `date` | PK | 현지 날짜 |
| `value` | `numeric(24,4)` | not null | |
| `source` | `text` | not null | |
| `ingested_at` | `timestamptz` | not null | |

## 일봉

### `daily_candles`

확정 일봉이다. 장중 틱은 여기 쓰지 않는다. 국내 당일 봉은 장 마감 후 배치가 확정한다. 미국 무료 시세는 15분 지연이므로, 지연이 풀린 뒤의 확정 봉만 남긴다.

저장소: TimescaleDB 하이퍼테이블. 시간 컬럼은 `bucket`. jOOQ, JDBC batch.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `stock_id` | `uuid` | PK, FK `stocks.id` | |
| `bucket` | `date` | PK | 거래일 |
| `open` | `numeric(19,4)` | not null | |
| `high` | `numeric(19,4)` | not null | |
| `low` | `numeric(19,4)` | not null | |
| `close` | `numeric(19,4)` | not null | |
| `volume` | `numeric(24,4)` | not null | |
| `amount` | `numeric(24,4)` | null | 거래대금. 없으면 null |
| `price_basis` | `text` | not null | 초안은 `raw`만 |
| `source` | `text` | not null | `kis` |
| `ingested_at` | `timestamptz` | not null | |

TODO: 차트가 수정주가를 쓸지 원주가를 쓸지. 둘 다 저장하면 PK에 `price_basis`를 넣어야 한다.

차트 조회는 (`stock_id`, `bucket`) PK로 나간다.

## 수급

### `investor_flows`

KIS `inquire-investor`의 하루 확정 값이다. 장 마감 후 배치만 쓴다.

저장소: TimescaleDB 하이퍼테이블. 시간 컬럼은 `trade_date`. 배치.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `stock_id` | `uuid` | PK, FK `stocks.id` | |
| `trade_date` | `date` | PK | |
| `investor_type` | `text` | PK | 초안 값은 `individual`, `foreign`, `institution` |
| `buy_quantity` | `numeric(24,4)` | not null | |
| `sell_quantity` | `numeric(24,4)` | not null | |
| `net_quantity` | `numeric(24,4)` | not null | |
| `buy_amount` | `numeric(24,4)` | not null | |
| `sell_amount` | `numeric(24,4)` | not null | |
| `net_amount` | `numeric(24,4)` | not null | |
| `source` | `text` | not null | `kis` |
| `ingested_at` | `timestamptz` | not null | |

TODO: KIS 응답 필드와 `investor_type`의 대응. 기타 투자자 구분을 뺄지.

## 환율

### `fx_rates`

원/달러 환율이다. 한국수출입은행 환율 API.

저장소: PostgreSQL. 배치. 하이퍼테이블이 아니다.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `pair` | `text` | PK | `USDKRW` |
| `rate_date` | `date` | PK | 고시일 |
| `rate` | `numeric(19,6)` | not null | |
| `source` | `text` | not null | `koreaexim` |
| `ingested_at` | `timestamptz` | not null | |

TODO: 매매기준율만 둘지, 송금 보낼 때와 받을 때를 같이 둘지.

모의 주문의 USD 종목은 이 표의 `USDKRW`로 원화 예수금을 환산한다. 고시가 없으면 그 주문을 받지 않는다. 규칙은 모의투자 절에 있다.

## 공시와 재무

### `filings`

DART 또는 EDGAR 공시 한 건이다. `FilingCard`의 `filingId`는 이 테이블의 `id`다. 접수번호는 `source_filing_id`다.

저장소: PostgreSQL. 배치가 적재하고 요약을 갱신한다.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `stock_id` | `uuid` | FK `stocks.id`, null | 종목 매핑 전 |
| `source` | `text` | not null | `DART`, `EDGAR` |
| `source_filing_id` | `text` | not null | 접수번호 또는 accession |
| `form_type` | `text` | null | |
| `title` | `text` | not null | |
| `filed_at` | `timestamptz` | not null | |
| `period_end` | `date` | null | |
| `url` | `text` | null | 원문 |
| `summary` | `text` | null | 사실 요약. 매수나 매도 문장이 아니다 |
| `summary_input_hash` | `text` | null | 원문이 같으면 요약을 다시 쓰지 않는다 |
| `ingested_at` | `timestamptz` | not null | |

인덱스: `filings_source_uidx` unique (`source`, `source_filing_id`). `filings_stock_filed_idx` (`stock_id`, `filed_at` desc).

TODO: 요약이 추출문인지 모델 문장인지. 어느 쪽이든 권유 문장은 넣지 않는다.

### `financial_facts`

재무 수치의 긴 표다. PER과 PBR은 여기 있는 값과 일봉으로 배치가 계산해 `daily_indicators`에 넣는다. 요청 때마다 계산하지 않는다. 조회 API는 이 초안에 없다.

저장소: PostgreSQL. 배치.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `stock_id` | `uuid` | FK `stocks.id`, not null | |
| `filing_id` | `uuid` | FK `filings.id`, null | |
| `period_end` | `date` | not null | |
| `period_type` | `text` | not null | `annual`, `quarter` |
| `concept` | `text` | not null | 아래 초안 개념 |
| `value` | `numeric(24,4)` | not null | |
| `unit` | `text` | not null | 통화 또는 `shares` |
| `source` | `text` | not null | `DART`, `EDGAR` |
| `ingested_at` | `timestamptz` | not null | |

인덱스: `financial_facts_concept_uidx` unique (`stock_id`, `period_end`, `period_type`, `concept`, `source`).

초안 개념: `revenue`, `operating_income`, `net_income`, `eps`, `total_assets`, `total_equity`, `bps`.

TODO: DART 계정코드와 EDGAR XBRL 택소노미를 이 개념에 대응시키는 표.

## 지표

### `daily_indicators`

배치가 만든 하루 지표다. 태그 규칙의 입력이다.

저장소: TimescaleDB 하이퍼테이블. 시간 컬럼은 `trade_date`. 배치.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `stock_id` | `uuid` | PK, FK `stocks.id` | |
| `trade_date` | `date` | PK | |
| `per` | `numeric(19,4)` | null | 종가와 `eps` |
| `pbr` | `numeric(19,4)` | null | 종가와 `bps` |
| `ma_20` | `numeric(19,4)` | null | 20일 종가 평균 |
| `ma_60` | `numeric(19,4)` | null | 60일 종가 평균 |
| `return_1d` | `numeric(12,6)` | null | |
| `foreign_net_buy_streak` | `integer` | null | 외국인 순매수 연속 일수 |
| `down_week_streak` | `integer` | null | 주간 하락 연속 횟수 |
| `computed_at` | `timestamptz` | not null | |

TODO: `#기대감 매우높음`에 대응하는 지표가 없다. 규칙을 정하기 전에는 컬럼을 추가하지 않는다. TODO: `down_week_streak`가 종가 기준인지, 수정주가 기준인지, 달력 주인지.

## 태그와 설명

태그 문장은 사실이다. 매수나 매도를 말하지 않는다. 예는 `#외국인 5일 연속 순매수`, `#12주 연속 하락`, `#기대감 매우높음`이다.

설명은 바뀔 때만 남긴다. 입력 해시가 같으면 `tag_explanations`에 행을 넣지 않는다.

### `tag_definitions`

저장소: PostgreSQL.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `code` | `text` | PK | 예: `foreign_net_buy_5d` |
| `label` | `text` | not null | 화면 문구 |
| `rule_version` | `integer` | not null | 규칙이 바뀌면 올린다 |
| `description` | `text` | not null | 어떤 사실인지 |
| `active` | `boolean` | not null | |

TODO: 규칙 목록의 소유. 코드로 둘지, 이 테이블만으로 돌릴지.

### `stock_daily_tags`

그날 붙은 태그다. 홈의 새 태그는 오늘 있고 어제 없는 행이다.

저장소: TimescaleDB 하이퍼테이블. 시간 컬럼은 `trade_date`. 배치.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `stock_id` | `uuid` | PK, FK `stocks.id` | |
| `trade_date` | `date` | PK | |
| `tag_code` | `text` | PK, FK `tag_definitions.code` | |
| `rule_version` | `integer` | not null | 계산에 쓴 `tag_definitions.rule_version` |
| `evidence` | `jsonb` | not null | 규칙 입력. 문장이 아니다 |
| `computed_at` | `timestamptz` | not null | |

인덱스: `stock_daily_tags_date_idx` (`trade_date`, `tag_code`).

규칙을 올려도 과거 행은 다시 쓰지 않는다. 그 행의 `rule_version`이 당시 정의다. 같은 날 다시 계산하면 그 행을 교체한다. 하루 안의 버전 이력은 남기지 않는다.

`evidence`의 키는 태그마다 다르다. 예: `streakDays`, `lastTradeDate`. TODO: 태그별 스키마.

### `tag_explanations`

AI가 쓴, 왜 이 태그가 붙었는지에 대한 문장이다. 같은 `input_hash`면 새 행이 없다.

저장소: PostgreSQL. 배치.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `stock_id` | `uuid` | FK `stocks.id`, not null | |
| `tag_code` | `text` | FK `tag_definitions.code`, not null | |
| `input_hash` | `text` | not null | `evidence`와 `rule_version`의 해시 |
| `explanation` | `text` | not null | |
| `model` | `text` | not null | |
| `valid_from` | `date` | not null | |
| `valid_to` | `date` | null | null이면 현재 설명 |
| `created_at` | `timestamptz` | not null | |

인덱스: `tag_explanations_current_uidx` unique (`stock_id`, `tag_code`) where `valid_to` is null. `tag_explanations_hash_uidx` unique (`stock_id`, `tag_code`, `input_hash`).

해시가 바뀌면 기존 행의 `valid_to`를 닫고 새 행을 넣는다.

## 테마

테마는 겹칠 수 있는 이야기 묶음이다. 예는 AI, 메모리, 조선업, 2차전지다. 자금 흐름 지도는 이 표를 그린다.

초안 기본값: 섹터는 테마가 아니다. 아래 `sectors`가 산업 분류이고, RRG는 섹터만 찍는다.

### `themes`

저장소: PostgreSQL.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `code` | `text` | not null, unique | 예: `ai`, `memory`, `shipbuilding`, `battery` |
| `name` | `text` | not null | AI, 메모리, 조선업, 2차전지 |
| `description` | `text` | null | |
| `status` | `text` | not null | `active`, `archived` |
| `created_at` | `timestamptz` | not null | |

### `theme_memberships`

테마에 속한 종목이다. 과거 지도를 다시 그리려면 기간이 필요하다.

저장소: PostgreSQL. 배치 또는 운영 수정.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `theme_id` | `uuid` | PK, FK `themes.id` | |
| `stock_id` | `uuid` | PK, FK `stocks.id` | |
| `valid_from` | `date` | PK | |
| `valid_to` | `date` | null | |
| `weight` | `numeric(12,6)` | null | 없으면 동일 가중 |
| `source` | `text` | not null | `manual`, `rule` |

인덱스: `theme_memberships_stock_idx` (`stock_id`, `valid_from`).

초안 기본값: 같은 테마와 종목의 기간은 겹치지 못한다. 제약 `theme_memberships_no_overlap`은 EXCLUDE USING gist (`theme_id` WITH `=`, `stock_id` WITH `=`, `daterange(valid_from, valid_to, '[)')` WITH `&&`)다. `btree_gist`가 필요하다. `valid_to`가 null이면 구간 끝이 열린다. 현재 행만 유니크하면 과거 구간이 겹친다. 다른 테마와 겹치는 것은 막지 않는다.

TODO: 구성 종목을 사람이 정할지, 규칙으로 정할지.

### `theme_daily_metrics`

테마의 규모와 자금 흐름이다. RRG는 `sector_daily_metrics`다.

저장소: TimescaleDB 하이퍼테이블. 시간 컬럼은 `trade_date`. 배치.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `theme_id` | `uuid` | PK, FK `themes.id` | |
| `trade_date` | `date` | PK | |
| `universe` | `text` | PK | 초안은 `KR`, `US` |
| `flow_amount` | `numeric(24,4)` | null | 자금 흐름 |
| `total_amount` | `numeric(24,4)` | null | 규모 |
| `member_count` | `integer` | not null | |
| `computed_at` | `timestamptz` | not null | |

TODO: `flow_amount`가 구성 종목 외국인 순매수의 합인지, 거래대금 변화인지.

## 섹터와 RRG

초안 기본값: 섹터는 `themes`와 다른 마스터다. 종목의 현재 섹터는 하나다. 테마 소속은 겹쳐도 된다. RRG 4분면은 섹터만 찍는다. 팀이 둘을 한 표로 합치면 이 절을 지우고 로테이션 API의 점을 `themeId`로 되돌린다.

분면 코드는 `leading`, `weakening`, `lagging`, `improving`이다. 화면 문구는 선도, 약화, 침체, 개선이다.

RRG 좌표의 계산식은 아직 없다. 컬럼만 둔다.

### `sectors`

저장소: PostgreSQL.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `code` | `text` | not null, unique | 예: `semiconductor` |
| `name` | `text` | not null | |
| `description` | `text` | null | |
| `status` | `text` | not null | `active`, `archived` |
| `created_at` | `timestamptz` | not null | |

### `sector_memberships`

종목의 산업 분류다. 한 시점에 섹터는 하나다.

저장소: PostgreSQL. 배치 또는 운영 수정.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `sector_id` | `uuid` | PK, FK `sectors.id` | |
| `stock_id` | `uuid` | PK, FK `stocks.id` | |
| `valid_from` | `date` | PK | |
| `valid_to` | `date` | null | |
| `source` | `text` | not null | `manual`, `classification` |

인덱스: `sector_memberships_stock_idx` (`stock_id`, `valid_from`).

제약: `sector_memberships_no_overlap` EXCLUDE USING gist (`stock_id` WITH `=`, `daterange(valid_from, valid_to, '[)')` WITH `&&`). `btree_gist`가 필요하다. `valid_to`가 null이면 구간 끝이 열린다. 현재 섹터가 둘이거나 과거 구간이 겹치면 넣지 못한다.

### `sector_daily_metrics`

섹터의 RRG 좌표다.

저장소: TimescaleDB 하이퍼테이블. 시간 컬럼은 `trade_date`. 배치.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `sector_id` | `uuid` | PK, FK `sectors.id` | |
| `trade_date` | `date` | PK | |
| `universe` | `text` | PK | 초안은 `KR`, `US` |
| `member_count` | `integer` | not null | 그 유니버스의 소속 수 |
| `rs_ratio` | `numeric(12,6)` | null | RRG 가로 |
| `rs_momentum` | `numeric(12,6)` | null | RRG 세로 |
| `quadrant` | `text` | null | `leading`, `weakening`, `lagging`, `improving` |
| `benchmark_code` | `text` | null | |
| `computed_at` | `timestamptz` | not null | |

TODO: 벤치마크. TODO: RS-Ratio와 RS-Momentum 창 길이. TODO: 산업 분류를 사람이 정할지, 표준 코드를 가져올지.

## 임베딩

태그 설명, 공시 요약, 가설을 찾는 RAG용 벡터다. 채팅 원문을 기본으로 넣지 않는다.

초안 기본값: 표는 대상마다 나눈다. 다형 `owner_type`은 쓰지 않는다. 그래서 각 행은 FK가 있다.

`embedding`은 `vector(1536)`이다. 자리표시다. 모델과 차원이 정해지기 전에는 이 컬럼으로 마이그레이션을 작성하지 않는다. 정해지면 컬럼을 만들고 HNSW를 붙인다.

세 표의 공통 컬럼은 아래다. 대상 FK만 다르다.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| 대상 id | `uuid` | FK, not null | 아래 표 |
| `model` | `text` | not null | |
| `content_hash` | `text` | not null | 본문이 같으면 다시 넣지 않는다 |
| `embedding` | `vector(1536)` | not null | 자리표시. 마이그레이션하지 않는다 |
| `created_at` | `timestamptz` | not null | |

`tag_explanation_embeddings.tag_explanation_id`는 `tag_explanations.id`다. 설명이 새 행으로 바뀌면 임베딩도 새 행이다.

`filing_embeddings.filing_id`는 `filings.id`다. 요약 해시가 바뀌면 같은 행의 벡터를 갱신한다.

`hypothesis_embeddings.hypothesis_id`는 `hypotheses.id`다. 본문 해시가 바뀌면 같은 행의 벡터를 갱신한다.

각 표의 유니크는 대상 id와 `model`이다. 인덱스는 HNSW, `vector_cosine_ops`다. 컬럼을 만들기 전에는 그 인덱스 마이그레이션도 없다.

TODO: 임베딩 모델과 차원.

## 가설

매일 배치가 `hypothesis_evaluations`를 한 행 넣거나, 같은 날짜 행을 upsert한다. 상태 문구는 데이터로 확인한 사실만 말한다.

### `hypotheses`

저장소: PostgreSQL. Hibernate.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `user_id` | `uuid` | FK `users.id`, not null | |
| `stock_id` | `uuid` | FK `stocks.id`, null | |
| `theme_id` | `uuid` | FK `themes.id`, null | |
| `title` | `text` | not null | |
| `statement` | `text` | not null | 사용자가 쓴 가설 |
| `status` | `text` | not null | `active`, `confirmed`, `weakened`, `expired`, `archived` |
| `created_at` | `timestamptz` | not null | |
| `updated_at` | `timestamptz` | not null | |

인덱스: `hypotheses_user_status_idx` (`user_id`, `status`).

TODO: 종목도 테마도 없는 문장 가설을 허용할지. 초안 스키마는 허용한다.

### `hypothesis_evaluations`

저장소: PostgreSQL. 배치. 사용자 수 규모라 하이퍼테이블로 두지 않았다.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `hypothesis_id` | `uuid` | PK, FK `hypotheses.id` | |
| `as_of_date` | `date` | PK | |
| `status` | `text` | not null | 그날의 판정. 값은 가설 `status`와 같다 |
| `summary` | `text` | not null | 사실만 |
| `evidence` | `jsonb` | not null | 지표 id, 날짜, 값 |
| `created_at` | `timestamptz` | not null | |

TODO: `confirmed`와 `weakened`의 판정 규칙. 규칙이 없기 전에는 배치가 `active`와 관측 요약만 쓴다.

## 대화

에이전트 도구는 컴포넌트 스펙만 돌려준다. 스펙은 `chat_messages.components`에 검증된 JSON으로 남긴다. 시세 숫자는 스펙에 넣지 않는다.

주문 확정과 결제 확정은 도구가 아니다. 그 행은 `mock_orders`와 `payments`에, 사용자의 `user_confirmed_at`과 함께 남는다.

### `chat_sessions`

저장소: PostgreSQL. Hibernate.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `user_id` | `uuid` | FK `users.id`, not null | |
| `title` | `text` | null | |
| `created_at` | `timestamptz` | not null | |
| `updated_at` | `timestamptz` | not null | |

인덱스: `chat_sessions_user_idx` (`user_id`, `updated_at` desc).

### `chat_messages`

저장소: PostgreSQL. Hibernate.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `session_id` | `uuid` | FK `chat_sessions.id`, not null | |
| `role` | `text` | not null | `user`, `assistant` |
| `status` | `text` | not null | `pending`, `completed`, `failed`. 사용자는 `completed` |
| `text` | `text` | not null | 폴백 본문. 빈 문자열일 수 있다 |
| `components` | `jsonb` | not null | 검증을 통과한 스펙 배열. 사용자와 pending은 `[]` |
| `context` | `jsonb` | null | 앱이 넘긴 `stockId` 또는 `themeId` |
| `idempotency_key` | `text` | null | 사용자 행만. 재시도가 같은 행을 두 번 만들지 않게 |
| `created_at` | `timestamptz` | not null | |

인덱스: `chat_messages_session_idx` (`session_id`, `created_at`). `chat_messages_idem_uidx` unique (`session_id`, `idempotency_key`) where `idempotency_key` is not null.

초안 기본값: 보내기는 한 요청에서 끝나지 않는다. 사용자 행을 먼저 커밋하고, 어시스턴트 행을 `pending`으로 커밋한 뒤에 모델을 부른다. 끝나면 어시스턴트 행만 `completed` 또는 `failed`로 고친다. 스트리밍은 이 초안 밖이다.

스키마 검증에 실패한 스펙은 저장하지 않는다. 그때도 `text`는 남긴다. 모델이 실패해도 사용자 행은 지우지 않는다.

TODO: 도구 호출 원문을 남길지. 초안은 남기지 않는다. TODO: 보관 기간. TODO: `pending`이 오래 남을 때의 타임아웃.

## 모의투자

실계좌 주문 테이블은 없다. 비밀번호, 생체 정보, 결제 자격 증명을 저장하는 컬럼도 없다.

체결은 사용자가 카드를 누른 요청에서만 생긴다. `user_confirmed_at`이 없는 주문 행은 만들지 않는다.

`userConfirmed: true`는 실수 방지다. 보안 경계가 아니다. 클라이언트는 누구나 true를 보낼 수 있다. 에이전트 도구에서 이 경로를 빼는 표시로만 쓴다.

초안 기본값: 계좌는 사용자당 하나고 통화는 `KRW`다. US 종목 주문은 받는다.

체결가와 평균단가는 종목 통화다. 예수금은 항상 원화다. USD 종목의 원화 금액은 `qty * 가격 * fx_rate`다. `fx_rate`는 `fx_rates`의 `USDKRW`이고, `rate_date`가 그 시장 현지 날짜 이하인 가장 최근 행이다. 그 행이 없으면 422이고 주문 행을 만들지 않는다. 환율을 만들지 않는다.

국내 종목 수량은 소수부가 없는 십진 문자열만 받는다. 어기면 422이고 행을 만들지 않는다. 미국 종목은 소수 수량을 받는다. 잔고 부족과 매도 가능 수량 부족도 422이고 행을 만들지 않는다.

현금의 원장은 `mock_cash_entries`다. `cash_balance`는 그 계좌의 마지막 `balance_after`와 같다. 분개 없이 잔액 컬럼만 고치지 않는다. 계좌 행을 잠그고 분개를 넣은 뒤에 잔액을 맞춘다.

체결의 원장은 `mock_fills`다. 주문당 최대 한 건이다. 부분 체결은 없다.

시장가는 이 요청 안에서 체결하거나 `rejected`다. 체결가를 고르지 못하면 분개가 없다. 지정가 매수는 접수 때 지정가와 그때의 환율로 원화를 `reserve`한다. 체결하면 그 금액을 `release`하고, 체결가와 체결 시점 환율로 `fill`한다. 지정가 매도는 현금을 잠그지 않고 `reserved_qty`를 늘린다. 취소는 `open`만 되고, `reserve`가 있으면 `release`하며 매도 예약 수량을 푼다.

### `mock_accounts`

사용자당 하나다. 온보딩이 끝나면 만든다.

저장소: PostgreSQL. Hibernate.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `user_id` | `uuid` | FK `users.id`, not null, unique | |
| `currency` | `text` | not null | `KRW`. 다른 통화 계좌는 없다 |
| `cash_balance` | `numeric(19,4)` | not null | 원화. 마지막 분개의 `balance_after` |
| `created_at` | `timestamptz` | not null | |
| `updated_at` | `timestamptz` | not null | |

TODO: 시작 예수금.

### `mock_orders`

저장소: PostgreSQL. Hibernate.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `account_id` | `uuid` | FK `mock_accounts.id`, not null | |
| `stock_id` | `uuid` | FK `stocks.id`, not null | |
| `side` | `text` | not null | `buy`, `sell` |
| `qty` | `numeric(19,6)` | not null | 0보다 큼. API는 십진 문자열. 국내 종목은 소수부가 없다 |
| `price_type` | `text` | not null | `market`, `limit` |
| `limit_price` | `numeric(19,4)` | null | 지정가. 사용자가 카드에 입력 |
| `status` | `text` | not null | `filled`, `open`, `rejected`, `cancelled` |
| `fill_price` | `numeric(19,4)` | null | 종목 통화. `mock_fills.price`의 복사 |
| `filled_at` | `timestamptz` | null | |
| `user_confirmed_at` | `timestamptz` | not null | 사용자가 누른 시각 |
| `idempotency_key` | `text` | null | |
| `source` | `text` | not null | `chat`, `stock_detail` |
| `created_at` | `timestamptz` | not null | |

인덱스: `mock_orders_account_idx` (`account_id`, `created_at` desc). `mock_orders_idem_uidx` unique (`account_id`, `idempotency_key`) where `idempotency_key` is not null.

TODO: 모의 체결가의 출처. 직전 확정 종가, 15분 지연 시세, 실시간 서비스 중 하나다. 클라이언트 가격을 체결가로 쓰지 않는다. TODO: 지정가가 가격에 닿는 규칙. TODO: 매도 실현손익을 별도 행으로 남길지. 초안은 포지션 수량만 줄인다.

### `mock_fills`

주문당 하나다. 부분 체결은 없다.

저장소: PostgreSQL. Hibernate.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `order_id` | `uuid` | FK `mock_orders.id`, not null, unique | |
| `account_id` | `uuid` | FK `mock_accounts.id`, not null | |
| `stock_id` | `uuid` | FK `stocks.id`, not null | |
| `qty` | `numeric(19,6)` | not null | |
| `price` | `numeric(19,4)` | not null | 종목 통화 |
| `fx_pair` | `text` | null | USD 종목은 `USDKRW`. KRW 종목은 null |
| `fx_rate` | `numeric(19,6)` | null | 종목 통화 1단위의 원화 |
| `filled_at` | `timestamptz` | not null | |

### `mock_cash_entries`

현금 분개다. 잔액 컬럼의 원장이다.

저장소: PostgreSQL. Hibernate.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `account_id` | `uuid` | FK `mock_accounts.id`, not null | |
| `order_id` | `uuid` | FK `mock_orders.id`, null | 시작 예수금은 null |
| `fill_id` | `uuid` | FK `mock_fills.id`, null | `fill`일 때만 |
| `amount` | `numeric(19,4)` | not null | 원화. 입금은 양수, 출금은 음수 |
| `balance_after` | `numeric(19,4)` | not null | |
| `reason` | `text` | not null | `opening`, `reserve`, `release`, `fill` |
| `created_at` | `timestamptz` | not null | |

인덱스: `mock_cash_entries_account_idx` (`account_id`, `created_at`).

시작 예수금은 `opening` 한 행이다. 금액은 TODO.

분개 조회 API는 이 초안에 없다.

### `mock_positions`

저장소: PostgreSQL. Hibernate.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `account_id` | `uuid` | PK, FK `mock_accounts.id` | |
| `stock_id` | `uuid` | PK, FK `stocks.id` | |
| `qty` | `numeric(19,6)` | not null | 0이면 행을 지운다 |
| `reserved_qty` | `numeric(19,6)` | not null | 미체결 매도가 잡은 수량. 0 이상이고 `qty` 이하 |
| `avg_price` | `numeric(19,4)` | not null | 종목 통화의 매수 가중 평균. 매도 때는 유지 |
| `updated_at` | `timestamptz` | not null | |

## 구독과 결제

청구 금액은 `plans.amount`만 쓴다. 카드 스펙에는 금액이 없다. 카드 번호, CVC, 생체 정보 컬럼은 없다. 그 값은 결제 대행사로만 간다.

`userConfirmed: true`는 실수 방지다. 보안 경계가 아니다. 클라이언트는 누구나 true를 보낼 수 있다.

### `plans`

저장소: PostgreSQL.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | `text` | PK | 예: `pro_monthly` |
| `name` | `text` | not null | |
| `amount` | `numeric(19,4)` | not null | |
| `currency` | `text` | not null | `KRW` |
| `interval` | `text` | not null | `month`, `year` |
| `active` | `boolean` | not null | |

TODO: 상품 목록과 가격.

### `subscriptions`

저장소: PostgreSQL. Hibernate.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `user_id` | `uuid` | FK `users.id`, not null | |
| `plan_id` | `text` | FK `plans.id`, not null | |
| `status` | `text` | not null | `incomplete`, `active`, `past_due`, `canceled` |
| `current_period_start` | `timestamptz` | null | |
| `current_period_end` | `timestamptz` | null | |
| `provider` | `text` | not null | |
| `provider_subscription_id` | `text` | null | |
| `created_at` | `timestamptz` | not null | |
| `updated_at` | `timestamptz` | not null | |

인덱스: `subscriptions_one_open_uidx` unique (`user_id`) where `status` in (`incomplete`, `active`, `past_due`).

TODO: 결제 대행사.

### `payments`

저장소: PostgreSQL. Hibernate.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `user_id` | `uuid` | FK `users.id`, not null | |
| `plan_id` | `text` | FK `plans.id`, not null | |
| `subscription_id` | `uuid` | FK `subscriptions.id`, null | |
| `amount` | `numeric(19,4)` | not null | `plans.amount`를 복사 |
| `currency` | `text` | not null | |
| `status` | `text` | not null | `requires_action`, `succeeded`, `failed`, `canceled` |
| `provider` | `text` | not null | |
| `provider_payment_id` | `text` | null | |
| `user_confirmed_at` | `timestamptz` | not null | 사용자가 누른 시각. 보안 경계가 아니다 |
| `created_at` | `timestamptz` | not null | |
| `updated_at` | `timestamptz` | not null | |

인덱스: `payments_provider_uidx` unique (`provider`, `provider_payment_id`) where `provider_payment_id` is not null. `payments_user_idx` (`user_id`, `created_at` desc).

활성화는 대행사 콜백이 한 뒤에 `succeeded`가 된다. 앱이 성공이라고 말해도 상태만으로 구독을 열지 않는다.

초안 기본값: 콜백은 `POST /v1/billing/webhooks/{provider}`다. 사용자 JWT가 아니다.

서명은 헤더 `X-Webhook-Timestamp`와 `X-Webhook-Signature`다. 서명은 그 대행사 시크릿으로 `timestamp`, 점, raw body를 HMAC-SHA256한 hex다. 서명이 틀리면 401이고 행을 넣지 않는다.

서명이 맞으면 `payment_events`에 넣는다. `(provider, provider_event_id)`가 같으면 새 행을 만들지 않는다. `processed_at`이 있으면 200이다. 없으면 처리를 다시 한다. `succeeded`를 처리한 뒤에만 결제 상태를 바꾸고 구독을 연다.

2xx가 아니면 대행사가 다시 보낸다. 초안은 최소 24시간, 지수 간격이다. 처리 전에 실패하면 500이다.

TODO: 대행사 이름. 이름이 달라도 이 서명 형태로 어댑터에서 맞춘다.

### `payment_events`

대행사 콜백 원장이다.

저장소: PostgreSQL. Hibernate.

| 컬럼 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | `uuid` | PK | |
| `provider` | `text` | not null | |
| `provider_event_id` | `text` | not null | 재전송 판정 |
| `payment_id` | `uuid` | FK `payments.id`, null | 매칭 전 |
| `event_type` | `text` | not null | |
| `payload` | `jsonb` | not null | 서명이 맞은 본문 |
| `processed_at` | `timestamptz` | null | |
| `received_at` | `timestamptz` | not null | |

인덱스: `payment_events_provider_uidx` unique (`provider`, `provider_event_id`).

## 배치가 쓰는 순서

국내 장 마감 후, 그리고 미국 장 확정 후에 각각 돈다. 그 시장의 `market_holidays`에 있는 날과 토·일은 건너뛴다.

1. `stocks`, `instrument_codes` upsert.
2. `daily_candles`, `investor_flows`, `fx_rates`, `filings`, `financial_facts` 적재.
3. `daily_indicators`, `stock_daily_tags`, `theme_daily_metrics`, `sector_daily_metrics`, `hypothesis_evaluations` 계산. 태그는 당시 `rule_version`을 행에 남긴다.
4. 해시가 바뀐 태그 설명, 공시 요약, 가설만 생성하고 타입별 임베딩 표를 갱신한다. `vector(1536)` 마이그레이션은 모델이 정해진 뒤에 한다.

TODO: 크론과 휴장일 데이터 출처. TODO: 미국 배치 시각.

## 실시간 경계

KIS WebSocket은 WebFlux 서비스가 받는다. 그 틱은 이 ERD에 없다. 메인 API의 일봉과 지표는 배치가 확정한 값만 돌려준다.

TODO: 장중 현재가를 Redis에 둘지. 두더라도 이 테이블의 원장은 아니다. TODO: 실시간 시세 API 문서.
