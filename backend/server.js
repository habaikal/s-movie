/**
 * SYAP Pro — 보안 백엔드 API 서버
 * ─────────────────────────────────────────────────────────────
 * 핵심 보안 레이어:
 *  1. Helmet     : HTTP 보안 헤더 자동 설정
 *  2. CORS       : 허용 오리진 화이트리스트 관리
 *  3. Rate Limit : API 남용 방지 (IP 기반)
 *  4. 입력 검증  : 요청 크기·파라미터 제한
 *  5. API 키     : .env 로만 관리 (절대 클라이언트 미노출)
 *  6. 스트리밍   : Server-Sent Events (SSE)
 * ─────────────────────────────────────────────────────────────
 */

import 'dotenv/config';
import express        from 'express';
import cors           from 'cors';
import helmet         from 'helmet';
import morgan         from 'morgan';
import rateLimit      from 'express-rate-limit';
import Anthropic      from '@anthropic-ai/sdk';

/* ── 환경 설정 유효성 검사 ── */
const PORT         = parseInt(process.env.PORT ?? '3001', 10);
const ANTHROPIC_KEY = process.env.ANTHROPIC_API_KEY;
const NODE_ENV     = process.env.NODE_ENV ?? 'development';

if (!ANTHROPIC_KEY && NODE_ENV === 'production') {
  console.error('❌ [FATAL] ANTHROPIC_API_KEY 환경변수가 설정되지 않았습니다.');
  process.exit(1);
}

/* ── Anthropic 클라이언트 초기화 ── */
const ai = ANTHROPIC_KEY
  ? new Anthropic({ apiKey: ANTHROPIC_KEY })
  : null;

/* ── Express 앱 초기화 ── */
const app = express();

/* ── 1. Helmet: HTTP 보안 헤더 ── */
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc:  ["'self'"],
      scriptSrc:   ["'self'"],
      styleSrc:    ["'self'", "'unsafe-inline'"],
      imgSrc:      ["'self'", 'data:', 'blob:'],
      connectSrc:  ["'self'", 'https://api.anthropic.com'],
      frameAncestors: ["'none'"],
      formAction:  ["'self'"],
    },
  },
  hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
  noSniff: true,
  xssFilter: true,
  frameguard: { action: 'deny' },
}));

/* ── 2. CORS 화이트리스트 ── */
const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? 'http://localhost:5173').split(',').map(o => o.trim());

app.use(cors({
  origin: (origin, cb) => {
    // 동일 서버 요청 (origin 없음) 또는 화이트리스트
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
    cb(new Error(`CORS: 허용되지 않은 오리진 — ${origin}`));
  },
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));

/* ── 3. Rate Limiting ── */
const globalLimit = rateLimit({
  windowMs: 60_000,          // 1분
  max:      100,             // IP당 100요청
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: '너무 많은 요청입니다. 잠시 후 다시 시도해주세요.' },
});

const aiLimit = rateLimit({
  windowMs: 60_000,
  max:      20,              // AI 엔드포인트는 분당 20회
  message:  { error: 'AI 요청 한도 초과. 잠시 후 다시 시도해주세요.' },
});

app.use(globalLimit);

/* ── 4. 요청 파싱 + 로깅 ── */
app.use(express.json({ limit: '64kb' }));  // 요청 크기 제한 (LFI/DoS 방지)
app.use(morgan(NODE_ENV === 'production' ? 'combined' : 'dev'));

/* ── X-Powered-By 숨김 (핑거프린팅 방지) ── */
app.disable('x-powered-by');

/* ════════════════════════════════════════════════════
   헬스체크
════════════════════════════════════════════════════ */
app.get('/api/health', (req, res) => {
  res.json({
    status:  'ok',
    version: '2.0.0',
    ai_ready: !!ai,
    env:     NODE_ENV,
    ts:      new Date().toISOString(),
  });
});

