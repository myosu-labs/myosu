# 묘수 (myosu)

주식 초보를 위한, 돈의 흐름을 한눈에 보여주는 증권 앱. 남들이 못 본 좋은 수.

## 핵심 아이디어

묘수는 종목 목록 대신, 돈이 어디로 이동하는지를 보여 준다.

- **큰 그림 지도.** 주식, 금, 비트코인, 채권 같은 자산군 사이의 자금 흐름을 한 장으로 본다.
- **테마 흐름.** AI, 메모리, 조선업, 2차전지처럼 테마마다 규모, 자금 흐름, 추세를 보여 준다. 섹터 로테이션은 RRG 4분면 지도다. 분면은 선도, 약화, 침체, 개선이다.
- **종목 태그.** 규칙이 사실 태그를 붙인다. 예는 `#외국인 5일 연속 순매수`, `#12주 연속 하락`, `#기대감 매우높음`이다. AI는 그 태그가 왜 붙었는지를 설명한다. 문장은 매수나 매도를 권하지 않고, 확인된 사실만 말한다.
- **자연어 종목 검색.** 스크리너 조건을 말로 넣는다. 예는 "외국인이 5일 연속 사는 반도체 종목"이다.
- **투자 가설 검증.** 사용자가 가설을 기록하면, 이후 데이터로 그 가설을 따라간다. 설명과 검색은 RAG를 쓴다.

## 로드맵

이 순서로 만든다.

1. 지도와 태그
2. 자연어 스크리너
3. 가설 검증

## 데이터 출처

| 데이터 | 출처 | 시점 |
| --- | --- | --- |
| 국내 시세, 일봉 | 한국투자증권 KIS Open API | 실시간 |
| 미국 시세, 일봉 | KIS Open API | 무료 시세는 15분 지연 |
| 투자자별 매매동향 | KIS `inquire-investor` | 장 마감 후 |
| PER, PBR을 포함한 재무비율 | 국내 DART, 미국 SEC EDGAR | 공시 수치와 시세로 계산 |
| 원/달러 환율 | 한국수출입은행 환율 API | |

## 기술 스택

백엔드는 Kotlin과 Spring Boot다.

- 메인 API는 Spring MVC와 Hibernate로 도메인 데이터를 다룬다.
- 장 마감 후 확정된 시계열은 Spring Batch가 넣는다. 적재는 JDBC batch와 jOOQ를 쓴다.
- 실시간 시세는 별도 서비스다. Spring WebFlux와 Netty로 띄운다.
- 데이터베이스는 PostgreSQL과 TimescaleDB다. AI 태그 설명과 가설 RAG는 pgvector에 둔다.
- 지금 기능에는 Kafka가 필요 없다. 실시간 가격 알림이나 장중 태그 갱신 때문에 같은 시세 스트림을 여러 소비자가 읽게 되면 Kafka 도입을 검토한다. 그 전에는 Redis Streams 같은 가벼운 방식을 쓴다.
- 계산이 병목이 되면 그 부분에 Rust를 넣는다.

## 구조

```mermaid
flowchart LR
  kisWs["KIS WebSocket 실시간"] --> quote["실시간 시세 서비스 WebFlux, Netty"]
  quote --> app["앱"]

  sources["KIS, DART, EDGAR, 수출입은행"] --> batch["Spring Batch 장 마감 후"]
  batch --> db["PostgreSQL, TimescaleDB"]
  db --> api["메인 API MVC, Hibernate"]
  api --> app

  ai["AI 태그 설명"] --> vec["pgvector"]
  db --- vec
```

pgvector는 PostgreSQL 확장이다. AI 태그 설명은 여기에 저장한다.

## 대화형 UI (Generative UI / SDUI)

앱 안 AI 에이전트는 글과 컴포넌트로 답한다. 에이전트는 JSON 컴포넌트 스펙을 돌려주고, 앱은 미리 만들어 둔 네이티브 컴포넌트로 그 스펙을 그린다. 스펙을 만드는 쪽이 생성형 UI이고, 채팅 안에서 그 스펙을 그리는 방식이 SDUI다.

### 컴포넌트

채팅이 그릴 수 있는 컴포넌트는 다음이다.

| 이름 | 용도 | 주요 props |
| --- | --- | --- |
| `PriceChart` | 캔들 또는 라인 차트 | `stockId`, `range`, `interval`, `overlays`. 겹침은 MA20, MA60 |
| `TagList` | 규칙 기반 종목 태그와 AI 설명 | `stockId` |
| `ThemeMap` | 테마 자금 흐름 지도 | `market`, `period` |
| `RotationQuadrant` | RRG 섹터 로테이션 4분면 | `universe`, `period` |
| `FilingCard` | DART 또는 EDGAR 공시 요약 | `filingId` |
| `HypothesisCard` | 사용자의 가설과 현재 상태 | `hypothesisId` |
| `OrderTicket` | 값이 채워진 모의 매매 주문 | `stockId`, `side`, `qty`, `priceType` |
| `ConfirmPayment` | 구독 또는 결제 확인 | `planId` |

### 스펙 예

```json
{
  "type": "PriceChart",
  "version": 1,
  "props": {
    "stockId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "range": "3M",
    "overlays": ["MA20", "MA60"]
  }
}
```

### 원칙

