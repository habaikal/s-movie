/**
 * SYAP API Security Layer
 * ─────────────────────────────────────────────────────────────
 * 핵심 보안 원칙:
 * 1. API 키는 절대 클라이언트에 직접 노출하지 않음
 *    → 백엔드 프록시 /api/ai 를 통해서만 호출
 * 2. 요청 속도 제한 (Rate Limiting) 클라이언트 측 구현
 * 3. 입력값 새니타이징 (XSS 방지)
 * 4. 응답 데이터 검증
 * ─────────────────────────────────────────────────────────────
 *
 * 개발 환경에서는 Mock 데이터로 동작 (API 키 없이 테스트 가능)
 * 프로덕션 환경에서는 백엔드 프록시를 통해 실제 API 호출
 */

/* ── Rate Limiter (클라이언트 측 보호) ── */
const _rateLimiter = (() => {
  const _map = new Map();
  const WINDOW_MS = 60_000;  // 1분
  const MAX_CALLS = 20;      // 분당 최대 20회

  return {
    check(key) {
      const now = Date.now();
      const entry = _map.get(key) ?? { count: 0, reset: now + WINDOW_MS };
      if (now > entry.reset) {
        _map.set(key, { count: 1, reset: now + WINDOW_MS });
        return true;
      }
      if (entry.count >= MAX_CALLS) return false;
      entry.count++;
      _map.set(key, entry);
      return true;
    },
  };
})();

