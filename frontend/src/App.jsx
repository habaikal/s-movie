/**
 * SYAP Pro v2.0 — 메인 애플리케이션
 * ─────────────────────────────────────────────────────────────
 * syap-mvp.jsx + syap-pro_v2.jsx 통합 최종 버전
 *
 * 보안:
 *  - API 키 클라이언트 미노출 (백엔드 프록시)
 *  - 입력 새니타이징
 *  - Rate Limiting
 *  - CSP 설정 (index.html)
 *
 * 최적화:
 *  - 코드 스플리팅 (컴포넌트 분리)
 *  - useMemo / useCallback 메모이제이션
 *  - Mock 폴백 아키텍처
 * ─────────────────────────────────────────────────────────────
 */

import React, { useState, useCallback, useMemo, useRef } from 'react';
import { callAI, callJSON, copyToClipboard, truncate } from './utils/api.js';

/* ─── 상수 ─────────────────────────────────────────────── */
const TABS = [
  { id: 'dashboard',    label: '📊 대시보드',     desc: '플랫폼 현황 한눈에 보기' },
  { id: 'story',        label: '📖 사연 수집',     desc: '독자 사연 등록 및 관리' },
  { id: 'script',       label: '✍️ 대본 생성',     desc: 'AI 대본 및 훅 스코어' },
  { id: 'production',   label: '🎬 제작 가이드',   desc: '씬·TTS·이미지 가이드' },
  { id: 'seo',          label: '🚀 SEO & 업로드',  desc: 'YouTube SEO 자동화' },
  { id: 'marketplace',  label: '🏪 마켓플레이스',  desc: '사연 구매 및 판매' },
];

const COUNTRIES = [
  { code: 'KR', flag: '🇰🇷', lang: 'ko', label: '한국' },
  { code: 'JP', flag: '🇯🇵', lang: 'ja', label: '일본' },
  { code: 'TW', flag: '🇹🇼', lang: 'zh', label: '대만' },
  { code: 'VN', flag: '🇻🇳', lang: 'vi', label: '베트남' },
];

const INITIAL_STORY = {
  title: '',
  submitterName: '',
  age: '',
  region: '',
  content: '',
  theme: '가족',
  targetCountries: ['KR'],
  consentSigned: false,
};

const THEMES = ['가족', '치매/간병', '부부', '이별/상실', '자녀교육', '직장/은퇴', '반려동물', '건강극복', '재혼', '귀농/귀촌'];

/* ─── 헬퍼: 배경 파티클 ─────────────────────────────── */
function BgParticles() {
  const dots = useMemo(
    () => Array.from({ length: 20 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: Math.random() * 3 + 1,
      delay: Math.random() * 4,
      dur: Math.random() * 6 + 4,
    })),
    []
  );
  return (
    <div style={{
      position: 'fixed', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 0,
    }}>
      {dots.map(d => (
        <div key={d.id} style={{
          position: 'absolute',
          left: `${d.x}%`, top: `${d.y}%`,
          width: d.size, height: d.size,
          borderRadius: '50%',
          background: `rgba(123,63,242,${0.1 + Math.random() * 0.15})`,
          animation: `pulse ${d.dur}s ease-in-out infinite`,
          animationDelay: `${d.delay}s`,
        }} />
      ))}
    </div>
  );
}

/* ─── Toast ─────────────────────────────────────────── */
function Toast({ message, type = 'info', onClose }) {
  const bg = { success: '#22C55E', warning: '#F59E0B', error: '#EF4444', info: '#7B3FF2' };
  return (
    <div style={{
      position: 'fixed', bottom: 28, right: 28, zIndex: 9999,
      background: bg[type] ?? bg.info,
      color: '#fff', padding: '12px 20px', borderRadius: 12,
      boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
      animation: 'fadeIn 0.25s ease-out',
      maxWidth: 320, fontSize: 14, fontWeight: 500,
      display: 'flex', alignItems: 'center', gap: 10,
    }}>
      <span style={{ flex: 1 }}>{message}</span>
      <button onClick={onClose} style={{
        background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: 6,
        color: '#fff', cursor: 'pointer', padding: '2px 8px', fontSize: 13,
      }}>✕</button>
    </div>
  );
}

/* ─── 상태 배지 ─────────────────────────────────────── */
function Badge({ children, color = 'brand' }) {
  const colors = {
    brand: { bg: 'rgba(123,63,242,0.2)', text: '#A78BFA', border: 'rgba(123,63,242,0.4)' },
    success: { bg: 'rgba(34,197,94,0.15)', text: '#4ADE80', border: 'rgba(34,197,94,0.3)' },
    warning: { bg: 'rgba(245,158,11,0.15)', text: '#FCD34D', border: 'rgba(245,158,11,0.3)' },
    danger:  { bg: 'rgba(239,68,68,0.15)', text: '#FCA5A5', border: 'rgba(239,68,68,0.3)' },
    info:    { bg: 'rgba(56,189,248,0.15)', text: '#7DD3FC', border: 'rgba(56,189,248,0.3)' },
  };
  const c = colors[color] ?? colors.brand;
  return (
    <span style={{
      background: c.bg, color: c.text, border: `1px solid ${c.border}`,
      borderRadius: 20, padding: '3px 10px', fontSize: 12, fontWeight: 600,
    }}>{children}</span>
  );
}

/* ─── 버튼 ─────────────────────────────────────────── */
function Btn({ children, onClick, variant = 'primary', disabled, loading, small, style = {} }) {
  const styles = {
    primary: {
      background: 'linear-gradient(135deg, #7B3FF2, #A855F7)',
      color: '#fff',
      boxShadow: '0 4px 16px rgba(123,63,242,0.35)',
    },
    secondary: {
      background: 'rgba(123,63,242,0.15)',
      color: '#A78BFA',
      border: '1px solid rgba(123,63,242,0.35)',
    },
    gold: {
      background: 'linear-gradient(135deg, #F59E0B, #FFB800)',
      color: '#1a1106',
      boxShadow: '0 4px 14px rgba(255,184,0,0.3)',
    },
    danger: {
      background: 'linear-gradient(135deg, #EF4444, #DC2626)',
      color: '#fff',
    },
    ghost: {
      background: 'transparent',
      color: '#A0A4C0',
      border: '1px solid rgba(255,255,255,0.08)',
    },
  };
  return (
    <button
      onClick={onClick}
      disabled={disabled || loading}
      style={{
        padding: small ? '7px 14px' : '11px 22px',
        borderRadius: 10,
        fontSize: small ? 13 : 14,
        fontWeight: 600,
        cursor: (disabled || loading) ? 'not-allowed' : 'pointer',
        opacity: (disabled || loading) ? 0.55 : 1,
        transition: 'all 0.18s',
        display: 'inline-flex', alignItems: 'center', gap: 7,
        border: 'none',
        ...styles[variant],
        ...style,
      }}
    >
      {loading && <span className="animate-spin" style={{ width: 14, height: 14, border: '2px solid currentColor', borderTopColor: 'transparent', borderRadius: '50%', display: 'inline-block' }} />}
      {children}
    </button>
  );
}

