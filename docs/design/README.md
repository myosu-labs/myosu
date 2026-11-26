# 묘수 디자인 산출물

myosu designer가 만든 와이어프레임, 디자인 토큰, 컴포넌트 시트, 고해상도 목업, 아이콘이다. HTML은 이 폴더 안의 CSS와 폰트를 상대 경로로 불러오므로, 저장소에서 그대로 열 수 있다.

앱 코드가 읽는 토큰 원본은 [`design/tokens/`](../../design/tokens/)에 있다.

## 폴더

| 경로 | 내용 |
| --- | --- |
| [`tokens/`](tokens/) | 토큰 프리뷰와 토큰을 입힌 종목 상세. `theme.css` 사본이 있어 HTML이 바로 열린다. |
| [`components/`](components/) | 컴포넌트 시트 1–4와 탭 아일랜드 옵션 시트, HTML·CSS 원본 |
| [`wireframes/`](wireframes/) | 홈, 종목 상세, 채팅의 로파이 와이어프레임 |
| [`mockups/`](mockups/) | 토큰과 컴포넌트를 입힌 고해상도 시안 |
| [`icon/`](icon/) | 앱 아이콘, 채팅 아바타, 전송 버튼, 움직임 참고 영상 |
| [`fonts/`](fonts/) | Pretendard woff2(Regular, Medium, SemiBold, Bold)와 OFL 라이선스 |

같은 화면의 `*-frame.png`는 기기 프레임을 씌운 캡처다.

## 결정

- 라이트 모드만 둔다. 글꼴은 Pretendard다.
- 가격은 상승 빨강, 하락 파랑, 보합 회색이다.
- 기본색은 틸 `#0E7C72`다.
- 에러는 로즈 `#BE123C`다. 가격 상승의 빨강과 다른 색이다.
- 캡션 단계는 없다. 글자 최소 크기는 13px이다.
- 태그는 `#` 없는 필 칩이다. 칩을 탭하면 그 태그의 설명이 나온다.
- 하단 탐색은 떠 있는 연회색(`#E8E8EA`) 단색 아일랜드다. 화면마다 형태가 바뀐다.
- 탭이 없는 화면(채팅 포함)에는 흰색 원형 플로팅 뒤로가기 버튼을 둔다.
- 섹션 간격은 56px이다.
- 주문은 사용자가 `OrderTicket` 확인을 탭하고, 생체 인증 또는 비밀번호 시트를 마친 뒤에만 실행된다.
- `ConfirmPayment`는 구독 결제다.
- 탐색은 안 B를 쓴다. 위 세그먼트로 자산·테마·섹터를 나눈다. 기존 `explore`와 안 A 목업은 이전 안으로 남겨 둔다.
- 탐색 탭은 제목 없이, 상단에 자산·테마·섹터 세그먼트와 그 오른쪽 돋보기를 한 줄에 둔다. 돋보기를 누르면 검색으로 들어간다. 한 검색창에서 종목명·코드와 자연어 질문을 함께 찾는다.
- 내 가설 탭은 제목 없이, 상단에 전체·관찰 중·결과 세그먼트와 오른쪽 `+`를 한 줄에 둔다. 상태는 관찰 중·조건 유지·조건 깨짐·기간 종료이며, 매수·매도 권유가 아니다.

---

## 와이어프레임

핵심 세 화면의 구성을 잡은 로파이 시안이다.

**홈.** 오늘의 시장 요약, 관심종목 카드, 오늘 새로 붙은 태그, 하단 4탭 아일랜드.

![홈 와이어프레임](wireframes/home.png)

**종목 상세.** 가격과 등락, 태그, 차트, 투자자별 매매동향, 공시, 모의투자 주문 버튼.

![종목 상세 와이어프레임](wireframes/stock-detail.png)

**묘수 대화.** 에이전트 카드가 올라오는 채팅 흐름. `chat-frame.png`는 같은 화면의 프레임 버전이다.

![묘수 대화 와이어프레임](wireframes/chat.png)

세 화면을 나란히 본 오버뷰는 [wireframes/overview.png](wireframes/overview.png)이고, HTML 원본은 같은 폴더의 `home.html`, `stock-detail.html`, `chat.html`, `overview.html`이다.

---

## 디자인 토큰