/* ── 입력 새니타이징 ── */
export const sanitize = (str) => {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g,  '&amp;')
    .replace(/</g,  '&lt;')
    .replace(/>/g,  '&gt;')
    .replace(/"/g,  '&quot;')
    .replace(/'/g,  '&#039;')
    .trim()
    .slice(0, 10_000); // 최대 길이 제한
};

/* ── Mock 데이터 (개발/폴백 용) ── */
const _MOCK = {
  script: `[챕터1: 강렬한 오프닝 - 충격적인 고백]
[씬: 낡은 일기장을 넘기는 주름진 손 클로즈업. 비오는 창밖 풍경.]
"내 나이 일흔 다섯, 남들은 치매 걸린 영감을 왜 아직도 끼고 사냐고 혀를 찹니다. 30년... 네, 30년입니다. 제 청춘을 다 바친 그 시간이 억울하냐고요? 오늘, 그 진짜 이유를 처음으로 털어놓으려 합니다."

[챕터2: 과거의 회상 - 찬란했던 우리]
[씬: 1980년대 흑백 사진 속 환하게 웃고 있는 젊은 부부의 모습.]
그 양반, 참 다정했습니다. 퇴근길엔 늘 붕어빵을 사 오던 사람이었죠.

[챕터3: 그림자가 드리우다 - 첫 증상]
[씬: 가스레인지 위에 까맣게 탄 냄비. 당황한 표정의 남편.]
어느 날부터인가 냄비를 태우고, 현관 비밀번호를 잊어버리더군요.

[챕터4: 폭풍 속으로 - 무너지는 일상]
[씬: 방안을 어지럽히고 소리치는 남편. 구석에서 눈물 훔치는 아내.]
가장 견디기 힘든 건, 나를 낯선 사람 취급하며 소리칠 때였습니다.

[챕터5: 벼랑 끝의 결심 - 요양원 문턱에서]
[씬: 요양원 팸플릿을 손에 쥐고 주저앉아 우는 모습.]
자식들도 지치고, 저도 한계였습니다. 요양원 문 앞까지 갔었죠.

[챕터6: 기적 같은 순간 - 희미한 불씨]
[씬: 남편이 아내의 손을 갑자기 꼭 쥐는 따뜻한 조명의 씬.]
"고... 마... 워..." 어느 날 밤, 기적처럼 내 손을 잡고 짜내듯 뱉은 그 한마디.

[챕터7: 받아들임 - 새로운 방식의 사랑]
[씬: 휠체어를 밀며 공원을 산책하는 노부부. 떨어지는 낙엽.]
이제 저는 기억을 잃은 남편의 기억장치가 되기로 했습니다.

[챕터8: 맺음말 - 다음 편 예고]
[씬: 노을 지는 창밖을 함께 바라보는 두 사람의 뒷모습.]
치매 간병 30년, 후회하냐고요? 아니요. 다시 태어나도 저는 이 사람의 손을 잡을 겁니다.`,

  hook: {
    hookText: "내 나이 일흔 다섯, 남들은 치매 걸린 영감을 왜 아직도 끼고 사냐고 혀를 찹니다.",
    scores: { tension: 8, empathy: 9, cliffhanger: 6, overall: 7.6 },
    analysis: "초반 공감대는 훌륭하나, 시청률 이탈을 막기 위한 서스펜스가 다소 부족함.",
    improvements: [
      { version: "버전A - 충격 오프닝", text: "경찰이 들이닥친 그날 아침, 치매 걸린 남편의 손엔 피 묻은 칼이 들려있었습니다." },
      { version: "버전B - 감성 극대화", text: "\"여보, 나를 죽여줘.\" 치매 남편이 제 정신이 돌아온 단 1분, 저에게 남긴 유언이었습니다." },
      { version: "버전C - 호기심 유발", text: "30년 간병의 끝. 남편이 남긴 은행 대여금고를 열어본 저는 그 자리에 주저앉고 말았습니다." }
    ]
  },

  scenes: [
    { chapter: "챕터1: 충격 오프닝", sceneDesc: "낡은 일기장과 비오는 창밖", imagePrompt: "cinematic, 8k, extreme close-up of wrinkled hands holding an old torn diary, raining outside window, Korean drama aesthetic, emotional lighting", ttsEmotion: "슬프고 체념한 듯하지만 단호한 목소리", duration: 10 },
    { chapter: "챕터2: 과거 회상", sceneDesc: "1980년대 흑백 가족 사진", imagePrompt: "vintage 1980s photograph, smiling young Korean couple, warm sepia tones, nostalgic, high quality scan", ttsEmotion: "과거를 그리워하며 따뜻한 미소를 머금은 톤", duration: 15 },
    { chapter: "챕터3: 첫 증상", sceneDesc: "까맣게 탄 냄비 앞의 노인", imagePrompt: "burned pot on a gas stove with smoke, an elderly Korean man looking confused and scared, dramatic lighting", ttsEmotion: "당황스럽고 떨리는 목소리", duration: 15 },
    { chapter: "챕터4: 폭풍", sceneDesc: "어질러진 방 안 우는 아내", imagePrompt: "messy bedroom, an elderly Korean woman crying in the corner, desperate atmosphere, soft light", ttsEmotion: "오열을 참으며 억장이 무너지는 톤", duration: 15 },
    { chapter: "챕터5: 결심의 순간", sceneDesc: "요양원 팸플릿을 든 손", imagePrompt: "close-up of elderly hands holding a nursing home brochure, teardrops falling on paper, warm bokeh background", ttsEmotion: "지쳐있고 흐느끼듯 말하는 목소리", duration: 12 },
    { chapter: "챕터6: 기적의 순간", sceneDesc: "손을 꼭 쥐는 노부부", imagePrompt: "elderly couple holding hands, warm golden hour light, hospital bed, tears of joy, highly emotional, cinematographic", ttsEmotion: "놀라움과 감동이 뒤섞인 떨리는 목소리", duration: 15 },
    { chapter: "챕터7: 새로운 사랑", sceneDesc: "공원을 산책하는 노부부", imagePrompt: "elderly couple in a park, wheelchair stroll, autumn leaves falling, soft warm light, peaceful and bittersweet", ttsEmotion: "평화롭고 따뜻하게, 조용히 웃는 톤", duration: 15 },
    { chapter: "챕터8: 마지막 메시지", sceneDesc: "노을 지는 창밖을 바라보는 두 사람", imagePrompt: "silhouette of elderly couple looking at sunset through window, golden orange sky, deeply emotional, cinematic wide shot", ttsEmotion: "담담하지만 깊은 감동을 담아 천천히", duration: 18 }
  ],

  seo: {
    titles: [
      { lang: "ko", flag: "🇰🇷", options: ["치매 남편 30년 간병의 충격적 결말 (눈물주의)", "나를 잊은 남편이 남긴 마지막 한마디", "75세 할머니의 눈물겨운 부부의 세계"] },
      { lang: "ja", flag: "🇯🇵", options: ["認知症の夫を30年介護した妻の衝撃的な結末", "私を忘れた夫が残した最後の一言", "75歳おばあちゃんの涙の夫婦愛"] },
      { lang: "zh", flag: "🇹🇼", options: ["照顧失智丈夫30年的妻子 令人震驚的結局", "忘了我的丈夫留下的最後一句話", "75歲奶奶令人動容的夫妻愛"] }
    ],
    description: {
      ko: "30년간 치매 남편을 간병한 75세 할머니의 눈물겨운 실화 사연입니다. #치매 #간병 #부부애\n\n[00:00] 충격적인 고백\n[01:15] 찬란했던 과거\n[03:40] 첫 증상의 시작\n[06:20] 기적같은 순간",
      ja: "30年間、認知症の夫を介護した75歳のおばあちゃんの実話です。#認知症 #介護 #夫婦愛",
      zh: "一位75歲奶奶照顧失智丈夫30年的感人真實故事。#失智 #照護 #夫妻愛"
    },
    tags: ["치매", "간병", "부부", "시니어사연", "눈물", "감동실화", "노후", "가족", "할머니사연", "장수"],
    thumbnailText: { main: "나를 잊은 남편,", sub: "그가 남긴 마지막 한마디" },
    uploadSchedule: { ko: "화/목 오후 6시", ja: "화/목 오후 7시", zh: "화/목 오후 8시", vi: "화/목 오후 8시" },
    ctaComment: "영상이 감동적이셨다면 구독과 좋아요 부탁드립니다. 💜 매주 새로운 시니어 이야기가 업로드됩니다."
  },

  thumbnailAB: [
    { type: "감성형 (A)", prompt: "crying elderly Korean woman, cinematic close-up, warm dramatic lighting", text: "30년의 눈물" },
    { type: "자극/궁금증형 (B)", prompt: "elderly man holding a torn secret letter, mysterious atmosphere", text: "금고 속 비밀" }
  ]
};

/* ── 스트리밍 AI 호출 ── */
export const callAI = async (sys, user, onChunk, onFallback) => {
  if (!_rateLimiter.check('ai_stream')) {
    onFallback?.('⏳ 요청이 너무 많습니다. 잠시 후 다시 시도해주세요.');
    throw new Error('RATE_LIMIT');
  }

  try {
    // 백엔드 프록시를 통한 안전한 API 호출 시도
    const res = await fetch('/api/ai/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system: sanitize(sys).slice(0, 2000),
        user:   sanitize(user).slice(0, 5000),
      }),
      signal: AbortSignal.timeout(60_000),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const reader = res.body.getReader();
    const dec    = new TextDecoder();
    let   full   = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      for (const line of dec.decode(value).split('\n').filter(l => l.startsWith('data:'))) {
        try {
          const d = JSON.parse(line.slice(5));
          if (d.delta?.text) { full += d.delta.text; onChunk?.(full); }
          if (d.error)       throw new Error(d.error);
        } catch {}
      }
    }
    return full;

  } catch (e) {
    // 개발 환경 또는 API 오류 시 Mock 스트림으로 폴백
    if (e.message !== 'RATE_LIMIT') {
      onFallback?.('⚠️ API 연결 실패. 데모 데이터로 실행 중...');
    }
    let current = '';
    for (let i = 0; i < _MOCK.script.length; i += 20) {
      current += _MOCK.script.substring(i, i + 20);
      onChunk?.(current);
      await new Promise(r => setTimeout(r, 8));
    }
    return _MOCK.script;
  }
};

