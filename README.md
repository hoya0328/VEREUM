<p align="center">
  <img src="./docs/assets/portfolio-banner.png" width="100%" alt="VEREUM | 하루 한 장, 새로 알게 된 말을 카드로 모아요. 시작 안내, 문제 풀이, 카드 획득 화면 세 장" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Stage-Local_Prototype-526E58?style=flat-square" alt="로컬 프로토타입 단계" />
  <img src="https://img.shields.io/badge/Node.js-24-417E38?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 24" />
  <img src="https://img.shields.io/badge/SQLite-Server_Owned-3D697C?style=flat-square&logo=sqlite&logoColor=white" alt="서버가 소유하는 SQLite 기록" />
  <img src="https://img.shields.io/badge/Runtime_Dependencies-0-65735E?style=flat-square" alt="실행 의존성 0개" />
  <a href="https://github.com/hoya0328/VEREUM/actions/workflows/verify.yml"><img src="https://github.com/hoya0328/VEREUM/actions/workflows/verify.yml/badge.svg" alt="CI 검사 상태" /></a>
</p>

# VEREUM

**하루에 한 장, 짧은 이야기를 읽고 새로 알게 된 말을 카드로 모으는 학습 앱입니다.**

[로컬에서 실행하기](#로컬-실행과-검증) · [앱 설계](docs/APP_DESIGN_V2_20261209.md) · [앱 전환 계획](docs/APP_MIGRATION_PLAN_20261209.md) · [아키텍처](docs/ARCHITECTURE.md) · [변경 내역](CHANGELOG.md)

현재 상태(v0.15.0)와 인수인계는 [PROJECT_STATE.md](PROJECT_STATE.md)와 [docs/HANDOFF.md](docs/HANDOFF.md)에서 확인할 수 있습니다. 이전 README(v0.14.0 기준)는 [docs/history](docs/history/README_V014_20261201.md)에 보존했습니다.

## Project Snapshot

| 항목 | 내용 |
| :--- | :--- |
| **프로젝트 형태** | HOYA 개인 프로젝트 · 모바일 중심 웹 앱 프로토타입 |
| **담당 범위** | 문제 정의, 모바일 UX 기획과 구현, 학습·보상 규칙 설계, 서버와 SQLite 데이터 설계, 콘텐츠 검토, 회귀·보안 검증 |
| **핵심 설계** | 정답 전 카드 정체 비공개, 서버가 소유하는 학습·보상 기록, 중복 지급 없는 멱등 처리, 기존 기록 보존 |
| **구현 규모** | 새 화면 10개 분야 3000문항과 숨긴 옛 문항(경제학·금융·투자·민법·심리학·사회·미디어·우주·항공·조선·한국사·세계사·세계지리·천문학·생명과학) · 자동 테스트 269개 |
| **검증 과제** | 실제 휴대폰·공유·설치 확인, 문항 난도 보정, 실제 이용자의 재방문과 학습 효과 관찰 |

AI 개발 도구를 구현과 검토에 활용했습니다. 구현한 동작과 실제 이용자에게 검증해야 할 효과를 구분해 기록합니다.

## 프로젝트를 시작한 이유

뉴스와 대화에서 낯선 개념을 만나도, 어디부터 알아봐야 할지 막막할 때가 많습니다. 관심 있는 분야만 보다 보면 새로운 주제를 만날 기회도 줄어듭니다.

VEREUM은 하루 한 장의 짧은 이야기를 새로운 분야로 들어가는 입구로 씁니다. 이야기를 읽고 보기 중 알맞은 말을 고르면 그 말이 카드가 되고, 틀려도 힌트가 있으며 벌은 없습니다.

제품의 기준은 **부담 없이 하루 한 장을 이어 가고, 모은 말을 다시 꺼내 쓰게 하는 것**입니다.

## 오늘의 한 장

모바일 우선 새 화면(`/edition.html`)입니다. 같은 서버와 기록 위에서 동작하며, 이전 화면과 기존 사용자 기록은 그대로 유지됩니다.

| 순간 | 제공하는 경험 |
| :--- | :--- |
| **읽고 맞히기** | 일상 속 짧은 상황을 읽고 보기 중 알맞은 이름을 고릅니다. 틀리면 힌트로 한 번 더 고르고, 어려우면 해설만 읽어도 됩니다. |
| **모으기** | 맞히면 그 말이 카드가 됩니다. 분야와 등급(브론즈·실버·골드)은 카드의 색과 테두리로 구분하며, 등급이 보상 확률을 바꾸지 않습니다. |
| **더 풀기** | 하루에 오늘의 한 장과 3문제 판 두 번까지(베타 기준 최대 7문제)를 풉니다. 목숨이나 기다리는 시간은 없고, 놓친 카드는 나중에 맞히면 얻습니다. |
| **다시 꺼내 쓰기** | 모음에서 카드를 찾고 메모를 남기며, 복습하기와 “기억나요?”로 모은 말을 다시 떠올립니다. 복습 기록은 이 브라우저에만 저장합니다. |
| **돌아보기** | 일요일 주간판에서 이번 주에 만난 말을 읽고, 연속 기록과 묶음 진행을 확인합니다. 카드와 주간 기록은 이미지로 공유할 수 있습니다. |

밝은·어두운 화면 모드, 읽기 크기 조절, 효과음(기본 꺼짐), 키보드 단축키, 움직임 줄이기 설정, 홈 화면 설치 안내를 제공합니다.

## 설계에서 중요하게 다룬 점

### 1. 정답과 카드의 정체는 서버가 지킵니다

아직 얻지 못한 카드의 이름·번호·해설은 어떤 응답에도 담기지 않습니다. 모음 화면도 분야·등급·순서만 내려받고, 정답을 맞힌 뒤에야 카드가 공개됩니다. 첫 답, 힌트 답, 포인트, 소유품은 서버가 SQLite 트랜잭션과 고유 키로 정하므로 새로고침이나 중복 제출로 보상을 반복해서 받을 수 없습니다.

### 2. 새 화면을 만들어도 기존 기록을 다시 쓰지 않습니다

새 화면에서는 목숨과 10분 회복을 쓰지 않기로 했지만, 이전 화면의 목숨·회복 기록과 진행 중이던 문제는 원래 규칙 그대로 이어집니다. 탐험가 외형은 한 번 확정하면 서버가 이후 변경 요청을 거부하며, 새 화면은 외형 없이도 사용할 수 있습니다.

### 3. 작은 실행 환경으로 핵심 흐름을 확인합니다

Node.js 내장 HTTP·SQLite·테스트 러너와 브라우저 ES 모듈만 사용합니다. 실행에 패키지 설치나 API 키가 필요하지 않고, 사용자 기록이 외부 서비스로 나가지 않습니다.

## 구조와 기술

```mermaid
flowchart LR
  UI["브라우저 UI · ES 모듈"] --> API["Node HTTP API"]
  API --> Game["탐험 · 카드 · 보상 규칙"]
  Game --> DB[("SQLite")]
  Bank["검수한 문항 은행"] --> Game
```

| 영역 | 구성 |
| :--- | :--- |
| 화면 | HTML · CSS · 브라우저 ES 모듈 · 반응형 UI |
| 서버 | Node.js 24 · `node:http` |
| 저장 | `node:sqlite` · WAL · 스키마 이행 |
| 검증 | `node:test` · HTTP 통합 테스트 · 합성 조합 QA · 모바일 시나리오 |
| 아트 | 생성 원화와 프롬프트 보존 · 실행용 WebP · SVG 카드 테두리 |

```text
public/edition/      오늘의 한 장 화면(app · screens · 카드 · 공유 이미지)
public/              이전 화면과 실행용 자산
server/              학습 규칙 · 저장 · 문항
server.mjs           HTTP · 게스트 · API 경계
content/             검수한 문항 은행과 편집 원본
tests/               도메인 · 이행 · HTTP 테스트
scripts/             검사 · 자산 제작 도구
docs/                제품 · 설계 · 결정 · 검증 · 인수인계
```

## 구현 상태와 다음 과제

| 구분 | 현재 범위 |
| :--- | :--- |
| **구현·로컬 프로토타입** | 오늘의 한 장, 3문제 판, 모음·카드 상세·메모, 복습, 주간판, 기억나요?, 공유 이미지, 이전 화면과 기록 보존 |
| **검증한 것** | 자동 테스트 243개, 보안 스캔, 합성 조합 QA, 320·390px 화면 점검 |
| **확인하지 못한 것** | 실제 휴대폰, 공유 시트, 홈 화면 설치, 서비스 워커, 실제 이용자의 학습 효과 |
| **보류** | 온라인 배포. 모든 소유·배포 계정을 한 계정으로 통일할 때까지 호스팅 빌드는 의도적으로 차단되어 있습니다. |
| **알려진 한계** | 하루 7문제 기준 약 269일이면 현재 1878문항을 모두 만납니다. 게스트·계정 복구와 운영 환경 보안은 한계가 남아 있고, 테스트 통과를 보안 완료로 주장하지 않습니다. |

문항은 편집 검토 중인 임시본이며 난도 보정을 마치지 않았습니다. 웹 프로토타입 공개와 정식 출시 준비 완료는 구분합니다.

<details>
<summary><strong>로컬 실행과 검증</strong></summary>

Node.js 24.22.1 이상 24.x와 Git이 필요합니다. 패키지 설치는 필요하지 않습니다.

```powershell
git clone https://github.com/hoya0328/VEREUM.git
Set-Location VEREUM
npm start
```

브라우저에서 `http://localhost:4173/edition.html`(새 화면) 또는 `http://localhost:4173/`(이전 화면)을 엽니다. 기본 포트가 사용 중이면 `$env:PORT = '4174'`처럼 지정합니다. 개발·QA에는 실제 사용자 기록이 아닌 임시 DB를 쓰세요(`ANEUN_DB` 환경 변수).

```powershell
npm test
npm run check
npm run security:scan
npm run verify
```

</details>

## 더 자세한 문서

| 궁금한 내용 | 문서 |
| :--- | :--- |
| 새 화면 설계와 전환 계획 | [앱 설계 v2](docs/APP_DESIGN_V2_20261209.md) · [전환 계획](docs/APP_MIGRATION_PLAN_20261209.md) |
| 제품 범위와 규칙 | [PRODUCT.md](PRODUCT.md) · [탐험 규칙](docs/DISCOVERY_WORLDS_20261106.md) · [프로토타입 v0.7](docs/PROTOTYPE_V07.md) |
| 구조와 결정 | [아키텍처](docs/ARCHITECTURE.md) · [설계 결정](docs/DECISIONS.md) |
| 보안 검토와 한계 | [보안 검토 2026-11-04](docs/SECURITY_REVIEW_20261104.md) · [보안 검토 2026-12-01](docs/SECURITY_REVIEW_20261201.md) |
| 호스팅 상태 | [호스팅 소유 계정](docs/HOSTING_OWNERSHIP_20261201.md) · [호스팅 v0.14](docs/HOSTING_V014.md) |
| 디자인 | [DESIGN.md](DESIGN.md) · [디자인 QA](design-qa.md) |

---

[기여 안내](CONTRIBUTING.md) · [보안 제보](SECURITY.md) · [권리·출처 고지](NOTICE.md) · [HOYA의 다른 프로젝트](https://github.com/hoya0328)
