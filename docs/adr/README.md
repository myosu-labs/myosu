# ADR

연습용 초안이고, 팀 합의 전이다. 아래 상태는 이 연습에서 고른 결정이다.

| ADR | 제목 | 상태 |
| --- | --- | --- |
| [ADR-001](001-batch-snapshot-publish-pointer.md) | 배치 결과는 기준일 스냅샷으로 저장하고 공개 포인터로 공개한다 | 채택 (2026-11-30) |
| [ADR-002](002-llm-explanation-numbers-by-batch.md) | 태그 설명의 숫자와 정도 표현은 LLM이 아니라 배치가 정한다 | 채택 (2026-11-30) |
| [ADR-003](003-rule-module-interface.md) | 판정 규칙은 공통 인터페이스를 가진 코드 모듈로 분리한다 | 채택 (2026-11-30) |
| [ADR-004](004-order-drawer-os-auth-receipt.md) | 모의 주문은 drawer 주문서 하나에서 받고, OS 인증 뒤 영수증으로 끝낸다 | 채택 (2026-12-01) |
| [ADR-005](005-batch-step-retry-policy.md) | 배치 단계 재시도 정책 | 제안됨 |
| [ADR-006](006-missed-date-backfill.md) | 놓친 날짜 백필 | 제안됨 |
| [ADR-007](007-llm-mass-failure-publish.md) | LLM 대량 실패 시 공개 | 제안됨 |
| [ADR-008](008-nl-screener-chat-turn.md) | 자연어 스크리너는 채팅 턴으로만 실행한다 | 제안됨 |
| [ADR-009](009-nl-filter-on-published-snapshot.md) | 문장은 허용된 필터로만 바뀌고, 종목은 공개 스냅샷에서 코드가 고른다 | 제안됨 |
| [ADR-010](010-screener-stock-list-spec.md) | 스크리너 결과는 종목 id만 담은 목록 스펙이다 | 제안됨 |

관련 문서: [요구사항](../architecture/requirements.md), [품질 속성](../architecture/quality-attributes.md), [검증](../architecture/verification.md), [2차 요구사항](../architecture/mvp2-requirements.md), [2차 품질 속성](../architecture/mvp2-quality-attributes.md), [2차 검증](../architecture/mvp2-verification.md).

## 다음 후보

[검증](../architecture/verification.md#다음-adr-후보)의 세 빈틈은 ADR로 제안했다.

| 후보 | 내용 | 상태 |
| --- | --- | --- |
| [빈틈 1](../architecture/verification.md#빈틈-1) | 배치 단계의 재시도 횟수와 간격 | [ADR-005](005-batch-step-retry-policy.md) 제안됨 |
| [빈틈 2](../architecture/verification.md#빈틈-2) | 놓친 날의 데이터 백필 방식 | [ADR-006](006-missed-date-backfill.md) 제안됨 |
| [빈틈 3](../architecture/verification.md#빈틈-3) | LLM 대량 실패 시 템플릿으로 공개할지, 공개를 미룰지 | [ADR-007](007-llm-mass-failure-publish.md) 제안됨 |
