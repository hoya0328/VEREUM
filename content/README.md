# VEREUM 지식 콘텐츠 — 편집본900

2026-11-04. `2026-11-04.editorial1`은3섬×3난도×100의 로컬 프로토타입 편집본이다. 기준90개와 나머지810개에 상황·4개 보기·힌트·오답 이유·한 줄 배움/이유/생활 예/적용 범위를 개별 작성했다. 핵심 주장과 실제 읽은 원문을900개 대조했고 근거 URL은470개다. AI 편집의 오류 가능성이 없다는 뜻은 아니다.

| 항목                       | 수량/상태                                        |
| -------------------------- | ------------------------------------------------ |
| 로컬 출제 가능             | 900개, 등급별/섬별100개                          |
| 과거 보관                  | 기존27개 수집형 문항·보유/진행 기록              |
| 기준본                     | 90개, 각섬/난도10개                              |
| 아트                       | 새900+기존27의 모듈형 SVG 시안, 수작업 원화 아님 |
| 공개 승인/실사용 난도 보정 | 0, `gradeCalibrated:false`                       |

## 편집 원본과 재생성

`editorial/{harbor,civic,science}.json`과 `manifest.json`이 현재 원본이다. `drafts/`와 `fairness-revisions.json`은 초기 식별자/그림/기획 보존과 과거 감사 재현을 위한 기반이다. 공개된 ID·수집명·번호·섬·등급을 변경하지 않는다. 최종 통합 시11개 보기/발문/힌트도 고쳤다. [수정 기록](../docs/evidence/content-upgrade-20261104/integration-edits.json).

```powershell
npm run content:build
npm run content:check
npm run content:audit
npm run verify
npm run test:9000
```

build는 `reviewed/bank.json`의 로컬 편집 gate·900개/9구간·보기/체크섬을 검사/컴파일하고 `generated/`와 제작실 catalog를 만든다. 서버 프로세스는 시작할 때 은행을 읽으므로 편집 반영 시 재시작한다. 실제 DB를 초기화하지 않는다.

- `generated/questions.json`: 전체900개와 판.
- `generated/standards.json`: 기준90개.
- `generated/questions-review.csv`:4개 학습 설명·개별 근거·검수/난도 상태를 포함한900행.
- `generated/review-queue.json`, `validation.json`, `art-manifest.json`: 상태/형식/아트 검사.
- `reviewed/bank.json`: 서버 비공개 산출물. 수정할 때는 원본을 고치고 build한다.
- `editorial/reviews/`: 분야별 원문 열람 범위·접근 실패 대체·권리/적용 한계와 교차 검토 이력.

`scripts/prepare-editorial.mjs`는 이번 격리 worktree에서 최초로 수입한 도구다. `.tmp/worktrees`는 Git에 없으며 새 clone의 재생성 입력도 아니다. 일상 편집에서 이를 다시 실행해 최종 통합11개 수정을 덮어쓰지 않는다. 기본 재생성은 추적된 editorial JSON과 `content:build`만 사용한다.

## 제작실과 공개 경계

`npm run content:preview`로 localhost4188의 창업자 검토 도구를 연다. 정답·원문 위치를 보여 주지만 실제 DB/라이프/보상과 연결하지 않는다. 앱4173은 제작실·content·server·개인 DB를 제공하지 않는다. 정답 은행을 public 아래로 옮기지 않는다.

`readyForPrototype`은 명시적 로컬 활성화와 원문/보기/학습가치 검토를 모두 요구한다. `readyForPublication`은 실제 난도 보정과 공개 승인 상태를 별도로 요구한다. 검색 결과·후보 링크·자동 테스트를 원문 대조나 인간 반응으로 계산하지 않는다. PDF는 실제 읽은 페이지/방법만 기록하고 원문 파일/추출 본문을 Git에 넣지 않는다.

[현재 재평가/합성10관점](../docs/CONTENT_REVIEW_20261104.md) · [검증](../docs/TEST_REPORT.md) · [과거 제작 기록](history/README-pre-editorial-20261104.md)
