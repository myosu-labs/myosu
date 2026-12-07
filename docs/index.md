# 문서

초안이다. 구현 순서는 README 로드맵을 따른다. 지도와 태그가 먼저고, 자연어 스크리너가 다음이고, 가설 검증이 그다음이다.

앱은 React Native, Expo, Expo Router, TypeScript다. 메인 API는 Kotlin, Spring Boot, Spring MVC, Hibernate다. 확정 시계열은 Spring Batch, JDBC batch, jOOQ가 넣는다. 실시간 시세는 별도 WebFlux 서비스라 이 초안에 없다.

1차 구현이 이 초안을 어떻게 따랐는지는 [구현 결정](decisions/mvp1-implementation.md)에 있다. ADR 번호와는 별도다.

| 문서 | 내용 |
| --- | --- |
| [1차 구현 결정](decisions/mvp1-implementation.md) | 범위, 스택, 코드로 고정한 기본값 |
| [ERD](erd.md) | 테이블, 컬럼, 키, 인덱스, 저장소 |
| [OpenAPI](../packages/schemas/openapi.yaml) | 홈, 종목, 테마, 섹터, 대화, 가설, 모의 주문, 구독 |
| [PriceChart](../packages/schemas/components/PriceChart.schema.json) | 차트 스펙. 버전 1 |
| [TagList](../packages/schemas/components/TagList.schema.json) | 태그 스펙. 버전 1 |
| [ThemeMap](../packages/schemas/components/ThemeMap.schema.json) | 테마 지도 스펙. 버전 1 |
| [RotationQuadrant](../packages/schemas/components/RotationQuadrant.schema.json) | RRG 분면 스펙. 버전 1 |
| [FilingCard](../packages/schemas/components/FilingCard.schema.json) | 공시 카드 스펙. 버전 1 |
| [HypothesisCard](../packages/schemas/components/HypothesisCard.schema.json) | 가설 카드 스펙. 버전 1 |
| [OrderTicket](../packages/schemas/components/OrderTicket.schema.json) | 모의 주문서 스펙. 버전 1. 주문은 만들지 않는다 |
| [ConfirmPayment](../packages/schemas/components/ConfirmPayment.schema.json) | 결제 확인 스펙. 버전 1. 결제는 만들지 않는다 |
| [요구사항](architecture/requirements.md) | 사용자, 문제, 제약, FR-1~12 |
| [2차 요구사항](architecture/mvp2-requirements.md) | 자연어 스크리너, FR-13~18 |
| [품질 속성](architecture/quality-attributes.md) | QA-1~4 시나리오와 우선순위 |
| [2차 품질 속성](architecture/mvp2-quality-attributes.md) | 우선순위 유지, QA-5~8 |
| [검증](architecture/verification.md) | 시나리오 대조, 빈틈, 다음 ADR 후보 |
| [2차 검증](architecture/mvp2-verification.md) | 시나리오 확인, 열린 질문 |
| [ADR](adr/README.md) | ADR-001~010 |

채팅 응답의 `components`는 위 스키마의 `oneOf`다. 서버가 검증한다. 앱은 모르는 `type`이나 `version`이면 본문만 보여 준다. 앱과 서버는 `packages/schemas`의 같은 파일을 쓴다.

스키마 검증은 [`.github/workflows/schemas.yml`](../.github/workflows/schemas.yml)이 돌린다.

## 범위

초안 기본값: 로드맵 1단계, 지도와 태그만 먼저 구현해도 된다. 그 단계의 읽기는 홈, 종목, 테마 지도, 섹터 로테이션, 태그, 공시, 수급, 지표다. 가입과 세션은 그 앞에 필요하다.

대화, 가설, 모의투자, 구독은 다음 단계의 계약이다. 1단계가 끝날 때까지 구현하지 않아도 된다.

이 초안에 없는 것:

- 재무제표 조회. `financial_facts`는 배치 전용이다.
- 자연어 검색 API. 초안 기본값: 대화로만 둔다. 별도 경로는 로드맵 2단계에서 다시 본다.
- 관심 목록의 생성, 이름 변경, 정렬. 항목 추가와 삭제만 있다.
- 가설 수정과 보관. `archived`는 상태 값이고, 사용자가 바꾸는 API는 없다.
- 현금 분개 조회.

가설 목록과 홈의 새 태그에는 커서가 있다.

## 초안 기본값

팀이 뒤집기 전까지 이 초안이 따르는 결정이다. 본문에도 같은 말이 있다.

- 채팅 스펙의 종목 식별자는 `stockId`다. 티커 조회의 `market`은 필수다.
- 주문 수량은 양의 십진 문자열이다. 국내 종목은 소수부가 없다.
- 차트 오버레이는 `MA20`, `MA60`만이다.
- 섹터는 `themes`와 다른 마스터다. RRG는 섹터만 찍는다.
- 액세스 클레임은 `sub`, `sid`, `jti`, `iat`, `exp`다. 로그아웃은 `sid`다. 리프레시 회전은 의무다.
- 모의 계좌는 `KRW` 하나다. US 주문은 체결 때 `USDKRW`로 환산한다. 고시가 없으면 422다.
- 부분 체결은 없다. 현금 원장은 `mock_cash_entries`다.
- 채팅 보내기는 202와 폴링이다. 스트리밍은 이 초안 밖이다. 사용자 메시지를 먼저 커밋한다.
- `userConfirmed: true`는 실수 방지다. 보안 경계가 아니다. `ConfirmPayment`에 금액은 없다.
- 결제 콜백은 `POST /v1/billing/webhooks/{provider}`다. 서명은 `timestamp`, 점, raw body의 HMAC-SHA256이다. 2xx가 아니면 다시 보낸다.
- 같은 테마와 종목의 기간은 EXCLUDE로 겹치지 못한다.
- 임베딩은 타입별 테이블이다. `vector(1536)`은 마이그레이션하지 않는다.
- 다른 사용자의 세션, 가설, 관심 목록, 주문, 메시지는 404다. 403은 정지된 계정이다.
- 로드맵 1단계만 구현해도 된다.