- LLM은 숫자를 만들지 않는다. 스펙에는 식별자와 선택지만 둔다. 실제 값은 앱이나 백엔드가 DB 또는 API에서 가져온다.
- 백엔드는 컴포넌트마다 JSON Schema로 스펙을 검증한다. 스키마에는 버전이 있다. 앱은 모르는 타입이나 버전을 받으면 일반 텍스트로 보여 준다.
- 주문과 결제는 에이전트가 실행하지 않는다. 에이전트는 `OrderTicket` 또는 `ConfirmPayment`에 값만 채운다. 실행은 사용자가 그 카드를 직접 눌렀을 때만 일어난다. 비밀번호, 생체 인증 정보, 결제 자격 증명은 카드에서 결제사 또는 KIS API로 바로 간다. 이 값은 LLM을 지나지 않는다. 프롬프트 인젝션과 할루시네이션이 실행에 닿지 않게 하려는 것이다.
- 처음 범위는 모의 매매와 구독 결제다. 실제 증권 주문은 증권사 연동과 규제 요건을 검토한 뒤에 넣는다.

### 흐름

Spring Boot가 에이전트 도구 정의와 컴포넌트 스키마를 가진다. 에이전트는 그 도구를 호출한다. 도구는 컴포넌트 스펙을 돌려준다. 앱은 컴포넌트 타입마다 렌더러를 하나씩 가진다.

```mermaid
sequenceDiagram
  actor User as 사용자
  participant App as 앱
  participant API as "agent API Spring Boot"
  participant LLM as LLM
  participant Data as "DB 또는 API"
  participant Exec as "실행 API"

  User->>App: 질문
  App->>API: 요청
  API->>LLM: 도구 호출
  LLM-->>API: 컴포넌트 스펙
  API->>API: JSON Schema 검증
  API-->>App: 검증된 스펙
  App->>Data: 렌더러가 데이터 조회
  Data-->>App: 실제 값
  App-->>User: 카드
  User->>App: 카드에서 실행 확인
  App->>Exec: 실행
```

렌더러는 스펙의 식별자로 데이터를 조회한다. 사용자가 카드를 확인하면 앱이 실행 API를 호출한다.

## 사용자 흐름

탭은 네 개다. 홈, 탐색(테마 지도), 묘수(대화), 내 가설.

```mermaid
flowchart TD
    A[온보딩<br/>투자 성향·관심 테마 선택] --> B[홈<br/>오늘의 시장 요약·관심종목 카드·새 태그]

    B --> C[종목 상세<br/>차트·태그·수급·공시]
    B --> D[탐색<br/>테마 지도·섹터 로테이션]
    B --> E[묘수 대화<br/>자연어 질문]
    B --> F[내 가설<br/>가설 목록·상태]

    D --> D1[테마 상세<br/>자금 흐름·소속 종목] --> C

    C -->|"이 종목 왜 올랐어?"| E
    E -->|PriceChart·TagList 카드| E
    E -->|종목 카드 탭| C
    E -->|"가설로 저장"| F
    E -->|OrderTicket 카드| G[주문 확인<br/>사용자가 직접 탭]
    C -->|주문 버튼| G
    G --> H[모의투자 체결 결과] --> B

    F --> F1[가설 상세<br/>매일 배치로 검증 상태 갱신] --> C
```

핵심 흐름은 세 가지다.

- **궁금증 흐름.** 홈 → 종목 상세 → 묘수에게 질문 → 차트·태그 카드로 답변
- **탐색 흐름.** 탐색 → 테마 상세 → 종목 상세
- **실행 흐름.** 대화 중 주문서 카드 → 사용자가 직접 확인 → 모의투자 체결

## 디자인

디자인 방향은 미정이며, 세부 시각 스타일은 추후 결정한다. 레퍼런스는 토스증권(겉: 깔끔한 타이포, 카드형 홈, 여백, 한 화면 한 행동)과 한국투자증권(안: 차트 설정, 투자자별 매매동향, 재무제표, 주문 화면의 정보 밀도)이다. 방향은 겉은 토스처럼 쉽게, 안쪽은 한투 수준의 깊은 데이터다. 가격 색은 국내 관례를 따른다. 상승은 붉은 계열이고, 하락은 푸른 계열이다. 시각 산출물 색인은 [`docs/design/README.md`](docs/design/README.md)에 있고, 앱이 읽는 디자인 토큰은 [`design/tokens/`](design/tokens/)에 있다.

## 로컬 실행

정확한 순서, Windows 명령, Android 에뮬레이터 주소, 데모 로그인은 [docs/local-setup.md](docs/local-setup.md)에 있다. 범위와 아직 정하지 않은 값은 [docs/decisions/mvp1-implementation.md](docs/decisions/mvp1-implementation.md)에 있다.

Postgres는 `localhost:5432`, API는 `http://localhost:8080`, Expo 웹은 `http://localhost:8081`이다.

Windows (Docker Desktop, PowerShell):

```powershell
copy .env.example .env
.\scripts\dev.ps1
```

다른 터미널:

```powershell
cd apps\mobile
copy .env.example .env
npm install
npx expo start
```

macOS/Linux:

```bash
cp .env.example .env
./scripts/dev.sh
```

```bash
cd apps/mobile
cp .env.example .env
npm install
npx expo start
```

웹은 `w`, Android 에뮬레이터는 `apps/mobile/.env`를 `http://10.0.2.2:8080`으로 바꾼 뒤 `a`다. 빈 DB의 데모 계정은 `demo@myosu.local` / `password12`다.

테스트와 린트:

```bash
./gradlew :server:test :server:ktlintCheck
npx --yes @redocly/cli@1.34.5 lint packages/schemas/openapi.yaml
npm install --no-save --no-package-lock ajv@8.17.1 ajv-formats@3.0.1
node scripts/check-schemas.mjs
```

`apps/mobile`에서는 `npm run lint`로 TypeScript를 확인한다.

## 상태

1차 MVP 구현 중. 대화, 가설, 모의 주문, 구독, 실시간 시세, 배치는 아직 없다.
