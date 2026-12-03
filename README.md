# 📅 DailyMate (Todo Calendar & Desktop Widget)

[![Cloudflare Workers](https://img.shields.io/badge/Deploy-Cloudflare%20Workers-F38020?style=flat&logo=cloudflare)](https://dailymate.hwangw0210.workers.dev/)
[![React](https://img.shields.io/badge/React-19-blue?style=flat&logo=react)](https://react.dev/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-v4-38B2AC?style=flat&logo=tailwind-css)](https://tailwindcss.com/)
[![Electron](https://img.shields.io/badge/Electron-45-47848F?style=flat&logo=electron)](https://www.electronjs.org/)
[![Express](https://img.shields.io/badge/Express-5.x-lightgrey?style=flat&logo=express)](https://expressjs.com/)

> **스마트한 개인 맞춤형 일정 & 바탕화면 위젯 애플리케이션 (DailyMate)**  
> React 19, Tailwind CSS v4, Cloudflare Workers (D1), Electron 기반으로 제작된 웹 & Windows 데스크톱 캘린더 서비스입니다.  
> 🔗 **서비스 바로가기**: [https://dailymate.hwangw0210.workers.dev/](https://dailymate.hwangw0210.workers.dev/)

---

## ✨ 핵심 기능

### 1. 📆 반응형 월간 캘린더 (Interactive Calendar)
- **월간 뷰 & 진행 현황**: 달력 날짜별 등록된 일정 수 및 완료 현황 뱃지 실시간 표시
- **터치 & 드래그 인터랙션**: 모바일 화면 좌우 스와이프 및 마우스 드래그를 통한 월 이동 지원
- **월/연도 빠른 선택 & '오늘' 바로가기**: 월 선택 팝오버 및 클릭 한 번으로 오늘 날짜 즉시 이동

### 2. 📝 스마트 일정 등록 & 다중/반복 입력
- **쉼표(`,`) 구분 다중 일정 동시 등록**: `운동하기, 독서, 장보기`와 같이 쉼표로 입력 시 여러 개의 일정이 개별 생성
- **다중 / 반복 일정 모달 (기간 / 반복 등록)**:
  - **연속 기간 등록 (Range)**: 시작일과 종료일을 지정하여 매일 일괄 등록
  - **매주 요일 반복 (Weekly)**: 특정 요일(예: 매주 화/목)을 선택하여 반복 일정 일괄 생성
  - **다중 날짜 선택 (Custom)**: 원하는 특정 일자들을 직접 골라 한 번에 등록
- **매일 루틴 (Daily Routines)**:
  - 매일 반복되는 루틴을 별도로 관리하며, 날짜별 완료 여부(`completedDates`, 최대 365일 보관)를 독립적으로 추적
  - 자정(00:00) 경과 시 날짜 변경을 감지해 루틴 체크 상태를 자동으로 갱신

### 3. 📄 일정 상세 & 메모 모달 (Note & Detail Modal)
- **통합 상세 뷰어 및 편집기**: 일정 카드 또는 수정(✏️) 아이콘 클릭 시 상세 모달 오픈
- **상세 메모 (Description)**: 여러 줄 텍스트 메모, 링크, 준비물, 장소 등을 자유롭게 작성 및 줄바꿈 지원
- **카드 메모 뱃지**: 메모가 존재하는 일정은 카드에 **📝 메모 뱃지** 및 첫 줄 프리뷰 표시

### 4. ⚡ 편리한 일정 관리 & 인터랙션
- **선택된 날 일정 '모두 선택' & 완료 항목 일괄 삭제**
- **우선순위 관리**: 일정별 🔴 높음, 🟡 보통, 🟢 낮음 설정 및 수정 지원
- **드래그 앤 드롭 (Drag & Drop)**: 일정 카드를 끌어다 놓아 순서 재배치 및 DB 순서 영속화
- **필터 & 정렬 & 검색**: 상태별(전체 / 진행 / 완료) 필터, 우선순위/등록순 정렬, 실시간 키워드 검색

### 5. 🔒 계정 인증 & 소셜 로그인 (Auth & OAuth 2.0)
- **소셜 로그인**: Google, 카카오톡, 네이버 OAuth 2.0 간편 로그인
- **일반 계정 회원가입/로그인**: 아이디 중복 체크, 이메일/휴대전화 인증 연동
- **비공개 일정 격리**: JWT 토큰 기반 인증으로 로그인한 본인의 개인 일정만 안전하게 보관

### 6. 👤 마이페이지 & 캘린더 환경설정
- **프로필 커스터마이징 & 생산성 통계**: 아바타/닉네임 수정, 누적 달성률(%), 연속 완수 스트릭(Streak 🔥), 이번 달 완수율 집계
- **데이터 백업 및 정리**: JSON 백업, 엑셀(CSV) 내보내기, 완료 일정 일괄 삭제
- **개인화 설정**: 달력 시작 요일(`일~토` / `월~일`), 기본 우선순위, 완료 일정 표시 방식, 화면 밀도, Warm Paper & Ink 라이트/다크 테마

### 7. 🖥️ Windows 데스크톱 바탕화면 위젯 (Electron)
- **2가지 위젯 뷰**: 바탕화면 대형 달력 뷰(`grid`)와 슬림 미니 위젯 뷰(`compact`) 즉시 전환
- **투명도 조절 & 글래스모피즘 UI**: 프레임 없는 반투명 창(30%~100% 투명도 조절)으로 바탕화면과 자연스럽게 어우러지는 디자인
- **바탕화면 레벨 고정 (`HWND_BOTTOM`) & 위치 잠금**: 다른 프로그램 창 뒤, 바탕화면 아이콘 앞에 유지되며 드래그 잠금 지원
- **시스템 브라우저 OAuth 연동**: 위젯에서 소셜 로그인 시 기본 시스템 브라우저에서 인증을 진행하고 로컬 루프백 콜백(`127.0.0.1`)으로 토큰을 자동 수신
- **위젯 ↔ 일반 창 모드 전환**: 상단 바의 `위젯 모드` 버튼 및 시스템 트레이 우클릭 메뉴를 통해 자유롭게 전환
- **시스템 트레이 & 자동 시작 & 자동 업데이트**: 부팅 시 자동 실행, 트레이 최소화, NSIS 원클릭 설치(`DailyMate-Setup.exe`) 및 `electron-updater` 자동 업데이트 지원

---

## 🛠️ 기술 스택 (Tech Stack)

| 영역 | 기술 스택 |
|---|---|
| **Frontend** | React 19, Vite 6, Tailwind CSS v4, Lucide React |
| **Desktop App** | Electron 45, Context Isolation IPC, electron-updater, NSIS |
| **Cloud Backend** | Cloudflare Workers, Cloudflare D1 (SQLite) |
| **Local Backend** | Node.js, Express 5, MySQL 8.0+ (`mysql2`), JWT, bcryptjs |

---

## 📁 프로젝트 구조

```text
├── electron/
│   ├── main.cjs            # Electron 메인 프로세스 (트레이, 위젯 창, OAuth 루프백 서버, 자동 업데이트)
│   └── preload.cjs         # Context Isolation IPC 브리지
├── worker/
│   ├── index.js            # Cloudflare Workers 진입점 및 API 라우팅
│   └── routes/             # D1 기반 인증, OAuth, 일정, 루틴 라우터
├── server/
│   ├── index.js            # 로컬 Express 서버
│   ├── db.js               # MySQL 커넥션 풀 및 테이블 마이그레이션
│   ├── middleware/         # JWT 인증 미들웨어
│   └── routes/             # 일반 인증 및 OAuth 라우터
├── src/
│   ├── components/         # UI 컴포넌트 (CalendarView, DesktopWidgetBar, AuthModal, AppDownloadModal 등)
│   ├── services/api.js     # 백엔드 API 통신 서비스
│   ├── App.jsx             # 메인 애플리케이션 상태 및 위젯/웹 뷰 분기
│   └── main.jsx            # React 진입점
├── package.json            # 의존성, Vite/Electron/Wrangler 스크립트
└── vite.config.js          # Vite 번들러 설정
```

---

## 🚀 로컬 개발 및 빌드 방법

### 1. 의존성 패키지 설치
```bash
npm install
```

### 2. 환경 변수 설정
`.env.example` 파일을 복사하여 `.env` 파일을 생성하고 DB 및 OAuth 환경 정보를 입력합니다:
```bash
cp .env.example .env
```

### 3. 실행 및 배포 스크립트
- **프론트엔드 개발 서버:** `npm run dev`
- **로컬 백엔드 API 서버:** `npm run server`
- **Electron 위젯 개발 실행:** `npm run electron:dev`
- **Electron 위젯 프로덕션 실행:** `npm run electron:prod`
- **Windows 설치 파일 빌드 (`dist_electron/DailyMate-Setup.exe`):** `npm run dist`
- **Cloudflare Workers 배포:** `npm run deploy:cf`

---

## 📄 라이선스
MIT License © [janguk-Hwang](https://github.com/janguk-Hwang)