## TODO

팀이 정해야 하는 항목이다. 본문의 `TODO`와 같다. 이미 고른 기본값은 위 절이다.

1. 로그인 수단. 초안은 이메일과 비밀번호, JWT 액세스, 서버 저장 리프레시다. 소셜 로그인, 토큰 수명, 재설정 메일 발송은 비어 있다. 초안 기본값: 클레임은 `sub`, `sid`, `jti`, `iat`, `exp`다. 로그아웃은 `sid`로 그 리프레시 행만 폐기한다. 리프레시 회전은 의무다. 재설정에 성공하면 그 사용자의 리프레시를 모두 폐기한다.
2. 투자 성향의 보기.
3. 관심 목록을 여러 개 둘지.
4. 금, 비트코인, 채권 시계열의 출처. KIS로 안 되면 홈 카드에서 뺀다.
5. 수정주가와 원주가. 차트가 어느 쪽을 쓰는지.
6. KIS 종목코드, DART `corp_code`, EDGAR CIK 매핑을 누가 운영하는지. 미국 종목코드 필드 이름.
7. 같은 티커의 한·미 충돌. 초안 기본값: 채팅 스펙은 `stockId`만 쓴다. 티커 조회 경로의 `market`은 필수다.
8. 분봉 API. 메인 API는 `1d`와 `1w`만 준다.
9. 환율을 매매기준율만 둘지. 초안 기본값: 모의 계좌는 `KRW` 하나다. US 주문은 받는다. 체결 때 `USDKRW`의 최신 고시로 원화를 계산한다. 고시가 없으면 422이고 주문 행을 만들지 않는다.
10. DART 계정코드와 EDGAR XBRL을 `financial_facts.concept`에 대응시키는 표.
11. 태그 규칙의 소유와 `#기대감 매우높음`의 판정. 규칙이 없으면 지표 컬럼을 추가하지 않는다. 그날의 태그는 계산에 쓴 `rule_version`을 행에 남긴다. 규칙을 올려도 과거 행은 다시 쓰지 않는다.
12. `down_week_streak`의 주가 기준과 주간 경계.
13. 테마 구성 종목을 사람이 정할지, 규칙으로 정할지. 섹터 산업 분류를 사람이 정할지, 표준 코드를 가져올지. 초안 기본값: 섹터는 `themes`와 다른 마스터이고, RRG는 섹터만 찍는다. 같은 테마와 종목의 기간은 EXCLUDE로 겹치지 못한다. 다른 테마와 겹치는 것은 허용한다.
14. RRG 벤치마크, 창 길이, `flow_amount`의 정의.
15. 임베딩 모델과 차원. `vector(1536)`은 자리표시자다. 초안 기본값: 타입별 테이블이다. 모델이 정해지기 전에는 이 컬럼으로 마이그레이션하지 않는다.
16. 종목에 묶이지 않은 문장 가설을 허용할지. 스키마는 허용한다. `confirmed`와 `weakened`의 판정 규칙.
17. 모의 시작 예수금, 체결가 출처, 지정가가 가격에 닿는 규칙, 실현손익 행. 초안 기본값: 부분 체결은 없다. 현금 원장은 `mock_cash_entries`다. 지정가 매수는 접수 때 예수금을 잠그고 체결 때 다시 계산한다. 취소 API와 주문 목록 GET이 있다. 분개 조회 API는 없다.
18. `OrderTicket.qty`를 에이전트가 채울 수 있게 둘지. 타입은 확정 요청과 같이 양의 십진 문자열이다. 지정가 가격은 스펙에 없다. 초안 기본값: 차트 오버레이는 `MA20`, `MA60`만. `daily_indicators`의 `ma_20`, `ma_60`과 같다.
19. 초안 기본값: `ConfirmPayment.amount`는 뺐다. 청구는 `plans.amount`만 한다. `userConfirmed: true`는 실수 방지다. 보안 경계가 아니다.
20. 결제 대행사 이름. 초안 기본값: 콜백은 `POST /v1/billing/webhooks/{provider}`다. 서명은 `timestamp`, 점, raw body의 HMAC-SHA256이다. 2xx가 아니면 최소 24시간, 지수 간격으로 다시 보낸다.
21. 배치 크론과 휴장일 데이터 출처. 국내 장과 미국 장을 나눈다. 표는 `market_holidays`다.
22. 장중 현재가를 Redis에 둘지. 두더라도 일봉 원장은 아니다.
23. 채팅 도구 호출 원문과 보관 기간. `pending` 타임아웃. 초안 기본값: 보내기는 202와 폴링이다. 스트리밍은 이 초안 밖이다. 사용자 메시지를 먼저 커밋한다.
