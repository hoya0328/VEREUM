# 메인 캐릭터 후보 3종

제작·확인: 2026-10-30 (Asia/Seoul). 상태: DONE — 후보 이미지와 동일 배경 비교 제작. 메인 캐릭터 채택은 창업자 선택 대기다.

후속 결정: 창업자가 바람길 탐험가를 선택했다. 이 파일은 세 후보의 비교 이력이며 최신 남녀 외형·시안은 [CHARACTER_SELECTION.md](CHARACTER_SELECTION.md)를 따른다.

## 목적과 후보

세 캐릭터를 동시에 주인공으로 쓰기 위한 제작이 아니다. 창업자 요청에 따라 메인 캐릭터 한 종을 선택할 세 가지 외형을 만들었다. 명칭은 비교용이며 캐릭터의 확정 이름이 아니다.

| 후보 | 외형과 성격 | 판단 |
| --- | --- | --- |
| 바람길 탐험가 | 갈색 머리, 짧은 초록 망토, 지도, 주황 스카프 | AI의 기본 권고. 특정 학습 분야에 묶이지 않고 지식 탐험의 역할이 읽힘 |
| 책방 기록가 | 동그란 안경, 단발 머리, 노란 가디건, 책 | 학습·교양의 정체성이 선명하고 차분한 인상 |
| 물결 항해가 | 흰 베레모, 청록 재킷, 나침반 | 섬·항해 세계와 직접 연결되는 경쾌한 인상 |

추천은 디자인 판단이며 이용자 선호·브랜드 효과가 검증된 결론은 아니다. 세 안은 아직 컨셉 원화다. 생성 결과의 몸 비율은 초안 지시서보다 길쭉하며 선택 후 작은 화면용 비율·팔레트·표정·동작을 다듬어야 한다. 픽셀 그리드가 검수된 최종 96×96 스프라이트나 애니메이션으로 보고하지 않는다.

## 생성 방식·저장 경로·최종 프롬프트

내장 `image_gen` 도구로 후보마다 개별 생성했다. 세 호출 모두 `transparent_background=true`다. 외부 API/MCP·CLI fallback은 사용하지 않았다. 기존 캐릭터나 원작 이미지를 편집·복제한 것이 아닌 새 생성이다.

절대 자산 폴더: `C:/Users/letsh/Documents/ChatGPT/VEREUM/design/assets/characters/`.

| 후보 | PNG 원본 | 비교용 WebP | 정확한 최종 프롬프트 |
| --- | --- | --- | --- |
| 바람길 탐험가 | [wind-trail-explorer-v1.png](../design/assets/characters/wind-trail-explorer-v1.png) | [WebP](../design/assets/characters/wind-trail-explorer-v1.webp) | [prompt](../design/assets/characters/wind-trail-explorer-v1.prompt.txt) |
| 책방 기록가 | [bookshop-chronicler-v1.png](../design/assets/characters/bookshop-chronicler-v1.png) | [WebP](../design/assets/characters/bookshop-chronicler-v1.webp) | [prompt](../design/assets/characters/bookshop-chronicler-v1.prompt.txt) |
| 물결 항해가 | [tide-way-navigator-v1.png](../design/assets/characters/tide-way-navigator-v1.png) | [WebP](../design/assets/characters/tide-way-navigator-v1.webp) | [prompt](../design/assets/characters/tide-way-navigator-v1.prompt.txt) |

공통 프롬프트는 성인용 밝은 섬 탐험, 동일한 전신 3/4 자세, 읽히는 얼굴·손발, 절제된 색, 독립된 투명 배경, 원작 복제 금지를 지정했다. 개별 프롬프트는 각 후보의 머리·옷·실루엣·대표 소품을 구분했다. 전체 입력은 각 prompt 파일에 보존했다.

PNG 원본은 세 장 모두 1254×1254이며 알파 채널과 완전 투명 픽셀을 확인했다. 원본은 수정하지 않았다. WebP는 빈 가장자리 정리·비율 유지 축소·압축만 수행한 비교용이다. 실제 논리 픽셀 그리드로 변환한 자산은 아니다.

## 비교와 검수

대화 비교 소스: `C:/Users/letsh/.codex/visualizations/2026/10/29/01a1877c-55d2-7fd2-ad5e-ee4a0167d6bc/main-character-candidates.html`.

- 후보를 넘기면 큰 원화와 기존 초록바람 마을 위의 모습이 함께 바뀐다.
- 마을 속 세 후보는 동일한 높이 128px·같은 바닥 위치로 표시한다. 선택적 디자인 조절은 높이 96~160px다.
- 후보 전환은 비교 행동이며 최종 채택이나 제품 반영을 뜻하지 않는다.
- 세 후보의 표시·전환·이미지 로딩, 320px에서 가로 넘침 없음, 브라우저 오류·경고 없음, 스크립트 구문 통과를 확인했다.
- 비교 소스는 중복 이미지를 공유해 1MB 이하로 유지했다. 로컬 검수 서버는 종료했으며 공개 배포하지 않았다.

현재 `island-daily-exploration.html`의 캐릭터는 교체하지 않았다. 선택 후 외형을 기준으로 앱 크기에서 비율·표정·명암을 조정하고, 필요한 소수 동작을 제작한 다음 기존 시안에 반영한다. 최종 방향은 창업자가 결정한다.
