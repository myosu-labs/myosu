# 로컬 실행

Windows(Docker Desktop)와 macOS/Linux에서 같은 순서로 띄운다. 비밀값은 커밋하지 않는다. `.env.example`만 저장소에 있다.

## 필요한 것

- Docker Desktop. `docker compose`가 동작해야 한다.
- JDK 21.
- Node.js 22.

## 포트

| 서비스 | 주소 |
| --- | --- |
| Postgres | `localhost:5432` |
| 메인 API | `http://localhost:8080` |
| Expo 웹 | `http://localhost:8081` |

## 1. 환경 파일

저장소 루트에서 한 번만 복사한다. 이미 `.env`가 있으면 덮어쓰지 않는다.

```powershell
copy .env.example .env
```

```bash
cp .env.example .env
```

`.env.example`의 값은 로컬 전용이다. `JWT_SECRET`은 32바이트 이상이어야 하고, 예시에 있는 값은 운영에 쓰지 않는다. `SPRING_PROFILES_ACTIVE=local`이면 빈 데이터베이스에 모의 시세와 데모 계정을 넣는다.

## 2. Postgres

```powershell
docker compose up -d --wait
```

같은 명령을 bash에서도 쓴다. 데이터베이스 이름은 `myosu`, 사용자와 비밀번호도 `myosu`다.

## 3. API

환경 변수를 읽힌 뒤 실행한다. Windows:

```powershell
Get-Content .env | ForEach-Object {
  if ($_ -match '^\s*#' -or $_ -match '^\s*$') { return }
  $pair = $_.Split('=', 2)
  if ($pair.Length -eq 2) { Set-Item -Path "Env:$($pair[0].Trim())" -Value $pair[1].Trim() }
}
.\gradlew.bat :server:bootRun
```

macOS/Linux:

```bash
set -a && source .env && set +a
./gradlew :server:bootRun
```

데이터베이스와 API를 한 번에 올리려면 루트에서 `scripts/dev.ps1` 또는 `scripts/dev.sh`를 실행한다. 그 스크립트는 `.env`가 없으면 예시에서 만들고, Postgres를 기다린 다음 API를 띄운다.

API가 뜨면 `http://localhost:8080`이다. 로컬 프로필은 비밀번호 재설정 토큰을 API 로그에만 남긴다. 메일은 보내지 않는다.

## 4. 앱

다른 터미널에서:

```powershell
cd apps\mobile
copy .env.example .env
npm install
npx expo start
```

```bash
cd apps/mobile
cp .env.example .env
npm install
npx expo start
```

- 웹: 터미널에서 `w`. 브라우저는 `http://localhost:8081`. API 주소는 `http://localhost:8080`.
- Android 에뮬레이터: `apps/mobile/.env`의 주소를 `http://10.0.2.2:8080`으로 바꾼 뒤 Expo를 다시 시작한다. `10.0.2.2`는 에뮬레이터에서 PC의 `localhost`다. 그다음 `a`.
- 같은 와이파이의 실제 폰: PC의 LAN IP로 바꾼다. 예는 `http://192.168.0.10:8080`.

`EXPO_PUBLIC_API_BASE_URL`은 앱을 시작할 때 읽는다. 주소를 바꾼 뒤에는 Expo를 다시 시작해야 한다.

## 5. 데모 로그인

빈 데이터베이스에 로컬 프로필로 API를 처음 띄우면 모의 시세와 계정이 들어간다. 시세의 마지막 거래일은 2026-11-27이다.

| 항목 | 값 |
| --- | --- |
| 이메일 | `demo@myosu.local` |
| 비밀번호 | `password12` |

웹에서 `http://localhost:8081`을 열고 로그인한다. 관심 테마를 고르고 시작하면 홈에 코스피, 코스닥, 원/달러와 삼성전자 태그가 보인다. 탐색에서 `005930`을 찾으면 삼성전자 상세로 간다.

계정을 직접 만들 때는 가입 화면에서 아무 이메일이나 8자 이상 비밀번호를 쓰면 된다.