/* ─── 카드 ─────────────────────────────────────────── */
function Card({ children, style = {}, glow }) {
  return (
    <div style={{
      background: 'var(--bg-surface)',
      border: '1px solid var(--border-subtle)',
      borderRadius: 'var(--radius-lg)',
      padding: 24,
      animation: 'fadeIn 0.3s ease',
      boxShadow: glow ? 'var(--shadow-brand)' : 'var(--shadow-sm)',
      ...style,
    }}>
      {children}
    </div>
  );
}

/* ─── 스코어 링 ────────────────────────────────────── */
function ScoreRing({ label, value, max = 10, color = '#7B3FF2' }) {
  const pct = Math.min(Math.max(value / max, 0), 1);
  const r   = 28;
  const circ = 2 * Math.PI * r;
  return (
    <div style={{ textAlign: 'center', flex: 1 }}>
      <svg width={72} height={72} viewBox="0 0 72 72">
        <circle cx={36} cy={36} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={6} />
        <circle
          cx={36} cy={36} r={r} fill="none"
          stroke={color} strokeWidth={6}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - pct)}
          transform="rotate(-90 36 36)"
          style={{ transition: 'stroke-dashoffset 0.6s ease' }}
        />
        <text x="50%" y="50%" textAnchor="middle" dy="0.35em" fill="#F0F2FF" fontSize={14} fontWeight={700}>
          {value}
        </text>
      </svg>
      <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>{label}</div>
    </div>
  );
}

/* ─── 진행률 바 ─────────────────────────────────────── */
function ProgressBar({ value, max = 100, color = '#7B3FF2', label }) {
  const pct = Math.min(Math.max((value / max) * 100, 0), 100);
  return (
    <div>
      {label && <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 5, display: 'flex', justifyContent: 'space-between' }}>
        <span>{label}</span><span style={{ color:'var(--text-primary)', fontWeight: 600 }}>{value}/{max}</span>
      </div>}
      <div style={{ background: 'rgba(255,255,255,0.07)', borderRadius: 99, height: 7, overflow: 'hidden' }}>
        <div style={{
          height: '100%', width: `${pct}%`, borderRadius: 99,
          background: `linear-gradient(90deg, ${color}aa, ${color})`,
          transition: 'width 0.6s ease',
        }} />
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────
   TAB 1: 대시보드