색, 타이포, 간격, 모서리, 그림자, 차트 색을 한 장으로 모은 프리뷰다. 원본 JSON은 [`design/tokens/tokens.json`](../../design/tokens/tokens.json)이다.

![디자인 토큰 프리뷰](tokens/preview.png)

토큰을 종목 상세에 입혀 본 화면이다.

![토큰을 입힌 종목 상세](tokens/stock-detail-light.png)

HTML 원본은 `tokens/preview.html`, `tokens/stock-detail-themed.html`이다. 채팅 아바타 움직임 참고값은 [`design/tokens/avatar-motion.reference.json`](../../design/tokens/avatar-motion.reference.json)에 있다.

---

## 컴포넌트

### 시트 1. 기본 요소

버튼, 텍스트 필드, 하단 탐색 아일랜드, 칩, 등락 표시.

![컴포넌트 시트 1](components/stage1.png)

### 시트 2. 카드와 리스트

관심종목 카드, 종목 리스트 행, 시장 요약 카드, 공시 카드.

![컴포넌트 시트 2](components/stage2.png)

### 시트 3. 차트와 데이터

가격 차트, 투자자별 매매동향, 미니 스파크라인, 테마 맵, RRG 섹터 로테이션.

![컴포넌트 시트 3](components/stage3.png)

### 시트 4. 대화형 UI

말풍선, 입력 아일랜드, 에이전트 카드(`PriceChart`, `TagList`, `ThemeMap`, `RotationQuadrant`, `FilingCard`, `HypothesisCard`), 주문서와 결제·인증(`OrderTicket`, `ConfirmPayment`).

![컴포넌트 시트 4](components/stage4.png)

탭 아일랜드 형태 비교는 [tab-island-gray.png](components/tab-island-gray.png), 옵션 시트는 [tab-island-options.png](components/tab-island-options.png)다. HTML·CSS 원본은 같은 폴더에 있다.

---

## 고해상도 목업

토큰과 컴포넌트를 조립한 시안이다. 탐색은 안 B가 채택안이고, 안 A와 초기 `explore` 목업은 비교용으로 남겨 두었다.

**홈.** 시장 요약, 관심종목, 오늘 새로 붙은 태그.

![홈 목업](mockups/home.png)

**종목 상세.** 차트, 태그, 수급, 공시, 모의투자 주문.

![종목 상세 목업](mockups/stock-detail.png)

**묘수 대화.** 차트·태그·테마·가설·주문서·결제 카드가 채팅 안에 올라온다.

![묘수 대화 목업](mockups/chat.png)

**채팅 빈 화면.** 추천 질문으로 대화를 시작한다. [chat-empty.png](mockups/chat-empty.png)

**탐색 (안 B, 자산).** 자산·테마·섹터 세그먼트와 검색 진입. 테마는 [explore-B-themes.png](mockups/explore-B-themes.png), 섹터는 [explore-B-sectors.png](mockups/explore-B-sectors.png)다.

![탐색 안 B 자산](mockups/explore-B-assets.png)

**탐색 검색.** 빈 화면, 입력 중, 결과(조건 칩과 종목 리스트)는 `explore-search-*.png`에 있다.

**내 가설.** 목록, 빈 화면, 기록, 상세는 `hypothesis.png`, `hypothesis-empty.png`, `hypothesis-create.png`, `hypothesis-detail.png`다.

![내 가설 목업](mockups/hypothesis.png)

핵심 화면을 나란히 본 오버뷰는 [mockups/overview.png](mockups/overview.png)다. 안 B 비교 보기는 [explore-options.png](mockups/explore-options.png), 이전 안 A는 `explore-A-*.png`다. HTML 원본은 각 PNG와 같은 이름이다.

---

## 아이콘과 아바타

최종 앱 아이콘은 틸 배경 위에 흰 앞발 그림이다. 채팅 아바타는 검은 고양이 얼굴이다.

![앱 아이콘과 아바타 시트](icon/icon-final.png)

고양이 얼굴 세트는 [catface-set.png](icon/catface-set.png), 전송 발바닥은 [send-final.png](icon/send-final.png)다. 크기별 PNG는 `icon/png/`, SVG는 `icon/svg/`, 아바타 움직임은 `icon/anim/`에 있다.