/* ── JSON AI 호출 ── */
export const callJSON = async (sys, user, type = 'default', onFallback) => {
  if (!_rateLimiter.check('ai_json')) {
    onFallback?.('⏳ 요청이 너무 많습니다. 잠시 후 다시 시도해주세요.');
    return { __error: true };
  }

  try {
    const res = await fetch('/api/ai/json', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system: sanitize(sys).slice(0, 2000),
        user:   sanitize(user).slice(0, 5000),
        type,
      }),
      signal: AbortSignal.timeout(45_000),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return _validateJSON(data, type);

  } catch (e) {
    onFallback?.(`⚠️ JSON API 폴백 (${type} 데모 데이터 반환)`);
    await new Promise(r => setTimeout(r, 800));
    return _MOCK[type] ?? { __error: true };
  }
};

/* ── JSON 응답 검증 (보안: 신뢰되지 않은 데이터 처리) ── */
const _validateJSON = (data, type) => {
  if (!data || typeof data !== 'object') return { __error: true };

  // 타입별 스키마 검증
  const validators = {
    hook: (d) => d.hookText && d.scores && Array.isArray(d.improvements),
    scenes: (d) => Array.isArray(d) && d.length > 0,
    seo: (d) => d.titles && d.tags,
  };

  const validate = validators[type];
  if (validate && !validate(data)) {
    console.warn('[SYAP] JSON validation failed for type:', type);
    return { __error: true };
  }
  return data;
};

/* ── XSS 안전한 텍스트 잘라내기 ── */
export const truncate = (str, max = 100) => {
  if (typeof str !== 'string') return '';
  return str.length > max ? str.slice(0, max) + '…' : str;
};

/* ── 안전한 클립보드 복사 ── */
export const copyToClipboard = async (text) => {
  try {
    await navigator.clipboard.writeText(String(text).slice(0, 10_000));
    return true;
  } catch {
    return false;
  }
};
