# 개발 환경 온보딩

묘수 개발을 시작하기 위한 모든 절차를 순서대로 적은 문서다. 위에서부터 따라 하면 된다.

- 개발 방향과 결정 이유는 [dev-direction.md](dev-direction.md)에 있다.
- 메뉴 위치나 호출 한도처럼 외부 서비스가 바꿀 수 있는 내용은 각 서비스의 공식 안내가 우선이다. 다르면 이 문서를 고쳐 주자.

## 0. 지금 레포 상태

| 항목 | 상태 |
| --- | --- |
| `docker-compose.yml` (DB, Redis) | 있음 |
| `.env.example` | 있음 |
| 백엔드 (Spring Boot) 프로젝트 | **아직 없음.** 6장은 프로젝트가 생기면 따를 절차다 |
| 앱 (Expo) 프로젝트 | **아직 없음.** 7장은 프로젝트가 생기면 따를 절차다 |
| GitHub Actions | 아직 없음 |

## 1. 전체 순서 한눈에

- [ ] 2장. 프로그램 설치 (Git, Docker, JDK, IntelliJ, Node)
- [ ] 3장. 계정과 키 발급 (KIS, DART, 수출입은행, SEC는 키 없음)
- [ ] 4장. 레포 클론, `.env` 만들기
- [ ] 5장. `docker compose up -d`로 DB, Redis 실행
- [ ] 8장. 키가 실제로 동작하는지 확인
- [ ] 6장, 7장. 백엔드와 앱 실행 (프로젝트가 생긴 뒤)

키 발급에는 시간이 걸린다. 특히 KIS는 증권 계좌가 있어야 해서 **3장부터 먼저 시작해 두는 게 좋다.**

## 2. 설치할 프로그램

| 프로그램 | 버전 | 용도 | 받는 곳 |
| --- | --- | --- | --- |
| Git | 최신 | 코드 관리 | https://git-scm.com |
| Docker Desktop | 최신 | DB, Redis 실행 | https://www.docker.com/products/docker-desktop |
| JDK | 21 (Temurin 권장) | Spring Boot 실행 | https://adoptium.net |
| IntelliJ IDEA | Community 이상 | 백엔드 개발 | https://www.jetbrains.com/idea |
| Node.js | LTS | Expo 앱 | https://nodejs.org |
| Expo Go (폰 앱) | 최신 | 실제 폰에서 앱 테스트 | 앱스토어, 플레이스토어 |
| Android Studio | 선택 | 안드로이드 에뮬레이터 | https://developer.android.com/studio |

**Windows 참고**
- Docker Desktop은 WSL 2를 쓴다. 설치 중에 WSL 2 설치를 안내하면 따른다.
- PowerShell에서 `curl`은 다른 명령의 별칭이라, 이 문서의 curl 예시는 `curl.exe`로 실행한다.

**설치 확인**

```bash
git --version
docker --version
docker compose version
java -version      # 21.x 가 나와야 한다
node -v
```

## 3. 계정과 키 발급

모든 키는 **본인 명의로 직접 발급**한다. 다른 사람 키를 빌려 쓰거나 공유하지 않는다.

### 키 요약

| 서비스 | 필요한 것 | 발급 시간 | 비용 | `.env` 변수 |
| --- | --- | --- | --- | --- |
| GitHub | 조직(myosu-labs) 초대 수락 | 즉시 | 무료 | - |
| KIS Open API | 한국투자증권 계좌, 모의투자 신청, 앱키 | 계좌가 없으면 하루 이상 | 무료 | `KIS_APP_KEY`, `KIS_APP_SECRET`, `KIS_ACCOUNT_NO` |
| DART Open API | 이메일 | 즉시~당일 | 무료 | `DART_API_KEY` |
| SEC EDGAR | 키 없음. User-Agent만 정함 | 즉시 | 무료 | `SEC_USER_AGENT` |
| 한국수출입은행 환율 | 인증키 신청 | 즉시~당일 | 무료 | `KOREAEXIM_API_KEY` |
| LLM | 제공자 미정 | - | - | `LLM_PROVIDER`, `LLM_API_KEY` |
| Expo | 계정 (선택) | 즉시 | 무료 | - |

### 3.1 GitHub