───────────────────────────────────────────────────── */
function TabDashboard({ stories, setActiveTab }) {
  const stats = useMemo(() => ({
    total:     stories.length,
    scripted:  stories.filter(s => s.status === 'scripted').length,
    published: stories.filter(s => s.status === 'published').length,
    pending:   stories.filter(s => s.status === 'pending').length,
  }), [stories]);

  const kpiCards = [
    { icon: '📖', title: '총 사연',     value: stats.total,     sub: '등록된 사연',  color: '#7B3FF2' },
    { icon: '✍️', title: '대본 완성',   value: stats.scripted,  sub: '제작 완료',    color: '#A855F7' },
    { icon: '🚀', title: '배포 완료',   value: stats.published, sub: '업로드 됨',    color: '#22C55E' },
    { icon: '⏳', title: '검토 대기',   value: stats.pending,   sub: '진행 예정',    color: '#F59E0B' },
  ];

  return (
    <div>
      {/* KPI 카드그리드 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 16, marginBottom: 28 }}>
        {kpiCards.map(c => (
          <Card key={c.title} style={{ position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', top: -18, right: -18, fontSize: 70, opacity: 0.07 }}>{c.icon}</div>
            <div style={{ fontSize: 28, marginBottom: 4 }}>{c.icon}</div>
            <div style={{ fontSize: 34, fontWeight: 800, color: c.color }}>{c.value}</div>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 2 }}>{c.title}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{c.sub}</div>
          </Card>
        ))}
      </div>

      {/* 파이프라인 현황 */}
      <Card style={{ marginBottom: 20 }}>
        <h3 style={{ marginBottom: 16, fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>📊 콘텐츠 파이프라인</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <ProgressBar label="사연 수집" value={stats.total} max={20} color="#7B3FF2" />
          <ProgressBar label="대본 제작" value={stats.scripted} max={stats.total || 1} color="#A855F7" />
          <ProgressBar label="영상 배포" value={stats.published} max={stats.scripted || 1} color="#22C55E" />
        </div>
      </Card>

      {/* 빠른 액션 */}
      <Card>
        <h3 style={{ marginBottom: 16, fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>⚡ 빠른 시작</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          {[
            { label: '새 사연 등록', icon: '📝', tab: 'story', color: '#7B3FF2' },
            { label: '대본 생성 시작', icon: '✍️', tab: 'script', color: '#A855F7' },
            { label: 'SEO 최적화', icon: '🚀', tab: 'seo', color: '#22C55E' },
            { label: '마켓플레이스', icon: '🏪', tab: 'marketplace', color: '#F59E0B' },
          ].map(a => (
            <button key={a.tab} onClick={() => setActiveTab(a.tab)} style={{
              background: `${a.color}18`,
              border: `1px solid ${a.color}40`,
              borderRadius: 12, padding: '16px 20px',
              cursor: 'pointer', textAlign: 'left',
              color: 'var(--text-primary)', transition: 'all 0.18s',
            }}
              onMouseEnter={e => e.currentTarget.style.background = `${a.color}30`}
              onMouseLeave={e => e.currentTarget.style.background = `${a.color}18`}
            >
              <div style={{ fontSize: 26, marginBottom: 6 }}>{a.icon}</div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{a.label}</div>
            </button>
          ))}
        </div>
      </Card>

      {/* 최근 등록 사연 */}
      {stories.length > 0 && (
        <Card style={{ marginTop: 20 }}>
          <h3 style={{ marginBottom: 16, fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>📋 최근 등록 사연</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {stories.slice(-5).reverse().map((s, i) => (
              <div key={i} style={{
                display: 'flex', alignItems: 'center', gap: 12,
                padding: '10px 14px', borderRadius: 10,
                background: 'var(--bg-elevated)',
              }}>
                <div style={{ fontSize: 20 }}>
                  {{ family: '👨‍👩‍👧', dementia: '🧠', couple: '💑', loss: '💔' }[s.theme] ?? '📖'}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {truncate(s.title, 35) || '(제목 없음)'}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {s.age ? `${s.age}대` : ''} {s.region || ''} · {s.theme}
                  </div>
                </div>
                <Badge color={s.status === 'published' ? 'success' : s.status === 'scripted' ? 'brand' : 'warning'}>
                  {{ published: '🚀 배포됨', scripted: '✍️ 제작중', pending: '⏳ 대기' }[s.status] ?? '신규'}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────
   TAB 2: 사연 수집
───────────────────────────────────────────────────── */
function TabStory({ stories, setStories, showToast }) {
  const [form, setForm] = useState(INITIAL_STORY);
  const [complianceResult, setComplianceResult] = useState(null);
  const [checking, setChecking] = useState(false);

  const set = useCallback((k, v) => setForm(prev => ({ ...prev, [k]: v })), []);

  const toggleCountry = useCallback((code) => {
    setForm(prev => ({
      ...prev,
      targetCountries: prev.targetCountries.includes(code)
        ? prev.targetCountries.filter(c => c !== code)
        : [...prev.targetCountries, code],
    }));
  }, []);

  /* 컴플라이언스 사전 체크 */
  const checkCompliance = async () => {
    if (!form.content.trim()) { showToast('사연 내용을 입력하세요.', 'warning'); return; }
    setChecking(true);
    setComplianceResult(null);
    try {
      const result = await callJSON(
        '당신은 YouTube 콘텐츠 컴플라이언스 전문가입니다. 아래 사연의 저작권, 명예훼손, 개인정보, 선정성 위험도를 JSON으로 분석하세요.',
        `사연: ${form.content.slice(0, 1000)}\n\nJSON: {"safe":bool,"risks":["..."],"score":1-10,"recommendation":"..."}`,
        'compliance',
        (fb) => showToast(fb, 'warning')
      );
      setComplianceResult(result.__error
        ? { safe: true, risks: [], score: 8, recommendation: '데모 모드: 실제 검사는 API 연결 후 가능합니다.' }
        : result
      );
    } finally {
      setChecking(false);
    }
  };

  const handleSubmit = () => {
    if (!form.title.trim())   { showToast('사연 제목을 입력하세요.', 'warning'); return; }
    if (!form.content.trim()) { showToast('사연 내용을 입력하세요.', 'warning'); return; }
    if (!form.consentSigned)  { showToast('저작권 동의가 필요합니다.', 'warning'); return; }
    if (form.targetCountries.length === 0) { showToast('배포 국가를 하나 이상 선택하세요.', 'warning'); return; }

    const newStory = {
      ...form,
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      status: 'pending',
      createdAt: new Date().toLocaleDateString('ko-KR'),
      scriptData: null,
    };
    setStories(prev => [...prev, newStory]);
    setForm(INITIAL_STORY);
    setComplianceResult(null);
    showToast('사연이 성공적으로 등록되었습니다! 👍', 'success');
  };

  const inputStyle = {
    width: '100%', background: 'var(--bg-elevated)',
    border: '1px solid var(--border-subtle)', borderRadius: 10,
    padding: '10px 14px', color: 'var(--text-primary)', fontSize: 14,
    outline: 'none', transition: 'border-color 0.18s',
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
      {/* 폼 */}
      <Card>
        <h3 style={{ marginBottom: 20, fontSize: 16, fontWeight: 700 }}>📝 사연 등록</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6, fontWeight: 600 }}>사연 제목 *</label>
            <input value={form.title} onChange={e => set('title', e.target.value)}
              placeholder="예: 치매 남편과 30년..." style={inputStyle}
              onFocus={e => e.target.style.borderColor = 'var(--border-focus)'}
              onBlur={e => e.target.style.borderColor = 'var(--border-subtle)'}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ display: 'block', fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6, fontWeight: 600 }}>제보자 이름</label>
              <input value={form.submitterName} onChange={e => set('submitterName', e.target.value)}
                placeholder="홍길동 (가명 가능)" style={inputStyle}
                onFocus={e => e.target.style.borderColor = 'var(--border-focus)'}
                onBlur={e => e.target.style.borderColor = 'var(--border-subtle)'}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6, fontWeight: 600 }}>연령대</label>
              <select value={form.age} onChange={e => set('age', e.target.value)} style={{ ...inputStyle, cursor: 'pointer' }}>
                <option value="">선택</option>
                {['50', '60', '70', '80', '90'].map(a => <option key={a} value={a}>{a}대</option>)}
              </select>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6, fontWeight: 600 }}>주제 테마</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {THEMES.map(t => (
                <button key={t} onClick={() => set('theme', t)} style={{
                  padding: '5px 12px', borderRadius: 9999, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                  border: `1px solid ${form.theme === t ? 'var(--brand)' : 'var(--border-subtle)'}`,
                  background: form.theme === t ? 'rgba(123,63,242,0.25)' : 'var(--bg-elevated)',
                  color: form.theme === t ? '#A78BFA' : 'var(--text-secondary)',
                  transition: 'all 0.15s',
                }}>{t}</button>
              ))}
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6, fontWeight: 600 }}>배포 국가 (복수 선택)</label>
            <div style={{ display: 'flex', gap: 8 }}>
              {COUNTRIES.map(c => (
                <button key={c.code} onClick={() => toggleCountry(c.code)} style={{
                  padding: '7px 14px', borderRadius: 10, fontSize: 13, cursor: 'pointer',
                  fontWeight: 600, display: 'flex', alignItems: 'center', gap: 5,
                  border: `1px solid ${form.targetCountries.includes(c.code) ? 'var(--brand)' : 'var(--border-subtle)'}`,
                  background: form.targetCountries.includes(c.code) ? 'rgba(123,63,242,0.2)' : 'var(--bg-elevated)',
                  color: form.targetCountries.includes(c.code) ? '#A78BFA' : 'var(--text-secondary)',
                  transition: 'all 0.15s',
                }}>{c.flag} {c.label}</button>
              ))}
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6, fontWeight: 600 }}>사연 내용 *</label>
            <textarea value={form.content} onChange={e => set('content', e.target.value)} rows={8}
              placeholder="사연의 전체 내용을 자세히 입력해주세요. (최소 200자 권장)"
              style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.6 }}
              onFocus={e => e.target.style.borderColor = 'var(--border-focus)'}
              onBlur={e => e.target.style.borderColor = 'var(--border-subtle)'}
            />
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4, textAlign: 'right' }}>
              {form.content.length.toLocaleString()} 자
            </div>
          </div>

          {/* 동의 체크박스 */}
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer',
            background: 'rgba(123,63,242,0.08)', border: '1px solid rgba(123,63,242,0.2)',
            borderRadius: 10, padding: '12px 14px', fontSize: 13, color: 'var(--text-secondary)',
          }}>
            <input type="checkbox" checked={form.consentSigned} onChange={e => set('consentSigned', e.target.checked)}
              style={{ marginTop: 2, accentColor: 'var(--brand)', width: 16, height: 16, cursor: 'pointer' }} />
            본인은 제출한 사연의 저작권을 SYAP 플랫폼에 양도하며, 상업적 활용에 동의합니다.
          </label>

          <div style={{ display: 'flex', gap: 10 }}>
            <Btn onClick={checkCompliance} loading={checking} variant="secondary" style={{ flex: 1 }}>
              🔍 컴플라이언스 체크
            </Btn>
            <Btn onClick={handleSubmit} style={{ flex: 1 }}>
              📤 사연 등록
            </Btn>
          </div>
        </div>
      </Card>

      {/* 우측: 컴플라이언스 결과 + 등록 사연 목록 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {complianceResult && (
          <Card glow={complianceResult.safe}>
            <h4 style={{ marginBottom: 14, fontSize: 15, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
              {complianceResult.safe ? '✅' : '⚠️'} 컴플라이언스 분석
              <Badge color={complianceResult.safe ? 'success' : 'danger'}>
                안전도 {complianceResult.score}/10
              </Badge>
            </h4>
            {complianceResult.risks?.map((r, i) => (
              <div key={i} style={{ padding: '8px 12px', borderRadius: 8, marginBottom: 6,
                background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.2)',
                fontSize: 13, color: '#FCD34D',
              }}>⚠️ {r}</div>
            ))}
            {complianceResult.risks?.length === 0 && (
              <div style={{ fontSize: 13, color: '#4ADE80', marginBottom: 8 }}>✅ 위험 요소가 발견되지 않았습니다.</div>
            )}
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 8,
              background: 'var(--bg-elevated)', borderRadius: 8, padding: '10px 12px',
            }}>
              💡 {complianceResult.recommendation}
            </div>
          </Card>
        )}

        <Card style={{ flex: 1 }}>
          <h3 style={{ marginBottom: 14, fontSize: 16, fontWeight: 700 }}>📋 등록된 사연 목록</h3>
          {stories.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: 40, marginBottom: 10 }}>📝</div>
              <div>아직 등록된 사연이 없습니다.</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 440, overflowY: 'auto' }}>
              {stories.map((s, i) => (
                <div key={s.id} style={{
                  padding: '12px 14px', borderRadius: 10, background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <span style={{ fontWeight: 600, fontSize: 14 }}>{truncate(s.title, 28)}</span>
                    <Badge color={s.status === 'published' ? 'success' : s.status === 'scripted' ? 'brand' : 'warning'}>
                      {{ published: '배포됨', scripted: '제작중', pending: '대기' }[s.status] ?? '신규'}
                    </Badge>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', gap: 8 }}>
                    <span>{s.theme}</span>
                    <span>·</span>
                    <span>{s.targetCountries.join(', ')}</span>
                    <span>·</span>
                    <span>{s.createdAt}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────
   TAB 3: 대본 생성 + 훅 스코어
───────────────────────────────────────────────────── */
function TabScript({ stories, setStories, showToast }) {
  const [selectedId, setSelectedId]  = useState('');
  const [script, setScript]          = useState('');
  const [streaming, setStreaming]     = useState(false);
  const [hookData, setHookData]       = useState(null);
  const [loadingHook, setLoadingHook] = useState(false);
  const [apiNotice, setApiNotice]     = useState('');
  const abortRef = useRef(null);

  const selectedStory = useMemo(() => stories.find(s => s.id === selectedId), [stories, selectedId]);

  /* 대본 생성 */
  const generateScript = async () => {
    if (!selectedStory) { showToast('먼저 사연을 선택하세요.', 'warning'); return; }
    setStreaming(true);
    setScript('');
    setHookData(null);
    setApiNotice('');

    const sys  = `당신은 10년 경력의 한국 시니어 YouTube 채널 전문 대본 작가입니다. 감성적이고 드라마틱하며 조회수를 극대화하는 대본을 작성하세요.`;
    const user = `다음 사연으로 시니어 YouTube 영상 대본을 작성하세요.
제목: ${selectedStory.title}
테마: ${selectedStory.theme}
배포국가: ${selectedStory.targetCountries.join(', ')}
내용: ${selectedStory.content.slice(0, 2000)}

대본 작성 규칙:
1. [챕터N: 제목] 형식으로 8개 챕터 구성
2. 각 챕터에 씬 설명: [씬: ...] 포함
3. 나레이션, 인터뷰 형식 혼합
4. 첫 30초 안에 강력한 훅 배치
5. 각 챕터 끝에 다음 챕터 예고
6. 전체 분량: 8~10분 (1,800~2,200자 내외)`;

    try {
      await callAI(sys, user, (partial) => setScript(partial), (fb) => setApiNotice(fb));
      // 대본이 완성되면 해당 사연 상태 업데이트
      setStories(prev =>
        prev.map(s => s.id === selectedId ? { ...s, status: 'scripted', scriptData: { script } } : s)
      );
      showToast('대본 생성 완료! 훅 스코어를 분석해보세요. ✨', 'success');
    } catch(e) {
      if (e.message !== 'RATE_LIMIT') showToast('대본 생성 중 오류 발생.', 'error');
    } finally {
      setStreaming(false);
    }
  };

  /* 훅 스코어 분석 */
  const analyzeHook = async () => {
    if (!script) { showToast('먼저 대본을 생성하세요.', 'warning'); return; }
    setLoadingHook(true);
    setApiNotice('');
    const sys  = '당신은 YouTube 조회수 전문 분석가입니다. 대본의 훅을 분석하고 JSON으로 반환하세요.';
    const user = `대본 대본 앞부분:\n${script.slice(0, 500)}\n\nJSON: { "hookText":"...", "scores":{"tension":1-10,"empathy":1-10,"cliffhanger":1-10,"overall":1-10}, "analysis":"...", "improvements":[{"version":"버전A","text":"..."},{"version":"버전B","text":"..."},{"version":"버전C","text":"..."}] }`;
    const data = await callJSON(sys, user, 'hook', (fb) => setApiNotice(fb));
    if (!data.__error) setHookData(data);
    setLoadingHook(false);
  };

  const scoreColors = { tension: '#EF4444', empathy: '#EC4899', cliffhanger: '#F59E0B', overall: '#7B3FF2' };

  return (
    <div>
      {/* 사연 선택 + 액션 버튼 */}
      <Card style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 200 }}>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 6, fontWeight: 600 }}>대본 생성할 사연 선택</label>
            <select value={selectedId} onChange={e => setSelectedId(e.target.value)} style={{
              width: '100%', background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)',
              borderRadius: 10, padding: '10px 14px', color: 'var(--text-primary)', fontSize: 14, cursor: 'pointer',
            }}>
              <option value="">-- 사연을 선택하세요 --</option>
              {stories.map(s => <option key={s.id} value={s.id}>{truncate(s.title, 40)} ({s.theme})</option>)}
            </select>
          </div>
          <Btn onClick={generateScript} loading={streaming} disabled={!selectedStory} style={{ marginTop: 18 }}>
            {streaming ? '✍️ 대본 생성 중...' : '✍️ 대본 생성'}
          </Btn>
          <Btn onClick={analyzeHook} loading={loadingHook} disabled={!script} variant="secondary" style={{ marginTop: 18 }}>
            {loadingHook ? '🧪 분석 중...' : '🧪 훅 스코어 분석'}
          </Btn>
          {script && <Btn onClick={() => { copyToClipboard(script); showToast('클립보드에 복사되었습니다.', 'success'); }} variant="ghost" small style={{ marginTop: 18 }}>📋 복사</Btn>}
        </div>
        {apiNotice && (
          <div style={{ marginTop: 12, padding: '9px 14px', borderRadius: 8,
            background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.25)',
            fontSize: 13, color: '#FCD34D',
          }}>{apiNotice}</div>
        )}
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
        {/* 대본 뷰어 */}
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h3 style={{ fontSize: 15, fontWeight: 700 }}>📄 생성된 대본</h3>
            {streaming && <Badge color="warning">⚡ 스트리밍</Badge>}
            {!streaming && script && <Badge color="success">✅ 완료</Badge>}
          </div>
          {!script && !streaming ? (
            <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>✍️</div>
              <div>사연을 선택하고 대본 생성 버튼을 눌러주세요.</div>
            </div>
          ) : (
            <pre style={{
              fontFamily: 'var(--font-primary)', fontSize: 13.5, lineHeight: 1.75,
              color: 'var(--text-primary)', whiteSpace: 'pre-wrap', wordBreak: 'break-word',
              maxHeight: 520, overflowY: 'auto', padding: '4px 2px',
            }}>
              {script}
              {streaming && <span className="animate-pulse" style={{ display: 'inline-block', width: 10, height: 16, background: '#7B3FF2', borderRadius: 2, marginLeft: 4 }} />}
            </pre>
          )}
        </Card>

        {/* 훅 스코어 */}
        <Card>
          <h3 style={{ marginBottom: 16, fontSize: 15, fontWeight: 700 }}>🎯 훅 스코어 분석</h3>
          {!hookData ? (
            <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>🎯</div>
              <div>대본 생성 후 훅 분석 버튼을 누르세요.</div>
            </div>
          ) : (
            <div>
              {/* 훅 텍스트 */}
              <div style={{ background: 'rgba(123,63,242,0.1)', border: '1px solid rgba(123,63,242,0.3)', borderRadius: 10, padding: '12px 16px', marginBottom: 20 }}>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6, fontWeight: 600 }}>🏁 추출된 훅</div>
                <p style={{ fontSize: 14, color: 'var(--text-primary)', lineHeight: 1.6 }}>"{hookData.hookText}"</p>
              </div>

              {/* 스코어 링 */}
              <div style={{ display: 'flex', justifyContent: 'space-around', marginBottom: 20 }}>
                <ScoreRing label="긴장감" value={hookData.scores?.tension ?? 0} color={scoreColors.tension} />
                <ScoreRing label="공감도" value={hookData.scores?.empathy ?? 0} color={scoreColors.empathy} />
                <ScoreRing label="궁금증" value={hookData.scores?.cliffhanger ?? 0} color={scoreColors.cliffhanger} />
                <ScoreRing label="종합" value={hookData.scores?.overall ?? 0} color={scoreColors.overall} />
              </div>

              {/* 분석 */}
              <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: 18,
                background: 'var(--bg-elevated)', borderRadius: 10, padding: '12px 14px',
              }}>
                💡 {hookData.analysis}
              </div>

              {/* 개선 버전 */}
              <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 10, color: 'var(--text-secondary)' }}>🔁 개선 버전 제안</h4>
              {hookData.improvements?.map((imp, i) => (
                <div key={i} style={{ padding: '10px 14px', borderRadius: 10, marginBottom: 8,
                  background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)',
                }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#A78BFA', marginBottom: 5 }}>
                    {imp.version}
                  </div>
                  <p style={{ fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.6 }}>"{imp.text}"</p>
                  <button onClick={() => { copyToClipboard(imp.text); showToast('복사됨!', 'info'); }} style={{
                    marginTop: 7, fontSize: 11, padding: '3px 9px', borderRadius: 6,
                    background: 'rgba(123,63,242,0.15)', border: '1px solid rgba(123,63,242,0.3)',
                    color: '#A78BFA', cursor: 'pointer', fontWeight: 600,
                  }}>📋 복사</button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────
   TAB 4: 제작 가이드 (씬 · TTS · 이미지)
───────────────────────────────────────────────────── */
function TabProduction({ stories, setStories, showToast }) {
  const [selectedId, setSelectedId] = useState('');
  const [sceneData, setSceneData]   = useState(null);
  const [loading, setLoading]       = useState(false);
  const [apiNotice, setApiNotice]   = useState('');

  const selectedStory = useMemo(() => stories.find(s => s.id === selectedId), [stories, selectedId]);

  const generateGuide = async () => {
    if (!selectedStory) { showToast('사연을 선택하세요.', 'warning'); return; }
    setLoading(true);
    setSceneData(null);
    setApiNotice('');

    const sys  = '당신은 YouTube 영상 제작 디렉터입니다. 씬별 이미지 프롬프트와 TTS 감정 지시사항을 JSON 배열로 반환하세요.';
    const user = `사연 제목: ${selectedStory.title}, 테마: ${selectedStory.theme}\n\nJSON 배열: [{"chapter":"챕터명","sceneDesc":"씬 설명","imagePrompt":"영문 이미지 프롬프트","ttsEmotion":"감정 지시사항","duration":초}]`;
    const data = await callJSON(sys, user, 'scenes', (fb) => setApiNotice(fb));

    const scenes = Array.isArray(data) ? data : [];
    setSceneData(scenes.length > 0 ? scenes : null);
    if (!data.__error) {
      showToast(`${scenes.length}개 씬 가이드 생성 완료! 🎬`, 'success');
    }
    setLoading(false);
  };

  const totalDuration = useMemo(() =>
    sceneData?.reduce((sum, s) => sum + (s.duration || 0), 0) ?? 0
  , [sceneData]);

  return (
    <div>
      <Card style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <select value={selectedId} onChange={e => setSelectedId(e.target.value)} style={{
            flex: 1, background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)',
            borderRadius: 10, padding: '10px 14px', color: 'var(--text-primary)', fontSize: 14, cursor: 'pointer',
          }}>
            <option value="">-- 사연 선택 --</option>
            {stories.map(s => <option key={s.id} value={s.id}>{truncate(s.title, 40)}</option>)}
          </select>
          <Btn onClick={generateGuide} loading={loading} disabled={!selectedStory}>
            {loading ? '🎬 생성 중...' : '🎬 제작 가이드 생성'}
          </Btn>
          {sceneData && <Badge color="info">총 {totalDuration}초 (약 {Math.ceil(totalDuration / 60)}분)</Badge>}
        </div>
        {apiNotice && (
          <div style={{ marginTop: 10, padding: '8px 14px', background: 'rgba(245,158,11,0.1)',
            borderRadius: 8, fontSize: 13, color: '#FCD34D', border: '1px solid rgba(245,158,11,0.25)',
          }}>{apiNotice}</div>
        )}
      </Card>

      {!sceneData ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
          {[
            { icon: '🖼️', title: '이미지 프롬프트', desc: 'Midjourney / DALL·E 3 최적화' },
            { icon: '🎙️', title: 'TTS 감정 가이드', desc: 'ElevenLabs 감정 지시사항' },
            { icon: '⏱️', title: '씬 타임코드', desc: '챕터별 정확한 시간 배분' },
          ].map(f => (
            <Card key={f.title} style={{ textAlign: 'center', padding: 32 }}>
              <div style={{ fontSize: 44, marginBottom: 14 }}>{f.icon}</div>
              <h4 style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>{f.title}</h4>
              <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>{f.desc}</p>
            </Card>
          ))}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {sceneData.map((scene, i) => (
            <Card key={i} style={{ borderLeft: '3px solid var(--brand)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                <div>
                  <span style={{ background: 'rgba(123,63,242,0.2)', borderRadius: 6, padding: '2px 8px', fontSize: 12, fontWeight: 600, color: '#A78BFA', marginRight: 8 }}>
                    {i + 1}
                  </span>
                  <span style={{ fontSize: 15, fontWeight: 700 }}>{scene.chapter}</span>
                </div>
                <Badge color="info">⏱️ {scene.duration}초</Badge>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 }}>🎬 씬 설명</div>
                  <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>{scene.sceneDesc}</p>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 }}>🎙️ TTS 감정</div>
                  <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>{scene.ttsEmotion}</p>
                </div>
              </div>

              {scene.imagePrompt && (
                <div style={{ marginTop: 12 }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 }}>🖼️ 이미지 프롬프트</div>
                  <div style={{ background: 'var(--bg-elevated)', borderRadius: 8, padding: '8px 12px',
                    fontSize: 12, color: 'var(--text-secondary)', fontFamily: 'monospace', lineHeight: 1.5,
                    display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10,
                  }}>
                    <span style={{ flex: 1 }}>{scene.imagePrompt}</span>
                    <button onClick={() => { copyToClipboard(scene.imagePrompt); showToast('프롬프트 복사됨!', 'success'); }} style={{
                      background: 'rgba(123,63,242,0.2)', border: 'none', borderRadius: 6,
                      color: '#A78BFA', cursor: 'pointer', padding: '3px 8px', fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap',
                    }}>📋</button>
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────
   TAB 5: SEO & 업로드
───────────────────────────────────────────────────── */
function TabSEO({ stories, setStories, showToast }) {
  const [selectedId, setSelectedId] = useState('');
  const [seoData, setSeoData]       = useState(null);
  const [loading, setLoading]       = useState(false);
  const [apiNotice, setApiNotice]   = useState('');

  const selectedStory = useMemo(() => stories.find(s => s.id === selectedId), [stories, selectedId]);

  const generateSEO = async () => {
    if (!selectedStory) { showToast('사연을 선택하세요.', 'warning'); return; }
    setLoading(true);
    setSeoData(null);
    setApiNotice('');

    const sys  = '당신은 글로벌 YouTube SEO 전문가입니다. 다국어 제목, 설명, 태그, 업로드 스케줄을 JSON으로 최적화하세요.';
    const user = `사연: ${selectedStory.title}, 테마: ${selectedStory.theme}, 배포국가: ${selectedStory.targetCountries.join(', ')}\n\nJSON: {"titles":[{"lang":"ko","flag":"🇰🇷","options":["제목1","제목2","제목3"]},{"lang":"ja","flag":"🇯🇵","options":["...","...","..."]}],"description":{"ko":"...","ja":"...","zh":"..."},"tags":["태그1","태그2"],"thumbnailText":{"main":"...","sub":"..."},"uploadSchedule":{"ko":"...","ja":"..."},"ctaComment":"..."}`;

    const data = await callJSON(sys, user, 'seo', (fb) => setApiNotice(fb));
    if (!data.__error) { setSeoData(data); showToast('SEO 최적화 완료! 🚀', 'success'); }
    setLoading(false);
  };

  const handlePublish = () => {
    if (!selectedStory || !seoData) { showToast('SEO 데이터를 먼저 생성하세요.', 'warning'); return; }
    setStories(prev => prev.map(s => s.id === selectedId ? { ...s, status: 'published' } : s));
    showToast('📹 YouTube에 배포 예약되었습니다! (실제 업로드는 YouTube API 연결 후 가능)', 'success');
  };

  return (
    <div>
      <Card style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
          <select value={selectedId} onChange={e => setSelectedId(e.target.value)} style={{
            flex: 1, background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)',
            borderRadius: 10, padding: '10px 14px', color: 'var(--text-primary)', fontSize: 14, cursor: 'pointer',
          }}>
            <option value="">-- SEO 최적화할 사연 --</option>
            {stories.map(s => <option key={s.id} value={s.id}>{truncate(s.title, 40)}</option>)}
          </select>
          <Btn onClick={generateSEO} loading={loading} disabled={!selectedStory}>
            {loading ? '🚀 최적화 중...' : '🚀 SEO 최적화 생성'}
          </Btn>
          {seoData && <Btn onClick={handlePublish} variant="gold">📹 YouTube 배포</Btn>}
        </div>
        {apiNotice && (
          <div style={{ marginTop: 10, padding: '8px 14px', background: 'rgba(245,158,11,0.1)',
            borderRadius: 8, fontSize: 13, color: '#FCD34D', border: '1px solid rgba(245,158,11,0.25)',
          }}>{apiNotice}</div>
        )}
      </Card>

      {seoData && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
          {/* 제목 옵션 */}
          <Card>
            <h3 style={{ marginBottom: 16, fontSize: 15, fontWeight: 700 }}>📋 다국어 제목 옵션</h3>
            {seoData.titles?.map((t, i) => (
              <div key={i} style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8, color: 'var(--text-secondary)' }}>{t.flag} {t.lang?.toUpperCase()}</div>
                {t.options?.map((opt, j) => (
                  <div key={j} style={{
                    padding: '9px 12px', marginBottom: 6, borderRadius: 9,
                    background: j === 0 ? 'rgba(123,63,242,0.15)' : 'var(--bg-elevated)',
                    border: `1px solid ${j === 0 ? 'rgba(123,63,242,0.35)' : 'var(--border-subtle)'}`,
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8,
                  }}>
                    <span style={{ fontSize: 13, flex: 1, color: j === 0 ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                      {j === 0 && <Badge color="brand" style={{ marginRight: 6 }}>추천</Badge>}
                      {opt}
                    </span>
                    <button onClick={() => { copyToClipboard(opt); showToast('복사됨!', 'success'); }} style={{
                      background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 14,
                    }}>📋</button>
                  </div>
                ))}
              </div>
            ))}
          </Card>

          {/* SEO 상세 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* 태그 */}
            <Card>
              <h3 style={{ marginBottom: 12, fontSize: 15, fontWeight: 700 }}>🏷️ SEO 태그</h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {seoData.tags?.map((tag, i) => (
                  <span key={i} style={{
                    background: 'rgba(123,63,242,0.15)', border: '1px solid rgba(123,63,242,0.3)',
                    borderRadius: 9999, padding: '4px 12px', fontSize: 12, color: '#A78BFA', fontWeight: 600,
                    cursor: 'pointer',
                  }} onClick={() => { copyToClipboard(`#${tag}`); showToast(`#${tag} 복사됨!`, 'info'); }}>
                    #{tag}
                  </span>
                ))}
              </div>
            </Card>

            {/* 업로드 스케줄 */}
            <Card>
              <h3 style={{ marginBottom: 12, fontSize: 15, fontWeight: 700 }}>📅 최적 업로드 스케줄</h3>
              {seoData.uploadSchedule && Object.entries(seoData.uploadSchedule).map(([lang, time]) => {
                const c = COUNTRIES.find(c => c.lang === lang || c.code === lang.toUpperCase());
                return (
                  <div key={lang} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>
                    <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{c?.flag} {c?.label ?? lang}</span>
                    <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{time}</span>
                  </div>
                );
              })}
            </Card>

            {/* 썸네일 텍스트 */}
            {seoData.thumbnailText && (
              <Card>
                <h3 style={{ marginBottom: 12, fontSize: 15, fontWeight: 700 }}>🖼️ 썸네일 텍스트</h3>
                <div style={{ background: '#1a1128', border: '2px solid rgba(123,63,242,0.4)', borderRadius: 12, padding: '24px', textAlign: 'center' }}>
                  <div style={{ fontSize: 22, fontWeight: 900, color: '#F0F2FF', lineHeight: 1.3, marginBottom: 6 }}>
                    {seoData.thumbnailText.main}
                  </div>
                  <div style={{ fontSize: 14, color: '#A78BFA', fontWeight: 600 }}>
                    {seoData.thumbnailText.sub}
                  </div>
                </div>
              </Card>
            )}

            {/* CTA */}
            {seoData.ctaComment && (
              <Card>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                  <h3 style={{ fontSize: 15, fontWeight: 700 }}>💬 CTA 고정 댓글</h3>
                  <button onClick={() => { copyToClipboard(seoData.ctaComment); showToast('복사됨!', 'success'); }} style={{
                    background: 'rgba(123,63,242,0.15)', border: '1px solid rgba(123,63,242,0.3)',
                    borderRadius: 7, color: '#A78BFA', cursor: 'pointer', padding: '4px 10px', fontSize: 12, fontWeight: 600,
                  }}>📋 복사</button>
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>{seoData.ctaComment}</p>
              </Card>
            )}
          </div>
        </div>
      )}

      {!seoData && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
          {[
            { icon: '🇰🇷', title: '한국 SEO', desc: '한국 시청자 최적화 제목 · 설명' },
            { icon: '🇯🇵', title: '일본 SEO', desc: '일본 시니어 채널 최적화' },
            { icon: '🇹🇼', title: '대만 SEO', desc: '번자체 SEO + 업로드 타이밍' },
          ].map(f => (
            <Card key={f.title} style={{ textAlign: 'center', padding: 32 }}>
              <div style={{ fontSize: 44, marginBottom: 14 }}>{f.icon}</div>
              <h4 style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>{f.title}</h4>
              <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>{f.desc}</p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────
   TAB 6: 마켓플레이스
───────────────────────────────────────────────────── */
const MARKET_ITEMS = [
  { id: 1, title: '치매 남편 30년의 진실', theme: '치매/간병', quality: 9.4, price: 89000, seller: 'K사연연구소', views: '1.2M', badge: 'HOT', countries: ['🇰🇷', '🇯🇵', '🇹🇼'] },
  { id: 2, title: '황혼이혼 후 발견한 숨겨진 통장', theme: '부부', quality: 8.8, price: 72000, seller: '시니어스토리', views: '847K', badge: 'NEW', countries: ['🇰🇷', '🇯🇵'] },
  { id: 3, title: '37년 만에 찾은 생이별 딸', theme: '가족', quality: 9.1, price: 95000, seller: '감동사연방', views: '2.1M', badge: 'BEST', countries: ['🇰🇷', '🇯🇵', '🇹🇼', '🇻🇳'] },
  { id: 4, title: '65세에 시작한 반려견과의 새 인생', theme: '반려동물', quality: 8.5, price: 58000, seller: '오팔이야기', views: '634K', badge: '', countries: ['🇰🇷'] },
  { id: 5, title: '제주 귀농 5년, 지금이 청춘입니다', theme: '귀농/귀촌', quality: 8.9, price: 67000, seller: '오팔이야기', views: '912K', badge: 'NEW', countries: ['🇰🇷', '🇯🇵'] },
  { id: 6, title: '암 선고 1년 후 달라진 남편', theme: '건강극복', quality: 9.3, price: 83000, seller: 'K사연연구소', views: '1.7M', badge: 'HOT', countries: ['🇰🇷', '🇯🇵', '🇹🇼'] },
];

function TabMarketplace({ showToast }) {
  const [cart, setCart]           = useState([]);
  const [filter, setFilter]       = useState('전체');
  const [sortBy, setSortBy]       = useState('quality');

  const themes = useMemo(() => ['전체', ...new Set(MARKET_ITEMS.map(i => i.theme))], []);

  const filtered = useMemo(() => {
    const base = filter === '전체' ? MARKET_ITEMS : MARKET_ITEMS.filter(i => i.theme === filter);
    return [...base].sort((a, b) =>
      sortBy === 'quality' ? b.quality - a.quality
      : sortBy === 'price' ? a.price - b.price
      : b.price - a.price
    );
  }, [filter, sortBy]);

  const totalCart = useMemo(() =>
    cart.reduce((sum, id) => sum + (MARKET_ITEMS.find(i => i.id === id)?.price ?? 0), 0)
  , [cart]);

  const toggle = (id) => {
    setCart(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  const badgeColors = { HOT: '#EF4444', NEW: '#22C55E', BEST: '#F59E0B' };

  return (
    <div>
      {/* 필터/정렬 */}
      <Card style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {themes.map(t => (
              <button key={t} onClick={() => setFilter(t)} style={{
                padding: '6px 14px', borderRadius: 9999, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                border: `1px solid ${filter === t ? 'var(--brand)' : 'var(--border-subtle)'}`,
                background: filter === t ? 'rgba(123,63,242,0.25)' : 'var(--bg-elevated)',
                color: filter === t ? '#A78BFA' : 'var(--text-secondary)', transition: 'all 0.15s',
              }}>{t}</button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>정렬:</span>
            {[['quality', '품질순'], ['price_asc', '저가순'], ['price_desc', '고가순']].map(([k, l]) => (
              <button key={k} onClick={() => setSortBy(k)} style={{
                padding: '5px 10px', borderRadius: 8, fontSize: 12, cursor: 'pointer', fontWeight: 600,
                border: `1px solid ${sortBy === k ? 'var(--brand)' : 'var(--border-subtle)'}`,
                background: sortBy === k ? 'rgba(123,63,242,0.2)' : 'transparent',
                color: sortBy === k ? '#A78BFA' : 'var(--text-muted)',
              }}>{l}</button>
            ))}
          </div>
        </div>
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 16 }}>
        {filtered.map(item => {
          const inCart = cart.includes(item.id);
          return (
            <Card key={item.id} style={{ position: 'relative', transition: 'transform 0.18s' }}
              onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
              onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
            >
              {item.badge && (
                <div style={{
                  position: 'absolute', top: 14, right: 14,
                  background: badgeColors[item.badge] ?? '#7B3FF2',
                  color: '#fff', borderRadius: 6, padding: '2px 8px', fontSize: 11, fontWeight: 800,
                }}>{item.badge}</div>
              )}
              <div style={{ fontSize: 11, color: '#A78BFA', fontWeight: 700, marginBottom: 8 }}>{item.theme}</div>
              <h4 style={{ fontSize: 15, fontWeight: 700, marginBottom: 6, lineHeight: 1.4 }}>{item.title}</h4>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>by {item.seller}</div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#7B3FF2' }}>{item.quality}</div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>품질점수</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 16, fontWeight: 700, color: '#4ADE80' }}>👁️ {item.views}</div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>예상 조회수</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div>{item.countries.join(' ')}</div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>배포국가</div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontSize: 20, fontWeight: 800, color: '#FFB800' }}>
                  ₩{item.price.toLocaleString()}
                </div>
                <Btn variant={inCart ? 'danger' : 'gold'} small onClick={() => {
                  toggle(item.id);
                  showToast(inCart ? '장바구니에서 제거했습니다.' : '장바구니에 추가했습니다! 🛒', inCart ? 'warning' : 'success');
                }}>
                  {inCart ? '🗑️ 제거' : '🛒 담기'}
                </Btn>
              </div>
            </Card>
          );
        })}
      </div>

      {/* 장바구니 플로팅 */}
      {cart.length > 0 && (
        <div style={{
          position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)',
          background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
          borderRadius: 16, padding: '14px 24px',
          boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
          display: 'flex', alignItems: 'center', gap: 16,
          animation: 'fadeIn 0.25s ease', zIndex: 100,
        }}>
          <span style={{ fontSize: 14, color: 'var(--text-secondary)' }}>🛒 {cart.length}개 선택</span>
          <span style={{ fontWeight: 800, fontSize: 18, color: '#FFB800' }}>₩{totalCart.toLocaleString()}</span>
          <Btn variant="gold" onClick={() => showToast('결제 시스템은 준비 중입니다!', 'info')}>
            💳 구매하기
          </Btn>
          <Btn variant="ghost" small onClick={() => setCart([])}>비우기</Btn>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────
   메인 APP
───────────────────────────────────────────────────── */
export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [stories, setStories]     = useState([]);
  const [toast, setToast]         = useState(null);
  const toastTimer = useRef(null);

  const showToast = useCallback((msg, type = 'info') => {
    clearTimeout(toastTimer.current);
    setToast({ msg, type });
    toastTimer.current = setTimeout(() => setToast(null), 4000);
  }, []);

  const currentTab = useMemo(() => TABS.find(t => t.id === activeTab), [activeTab]);

  const tabContent = useMemo(() => {
    const props = { stories, setStories, setActiveTab, showToast };
    switch (activeTab) {
      case 'dashboard':   return <TabDashboard {...props} />;
      case 'story':       return <TabStory {...props} />;
      case 'script':      return <TabScript {...props} />;
      case 'production':  return <TabProduction {...props} />;
      case 'seo':         return <TabSEO {...props} />;
      case 'marketplace': return <TabMarketplace {...props} />;
      default:            return null;
    }
  }, [activeTab, stories, setStories, showToast]);

  return (
    <div style={{ minHeight: '100vh', position: 'relative' }}>
      <BgParticles />

      {/* 네비게이션 바 */}
      <header style={{
        position: 'sticky', top: 0, zIndex: 500,
        background: 'rgba(19, 20, 30, 0.85)',
        backdropFilter: 'blur(20px)',
        borderBottom: '1px solid var(--border-subtle)',
        height: 'var(--nav-h)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 28px',
      }}>
        {/* 로고 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }} onClick={() => setActiveTab('dashboard')}>
          <div style={{
            width: 38, height: 38, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20,
            background: 'linear-gradient(135deg, #7B3FF2, #A855F7)',
            boxShadow: '0 0 16px rgba(123,63,242,0.4)',
          }}>🎬</div>
          <div>
            <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.1 }}>SYAP <span style={{ color: '#A78BFA' }}>Pro</span></div>
            <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 500 }}>Senior YouTube Automation</div>
          </div>
        </div>

        {/* 탭 네비게이션 */}
        <nav style={{ display: 'flex', gap: 4, overflow: 'auto' }}>
          {TABS.map(tab => {
            const active = activeTab === tab.id;
            return (
              <button key={tab.id} onClick={() => setActiveTab(tab.id)} title={tab.desc} style={{
                padding: '8px 14px', borderRadius: 10, fontSize: 13, fontWeight: active ? 700 : 500,
                cursor: 'pointer', border: 'none', transition: 'all 0.18s', whiteSpace: 'nowrap',
                background: active ? 'rgba(123,63,242,0.2)' : 'transparent',
                color: active ? '#A78BFA' : 'var(--text-muted)',
                borderBottom: active ? '2px solid var(--brand)' : '2px solid transparent',
              }}>
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* 상태 표시 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 12px',
            background: 'rgba(34,197,94,0.1)', borderRadius: 9999, border: '1px solid rgba(34,197,94,0.25)',
          }}>
            <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#22C55E', animation: 'pulse 2s infinite' }} />
            <span style={{ fontSize: 12, fontWeight: 600, color: '#4ADE80' }}>Platform Live</span>
          </div>
          <Badge color="brand">{stories.length} 사연</Badge>
        </div>
      </header>

      {/* 페이지 헤더 */}
      <div style={{
        padding: '24px 28px 0',
        background: 'linear-gradient(180deg, rgba(123,63,242,0.06) 0%, transparent 100%)',
        borderBottom: '1px solid var(--border-subtle)',
        marginBottom: 28,
      }}>
        <div style={{ marginBottom: 16 }}>
          <h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 4 }}>
            {currentTab?.label}
          </h1>
          <p style={{ fontSize: 14, color: 'var(--text-muted)' }}>{currentTab?.desc}</p>
        </div>
      </div>

      {/* 메인 콘텐츠 */}
      <main style={{ padding: '0 28px 80px', maxWidth: 1400, margin: '0 auto', position: 'relative', zIndex: 1 }}>
        {tabContent}
      </main>

      {/* 토스트 */}
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

      {/* 푸터 */}
      <footer style={{
        borderTop: '1px solid var(--border-subtle)', padding: '16px 28px',
        textAlign: 'center', fontSize: 12, color: 'var(--text-muted)',
        display: 'flex', justifyContent: 'center', gap: 16,
      }}>
        <span>© 2024 SYAP Pro. All rights reserved.</span>
        <span>·</span>
        <span>시니어 YouTube 자동화 플랫폼 v2.0</span>
        <span>·</span>
        <span style={{ color: 'rgba(34,197,94,0.8)' }}>🔒 보안 연결</span>
      </footer>
    </div>
  );
}
