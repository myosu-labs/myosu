# 개발 방향

묘수 팀이 개발을 시작하기 전에 맞춰 둘 내용이다. 확정된 것과 아직 정하지 않은 것을 나눠 적는다.

## 요약

- 프론트는 React Native(Expo)로 만든다.
- 개발은 각자 로컬에서 한다. 공용 개발 서버는 두지 않는다.
- 로컬에는 docker compose로 DB와 Redis만 띄운다. Spring 앱은 IDE에서 실행한다.
- 빌드와 배포는 GitHub Actions로 한다. Jenkins는 쓰지 않는다.
- 공용 서버는 스테이징이 필요해질 때 붙인다.

## 기술 스택

| 영역 | 선택 | 메모 |
| --- | --- | --- |
| 앱 | React Native (Expo) | 빌드는 EAS Build |
| 백엔드 | Kotlin, Spring Boot | 메인 API는 MVC와 Hibernate, 실시간 시세는 WebFlux |
| 배치 | Spring Batch | 메인 API에 합칠지 따로 둘지는 아직 미정 |
| DB | PostgreSQL, TimescaleDB, pgvector | 이미지는 `timescale/timescaledb-ha` (pgvector 포함) |
| 메시지 | Redis Streams | Kafka는 여러 소비자가 같은 스트림을 읽게 될 때 검토 |
| 마이그레이션 | Flyway | 스키마 변경은 반드시 마이그레이션 파일로 |

## 로컬 개발

### 구성

```
내 PC
├─ docker compose
│   ├─ TimescaleDB (pgvector 포함)
│   └─ Redis
├─ IntelliJ에서 Spring 앱 실행
└─ Expo 앱 (에뮬레이터 또는 같은 와이파이의 실제 폰)
```

- Spring 앱을 컨테이너가 아니라 IDE에서 돌리는 건 디버깅과 코드 수정 반영이 편하기 때문이다.
- 실제 폰으로 테스트할 때는 앱의 API 주소를 PC의 내부 IP로 바꾼다. 예: `http://192.168.0.10:8080`

### 시작 순서 (예정)

자세한 절차는 [onboarding.md](onboarding.md)를 따른다. 요약하면 이렇다.

```bash
cp .env.example .env      # 값 채우기
docker compose up -d      # DB, Redis 실행
./gradlew bootRun         # 또는 IntelliJ에서 실행
```

### 메모리

모니터링을 빼고 어림잡은 값이다.

| 구성 | 메모리 |
| --- | --- |
| 최소 (DB, Redis, 메인 API) | 약 1.5~2GB |
| 전체 (시세 서비스, 배치 포함) | 약 2.5~3.5GB |

- 각 Spring 앱은 JVM 힙 상한을 건다. 예: `-Xmx512m`
- 실시간 시세 작업을 안 할 때는 시세 서비스를 꺼 둔다.

## 규칙

### 비밀 값

- `.env.example`에는 키 이름만 적고 커밋한다.
- 실제 값이 든 `.env`는 커밋하지 않는다. `.gitignore`에 들어 있어야 한다.
- API 키, 토큰, 비밀번호를 코드, 이슈, PR, 채팅에 붙여넣지 않는다.

### KIS Open API

- 각자 자기 명의로 **모의투자** 앱키를 발급받아 쓴다. 키를 돌려 쓰지 않는다.
- KIS 접근 토큰은 발급 횟수 제한이 있다. 토큰을 캐싱해서 재사용하는 코드를 처음부터 넣는다.
- 실시간 WebSocket은 세션당 구독 수 제한이 있다. 시세는 한 곳에서 받아 여러 곳으로 나눠 주는 구조로 간다.

### 데이터

- 각자 배치를 돌려 처음부터 데이터를 쌓으면 KIS 호출 제한에 걸리기 쉽다.
- 개발용 샘플 데이터는 덤프로 공유한다. 범위 예: 종목 50개, 1년치.

### DB 스키마

- 테이블 변경은 Flyway 마이그레이션 파일로만 한다.
- 이미 머지된 마이그레이션 파일은 고치지 않고, 새 파일을 추가한다.

## 빌드와 배포

```
push → GitHub Actions (테스트, 이미지 빌드)
     → GHCR에 이미지 푸시
     → 서버에서 docker compose pull && up -d
```

- 이미지는 Jib으로 만든다. Dockerfile 없이 Gradle에서 바로 빌드하고, x86 빌드 머신에서도 arm64 이미지를 만들 수 있다.
- 서버에서는 빌드하지 않는다. 받아서 실행만 한다.
- Jenkins는 저사양 서버에 같이 올리기 무거워서 쓰지 않는다.

## 서버

지금은 공용 서버 없이 간다. 스테이징이 필요해지면 아래 순서로 붙인다.

| 순서 | 서버 | 상태 |
| --- | --- | --- |
| 1 | Oracle Cloud A1 (오사카, Arm, 무료) | 생성 대기 중. 무료 자리가 나면 잡힌다 |
| 2 | AWS (시드니, 무료 플랜 크레딧) | 데모나 스테이징용 |

- 두 곳 모두 Arm 또는 해외 리전이다. 이미지는 arm64로 빌드한다.
- 해외 서버에 개인정보를 저장하게 되면 출시 전에 개인정보 처리방침에 고지해야 한다.
- 운영 서버 위치는 출시 전에 다시 정한다.

## 아직 정하지 않은 것

- 배치를 메인 API에 합칠지, 별도 앱으로 둘지
- 운영 서버 위치
- 모니터링 도입 시점 (Prometheus, Grafana)

## 진행 상황

키 발급부터 실행까지의 절차는 [onboarding.md](onboarding.md)에 있다.

- [x] `docker-compose.yml` (TimescaleDB, Redis)
- [x] `.env.example`
- [ ] Flyway 초기 마이그레이션
- [ ] GitHub Actions 워크플로
- [ ] README 기술 스택과 인프라 섹션 갱신