1. 메일로 온 `myosu-labs` 조직 초대를 수락한다.
2. 레포 https://github.com/myosu-labs/myosu 가 보이는지 확인한다.
3. 계정에 2단계 인증(2FA)을 켜 둔다.

### 3.2 한국투자증권 KIS Open API

국내·미국 시세, 일봉, 투자자별 매매동향을 가져온다. **개발은 모의투자 키로 한다.**

**① 한국투자증권 계좌 만들기 (없을 때만)**
- 한국투자 앱에서 비대면으로 계좌를 연다. 신분증과 본인 명의 은행 계좌가 필요하다.

**② 모의투자 신청**
- 한국투자증권 홈페이지나 앱의 모의투자 메뉴에서 **주식 모의투자**를 신청한다.
- 신청하면 모의투자 계좌번호가 나온다. 이 번호를 적어 둔다.

**③ KIS Developers에서 앱키 발급**
1. KIS Developers 포털에 접속한다: https://apiportal.koreainvestment.com
2. 한국투자증권 계정으로 로그인하고 **API 서비스 신청**으로 들어간다.
3. 계좌 목록에서 **모의투자 계좌**를 골라 신청한다.
4. **APP Key**와 **APP Secret**이 나온다.
   - **APP Secret은 바로 복사해서 `.env`에 넣는다.** 다시 보여주지 않을 수 있고, 잃어버리면 재발급해야 한다.

메뉴 이름과 위치는 바뀔 수 있다. 막히면 포털의 "기존계좌 API 신청" 안내를 본다.

**④ `.env`에 넣기**

```dotenv
KIS_ENV=paper                 # 모의투자
KIS_APP_KEY=발급받은 APP Key
KIS_APP_SECRET=발급받은 APP Secret
KIS_ACCOUNT_NO=12345678       # 모의투자 계좌번호 앞 8자리
KIS_ACCOUNT_PRODUCT_CODE=01   # 계좌번호 뒤 2자리
```

**모의투자와 실전은 완전히 별개다**

| | 모의투자 | 실전 |
| --- | --- | --- |
| REST 주소 | `https://openapivts.koreainvestment.com:29443` | `https://openapi.koreainvestment.com:9443` |
| WebSocket 주소 | `ws://ops.koreainvestment.com:31000` | `ws://ops.koreainvestment.com:21000` |
| 키 | 모의투자 계좌로 받은 키 | 실전 계좌로 받은 키 |

- 키를 섞어 쓰면 인증이 실패한다.
- 일부 API는 모의투자에서 지원하지 않는다. API 문서의 지원 여부 표시를 확인한다.
- 모의투자는 초당 호출 한도가 실전보다 훨씬 낮다. 정확한 값은 포털 공지를 따른다.

**토큰 주의사항**
- 접근 토큰은 약 24시간 유효하다.
- 토큰 발급 자체에 빈도 제한이 있다(모의투자는 1분에 1번 정도로 알려져 있다). **요청할 때마다 토큰을 새로 받으면 안 된다.**
- 그래서 백엔드는 토큰을 캐싱하고, 만료가 다가오면 재발급한다.
- 실시간 WebSocket은 별도의 접속키(approval key)가 필요하고, 세션 하나에 구독할 수 있는 종목 수에 제한이 있다.

**절대 하지 말 것**
- 실전 계좌 키로 주문 API를 호출하지 않는다.
- 앱키를 코드, 이슈, PR, 채팅, 스크린샷에 노출하지 않는다. 노출되면 즉시 포털에서 재발급한다.

### 3.3 DART Open API (금융감독원 전자공시)

국내 기업 공시와 재무제표를 가져온다.

1. https://opendart.fss.or.kr 에 접속한다.
2. **인증키 신청/관리 → 인증키 신청**에서 이메일로 신청한다.
3. 메일 인증을 마치면 40자리 인증키가 나온다.
4. `.env`에 넣는다.

```dotenv
DART_API_KEY=발급받은 40자리 키
```

- 키 하나당 하루 호출 한도가 있다(약 2만 회로 알려져 있다). 사용량은 OpenDART의 이용현황 메뉴에서 본다.
- 한도를 넘으면 응답 상태 코드가 `020`으로 온다.

### 3.4 SEC EDGAR (미국 공시)

