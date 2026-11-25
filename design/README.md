# 디자인

묘수의 시각 산출물이다. HTML은 같은 트리 안의 CSS를 상대 경로로 불러온다.

## 구성

| 폴더 | 내용 |
| --- | --- |
| `tokens/` | W3C DTCG 토큰(`tokens.json`), `theme.css`, 토큰 프리뷰, 테마를 입힌 종목 상세 |
| `components/` | 컴포넌트 시트 1–4, `components.css`, 탭 아일랜드 옵션 시트 |
| `mockups/` | 하이파이 홈, 종목 상세, 채팅, 세 화면을 나란히 둔 오버뷰 |
| `wireframes/` | 같은 화면의 로파이 와이어프레임 |
| `fonts/` | Pretendard woff2 (Regular, Medium, SemiBold, Bold)와 OFL 라이선스 |

목업은 `../tokens/theme.css`와 `../components/components.css`를 쓴다. 컴포넌트 시트는 `../tokens/theme.css`와 같은 폴더의 `components.css`를 쓴다. 토큰 프리뷰는 `theme.css`를 쓴다. `theme.css`는 `../fonts/`의 Pretendard를 불러온다. 각 HTML 옆의 PNG는 그 화면을 캡처한 것이다.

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
