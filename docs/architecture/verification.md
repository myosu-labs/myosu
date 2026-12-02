# 검증

연습용 초안이고, 팀 합의 전이다.

방식: 시나리오를 실제로 일어난다고 가정하고 결정들로 끝까지 따라가, 막히는 곳을 빈틈으로 기록한다.

관련 문서: [요구사항](requirements.md), [품질 속성](quality-attributes.md), [ADR](../adr/README.md).

## 검증 1

[QA-2-B](quality-attributes.md#qa-2-b-실패) (KIS 장애로 수집 실패). 결과: 부분 통과. 빈틈 1·2는 해결됨.

- 11/30 배치 시세 수집 단계에서 KIS 무응답. [ADR-001](../adr/001-batch-snapshot-publish-pointer.md)에 따라 11/30 데이터는 쌓이다 멈추고 공개 기준일은 11/27로 유지된다. 통과.
- [FR-12](requirements.md#fr-12)에 따라 "11/27 종가 기준"으로 표시한다. 통과.
- 재시도 후 실패 시 알림. 재시도 횟수·간격은 [ADR-005](../adr/005-batch-step-retry-policy.md)에서 정했다. [빈틈 1](#빈틈-1) 해결됨.
- 다음 날 KIS가 복구되면 놓친 날짜를 오늘보다 먼저, 오래된 날짜부터 채운다. [ADR-006](../adr/006-missed-date-backfill.md). [빈틈 2](#빈틈-2) 해결됨.

## 검증 2

[QA-1](quality-attributes.md#qa-1-정확성). LLM이 "외국인이 1,240억 원어치를 사들이며 매수세가 크게 늘었다"를 생성한다. 입력은 3일 연속 순매수, +1,240억, 정도 큼. 결과: 통과.

[ADR-002](../adr/002-llm-explanation-numbers-by-batch.md)로 따라가면 아래와 같다.

- `{days}` 자리 표시자 누락은 실패로 판정한다.
- "1,240억"을 자리 표시자 대신 직접 기입하면, 숫자가 맞아도 실패로 판정한다.
- 1회 재생성하고, 다시 실패하면 템플릿 문장 "외국인이 3일 연속 순매수했어요 (+1,240억)"를 저장하고 정상 공개한다. 틀린 문장은 저장되지 않는다.
- LLM 대량 실패(예: LLM 서비스 장애) 시 정해진 시각에 템플릿 문장으로 공개한다. [ADR-007](../adr/007-llm-mass-failure-publish.md). [빈틈 3](#빈틈-3) 해결됨.

## 다음 ADR 후보

세 빈틈은 ADR로 제안했다. 상태는 제안됨이다.

### 빈틈 1

해결됨. 배치 단계의 재시도 횟수와 간격. [ADR-005](../adr/005-batch-step-retry-policy.md).

### 빈틈 2

해결됨. 놓친 날의 데이터 백필 방식. [ADR-006](../adr/006-missed-date-backfill.md).

### 빈틈 3

해결됨. LLM 대량 실패 시 템플릿으로 공개한다. 공개를 미루지 않는다. [ADR-007](../adr/007-llm-mass-failure-publish.md).

## 아직 안 한 검증

[QA-3-C](quality-attributes.md#qa-3-c-가설-기능-추가)를 [ADR-003](../adr/003-rule-module-interface.md)으로 따라가기.