미국 기업 공시와 재무 데이터를 가져온다. **키는 없다.** 대신 모든 요청에 연락처가 든 User-Agent를 붙여야 한다.

```dotenv
SEC_USER_AGENT=myosu-dev 본인이메일@example.com
```

- 형식은 "이름 또는 앱 이름 + 연락 이메일"이다.
- 초당 10회를 넘기면 429 응답을 받고 IP가 일시 차단될 수 있다.
- User-Agent가 없으면 요청이 거절된다.

### 3.5 한국수출입은행 환율 API

원/달러 등 환율을 가져온다.

1. 한국수출입은행 홈페이지의 Open API 메뉴에서 **현재환율 API** 인증키를 신청한다. 공공데이터포털(https://www.data.go.kr/data/3068846/openapi.do)에도 같은 API 안내가 있다.
2. 발급된 인증키를 `.env`에 넣는다.

```dotenv
KOREAEXIM_API_KEY=발급받은 인증키
```

- 요청 주소는 `https://oapi.koreaexim.go.kr/site/program/financial/exchangeJSON` 이다. 예전 주소(`www.koreaexim.go.kr/...`)는 쓰지 않는다.
- 하루 호출 한도가 있다(1,000회 정도로 알려져 있다).
- 영업일 오전 11시쯤 이전이나 주말·공휴일에는 빈 배열(`[]`)이 온다. 오류가 아니다.

### 3.6 LLM / 임베딩

아직 제공자를 정하지 않았다. 정해지면 이 절에 발급 방법을 추가한다. 그 전에는 `.env`의 `LLM_*` 값을 비워 둔다.

### 3.7 Expo (선택)

- 로컬에서 Expo Go로 테스트할 때는 계정이 없어도 된다.
- 나중에 EAS Build로 앱을 빌드할 때 https://expo.dev 계정이 필요하다. 그때 조직에 초대한다.

## 4. 레포 받기와 `.env` 만들기

```bash
git clone https://github.com/myosu-labs/myosu.git
cd myosu
cp .env.example .env
```

- Windows PowerShell에서는 `cp` 대신 `Copy-Item .env.example .env`를 써도 된다.
- `.env`를 열어 3장에서 받은 키를 채운다.
- `.env`는 `.gitignore`에 들어 있어서 커밋되지 않는다. `git status`에 `.env`가 보이면 커밋하지 말고 팀에 알린다.

## 5. 로컬 인프라 실행 (docker compose)

레포 루트의 `docker-compose.yml`이 띄우는 것:

| 서비스 | 이미지 | 포트 | 메모리 상한 | 용도 |
| --- | --- | --- | --- | --- |
| `db` | `timescale/timescaledb-ha:pg17` | 5432 | 1GB | PostgreSQL + TimescaleDB + pgvector |
| `redis` | `redis:7-alpine` | 6379 | 256MB | 캐시, Redis Streams |

### 실행

```bash
docker compose up -d
docker compose ps        # 두 서비스가 healthy 가 되면 준비 완료
```

처음 실행할 때는 이미지를 내려받느라 몇 분 걸린다.

### 접속 확인

```bash
# DB 접속 (컨테이너 안의 psql 사용)
docker compose exec db psql -U myosu -d myosu

# psql 안에서 확장 설치 확인
\dx
# timescaledb, vector 가 보이면 정상. 나가기는 \q

# Redis 확인
docker compose exec redis redis-cli ping   # PONG
```

IntelliJ의 Database 탭이나 DBeaver로 붙을 때:

| 항목 | 값 |
| --- | --- |
| Host | `localhost` |
| Port | `5432` |
| Database | `myosu` |
| User / Password | `myosu` / `myosu` (`.env` 값) |

### 중지와 초기화

```bash
docker compose stop        # 잠깐 멈춤 (데이터 유지)
docker compose start       # 다시 시작
docker compose down        # 컨테이너 삭제 (데이터는 볼륨에 남음)
docker compose down -v     # 데이터까지 전부 삭제. DB를 처음부터 다시 만들 때만
```

- `docker/postgres/init/01-extensions.sql`은 **DB 볼륨이 처음 만들어질 때 한 번만** 실행된다. 이 파일을 고친 뒤 반영하려면 `down -v` 후 다시 `up -d` 한다.
- 개발을 안 할 때는 `docker compose stop`으로 꺼 두면 메모리를 쓰지 않는다.

### 포트가 이미 쓰이고 있을 때

PC에 PostgreSQL이나 Redis가 이미 설치돼 있으면 포트가 겹친다. `.env`에서 포트를 바꾼다.

```dotenv
POSTGRES_PORT=15432
REDIS_PORT=16379
DB_URL=jdbc:postgresql://localhost:15432/myosu
```

## 6. 백엔드 실행 (프로젝트가 생긴 뒤)

> 백엔드 프로젝트는 아직 레포에 없다. 아래는 프로젝트가 생기면 따를 절차다.

### 구조 (제안)

```
myosu/
├─ backend/            # Kotlin + Spring Boot (Gradle)
│  ├─ api/             # 메인 API (MVC, Hibernate)
│  ├─ quote/           # 실시간 시세 (WebFlux)
│  └─ batch/           # Spring Batch (api 에 합칠지 미정)
├─ app/                # React Native (Expo)
├─ docker/             # 컨테이너 초기화 스크립트
├─ docker-compose.yml
└─ .env.example
```

### 실행 순서

1. 5장대로 DB와 Redis가 떠 있는지 확인한다.
2. IntelliJ에서 `backend` 폴더를 Gradle 프로젝트로 연다. JDK는 21로 지정한다.
3. 실행 설정(Run Configuration)의 **Environment variables**에 레포 루트의 `.env` 파일을 지정한다.
4. 메인 API를 실행한다. 터미널에서는:

```bash
cd backend
./gradlew :api:bootRun       # Windows: .\gradlew.bat :api:bootRun
```

5. 실행되면 Flyway가 DB 스키마를 자동으로 맞춘다.
6. `http://localhost:8080` 으로 API가 뜬다.

### 메모리

- 각 앱은 JVM 힙 상한을 건다. 예: `-Xmx512m`
- 실시간 시세 작업을 안 할 때는 `quote` 앱은 띄우지 않는다.

## 7. 앱 실행 (프로젝트가 생긴 뒤)

> 앱 프로젝트는 아직 레포에 없다. 아래는 프로젝트가 생기면 따를 절차다.

```bash
cd app
npm install
npx expo start
```

- 터미널에 QR 코드가 나온다. 폰의 Expo Go(안드로이드)나 카메라(iOS)로 찍으면 앱이 열린다.
- PC와 폰이 **같은 와이파이**에 있어야 한다.

### API 주소 맞추기

`app/.env`에 백엔드 주소를 넣는다.

| 실행 환경 | `EXPO_PUBLIC_API_BASE_URL` |
| --- | --- |
| 웹 브라우저, iOS 시뮬레이터 | `http://localhost:8080` |
| 안드로이드 에뮬레이터 | `http://10.0.2.2:8080` |
| 실제 폰 | `http://<PC 내부 IP>:8080` (예: `http://192.168.0.10:8080`) |

- PC 내부 IP 확인: Windows는 `ipconfig`, macOS는 `ipconfig getifaddr en0`
- 실제 폰에서 안 붙으면 PC 방화벽에서 8080 포트 허용을 확인한다.

## 8. 키 동작 확인

키를 받았으면 백엔드 없이도 바로 확인할 수 있다. 아래 `<...>`를 본인 값으로 바꾼다.

- Windows PowerShell에서는 `curl` 대신 `curl.exe`를 쓴다.
- 키가 터미널 기록에 남는다. 공용 PC라면 확인 후 기록을 지운다.

**KIS 모의투자 토큰 발급**

```bash
curl -X POST "https://openapivts.koreainvestment.com:29443/oauth2/tokenP" \
  -H "content-type: application/json" \
  -d '{"grant_type":"client_credentials","appkey":"<APP_KEY>","appsecret":"<APP_SECRET>"}'
```

- `access_token`이 오면 성공이다.
- 토큰 발급은 빈도 제한이 있다. 한 번 성공했으면 반복해서 누르지 않는다.

**DART (삼성전자 기업 개황)**

```bash
curl "https://opendart.fss.or.kr/api/company.json?crtfc_key=<DART_API_KEY>&corp_code=00126380"
```

- `"status":"000"`이면 성공이다.

**수출입은행 환율**

```bash
curl "https://oapi.koreaexim.go.kr/site/program/financial/exchangeJSON?authkey=<KOREAEXIM_API_KEY>&searchdate=<YYYYMMDD 최근 영업일>&data=AP01"
```

- 통화별 환율 배열이 오면 성공이다. 빈 배열이면 날짜가 영업일이 아니거나 오전 11시 이전이다.

**SEC EDGAR (Apple 공시 목록)**

```bash
curl -H "User-Agent: myosu-dev <본인 이메일>" "https://data.sec.gov/submissions/CIK0000320193.json"
```

- JSON이 오면 성공이다. 403이면 User-Agent를 확인한다.

## 9. 팀 규칙

### 비밀 값
- `.env.example`에는 키 이름만 적고 커밋한다. 실제 값은 `.env`에만 둔다.
- 키, 토큰, 비밀번호를 코드, 이슈, PR, 채팅, 스크린샷에 올리지 않는다.
- 실수로 커밋했다면 지우는 것만으로는 부족하다. **즉시 해당 서비스에서 키를 재발급**하고 팀에 알린다.

### 외부 API 호출
- KIS 토큰은 캐싱해서 재사용한다.
- 반복문으로 외부 API를 호출할 때는 간격을 둔다. 한도를 넘기면 키가 막혀 개발이 멈춘다.
- 각자 배치를 돌려 데이터를 처음부터 쌓지 않는다. 개발용 샘플 데이터는 덤프로 공유한다(준비되면 이 문서에 받는 방법을 추가한다).

### DB 스키마
- 테이블 변경은 Flyway 마이그레이션 파일로만 한다.
- 이미 머지된 마이그레이션 파일은 고치지 않고, 새 파일을 추가한다.

### 주문과 결제
- 주문과 결제는 모의투자와 테스트 결제만 쓴다.
- 실전 계좌 키로 주문 API를 호출하지 않는다.

## 10. 문제 해결

| 증상 | 확인할 것 |
| --- | --- |
| `docker compose up`에서 포트 오류 | 5432나 6379를 다른 프로그램이 쓰고 있다. 5장의 포트 변경 |
| `docker` 명령이 안 됨 | Docker Desktop이 실행 중인지 확인 |
| DB에 `vector` 확장이 없음 | 볼륨이 예전 것이다. `docker compose down -v` 후 `up -d` |
| KIS 401, 토큰 오류 | 모의/실전 키와 주소가 섞였는지, 토큰을 너무 자주 받았는지 |
| KIS 호출이 가끔 실패 | 초당 호출 한도 초과. 호출 간격을 늘린다 |
| DART `status 020` | 하루 한도 초과. 다음 날 다시 |
| DART `status 010`, `011` | 키가 틀렸거나 등록되지 않았다 |
| 환율이 빈 배열 | 주말·공휴일이거나 오전 11시 이전 |
| SEC 403, 429 | User-Agent 누락 또는 초당 10회 초과 |
| 폰에서 API 접속 안 됨 | 같은 와이파이인지, API 주소가 PC 내부 IP인지, 방화벽 |
| `.env`가 `git status`에 보임 | 커밋하지 말 것. `.gitignore` 확인 후 팀에 알림 |

## 11. 이후 (서버와 배포)

지금은 공용 서버 없이 각자 로컬에서 개발한다. 스테이징이 필요해지면 아래가 추가된다.

- GitHub Actions로 테스트, Jib으로 arm64 이미지 빌드, GHCR에 푸시
- 스테이징 서버(Oracle Cloud A1 또는 AWS)에서 `docker compose pull && up -d`
- 서버용 비밀 값은 GitHub Secrets와 서버의 `.env`로 관리

정해지면 이 문서와 [dev-direction.md](dev-direction.md)를 갱신한다.

## 참고 링크

- KIS Developers: https://apiportal.koreainvestment.com
- OpenDART: https://opendart.fss.or.kr
- SEC EDGAR 접근 안내: https://www.sec.gov/os/accessing-edgar-data
- 수출입은행 환율 API (공공데이터포털): https://www.data.go.kr/data/3068846/openapi.do
- TimescaleDB 이미지: https://hub.docker.com/r/timescale/timescaledb-ha
- Expo 문서: https://docs.expo.dev
