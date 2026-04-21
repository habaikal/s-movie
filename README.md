# 🎬 SYAP Pro — 시니어 YouTube 자동화 플랫폼

> **Senior YouTube Automation Platform** — AI 기반 시니어 콘텐츠 자동 생성·배포 시스템

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-green)](https://nodejs.org)
[![React](https://img.shields.io/badge/React-18-blue)](https://react.dev)
[![Security](https://img.shields.io/badge/Security-Hardened-red)](#보안-아키텍처)

---

## ✨ 주요 기능

| 기능 | 설명 |
|------|------|
| 📖 사연 수집 | 시니어 사연 등록 + 컴플라이언스 자동 검사 |
| ✍️ AI 대본 생성 | Claude AI 스트리밍 대본 (8챕터 구조) |
| 🎯 훅 스코어 엔진 | 긴장감·공감도·궁금증·종합 점수 분석 |
| 🎬 제작 가이드 | 씬별 이미지 프롬프트 + TTS 감정 지시사항 |
| 🚀 다국어 SEO | 한국·일본·대만·베트남 자동 최적화 |
| 🏪 마켓플레이스 | 사연 거래 플랫폼 (구매/판매) |

---

## 🏗️ 디렉토리 구조

```
s-movie/
├── frontend/              # React + Vite 프론트엔드
│   ├── src/
│   │   ├── App.jsx        # 메인 애플리케이션
│   │   ├── main.jsx       # 진입점 + 보안 초기화
│   │   ├── index.css      # 디자인 시스템
│   │   └── utils/
│   │       └── api.js     # 보안 API 레이어 (Rate Limit, Sanitize)
│   ├── index.html         # CSP 헤더 포함 엔트리
│   ├── vite.config.js     # 난독화·최적화 빌드 설정
│   └── package.json
│
├── backend/               # Express 백엔드 프록시 서버
│   ├── server.js          # Helmet·CORS·RateLimit 보안 서버
│   ├── .env.example       # 환경변수 예시
│   └── package.json
│
├── .gitignore             # .env, node_modules 제외
└── README.md
```

---

## 🚀 빠른 시작

### 1. 저장소 클론

```bash
git clone https://github.com/habaikal/s-movie.git
cd s-movie
```

### 2. 백엔드 설정

```bash
cd backend
npm install

# .env 파일 생성
cp .env.example .env
# .env 파일을 열어 ANTHROPIC_API_KEY 입력
notepad .env

# 백엔드 실행
npm run dev
```

### 3. 프론트엔드 설정 (새 터미널)

```bash
cd frontend
npm install
npm run dev
```

### 4. 브라우저에서 접속

```
http://localhost:5173
```

> 💡 **API 키 없이도 동작합니다!** — Mock 데이터 폴백 모드로 전체 기능을 미리보기할 수 있습니다.

---

## 🔒 보안 아키텍처

```
[브라우저 클라이언트]
      │  (API 키 절대 미노출)
      │  /api/ai/stream  (SSE)
      ▼  /api/ai/json
[Express 백엔드 서버]
      │  Rate Limiting (IP당 분당 20회)
      │  Helmet (HTTP 보안 헤더)
      │  CORS 화이트리스트
      │  입력 검증 + 크기 제한 (64KB)
      ▼
[Anthropic Claude API]
```

### 적용된 보안 조치

| 항목 | 내용 |
|------|------|
| **API 키 보호** | `.env`에만 저장, 클라이언트 코드에 미포함 |
| **HTTP 헤더** | Helmet (HSTS, X-Frame-Options, CSP, NoSniff) |
| **CORS** | 허용 오리진 화이트리스트 방식 |
| **Rate Limit** | 전체 100req/min, AI 엔드포인트 20req/min |
| **입력 새니타이징** | XSS 방지 + 최대 길이 제한 |
| **코드 난독화** | Terser 최소화 + 소스맵 제거 (프로덕션) |
| **리버스 엔지니어링 방지** | 청크 해싱 + 콘솔 로그 제거 |
| **React DevTools** | 프로덕션 빌드에서 비활성화 |

---

## 📡 API 엔드포인트

| Method | Path | 설명 |
|--------|------|------|
| GET | `/api/health` | 서버 상태 확인 |
| POST | `/api/ai/stream` | AI 대본 스트리밍 (SSE) |
| POST | `/api/ai/json` | AI JSON 구조화 응답 |

---

## 🔧 환경변수 (.env)

```env
# 필수
ANTHROPIC_API_KEY=sk-ant-api03-...   # Claude API 키
PORT=3001
NODE_ENV=development

# 선택
ALLOWED_ORIGINS=http://localhost:5173
YOUTUBE_API_KEY=                       # YouTube 자동 업로드
ELEVENLABS_API_KEY=                    # TTS 음성 합성
```

---

## 🌍 다국어 지원

| 국가 | 언어 | 최적 업로드 시간 |
|------|------|-----------------|
| 🇰🇷 한국 | 한국어 | 화/목 오후 6시 |
| 🇯🇵 일본 | 일본어 | 화/목 오후 7시 |
| 🇹🇼 대만 | 번자체 | 화/목 오후 8시 |
| 🇻🇳 베트남 | 베트남어 | 화/목 오후 8시 |

---

## 🛠️ 기술 스택

### 프론트엔드
- **React 18** — UI 컴포넌트
- **Vite 5** — 빌드 도구 + 개발 서버 프록시
- **Vanilla CSS** — CSS 변수 기반 디자인 시스템

### 백엔드
- **Express.js** — REST API 서버
- **Helmet** — HTTP 보안 헤더
- **express-rate-limit** — API 남용 방지
- **CORS** — 오리진 화이트리스트

### AI
- **Claude Opus 4.5** — 대본 생성, 훅 스코어, SEO 최적화
- **SSE 스트리밍** — 실시간 대본 생성

---

## 📝 라이선스

MIT License — © 2024 SYAP Platform