/* ════════════════════════════════════════════════════
   AI 스트리밍 엔드포인트 (SSE)
   POST /api/ai/stream
   Body: { system: string, user: string }
════════════════════════════════════════════════════ */
app.post('/api/ai/stream', aiLimit, async (req, res) => {
  const { system, user } = req.body ?? {};

  /* 입력 검증 */
  if (!system || !user) {
    return res.status(400).json({ error: 'system, user 필드가 필요합니다.' });
  }
  if (typeof system !== 'string' || typeof user !== 'string') {
    return res.status(400).json({ error: '잘못된 입력 타입입니다.' });
  }

  /* API 키 없으면 Mock 스트림 반환 */
  if (!ai) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    const mockText = '[데모 모드] ANTHROPIC_API_KEY가 설정되지 않았습니다. 실제 AI 응답은 .env 파일에 API 키를 설정하세요.';
    res.write(`data: ${JSON.stringify({ delta: { text: mockText } })}\n\n`);
    res.end();
    return;
  }

  /* SSE 헤더 설정 */
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');  // Nginx 버퍼링 비활성화

  try {
    const stream = await ai.messages.stream({
      model:      'claude-opus-4-5',
      max_tokens: 4096,
      system:     String(system).slice(0, 2000),
      messages:   [{ role: 'user', content: String(user).slice(0, 5000) }],
    });

    for await (const chunk of stream) {
      if (chunk.type === 'content_block_delta' && chunk.delta?.type === 'text_delta') {
        res.write(`data: ${JSON.stringify({ delta: { text: chunk.delta.text } })}\n\n`);
      }
    }
    res.end();

  } catch (e) {
    const msg = NODE_ENV === 'production' ? 'AI 서비스 오류' : e.message;
    console.error('[AI Stream Error]', e.message);
    if (!res.headersSent) {
      res.status(502).json({ error: msg });
    } else {
      res.write(`data: ${JSON.stringify({ error: msg })}\n\n`);
      res.end();
    }
  }
});

/* ════════════════════════════════════════════════════
   AI JSON 엔드포인트
   POST /api/ai/json
   Body: { system: string, user: string, type: string }
════════════════════════════════════════════════════ */
app.post('/api/ai/json', aiLimit, async (req, res) => {
  const { system, user, type } = req.body ?? {};

  if (!system || !user) {
    return res.status(400).json({ error: 'system, user 필드가 필요합니다.' });
  }

  /* API 키 없으면 빈 응답 (클라이언트가 Mock으로 폴백) */
  if (!ai) {
    return res.status(503).json({ error: 'AI 서비스를 사용할 수 없습니다. ANTHROPIC_API_KEY를 설정하세요.' });
  }

  try {
    const msg = await ai.messages.create({
      model:      'claude-opus-4-5',
      max_tokens: 2048,
      system:     String(system).slice(0, 2000),
      messages:   [{ role: 'user', content: String(user).slice(0, 5000) }],
    });

    const raw = msg.content[0]?.text ?? '{}';

    /* JSON 파싱 (보안: eval 절대 사용 금지) */
    const jsonMatch = raw.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    if (!jsonMatch) {
      return res.status(502).json({ error: 'AI가 JSON을 반환하지 않았습니다.' });
    }

    const parsed = JSON.parse(jsonMatch[0]);
    res.json(parsed);

  } catch (e) {
    const msg = NODE_ENV === 'production' ? 'JSON 파싱 실패' : e.message;
    console.error('[AI JSON Error]', e.message);
    res.status(502).json({ error: msg });
  }
});

/* ══ 404 핸들러 ══ */
app.use((req, res) => {
  res.status(404).json({ error: '요청한 리소스를 찾을 수 없습니다.' });
});

/* ══ 전역 에러 핸들러 (스택 트레이스 클라이언트 노출 방지) ══ */
app.use((err, req, res, _next) => {
  console.error('[Server Error]', err.message);
  res.status(err.status ?? 500).json({
    error: NODE_ENV === 'production' ? '서버 오류가 발생했습니다.' : err.message,
  });
});

/* ════════════════════════════════════════════════════
   서버 시작
════════════════════════════════════════════════════ */
app.listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════════════╗
  ║   SYAP Pro Backend v2.0             ║
  ║   http://localhost:${PORT}             ║
  ║   ENV: ${NODE_ENV.padEnd(28)}║
  ║   AI:  ${(ai ? '✅ Connected' : '⚠️  Mock Mode (no API key)').padEnd(28)}║
  ╚══════════════════════════════════════╝
  `);
});
