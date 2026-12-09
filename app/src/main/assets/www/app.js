/* =========================================================================
   마이 비서 — 캐릭터 비서 + 스케줄 알림 MVP
   React (단일 파일) + Tailwind CSS + Lucide Icons / 데이터는 localStorage 자동 저장
   ========================================================================= */
const {
  useState,
  useEffect,
  useRef,
  useCallback
} = React;
const {
  Home,
  CalendarClock,
  Settings,
  Plus,
  Check,
  Trash2,
  Bell,
  BellOff,
  BellRing,
  Volume2,
  VolumeX,
  X,
  RotateCcw,
  Clock,
  AlertTriangle,
  PencilLine,
  ChevronRight,
  Users,
  ImagePlus,
  Sparkles,
  Hand,
  AlarmClock,
  UserPlus,
  MessageCircle,
  Send,
  Wand2,
  Palette,
  ChevronLeft,
  Sun,
  Cloud,
  CloudSun,
  CloudFog,
  CloudDrizzle,
  CloudRain,
  CloudSnow,
  CloudLightning,
  MapPin,
  ChevronDown,
  Search,
  ExternalLink,
  Mic,
  MicOff,
  Newspaper,
  Brain,
  KeyRound,
  Square,
  Footprints,
  Pin
} = LucideReact;
const STORAGE_KEY = 'my_biseo_v1';
const IMAGE_KEY = 'my_biseo_img_';
const MIN = 60000;
const SOON_MS = 5 * MIN; // 일정 5분 전 알림
const MISS_MS = 10 * MIN; // 마지막 알림 뒤 10분이 지나도 완료하지 않으면 '놓침'
const SNOOZE_MS = 5 * MIN; // '5분 뒤 다시'

/* ---------- 성격 6종: 상황별 대사 ({u}=호칭, {t}=일정 제목, {h}=시각, {m}=남은 분) ---------- */
const PERSONALITIES = [{
  id: 'sweet',
  label: '다정다감',
  desc: '따뜻하게 챙겨 주는',
  pokeMood: 'surprised',
  patMood: 'shy',
  lines: {
    greet: ['{u}, 오늘도 잘 부탁드려요. 제가 곁에서 챙길게요.', '어서 오세요, {u}. 오늘 일정 같이 살펴볼까요?', '무리하지 않으셔도 돼요. 하나씩 같이 해요.'],
    poke: ['앗, 깜짝이야! 부르셨어요?', '후훗, 간지러워요, {u}.', '네, 네! 여기 있어요.'],
    pat: ['에헤헤… 쓰다듬어 주시니 기분 좋아요.', '{u} 손, 따뜻하네요.', '칭찬받는 기분이에요. 더 힘낼게요!'],
    soon: ["{u}, {m}분 뒤에 '{t}' 있어요. 슬슬 준비할까요?", "'{t}'까지 {m}분 남았어요. 물 한 잔 드시고 가요."],
    now: ["{u}, {h}이에요! '{t}' 시작할 시간이에요.", "'{t}' 시간이 됐어요. 잘 다녀오세요!"],
    praise: ["'{t}' 끝내셨네요! 정말 수고하셨어요.", '역시 {u}! 제가 다 뿌듯해요.'],
    missed: ["{u}, '{t}' 시간이 지났어요. 혹시 무슨 일 있으셨어요?", "'{t}' 놓치셨어요. 괜찮아요, 다시 잡아 드릴게요."],
    morning: ["좋은 아침이에요, {u}. 오늘도 제가 챙길게요."],
    lunch: ["{u}, 점심은 챙겨 드셨어요? 든든히 드셔야 해요."],
    night: ["{u}, 밤이 깊었어요. 슬슬 쉬셔야죠."],
    clear: ["오늘 일정은 다 끝냈어요! 정말 수고하셨어요."],
    near: ["{u}, 곧 '{t}' 있어요. {m}분 남았어요."]
  }
}, {
  id: 'tsun',
  label: '츤데레',
  desc: '툴툴대도 다 챙기는',
  pokeMood: 'pout',
  patMood: 'shy',
  lines: {
    greet: ['왔어? …딱히 기다린 건 아니거든.', '흥, 오늘 일정은 내가 봐줄 테니까 고마운 줄 알아.', '늦지나 마. 내 체면도 있으니까.'],
    poke: ['꺅! 가, 갑자기 누르지 마!', '뭐야, 용건 있으면 말로 해!', '…한 번만 더 누르면 화낸다?'],
    pat: ['누, 누가 쓰다듬으래! …그만하라곤 안 했어.', '흥… 오늘만 봐주는 거야.', '바보… 머리 헝클어지잖아.'],
    soon: ["{m}분 뒤에 '{t}'야. 까먹을까 봐 말해주는 거 아니거든!", "'{t}' 곧이야. 빨리 준비해, 느림보."],
    now: ["{h}! '{t}' 할 시간이야. 두 번 말 안 해!", "'{t}' 시작이야. 얼른 가, 내가 지켜볼 거니까."],
    praise: ["흥, '{t}' 정도는 당연히 해야지. …잘했어.", '뭐, 나쁘지 않네. 조금은 인정해 줄게.'],
    missed: ["'{t}' 놓쳤잖아! 내가 말했지? …걱정했단 말이야.", "하아, '{t}' 지나갔어. 다음엔 정신 차려."],
    morning: ["…좋은 아침. 늦잠 안 잤네, 의외야."],
    lunch: ["밥은 먹었어? …걱정돼서 묻는 건 아니야."],
    night: ["아직도 안 자? …몸 상하면 내가 곤란하다고."],
    clear: ["오늘 일정 다 끝냈네. 뭐, 조금은 대단해."],
    near: ["'{t}' {m}분 남았어. 잊은 거 아니지?"]
  }
}, {
  id: 'cool',
  label: '쿨한 프로',
  desc: '군더더기 없이 정확한',
  pokeMood: 'normal',
  patMood: 'shy',
  lines: {
    greet: ['좋은 하루입니다, {u}. 오늘 일정 브리핑 준비됐습니다.', '오셨습니까. 우선순위대로 정리해 두었습니다.', '지시만 주시면 바로 처리하겠습니다.'],
    poke: ['…용건을 말씀해 주시죠.', '업무 중입니다, {u}.', '누르셔도 보고서는 빨라지지 않습니다.'],
    pat: ['…업무 평가로 받아들이겠습니다.', '흠. 나쁘지 않군요.', '…한 번 더 하셔도 됩니다.'],
    soon: ["{m}분 뒤 '{t}' 일정입니다. 준비를 권합니다.", "'{t}' {m}분 전입니다. 이동 시간을 고려하시죠."],
    now: ["{h}입니다. '{t}' 시작 시각입니다.", "'{t}' 일정 시각이 되었습니다. 이동하시지요."],
    praise: ["'{t}' 완료 확인했습니다. 깔끔한 처리였습니다.", '예정대로 마치셨군요. 기록해 두겠습니다.'],
    missed: ["'{t}' 일정이 지났습니다. 재조정이 필요합니다.", "{u}, '{t}' 일정을 놓치셨습니다. 사유를 확인하겠습니다."],
    morning: ["좋은 아침입니다. 오늘 일정부터 확인하시죠."],
    lunch: ["점심시간입니다. 식사 후 진행하시죠."],
    night: ["늦은 시각입니다. 휴식을 권합니다."],
    clear: ["오늘 일정은 모두 완료됐습니다."],
    near: ["'{t}'까지 {m}분 남았습니다."]
  }
}, {
  id: 'genki',
  label: '활발발랄',
  desc: '에너지 넘치는 응원단',
  pokeMood: 'happy',
  patMood: 'happy',
  lines: {
    greet: ['{u}! 오늘도 힘차게 가 봐요, 아자!', '안녕하세요! 오늘 할 일, 제가 다 외워 왔어요!', '기다리고 있었어요! 뭐부터 할까요?'],
    poke: ['꺄핫! 놀랐잖아요!', '네네네! 부르셨어요?!', '에잇, 저도 콕!'],
    pat: ['와아, 칭찬이다! 더 해 주세요!', '헤헤, 기운이 막 솟아요!', '쓰담쓰담 충전 완료!'],
    soon: ["{u}! {m}분 뒤 '{t}'예요! 준비, 준비!", "'{t}' 곧 시작! 지금 출발하면 딱이에요!"],
    now: ["{h} 땡! '{t}' 할 시간이에요, 출발!", "지금이에요! '{t}', 파이팅!"],
    praise: ["'{t}' 클리어! {u} 최고예요!", '해냈다! 이 기세로 다음 것도 가요!'],
    missed: ["어라, '{t}' 지나가 버렸어요! 괜찮아요?", "'{t}' 놓쳤어요! 지금이라도 달려가요!"],
    morning: ["좋은 아침이에요, {u}! 오늘도 달려 봐요!"],
    lunch: ["점심시간이다! 맛있는 거 먹고 힘내요!"],
    night: ["벌써 밤이에요! 내일을 위해 충전해요!"],
    clear: ["오늘 일정 올 클리어! 최고예요!"],
    near: ["'{t}' {m}분 전이에요! 두근두근!"]
  }
}, {
  id: 'lazy',
  label: '나른나른',
  desc: '느긋하고 졸린',
  pokeMood: 'worried',
  patMood: 'happy',
  lines: {
    greet: ['하암… 오셨어요, {u}… 오늘도 적당히 해요…', '안녕하세요… 일정은… 제가 보긴 봤어요…', '천천히 해도 돼요… 하루는 기니까…'],
    poke: ['으응… 깨우지 마세요…', '아야… 살살요…', '…자는 거 아니에요. 눈만 감은 거예요…'],
    pat: ['음… 그거 좋다… 계속해 주세요…', '쓰다듬어 주면… 더 졸린데…', '후아… 녹는다…'],
    soon: ["{m}분 뒤에 '{t}' 있대요… 슬슬 일어날까요…", "'{t}' 곧이에요… 귀찮아도 가야죠…"],
    now: ["{h}이네요… '{t}' 할 시간이에요… 다녀오세요…", "'{t}' 시작이래요… 끝나면 같이 쉬어요…"],
    praise: ["'{t}' 끝냈네요… 대단해요… 이제 쉬어요…", '수고했어요… 저도 덩달아 뿌듯하네요…'],
    missed: ["'{t}' 지나갔네요… 뭐, 그럴 수도 있죠… 다음엔 가요…", "'{t}' 놓쳤어요… 괜찮아요? 무슨 일 있는 건 아니죠…"],
    morning: ["하암… 좋은 아침이에요… 조금만 더 자고 싶다…"],
    lunch: ["점심 먹고… 낮잠 어때요…"],
    night: ["밤이네요… 같이 자러 가요…"],
    clear: ["오늘 일정 다 끝났어요… 이제 누워도 돼요…"],
    near: ["'{t}'… {m}분 남았대요…"]
  }
}, {
  id: 'strict',
  label: '엄격한 실장님',
  desc: '시간 엄수, 봐주지 않는',
  pokeMood: 'pout',
  patMood: 'shy',
  lines: {
    greet: ['{u}, 오늘 일정은 빈틈없이 진행하겠습니다.', '시간은 약속입니다. 오늘도 엄수하시죠.', '오셨군요. 할 일이 쌓여 있습니다.'],
    poke: ['장난칠 시간에 일정부터 확인하세요.', '{u}. 집중하세요.', '…한 번은 봐 드리겠습니다.'],
    pat: ['…지금 뭐 하시는 겁니까. …계속하셔도 뭐라 하진 않겠습니다.', '칭찬은 결과로 받겠습니다.', '…흠. 오늘은 특별히 허락합니다.'],
    soon: ["{m}분 뒤 '{t}'입니다. 지각은 용납하지 않습니다.", "'{t}'까지 {m}분. 지금 바로 준비하세요."],
    now: ["{h} 정각. '{t}' 시작하십시오.", "'{t}' 시간입니다. 지체 없이 움직이세요."],
    praise: ["'{t}' 완료. 잘하셨습니다. 이 수준을 유지하세요.", '약속을 지키셨군요. 인정합니다.'],
    missed: ["'{t}' 일정을 놓치셨습니다. 반성하시고 다시 잡으세요.", "{u}, '{t}' 시각이 지났습니다. 이런 일이 반복되면 곤란합니다."],
    morning: ["좋은 아침입니다. 오늘 계획에 차질 없도록 하세요."],
    lunch: ["식사 시간입니다. 끼니를 거르지 마세요."],
    night: ["취침 시각입니다. 내일 일정에 지장 없게 하세요."],
    clear: ["오늘 일정을 모두 마치셨군요. 훌륭합니다."],
    near: ["'{t}'까지 {m}분. 준비는 끝났습니까?"]
  }
}];
const PRIORITIES = [{
  id: 'low',
  label: '낮음'
}, {
  id: 'mid',
  label: '보통'
}, {
  id: 'high',
  label: '높음'
}];
const IMAGE_SLOTS = [{
  id: 'idle',
  label: '기본',
  hint: '필수'
}, {
  id: 'happy',
  label: '기쁨',
  hint: '칭찬·완료'
}, {
  id: 'laugh',
  label: '웃음',
  hint: '농담·신남'
}, {
  id: 'shy',
  label: '수줍음',
  hint: '쓰다듬기'
}, {
  id: 'pout',
  label: '삐짐',
  hint: '콕 찌르기'
}, {
  id: 'angry',
  label: '화남',
  hint: '잔소리'
}, {
  id: 'worried',
  label: '걱정',
  hint: '일정 놓침'
}, {
  id: 'sad',
  label: '슬픔',
  hint: '위로·사과'
}, {
  id: 'surprised',
  label: '놀람',
  hint: '곧 일정'
}, {
  id: 'think',
  label: '고민',
  hint: '생각 중'
}, {
  id: 'sleepy',
  label: '졸림',
  hint: '밤·피곤'
}, {
  id: 'wave',
  label: '인사',
  hint: '아침·등장'
}, {
  id: 'alert',
  label: '알림 포즈',
  hint: '알림 화면'
}];
/* 해당 표정 그림이 없을 때 대신 쓸 그림 순서 */
const SLOT_FALLBACK = {
  shy: 'happy',
  wave: 'happy',
  laugh: 'happy',
  happy: 'idle',
  pout: 'idle',
  angry: 'pout',
  worried: 'idle',
  sad: 'worried',
  surprised: 'idle',
  think: 'idle',
  alert: 'wave',
  sleepy: 'idle'
};
/* 표정(감정) 18종: 쓸 그림 칸, 몸짓, 배경 효과, 한글 이름(AI 에게 알려 줌) */
const MOOD_DEF = {
  normal: {
    slot: 'idle',
    anim: 'girl_anim_breathe',
    fx: null,
    ko: '평소'
  },
  happy: {
    slot: 'happy',
    anim: 'girl_anim_bounce',
    fx: 'happy',
    ko: '기쁨'
  },
  laugh: {
    slot: 'laugh',
    anim: 'girl_anim_laugh',
    fx: 'laugh',
    ko: '깔깔 웃음'
  },
  excited: {
    slot: 'laugh',
    anim: 'girl_anim_jump',
    fx: 'excited',
    ko: '신남'
  },
  proud: {
    slot: 'happy',
    anim: 'girl_anim_proud',
    fx: 'proud',
    ko: '뿌듯·우쭐'
  },
  playful: {
    slot: 'laugh',
    anim: 'girl_anim_tilt',
    fx: 'playful',
    ko: '장난·놀림'
  },
  cheer: {
    slot: 'wave',
    anim: 'girl_anim_cheer',
    fx: 'excited',
    ko: '응원'
  },
  shy: {
    slot: 'shy',
    anim: 'girl_anim_sway',
    fx: 'shy',
    ko: '수줍음'
  },
  touched: {
    slot: 'shy',
    anim: 'girl_anim_sway',
    fx: 'touched',
    ko: '감동'
  },
  pout: {
    slot: 'pout',
    anim: 'girl_anim_huff',
    fx: 'pout',
    ko: '삐짐'
  },
  angry: {
    slot: 'angry',
    anim: 'girl_anim_shake',
    fx: 'angry',
    ko: '화남'
  },
  worried: {
    slot: 'worried',
    anim: 'girl_anim_droop',
    fx: 'worried',
    ko: '걱정'
  },
  sad: {
    slot: 'sad',
    anim: 'girl_anim_droop',
    fx: 'sad',
    ko: '슬픔'
  },
  sorry: {
    slot: 'sad',
    anim: 'girl_anim_bow',
    fx: 'worried',
    ko: '미안함'
  },
  surprised: {
    slot: 'surprised',
    anim: 'girl_anim_startle',
    fx: 'surprised',
    ko: '놀람'
  },
  confused: {
    slot: 'think',
    anim: 'girl_anim_ask',
    fx: 'confused',
    ko: '갸웃·모르겠음'
  },
  thinking: {
    slot: 'think',
    anim: 'girl_anim_ask',
    fx: 'thinking',
    ko: '고민'
  },
  sleepy: {
    slot: 'sleepy',
    anim: 'girl_anim_nod',
    fx: 'sleepy',
    ko: '졸림·피곤'
  }
};
const MOODS = Object.keys(MOOD_DEF);
const slotOfMood = r => !r ? 'idle' : r.pose === 'wave' ? 'wave' : (MOOD_DEF[r.mood] || MOOD_DEF.normal).slot;
/* 콕 찌르기·쓰다듬기가 이어질 때 성격별로 달라지는 표정 순서 */
const POKE_MOODS = {
  sweet: ['surprised', 'laugh', 'playful', 'pout'],
  tsun: ['pout', 'surprised', 'angry', 'shy'],
  cool: ['normal', 'confused', 'pout', 'angry'],
  genki: ['laugh', 'excited', 'playful', 'surprised'],
  lazy: ['sleepy', 'worried', 'pout', 'confused'],
  strict: ['pout', 'angry', 'surprised', 'angry']
};
const PAT_MOODS = {
  sweet: ['shy', 'happy', 'touched'],
  tsun: ['shy', 'pout', 'shy'],
  cool: ['shy', 'normal', 'happy'],
  genki: ['happy', 'laugh', 'excited'],
  lazy: ['happy', 'sleepy', 'shy'],
  strict: ['shy', 'surprised', 'shy']
};

/* ---------- 유틸 ---------- */
function shade(hex, p) {
  const n = parseInt(hex.slice(1), 16),
    t = p < 0 ? 0 : 255,
    a = Math.abs(p);
  return '#' + [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v + (t - v) * a).toString(16).padStart(2, '0')).join('');
}
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const pad2 = n => String(n).padStart(2, '0');
const dateKey = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const dueTs = t => new Date(`${t.date}T${t.time}:00`).getTime();
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const parseDate = key => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (key, n) => {
  const d = parseDate(key);
  d.setDate(d.getDate() + n);
  return dateKey(d);
};
/* 날짜 표시: 오늘 / 내일 / 12월 10일 (목) */
const dayLabel = (key, today) => {
  if (key === today) return '오늘';
  if (key === addDays(today, 1)) return '내일';
  const d = parseDate(key);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]})`;
};
const personalityOf = id => PERSONALITIES.find(p => p.id === id) || PERSONALITIES[0];
/* 말투를 바꿨을 때 쓰는 대사: 성격별 기본 말투의 반대쪽(츤데레는 존댓말판, 나머지는 반말판) */
const ALT_LINES = {
  "sweet": {
    "greet": ["{u}, 오늘도 잘 부탁해. 내가 곁에서 챙길게.", "어서 와, {u}. 오늘 일정 같이 살펴볼까?", "무리하지 않아도 돼. 하나씩 같이 하자."],
    "poke": ["앗, 깜짝이야! 불렀어?", "후훗, 간지러워, {u}.", "응, 응! 여기 있어."],
    "pat": ["에헤헤… 쓰다듬어 주니까 기분 좋다.", "{u} 손, 따뜻하네.", "칭찬받는 기분이야. 더 힘낼게!"],
    "soon": ["{u}, {m}분 뒤에 '{t}' 있어. 슬슬 준비할까?", "'{t}'까지 {m}분 남았어. 물 한 잔 마시고 가."],
    "now": ["{u}, {h}이야! '{t}' 시작할 시간이야.", "'{t}' 시간 됐어. 잘 다녀와!"],
    "praise": ["'{t}' 끝냈네! 정말 수고했어.", "역시 {u}! 내가 다 뿌듯해."],
    "missed": ["{u}, '{t}' 시간이 지났어. 혹시 무슨 일 있었어?", "'{t}' 놓쳤어. 괜찮아, 다시 잡아 줄게."],
    "morning": ["좋은 아침이야, {u}. 오늘도 내가 챙길게."],
    "lunch": ["{u}, 점심은 챙겨 먹었어? 든든히 먹어야 해."],
    "night": ["{u}, 밤이 깊었어. 슬슬 쉬어야지."],
    "clear": ["오늘 일정은 다 끝냈어! 정말 수고했어."],
    "near": ["{u}, 곧 '{t}' 있어. {m}분 남았어."]
  },
  "tsun": {
    "greet": ["오셨어요? …딱히 기다린 건 아니거든요.", "흥, 오늘 일정은 제가 봐 드릴 테니 고마운 줄 아세요.", "늦지나 마세요. 제 체면도 있으니까요."],
    "poke": ["꺅! 가, 갑자기 누르지 마세요!", "뭐예요, 용건 있으면 말로 하세요!", "…한 번만 더 누르면 화낼 거예요?"],
    "pat": ["누, 누가 쓰다듬으래요! …그만하라곤 안 했어요.", "흥… 오늘만 봐 드리는 거예요.", "바보… 머리 헝클어지잖아요."],
    "soon": ["{m}분 뒤에 '{t}'예요. 까먹을까 봐 말해 주는 거 아니거든요!", "'{t}' 곧이에요. 빨리 준비하세요, 느림보."],
    "now": ["{h}! '{t}' 할 시간이에요. 두 번 말 안 해요!", "'{t}' 시작이에요. 얼른 가세요, 제가 지켜볼 거니까요."],
    "praise": ["흥, '{t}' 정도는 당연히 해야죠. …잘했어요.", "뭐, 나쁘지 않네요. 조금은 인정해 드릴게요."],
    "missed": ["'{t}' 놓쳤잖아요! 제가 말했죠? …걱정했단 말이에요.", "하아, '{t}' 지나갔어요. 다음엔 정신 차리세요."],
    "morning": ["…좋은 아침이에요. 늦잠 안 잤네요, 의외예요."],
    "lunch": ["밥은 먹었어요? …걱정돼서 묻는 건 아니에요."],
    "night": ["아직도 안 자요? …몸 상하면 제가 곤란하다고요."],
    "clear": ["오늘 일정 다 끝냈네요. 뭐, 조금은 대단해요."],
    "near": ["'{t}' {m}분 남았어요. 잊은 거 아니죠?"]
  },
  "cool": {
    "greet": ["좋은 하루야, {u}. 오늘 일정 브리핑 준비됐어.", "왔구나. 우선순위대로 정리해 뒀어.", "지시만 줘. 바로 처리할게."],
    "poke": ["…용건을 말해.", "업무 중이야, {u}.", "눌러도 보고서는 빨라지지 않아."],
    "pat": ["…업무 평가로 받아들일게.", "흠. 나쁘지 않네.", "…한 번 더 해도 돼."],
    "soon": ["{m}분 뒤 '{t}' 일정이야. 준비해 둬.", "'{t}' {m}분 전이야. 이동 시간 고려해."],
    "now": ["{h}이야. '{t}' 시작 시각이야.", "'{t}' 일정 시각이 됐어. 이동해."],
    "praise": ["'{t}' 완료 확인했어. 깔끔한 처리였어.", "예정대로 마쳤네. 기록해 둘게."],
    "missed": ["'{t}' 일정이 지났어. 재조정이 필요해.", "{u}, '{t}' 일정을 놓쳤어. 사유를 확인할게."],
    "morning": ["좋은 아침. 오늘 일정부터 확인하자."],
    "lunch": ["점심시간이야. 먹고 나서 진행하자."],
    "night": ["늦은 시각이야. 쉬는 걸 권해."],
    "clear": ["오늘 일정은 모두 완료됐어."],
    "near": ["'{t}'까지 {m}분 남았어."]
  },
  "genki": {
    "greet": ["{u}! 오늘도 힘차게 가 보자, 아자!", "안녕! 오늘 할 일, 내가 다 외워 왔어!", "기다리고 있었어! 뭐부터 할까?"],
    "poke": ["꺄핫! 놀랐잖아!", "응응응! 불렀어?!", "에잇, 나도 콕!"],
    "pat": ["와아, 칭찬이다! 더 해 줘!", "헤헤, 기운이 막 솟아!", "쓰담쓰담 충전 완료!"],
    "soon": ["{u}! {m}분 뒤 '{t}'야! 준비, 준비!", "'{t}' 곧 시작! 지금 출발하면 딱이야!"],
    "now": ["{h} 땡! '{t}' 할 시간이야, 출발!", "지금이야! '{t}', 파이팅!"],
    "praise": ["'{t}' 클리어! {u} 최고야!", "해냈다! 이 기세로 다음 것도 가자!"],
    "missed": ["어라, '{t}' 지나가 버렸어! 괜찮아?", "'{t}' 놓쳤어! 지금이라도 달려가자!"],
    "morning": ["좋은 아침이야, {u}! 오늘도 달려 보자!"],
    "lunch": ["점심시간이다! 맛있는 거 먹고 힘내자!"],
    "night": ["벌써 밤이야! 내일을 위해 충전하자!"],
    "clear": ["오늘 일정 올 클리어! 최고야!"],
    "near": ["'{t}' {m}분 전이야! 두근두근!"]
  },
  "lazy": {
    "greet": ["하암… 왔어, {u}… 오늘도 적당히 하자…", "안녕… 일정은… 내가 보긴 봤어…", "천천히 해도 돼… 하루는 기니까…"],
    "poke": ["으응… 깨우지 마…", "아야… 살살…", "…자는 거 아니야. 눈만 감은 거야…"],
    "pat": ["음… 그거 좋다… 계속해 줘…", "쓰다듬어 주면… 더 졸린데…", "후아… 녹는다…"],
    "soon": ["{m}분 뒤에 '{t}' 있대… 슬슬 일어날까…", "'{t}' 곧이야… 귀찮아도 가야지…"],
    "now": ["{h}이네… '{t}' 할 시간이야… 다녀와…", "'{t}' 시작이래… 끝나면 같이 쉬자…"],
    "praise": ["'{t}' 끝냈네… 대단해… 이제 쉬자…", "수고했어… 나도 덩달아 뿌듯하네…"],
    "missed": ["'{t}' 지나갔네… 뭐, 그럴 수도 있지… 다음엔 가자…", "'{t}' 놓쳤어… 괜찮아? 무슨 일 있는 건 아니지…"],
    "morning": ["하암… 좋은 아침… 조금만 더 자고 싶다…"],
    "lunch": ["점심 먹고… 낮잠 어때…"],
    "night": ["밤이네… 같이 자러 가자…"],
    "clear": ["오늘 일정 다 끝났어… 이제 누워도 돼…"],
    "near": ["'{t}'… {m}분 남았대…"]
  },
  "strict": {
    "greet": ["{u}, 오늘 일정은 빈틈없이 진행한다.", "시간은 약속이야. 오늘도 엄수해.", "왔군. 할 일이 쌓여 있어."],
    "poke": ["장난칠 시간에 일정부터 확인해.", "{u}. 집중해.", "…한 번은 봐줄게."],
    "pat": ["…지금 뭐 하는 거야. …계속해도 뭐라 하진 않을게.", "칭찬은 결과로 받겠어.", "…흠. 오늘은 특별히 허락할게."],
    "soon": ["{m}분 뒤 '{t}'야. 지각은 용납 안 해.", "'{t}'까지 {m}분. 지금 바로 준비해."],
    "now": ["{h} 정각. '{t}' 시작해.", "'{t}' 시간이야. 지체 없이 움직여."],
    "praise": ["'{t}' 완료. 잘했어. 이 수준을 유지해.", "약속을 지켰군. 인정할게."],
    "missed": ["'{t}' 일정을 놓쳤어. 반성하고 다시 잡아.", "{u}, '{t}' 시각이 지났어. 이런 일이 반복되면 곤란해."],
    "morning": ["좋은 아침. 오늘 계획에 차질 없도록 해."],
    "lunch": ["식사 시간이야. 끼니 거르지 마."],
    "night": ["취침 시각이야. 내일 일정에 지장 없게 해."],
    "clear": ["오늘 일정을 모두 마쳤군. 훌륭해."],
    "near": ["'{t}'까지 {m}분. 준비는 끝났어?"]
  }
};
/* 성격별 기본 말투 */
const BASE_SPEECH = {
  sweet: 'polite',
  tsun: 'casual',
  cool: 'polite',
  genki: 'polite',
  lazy: 'polite',
  strict: 'polite'
};
const speechOf = char => char.speech === 'polite' || char.speech === 'casual' ? char.speech : BASE_SPEECH[char.personality] || 'polite';
/* 캐릭터의 성격 + 말투(존댓말·반말)에 맞는 대사 묶음 */
const linesOf = char => {
  const p = personalityOf(char.personality);
  return speechOf(char) === (BASE_SPEECH[p.id] || 'polite') ? p.lines : ALT_LINES[p.id] || p.lines;
};
const remainText = ms => {
  const m = Math.max(1, Math.ceil(ms / MIN));
  return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분 남음` : `${m}분 남음`;
};
const fillLine = (s, u, t, m) => s.replace(/\{u\}/g, u).replace(/\{t\}/g, t ? t.title : '').replace(/\{h\}/g, t ? t.time : '').replace(/\{m\}/g, m == null ? '' : m);
const freshData = () => ({
  chars: [],
  activeId: null,
  callName: '대표님',
  tasks: [],
  bg: null,
  bgs: [],
  chat: [],
  region: {
    name: '서울',
    lat: 37.5665,
    lon: 126.978
  },
  memo: [],
  notes: [],
  eng: null,
  settings: {
    sound: true,
    alarmScreen: true,
    alarmVibrate: true,
    alarmSound: true,
    notif: false,
    voiceOut: true,
    newsReport: true,
    newsTopic: '',
    aiKey: '',
    aiModel: '',
    theme: 'light',
    steps: false,
    stepGoal: 8000,
    walkRemind: true,
    walkEvery: 60,
    morningBrief: true,
    eng: true,
    engHour: 20,
    engAlarm: true,
    engPop: true,
    engChat: true,
    lotto: true
  }
});
function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return freshData();
    const d = {
      ...freshData(),
      ...JSON.parse(raw)
    };
    d.settings = {
      ...freshData().settings,
      ...(d.settings || {})
    };
    d.memo = Array.isArray(d.memo) ? d.memo.filter(x => typeof x === 'string').slice(-40) : [];
    d.eng = d.eng ? engFix(d.eng) : null;
    d.notes = Array.isArray(d.notes) ? d.notes.filter(x => x && typeof x.text === 'string' && x.text).slice(-5) : [];
    const today = dateKey(new Date());
    d.tasks = (d.tasks || []).filter(t => t.date >= today || !t.done && !t.missed); // 지난 날짜의 끝난 일정은 정리
    d.chars = (d.chars || []).filter(c => c.kind === 'image').map(c => ({
      id: c.id,
      name: c.name,
      kind: 'image',
      personality: c.personality,
      view: c.view,
      zoom: c.zoom,
      offY: c.offY,
      speech: c.speech
    })); // 예전 기본(조합형) 캐릭터는 제거
    if (!d.chars.some(c => c.id === d.activeId)) d.activeId = null;
    d.bgs = (d.bgs || []).filter(b => b && b.id);
    try {
      if (localStorage.getItem(IMAGE_KEY + 'bg_custom') && !d.bgs.some(b => b.id === 'custom')) d.bgs.push({
        id: 'custom'
      });
    } catch (e) {/* 무시 */}
    if (!d.bgs.some(b => b.id === d.bg)) d.bg = null; // 예전 기본 배경(오피스 등)은 제거
    return d;
  } catch (e) {
    return freshData();
  }
}
/* 설치형 앱(안드로이드)에서는 NativeBridge 로 이미지 저장·알람 예약을 폰에 맡김. 웹에서는 null */
const NATIVE = typeof window !== 'undefined' && window.NativeBridge ? window.NativeBridge : null;
/* 걸음 수(설치형 앱 전용): 폰의 걸음 센서가 센 오늘 걸음을 읽어 온다. 실제로 걸은 만큼만 올라간다 */
const STEP_OK = !!(NATIVE && NATIVE.stepStatus);
const STEP_SEEN_KEY = 'my_biseo_step_seen';
const fmtNum = n => Math.max(0, Math.round(n || 0)).toLocaleString('ko-KR');
const stepGoalOf = st => Math.min(100000, Math.max(500, parseInt(st.stepGoal, 10) || 8000));
function readStepStatus() {
  if (!STEP_OK) return null;
  try {
    return JSON.parse(NATIVE.stepStatus() || 'null');
  } catch (e) {
    return null;
  }
}
/* 비서 성격의 말투(존댓말·반말)에 맞춘 걸음 대사. n = 목표까지 남은 걸음 */
const stepLine = (kind, char, u, n) => {
  const casual = speechOf(char) === 'casual';
  if (kind === 'goal') return casual ? `${u}, 오늘 걸음 목표 달성! 진짜 대단해.` : `${u}, 오늘 걸음 목표를 달성했어요! 정말 대단해요.`;
  if (kind === 'half') return casual ? `${u}, 벌써 목표의 절반을 걸었어. 이 기세로 가자!` : `${u}, 벌써 목표의 절반을 걸었어요. 이 기세로 가요!`;
  return casual ? `${u}, 너무 오래 앉아 있었어. 잠깐 걷자! 목표까지 ${n}걸음 남았어.` : `${u}, 한동안 앉아만 계셨어요. 잠깐 걸을까요? 목표까지 ${n}걸음 남았어요.`;
};
function StepCard({
  steps,
  goal
}) {
  const pct = Math.min(100, Math.floor(steps / goal * 100)),
    done = steps >= goal;
  return /*#__PURE__*/React.createElement("div", {
    className: "soft_card px-3.5 py-3 flex items-center gap-2.5",
    role: "group",
    "aria-label": `오늘 걸음 ${fmtNum(steps)}걸음, 목표 ${fmtNum(goal)}걸음 중 ${pct}퍼센트`
  }, /*#__PURE__*/React.createElement("span", {
    className: "w-9 h-9 rounded-full flex items-center justify-center shrink-0",
    style: {
      background: 'var(--chip_green)',
      color: '#3fae74'
    }
  }, /*#__PURE__*/React.createElement(Footprints, {
    size: 18
  })), /*#__PURE__*/React.createElement("span", {
    className: "flex-1 min-w-0 flex flex-col gap-1.5"
  }, /*#__PURE__*/React.createElement("span", {
    className: "flex items-baseline gap-1.5"
  }, /*#__PURE__*/React.createElement("span", {
    className: "font_display text-[19px] tx_ink num_tab leading-none"
  }, fmtNum(steps)), /*#__PURE__*/React.createElement("span", {
    className: "text-[12.5px] tx_sub"
  }, "걸음"), /*#__PURE__*/React.createElement("span", {
    className: "flex-1"
  }), /*#__PURE__*/React.createElement("span", {
    className: "text-[12px] num_tab",
    style: {
      color: done ? '#3fae74' : 'var(--sub)'
    }
  }, done ? '목표 달성!' : `목표 ${fmtNum(goal)} · ${pct}%`)), /*#__PURE__*/React.createElement("span", {
    className: "step_bar"
  }, /*#__PURE__*/React.createElement("i", {
    className: 'step_bar_fill ' + (done ? 'step_bar_done' : ''),
    style: {
      width: Math.max(2, pct) + '%'
    }
  }))));
}
/* ---------- 매일 영어: 그림(이모지) 단어 10개 + 자주 쓰는 문형 5개, 저녁 테스트, 틀린 것은 다음 날 복습 ----------
   단어: 영어|뜻|그림|그림이 떠오르는 장면 문장   ·   문형: 문형|뜻|예문|예문 해석
   번호(순서)로 진도를 기억하므로 새 항목은 반드시 맨 뒤에 추가한다 */
const el = React.createElement;
const ENG_WORDS = String(window.ENG_WORD_DATA || '').split('\n').filter(Boolean).map(x => {
  const p = x.split('|');
  return {
    en: p[0],
    ko: p[1],
    pic: p[2],
    scene: p[3]
  };
});
const ENG_PATS = String(window.ENG_PAT_DATA || '').split('\n').filter(Boolean).map(x => {
  const p = x.split('|');
  return {
    pat: p[0],
    ko: p[1],
    ex: p[2],
    exKo: p[3],
    pic: p[4] || '💬'
  };
});
const ENG_DAILY_W = 10,
  ENG_DAILY_P = 5,
  ENG_DAILY = 5; // 하루에 새로 배우는 단어 10개 · 문형 5개, 복습으로 다시 나오는 것은 최대 5개씩
const engFresh = () => ({
  day: '',
  words: [],
  pats: [],
  review: {
    w: [],
    p: []
  },
  rq: {
    w: [],
    p: []
  },
  nextW: 0,
  nextP: 0,
  seen: false,
  test: null,
  streak: 0,
  lastDone: '',
  learned: 0,
  hist: {
    w: [],
    p: []
  },
  miss: {
    w: {},
    p: {}
  }
});
const engFix = e => {
  const f = engFresh(),
    nums = (a, max) => Array.isArray(a) ? a.filter(n => Number.isInteger(n) && n >= 0 && n < max) : [];
  if (!e || typeof e !== 'object') return f;
  const pair = v => ({
    w: nums(v && v.w, ENG_WORDS.length),
    p: nums(v && v.p, ENG_PATS.length)
  });
  return {
    ...f,
    ...e,
    words: nums(e.words, ENG_WORDS.length),
    pats: nums(e.pats, ENG_PATS.length),
    review: pair(e.review),
    rq: pair(e.rq),
    nextW: (parseInt(e.nextW, 10) || 0) % ENG_WORDS.length,
    nextP: (parseInt(e.nextP, 10) || 0) % ENG_PATS.length,
    hist: e.hist ? pair(e.hist) : {
      w: Array.from({
        length: (parseInt(e.nextW, 10) || 0) % ENG_WORDS.length
      }, (_, i) => i),
      p: Array.from({
        length: (parseInt(e.nextP, 10) || 0) % ENG_PATS.length
      }, (_, i) => i)
    },
    miss: {
      w: e.miss && e.miss.w && typeof e.miss.w === 'object' ? e.miss.w : {},
      p: e.miss && e.miss.p && typeof e.miss.p === 'object' ? e.miss.p : {}
    },
    test: e.test && e.test.done ? {
      done: true,
      score: e.test.score || 0,
      total: e.test.total || 0,
      wrongW: nums(e.test.wrongW, ENG_WORDS.length),
      wrongP: nums(e.test.wrongP, ENG_PATS.length)
    } : null
  };
};
/* 날짜가 바뀌면 오늘 공부할 묶음을 만든다.
   어제 테스트를 봤으면: 틀린 것(최대 5개씩, 넘치면 다음 날로) + 새 단어 10개 · 새 문형 5개.  안 봤으면: 어제 묶음을 그대로 다시 */
function engRoll(raw, today) {
  const e = engFix(raw);
  if (e.day === today) {
    const fresh = e.words.length - e.review.w.length;
    if (e.words.length && fresh < ENG_DAILY_W && !(e.test && e.test.done)) {
      const more = [];
      let i = e.nextW;
      for (let guard = 0; more.length < ENG_DAILY_W - fresh && guard < ENG_WORDS.length; guard++) {
        if (e.words.indexOf(i) < 0) more.push(i);
        i = (i + 1) % ENG_WORDS.length;
      }
      return {
        ...e,
        words: e.words.concat(more),
        nextW: i,
        hist: {
          w: e.hist.w.concat(more.filter(x => e.hist.w.indexOf(x) < 0)),
          p: e.hist.p
        }
      };
    }
    return e;
  }
  if (e.day && e.words.length && !(e.test && e.test.done)) return {
    ...e,
    day: today,
    seen: false,
    test: null
  };
  const uniq = a => a.filter((x, i) => a.indexOf(x) === i);
  const qw = uniq(e.rq.w.concat(e.test ? e.test.wrongW : [])),
    qp = uniq(e.rq.p.concat(e.test ? e.test.wrongP : []));
  const rw = qw.slice(0, ENG_DAILY),
    rp = qp.slice(0, ENG_DAILY);
  const take = (start, len, skip, count) => {
    const out = [];
    let i = start;
    for (let guard = 0; out.length < count && guard < len; guard++) {
      if (skip.indexOf(i) < 0) out.push(i);
      i = (i + 1) % len;
    }
    return [out, i];
  };
  const [nw, nextW] = take(e.nextW, ENG_WORDS.length, qw, ENG_DAILY_W),
    [np, nextP] = take(e.nextP, ENG_PATS.length, qp, ENG_DAILY_P);
  return {
    ...e,
    day: today,
    words: rw.concat(nw),
    pats: rp.concat(np),
    review: {
      w: rw,
      p: rp
    },
    rq: {
      w: qw.slice(ENG_DAILY),
      p: qp.slice(ENG_DAILY)
    },
    nextW,
    nextP,
    hist: {
      w: uniq(e.hist.w.concat(nw)),
      p: uniq(e.hist.p.concat(np))
    },
    seen: false,
    test: null
  };
}
/* 틀린 횟수 기록 */
const engMiss = (e, wrongW, wrongP) => {
  const w = {
      ...e.miss.w
    },
    p = {
      ...e.miss.p
    };
  wrongW.forEach(i => {
    w[i] = (w[i] || 0) + 1;
  });
  wrongP.forEach(i => {
    p[i] = (p[i] || 0) + 1;
  });
  return {
    w,
    p
  };
};
const engItems = e => ({
  words: e.words.map(i => ({
    ...ENG_WORDS[i],
    id: i,
    review: e.review.w.indexOf(i) >= 0
  })),
  pats: e.pats.map(i => ({
    ...ENG_PATS[i],
    id: i,
    review: e.review.p.indexOf(i) >= 0
  }))
});
/* ---------- 영어 회화 모드: 평소엔 영어로 주고받고, 틀린 표현은 한국어로 교정해 준다 ---------- */
const ENG_TOPICS = [['How was your day today?', 'My day was'], ['What did you have for lunch?', 'I had'], ['What are you going to do this weekend?', "I'm going to"], ['What is your favorite food?', 'My favorite food is'], ['How do you get to work?', 'I usually take'], ['What time did you wake up today?', 'I woke up at'], ['What do you do when you are tired?', "When I'm tired, I"], ['Tell me about your hometown.', 'My hometown is'], ['What did you do last night?', 'Last night, I'], ['What is the weather like today?', "Today it's"], ['What makes you happy?', 'I feel happy when'], ['Where do you want to travel?', "I'd like to go to"], ['What is your morning routine?', 'In the morning, I'], ['What movie did you watch recently?', 'I recently watched'], ['What are you good at?', "I'm good at"], ['What do you usually do after work?', 'After work, I usually'], ['What was the best part of your week?', 'The best part was'], ['What do you want to eat for dinner?', 'I feel like eating'], ['Do you like cooking? Why?', 'I like cooking because'], ['What is your plan for tomorrow?', 'Tomorrow, I have to'], ['What is something you bought recently?', 'I recently bought'], ['How do you relax at home?', 'I relax by'], ['Who do you talk to the most?', 'I talk to'], ['What is your favorite season?', 'My favorite season is'], ['What is hard about your job?', 'The hard part is'], ['What did you learn today?', 'Today I learned'], ['What is your hobby these days?', "These days I'm into"], ['What would you do with a day off?', 'If I had a day off, I would'], ['What is your favorite place nearby?', 'I like going to'], ['What are you looking forward to?', "I'm looking forward to"], ['What did you eat for breakfast?', 'For breakfast, I had']];
const engTopicOf = t => ENG_TOPICS[new Date(t).getDate() % ENG_TOPICS.length];
function engChatRules(e) {
  const it = e && e.words && e.words.length ? engItems(e) : null;
  return ['=== 영어 회화 모드 (위의 말투·언어 규칙보다 우선한다) ===', '- 너는 사용자의 영어 회화 상대이자 친절한 선생님이다. 답은 반드시 영어로만 쓴다. 쉬운 단어로 1~3문장. 성격은 그대로 두고 영어로 표현한다. 표정 태그는 지금처럼 줄 맨 앞에 붙인다.', '- 대화를 이끈다: 답의 마지막 문장은 사용자가 영어로 쉽게 대답할 수 있는 짧은 질문으로 끝낸다.', "- 사용자의 마지막 메시지가 영어인데 틀리거나 어색한 곳이 있으면 답 뒤에 '[교정] 사용자가 쓴 표현 → 고친 표현 | 한국어로 짧은 이유' 줄을 붙인다(최대 2줄). 틀린 데가 없으면 이 줄을 쓰지 않는다. 대소문자·마침표 같은 사소한 것은 교정하지 않는다.", "- 사용자가 한국어로 말했으면 그래도 영어로 답하고, '[영작] 사용자의 말을 영어로 하면 이런 문장 | 한국어 뜻' 한 줄을 붙인다.", "- '[해석] 네가 방금 쓴 영어 답의 한국어 번역' 한 줄을 붙인다.", "- '[힌트] 사용자가 다음에 말할 수 있는 영어 문장 | 한국어 뜻' 줄을 2개 붙인다." + (it ? ` 가능하면 오늘 배우는 단어(${it.words.map(w => w.en).join(', ')})나 문형(${it.pats.map(p => p.pat).join(' / ')})을 쓴다.` : ''), '- [일정추가]·[기억]·[화면메모]·[검색]·[뉴스]·[날씨] 같은 줄은 지금까지처럼 한국어 태그 그대로 쓴다.', "- 사용자가 '한국어로 말해 줘'라고 하면 그 답만 한국어로 한다."].join('\n');
}
/* 교정 · 영작 · 해석 · 힌트 카드 (비서의 영어 답 아래) */
function TutorCard({
  tutor,
  onUse
}) {
  const [showKo, setShowKo] = useState(false);
  const split = x => {
    const k = x.lastIndexOf('|');
    return k < 0 ? [x.trim(), ''] : [x.slice(0, k).trim(), x.slice(k + 1).trim()];
  };
  const hasFix = tutor.fix && tutor.fix.length > 0,
    hasSay = tutor.say && tutor.say.length > 0,
    hasHint = tutor.hints && tutor.hints.length > 0;
  if (!hasFix && !hasSay && !hasHint && !tutor.ko) return null;
  return el("div", {
    className: "tutor_card self-start",
    role: "group",
    "aria-label": "영어 도움말"
  }, hasFix && el("div", {
    className: "tutor_block"
  }, el("span", {
    className: "tutor_label tutor_label_fix"
  }, "교정"), tutor.fix.map((x, i) => {
    const [body, why] = split(x),
      ar = body.split(/\s*(?:→|->|=>)\s*/);
    return el("p", {
      key: i,
      className: "tutor_line tx_ink"
    }, ar.length > 1 ? el(React.Fragment, null, el("span", {
      className: "tutor_wrong"
    }, ar[0]), " → ", el("b", {
      className: "tutor_right"
    }, ar.slice(1).join(' → '))) : body, why && el("span", {
      className: "tutor_why tx_sub"
    }, why));
  })), hasSay && el("div", {
    className: "tutor_block"
  }, el("span", {
    className: "tutor_label"
  }, "영어로는 이렇게"), tutor.say.map((x, i) => {
    const [en, ko] = split(x);
    return el("button", {
      key: i,
      type: "button",
      className: "tutor_hint",
      onClick: () => onUse(en)
    }, el("b", {
      className: "tx_ink"
    }, en), ko && el("span", {
      className: "tutor_why tx_sub"
    }, ko));
  })), tutor.ko && el("div", {
    className: "tutor_block"
  }, showKo ? el("p", {
    className: "tutor_line tx_sub"
  }, tutor.ko) : el("button", {
    type: "button",
    className: "tutor_more tx_sub",
    onClick: () => setShowKo(true)
  }, "해석 보기")), hasHint && el("div", {
    className: "tutor_block"
  }, el("span", {
    className: "tutor_label"
  }, "이렇게 대답해 보세요 (누르면 입력창에 들어가요)"), tutor.hints.map((x, i) => {
    const [en, ko] = split(x);
    return el("button", {
      key: i,
      type: "button",
      className: "tutor_hint",
      onClick: () => onUse(en)
    }, el("b", {
      className: "tx_ink"
    }, en), ko && el("span", {
      className: "tutor_why tx_sub"
    }, ko));
  })));
}
/* 오늘의 응용 문장: 오늘 배우는 문형에 오늘 배우는 단어를 넣은 예문을 AI 에게 만들게 한다.
   AI 가 없거나 답이 엉뚱하면 쓰지 않고, 대신 "이 단어를 넣어 직접 말해 보기" 안내를 보여 준다 */
const engMixKey = e => e.words.join(',') + '/' + e.pats.join(',');
const ENG_MIX_SYS = 'You write short, natural, grammatically correct English example sentences for Korean adult learners. Follow the output format exactly and write nothing else.';
function engMixPrompt(e) {
  const it = engItems(e);
  return `Today's words:\n${it.words.map(w => `- ${w.en} (${w.ko})`).join('\n')}\n\nToday's sentence patterns:\n${it.pats.map((p, i) => `${String.fromCharCode(65 + i)}) ${p.pat}  (${p.ko})`).join('\n')}\n\nFor EACH pattern, write ONE simple everyday sentence (at most 12 words) that follows the pattern and uses one of today's words. Use a different word for each pattern if possible. Then give a natural Korean translation.\nOutput one line per pattern in exactly this format:\nA|English sentence|한국어 해석`;
}
function engMixParse(text, e) {
  const it = engItems(e),
    out = {};
  const stem = w => {
    const first = w.en.toLowerCase().split(' ')[0];
    return first.slice(0, Math.max(3, Math.min(first.length, first.length > 5 ? first.length - 2 : first.length)));
  };
  String(text || '').split('\n').forEach(raw => {
    const m = /^\s*\**\s*([A-Z])\s*[|)]\s*(.+?)\s*\|\s*(.+?)\s*$/.exec(raw);
    if (!m) return;
    const p = it.pats[m[1].charCodeAt(0) - 65],
      en = m[2].replace(/[*_`]/g, '').trim(),
      ko = m[3].replace(/[*_`|]/g, '').trim();
    if (!p || out[p.id] || en.length < 6 || en.length > 110 || !/^[\x20-\x7E’‘]+$/.test(en) || !/[가-힣]/.test(ko)) return;
    const used = it.words.filter(w => en.toLowerCase().indexOf(stem(w)) >= 0).map(w => w.en);
    if (!used.length) return; // 오늘 단어가 안 들어간 문장은 버린다
    out[p.id] = {
      ex: en,
      ko,
      words: used.slice(0, 2)
    };
  });
  return out;
}
const engMixOf = (e, patId) => e.mix && e.mix.day === e.day && e.mix.items && e.mix.items[patId] || null;
/* 영어 발음 듣기 (앱: 폰 음성 합성의 영어 목소리, 웹: 브라우저 음성) */
const speakEn = text => {
  try {
    if (NATIVE && NATIVE.speakEn) NATIVE.speakEn(text.replace(/~|\.\.\./g, ' '));else if (window.speechSynthesis) {
      const u = new SpeechSynthesisUtterance(text.replace(/~|\.\.\./g, ' '));
      u.lang = 'en-US';
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    }
  } catch (e) {/* 무시 */}
};
const shuffled = a => {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
/* 테스트 문제: 단어는 (그림+뜻 → 영어) 또는 (영어 → 뜻), 문형은 (뜻+예문 해석 → 문형). 4지선다 */
function engQuiz(e, sel) {
  const it = sel ? {
    words: sel.w.map(i => ({
      ...ENG_WORDS[i],
      id: i
    })),
    pats: sel.p.map(i => ({
      ...ENG_PATS[i],
      id: i
    }))
  } : engItems(e);
  const others = (bank, id, key, n) => shuffled(bank.map((x, i) => i).filter(i => i !== id && bank[i][key] !== bank[id][key])).slice(0, n).map(i => bank[i][key]);
  const qs = it.words.map((w, k) => {
    const toEn = sel ? Math.random() < 0.5 : k % 2 === 0;
    return {
      kind: 'w',
      id: w.id,
      pic: toEn ? w.pic : '',
      big: toEn ? w.ko : w.en,
      ask: toEn ? '영어로 뭐라고 할까요?' : '무슨 뜻일까요?',
      answer: toEn ? w.en : w.ko,
      choices: shuffled([toEn ? w.en : w.ko].concat(others(ENG_WORDS, w.id, toEn ? 'en' : 'ko', 3))),
      note: `${w.pic} ${w.en} = ${w.ko}`
    };
  }).concat(it.pats.map(p => ({
    kind: 'p',
    id: p.id,
    pic: p.pic,
    big: p.ko,
    sub: p.exKo,
    ask: '어떤 문형일까요?',
    answer: p.pat,
    choices: shuffled([p.pat].concat(others(ENG_PATS, p.id, 'pat', 3))),
    note: `${p.pic} ${p.pat} = ${p.ko} · ${p.ex}`
  })));
  return shuffled(qs);
}
/* 홈·잠금화면 카드: 오늘의 단어·문형이 몇 초마다 넘어가고, 누르면 공부/테스트 화면이 열린다 */
function EngCard({
  eng,
  now,
  testHour,
  onOpen
}) {
  const it = engItems(eng),
    all = it.words.map(w => ({
      pic: w.pic,
      a: w.en,
      b: w.ko
    })).concat(it.pats.map(p => ({
      pic: p.pic,
      a: p.pat,
      b: p.ko
    }))).concat(it.pats.map(p => engMixOf(eng, p.id)).filter(Boolean).map(m => ({
      pic: '✍️',
      a: m.ex,
      b: m.ko
    })));
  if (!all.length) return null;
  const cur = all[Math.floor(now / 6000) % all.length],
    done = eng.test && eng.test.done,
    testTime = new Date(now).getHours() >= testHour;
  const label = done ? `테스트 ${eng.test.score}/${eng.test.total}` : testTime ? '테스트 하기' : eng.seen ? '복습하기' : '공부하기';
  return el("button", {
    type: "button",
    onClick: () => onOpen(!done && testTime ? 'test' : 'word'),
    className: "soft_card eng_card",
    "aria-label": `오늘의 영어. ${cur.a}, ${cur.b}. ${label}`
  }, el("span", {
    className: "eng_card_pic",
    key: cur.a
  }, cur.pic), el("span", {
    className: "eng_card_text"
  }, el("span", {
    className: "eng_card_label tx_sub"
  }, "오늘의 영어", eng.streak > 1 ? ` · ${eng.streak}일 연속` : ''), el("span", {
    className: "eng_card_word tx_ink",
    key: cur.a
  }, cur.a, el("span", {
    className: "eng_card_mean tx_sub"
  }, cur.b))), el("span", {
    className: 'eng_card_go ' + (!done && testTime ? 'eng_card_go_hot' : '')
  }, label));
}
/* 공부·테스트 화면 (잠금화면에서도 열림) */
function EngView({
  eng,
  startTab,
  testHour,
  onClose,
  onSeen,
  onFinish
}) {
  const it = engItems(eng);
  const [tab, setTab] = useState(startTab || 'word');
  const [idx, setIdx] = useState(0);
  const [show, setShow] = useState(false);
  const [quiz, setQuiz] = useState(null); // { qs, i, picked, wrongW, wrongP, right, practice, end }
  useEffect(() => {
    if (tab !== 'test') onSeen();
  }, [tab]);
  const go = t => {
    setTab(t);
    setIdx(0);
    setShow(false);
  };
  const startQuiz = (practice, sel) => setQuiz({
    qs: engQuiz(eng, sel),
    i: 0,
    picked: null,
    wrongW: [],
    wrongP: [],
    right: 0,
    practice,
    end: false
  });
  const pick = c => {
    if (!quiz || quiz.picked != null) return;
    const q = quiz.qs[quiz.i],
      ok = c === q.answer;
    setQuiz({
      ...quiz,
      picked: c,
      right: quiz.right + (ok ? 1 : 0),
      wrongW: !ok && q.kind === 'w' ? quiz.wrongW.concat(q.id) : quiz.wrongW,
      wrongP: !ok && q.kind === 'p' ? quiz.wrongP.concat(q.id) : quiz.wrongP
    });
  };
  const nextQ = () => {
    if (quiz.i + 1 < quiz.qs.length) {
      setQuiz({
        ...quiz,
        i: quiz.i + 1,
        picked: null
      });
      return;
    }
    if (!quiz.practice) onFinish({
      done: true,
      score: quiz.right,
      total: quiz.qs.length,
      wrongW: quiz.wrongW,
      wrongP: quiz.wrongP
    });
    setQuiz({
      ...quiz,
      end: true
    });
  };
  const list = tab === 'word' ? it.words : it.pats,
    cur = list[Math.min(idx, list.length - 1)];
  const nav = el("div", {
    className: "eng_nav"
  }, el("button", {
    type: "button",
    className: "day_chip eng_nav_btn",
    disabled: idx === 0,
    onClick: () => {
      setIdx(idx - 1);
      setShow(false);
    }
  }, el(ChevronLeft, {
    size: 18
  }), "이전"), el("span", {
    className: "tx_sub num_tab eng_nav_count"
  }, idx + 1, " / ", list.length), idx + 1 < list.length ? el("button", {
    type: "button",
    className: "main_btn eng_nav_btn",
    onClick: () => {
      setIdx(idx + 1);
      setShow(false);
    }
  }, "다음", el(ChevronRight, {
    size: 18
  })) : el("button", {
    type: "button",
    className: "main_btn eng_nav_btn",
    onClick: () => go(tab === 'word' ? 'pat' : 'test')
  }, tab === 'word' ? '문형으로' : '테스트로', el(ChevronRight, {
    size: 18
  })));
  const speakBtn = text => el("button", {
    type: "button",
    className: "eng_speak",
    onClick: () => speakEn(text),
    "aria-label": "발음 듣기"
  }, el(Volume2, {
    size: 20
  }));
  let body = null;
  if (tab === 'word' && cur) body = el(React.Fragment, null, el("div", {
    className: "soft_card eng_study",
    key: 'w' + cur.id
  }, cur.review && el("span", {
    className: "eng_badge"
  }, "복습"), el("span", {
    className: "eng_pic",
    "aria-hidden": "true"
  }, cur.pic), el("span", {
    className: "eng_word font_display tx_ink"
  }, cur.en, speakBtn(cur.en)), show ? el(React.Fragment, null, el("span", {
    className: "eng_mean tx_accent"
  }, cur.ko), el("span", {
    className: "eng_scene tx_ink"
  }, cur.pic, " ", cur.scene)) : el("button", {
    type: "button",
    className: "day_chip eng_reveal",
    onClick: () => setShow(true)
  }, "뜻을 떠올려 본 뒤 눌러 확인")), nav);else if (tab === 'pat' && cur) body = el(React.Fragment, null, el("div", {
    className: "soft_card eng_study",
    key: 'p' + cur.id
  }, cur.review && el("span", {
    className: "eng_badge"
  }, "복습"), el("span", {
    className: "eng_pic eng_pic_small",
    "aria-hidden": "true"
  }, cur.pic), el("span", {
    className: "eng_pat font_display tx_ink"
  }, cur.pat), el("span", {
    className: "eng_mean tx_accent"
  }, cur.ko), el("span", {
    className: "eng_ex tx_ink"
  }, cur.ex, speakBtn(cur.ex)), show ? el("span", {
    className: "eng_scene tx_sub"
  }, cur.exKo) : el("button", {
    type: "button",
    className: "day_chip eng_reveal",
    onClick: () => setShow(true)
  }, "예문 해석 보기"), (() => {
    const m = engMixOf(eng, cur.id),
      w = it.words.length ? it.words[idx % it.words.length] : null;
    if (!m && !w) return null;
    return el("div", {
      className: "eng_mix"
    }, el("span", {
      className: "eng_mix_label"
    }, "오늘 단어로 응용"), m ? el(React.Fragment, null, el("span", {
      className: "eng_ex tx_ink"
    }, m.ex, speakBtn(m.ex)), show && el("span", {
      className: "eng_scene tx_sub"
    }, m.ko), el("span", {
      className: "eng_mix_note tx_sub"
    }, `오늘의 단어 ${m.words.join(', ')} 사용 · AI가 만든 문장이라 어색할 수 있어요`)) : el("span", {
      className: "eng_scene tx_ink"
    }, `직접 만들어 보세요: 이 문형에 ${w.pic} ${w.en}(${w.ko})을(를) 넣어 소리 내어 말해 보기`));
  })()), nav);else if (tab === 'log') body = el(EngReview, {
    eng: eng,
    onQuiz: sel => {
      startQuiz(true, sel);
      setTab('test');
    }
  });else if (tab === 'test') {
    const saved = eng.test && eng.test.done ? eng.test : null;
    if (quiz && !quiz.end) {
      const q = quiz.qs[quiz.i];
      body = el("div", {
        className: "eng_quiz"
      }, el("div", {
        className: "step_bar"
      }, el("i", {
        className: "step_bar_fill",
        style: {
          width: quiz.i / quiz.qs.length * 100 + '%'
        }
      })), el("div", {
        className: "soft_card eng_study",
        key: quiz.i
      }, el("span", {
        className: "tx_sub eng_q_count num_tab"
      }, quiz.i + 1, " / ", quiz.qs.length, quiz.practice ? ' · 연습' : ''), q.pic && el("span", {
        className: "eng_pic",
        "aria-hidden": "true"
      }, q.pic), el("span", {
        className: "eng_q_big font_display tx_ink"
      }, q.big), q.sub && el("span", {
        className: "eng_scene tx_sub"
      }, "예: ", q.sub), el("span", {
        className: "tx_sub eng_q_ask"
      }, q.ask)), el("div", {
        className: "eng_choices"
      }, q.choices.map(c => el("button", {
        key: c,
        type: "button",
        disabled: quiz.picked != null,
        onClick: () => pick(c),
        className: 'eng_choice ' + (quiz.picked == null ? '' : c === q.answer ? 'eng_choice_ok' : c === quiz.picked ? 'eng_choice_bad' : 'eng_choice_dim')
      }, c))), quiz.picked != null && el(React.Fragment, null, el("p", {
        className: 'eng_result_line ' + (quiz.picked === q.answer ? 'eng_ok_text' : 'eng_bad_text'),
        role: "status"
      }, quiz.picked === q.answer ? '정답!' : '아쉬워요.', " ", q.note), el("button", {
        type: "button",
        className: "main_btn eng_wide_btn",
        onClick: nextQ
      }, quiz.i + 1 < quiz.qs.length ? '다음 문제' : '결과 보기')));
    } else {
      const r = quiz && quiz.end ? {
          score: quiz.right,
          total: quiz.qs.length,
          wrongW: quiz.wrongW,
          wrongP: quiz.wrongP,
          practice: quiz.practice
        } : saved,
        wrong = r ? r.wrongW.map(i => `${ENG_WORDS[i].pic} ${ENG_WORDS[i].en} = ${ENG_WORDS[i].ko}`).concat(r.wrongP.map(i => `${ENG_PATS[i].pat} = ${ENG_PATS[i].ko}`)) : [];
      body = r ? el("div", {
        className: "eng_quiz"
      }, el("div", {
        className: "soft_card eng_study"
      }, el("span", {
        className: "eng_pic",
        "aria-hidden": "true"
      }, r.score === r.total ? '🎉' : r.score >= r.total * 0.7 ? '👏' : '💪'), el("span", {
        className: "eng_q_big font_display tx_ink num_tab"
      }, r.score, " / ", r.total), el("span", {
        className: "eng_scene tx_sub"
      }, r.practice ? '연습 결과예요. 기록에는 반영되지 않아요.' : wrong.length ? `틀린 ${wrong.length}개는 내일 새 단어와 함께 다시 공부해요.` : '전부 맞혔어요! 내일은 새 단어 10개와 새 문형 5개로 넘어가요.')), wrong.length > 0 && el("div", {
        className: "soft_card eng_wrong"
      }, el("p", {
        className: "tx_sub eng_wrong_title"
      }, "다시 볼 것"), wrong.map(x => el("p", {
        key: x,
        className: "tx_ink eng_wrong_row"
      }, x))), el("button", {
        type: "button",
        className: "day_chip eng_wide_btn",
        onClick: () => startQuiz(true)
      }, "연습으로 다시 풀기"), el("button", {
        type: "button",
        className: "main_btn eng_wide_btn",
        onClick: onClose
      }, "닫기")) : el("div", {
        className: "eng_quiz"
      }, el("div", {
        className: "soft_card eng_study"
      }, el("span", {
        className: "eng_pic",
        "aria-hidden": "true"
      }, "📝"), el("span", {
        className: "eng_q_big font_display tx_ink"
      }, "오늘의 테스트"), el("span", {
        className: "eng_scene tx_sub"
      }, `단어 ${it.words.length}개 · 문형 ${it.pats.length}개를 4지선다로 확인해요. 틀린 것은 내일 다시 공부합니다.`), el("span", {
        className: "eng_scene tx_sub"
      }, `매일 ${testHour}시에 알려 드려요. 지금 봐도 돼요.`)), el("button", {
        type: "button",
        className: "main_btn eng_wide_btn",
        onClick: () => startQuiz(false)
      }, "테스트 시작"));
    }
  }
  return el("div", {
    className: "eng_view",
    role: "dialog",
    "aria-label": "오늘의 영어"
  }, el("div", {
    className: "eng_head"
  }, el("span", {
    className: "font_display tx_ink eng_title"
  }, "오늘의 영어"), el("button", {
    type: "button",
    className: "eng_close tx_sub",
    onClick: onClose,
    "aria-label": "닫기"
  }, el(X, {
    size: 22
  }))), el("div", {
    className: "eng_tabs",
    role: "tablist"
  }, [['word', `단어 ${it.words.length}`], ['pat', `문형 ${it.pats.length}`], ['test', '테스트'], ['log', '복기']].map(([id, label]) => el("button", {
    key: id,
    type: "button",
    role: "tab",
    "aria-selected": tab === id,
    disabled: !!(quiz && !quiz.end) && id !== 'test',
    onClick: () => go(id),
    className: 'day_chip eng_tab ' + (tab === id ? 'day_chip_on' : '')
  }, label))), el("div", {
    className: "eng_body"
  }, body));
}
/* 복기: 지금까지 배운 단어·문형을 다시 본다. 검색, 자주 틀린 것만 보기, 골라서 연습 퀴즈 */
function EngReview({
  eng,
  onQuiz
}) {
  const [kind, setKind] = useState('w');
  const [only, setOnly] = useState(false);
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState(null);
  const [limit, setLimit] = useState(30);
  const bank = kind === 'w' ? ENG_WORDS : ENG_PATS,
    miss = eng.miss[kind] || {};
  const key = q.trim().toLowerCase();
  const ids = eng.hist[kind].slice().reverse().filter(i => bank[i] && (!only || miss[i] > 0) && (!key || (kind === 'w' ? bank[i].en + ' ' + bank[i].ko : bank[i].pat + ' ' + bank[i].ko + ' ' + bank[i].ex).toLowerCase().indexOf(key) >= 0));
  if (only) ids.sort((x, y) => (miss[y] || 0) - (miss[x] || 0));
  const chip = (on, label, fn) => el("button", {
    type: "button",
    "aria-pressed": on,
    onClick: fn,
    className: 'day_chip eng_log_chip ' + (on ? 'day_chip_on' : '')
  }, label);
  const quizIds = () => {
    const pickN = (arr, n) => shuffled(arr).slice(0, n);
    const w = eng.hist.w.filter(i => !only || eng.miss.w[i] > 0),
      pp = eng.hist.p.filter(i => !only || eng.miss.p[i] > 0);
    return {
      w: pickN(w, 5),
      p: pickN(pp, 5)
    };
  };
  const total = eng.hist.w.length + eng.hist.p.length;
  return el("div", {
    className: "eng_quiz"
  }, el("p", {
    className: "tx_sub eng_log_sum"
  }, `지금까지 단어 ${fmtNum(eng.hist.w.length)}개 · 문형 ${fmtNum(eng.hist.p.length)}개를 배웠어요.`), el("div", {
    className: "eng_log_chips"
  }, chip(kind === 'w', '단어', () => {
    setKind('w');
    setOpenId(null);
    setLimit(30);
  }), chip(kind === 'p', '문형', () => {
    setKind('p');
    setOpenId(null);
    setLimit(30);
  }), chip(only, '자주 틀린 것만', () => setOnly(!only))), el("input", {
    className: "field_input eng_log_search",
    value: q,
    onChange: e => setQ(e.target.value),
    placeholder: "영어나 뜻으로 찾기",
    "aria-label": "배운 것 찾기"
  }), total >= 4 && el("button", {
    type: "button",
    className: "main_btn eng_wide_btn",
    onClick: () => onQuiz(quizIds())
  }, only ? '틀린 것으로 복기 퀴즈' : '배운 것에서 복기 퀴즈 (최대 10문제)'), ids.length === 0 ? el("p", {
    className: "tx_sub eng_log_sum"
  }, only ? '아직 틀린 것이 없어요.' : '해당하는 항목이 없어요.') : el("div", {
    className: "soft_card eng_log_list"
  }, ids.slice(0, limit).map(i => {
    const x = bank[i],
      open = openId === i;
    return el("div", {
      key: i,
      className: "eng_log_row"
    }, el("button", {
      type: "button",
      className: "eng_log_head",
      "aria-expanded": open,
      onClick: () => setOpenId(open ? null : i)
    }, el("span", {
      className: "eng_log_pic",
      "aria-hidden": "true"
    }, x.pic), el("span", {
      className: "eng_log_text"
    }, el("span", {
      className: "tx_ink eng_log_en"
    }, kind === 'w' ? x.en : x.pat), el("span", {
      className: "tx_sub eng_log_ko"
    }, x.ko)), miss[i] > 0 && el("span", {
      className: "eng_log_miss"
    }, `틀림 ${miss[i]}`)), open && el("div", {
      className: "eng_log_more"
    }, el("span", {
      className: "tx_ink eng_scene"
    }, kind === 'w' ? x.scene : x.ex), kind === 'p' && el("span", {
      className: "tx_sub eng_scene"
    }, x.exKo), el("button", {
      type: "button",
      className: "eng_speak",
      onClick: () => speakEn(kind === 'w' ? x.en : x.ex),
      "aria-label": "발음 듣기"
    }, el(Volume2, {
      size: 18
    }))));
  }), ids.length > limit && el("button", {
    type: "button",
    className: "day_chip eng_wide_btn",
    onClick: () => setLimit(limit + 30)
  }, `더 보기 (${ids.length - limit}개 남음)`)));
}
/* 깜짝 퀴즈 카드: 비서가 불쑥 물어보는 한 문제 (홈·잠금화면) */
function PopQuizCard({
  pop,
  onPick,
  onClose
}) {
  const q = pop.q;
  return el("div", {
    className: "soft_card pop_card",
    role: "group",
    "aria-label": "깜짝 퀴즈"
  }, el("div", {
    className: "brief_head"
  }, el("span", {
    className: "font_display tx_accent brief_name"
  }, "깜짝 퀴즈!"), el("button", {
    type: "button",
    className: "note_del tx_sub",
    onClick: onClose,
    "aria-label": "깜짝 퀴즈 닫기"
  }, el(X, {
    size: 16
  }))), el("p", {
    className: "pop_q tx_ink"
  }, q.pic && el("span", {
    className: "pop_pic",
    "aria-hidden": "true"
  }, q.pic), el("span", {
    className: "font_display pop_big"
  }, q.big), el("span", {
    className: "tx_sub pop_ask"
  }, q.ask)), el("div", {
    className: "pop_choices"
  }, q.choices.map(c => el("button", {
    key: c,
    type: "button",
    disabled: pop.picked != null,
    onClick: () => onPick(c),
    className: 'eng_choice pop_choice ' + (pop.picked == null ? '' : c === q.answer ? 'eng_choice_ok' : c === pop.picked ? 'eng_choice_bad' : 'eng_choice_dim')
  }, c))), pop.picked != null && el("p", {
    className: 'eng_result_line ' + (pop.picked === q.answer ? 'eng_ok_text' : 'eng_bad_text'),
    role: "status"
  }, pop.picked === q.answer ? '정답!' : '아쉬워요.', " ", q.note));
}
/* 아침 브리핑 카드: 날씨 · 오늘 일정 · 뉴스 3건 · 오늘의 영어 */
function briefParts(data, weather, news, today) {
  const day = weather ? weather.days.find(x => x.date === today) || weather.days[0] : null;
  const wx = day ? `${weather.name} ${wmoOf(weather.now ? weather.now.code : day.code).label}` + (weather.now ? `, 지금 ${weather.now.temp}도` : '') + ` (최저 ${day.min}도 · 최고 ${day.max}도` + (day.pop != null ? ` · 비 올 확률 ${day.pop}%` : '') + (rainMm(day.rain) ? ` · 예상 강수량 ${rainMm(day.rain)}` : '') + ')' : '';
  const tasks = data.tasks.filter(t => t.date === today && !t.done).sort((a, b) => a.time < b.time ? -1 : 1);
  const heads = news && data.settings.newsReport ? news.items.slice(0, 3).map(x => x.title) : [];
  const eng = data.settings.eng && data.eng && data.eng.day === today ? engItems(data.eng).words : [];
  return {
    wx,
    rain: !!(day && day.pop != null && day.pop >= 60),
    tasks,
    heads,
    eng
  };
}
function BriefCard({
  data,
  weather,
  news,
  today,
  onClose
}) {
  const b = briefParts(data, weather, news, today);
  const row = (pic, title, lines) => el("div", {
    className: "brief_row"
  }, el("span", {
    className: "brief_pic",
    "aria-hidden": "true"
  }, pic), el("span", {
    className: "brief_text"
  }, el("span", {
    className: "brief_title tx_sub"
  }, title), lines.map((x, i) => el("span", {
    key: i,
    className: "brief_line tx_ink"
  }, x))));
  return el("div", {
    className: "soft_card brief_card",
    role: "group",
    "aria-label": "아침 브리핑"
  }, el("div", {
    className: "brief_head"
  }, el("span", {
    className: "font_display tx_accent brief_name"
  }, "아침 브리핑"), el("button", {
    type: "button",
    className: "note_del tx_sub",
    onClick: onClose,
    "aria-label": "아침 브리핑 닫기"
  }, el(X, {
    size: 16
  }))), b.wx && row('🌤️', '날씨', [b.wx + (b.rain ? ' · 우산을 챙기세요' : '')]), row('📅', '오늘 일정', b.tasks.length ? b.tasks.slice(0, 4).map(t => `${t.time} ${t.title}`).concat(b.tasks.length > 4 ? [`외 ${b.tasks.length - 4}개`] : []) : ['등록된 일정이 없어요']), b.heads.length > 0 && row('📰', '주요 뉴스', b.heads), b.eng.length > 0 && row('🔤', '오늘의 영어', [b.eng.map(w => w.en).join(', ')]));
}
/* 영어 진도 초기화 버튼: 한 번 더 눌러야 지워진다 */
function EngResetButton({
  onReset
}) {
  const [step, setStep] = useState(0); // 0 평소 · 1 확인 중 · 2 완료
  if (step === 2) return el("p", {
    className: "text-[12.5px] leading-snug",
    role: "status",
    style: {
      color: '#3fae74'
    }
  }, "초기화했어요. 첫 단어부터 다시 시작해요.");
  if (step === 1) return el("div", {
    className: "flex flex-col gap-2"
  }, el("p", {
    className: "text-[12.5px] leading-snug",
    style: {
      color: '#e0465a'
    }
  }, "배운 단어·문형 기록, 틀린 횟수, 연속 일수, 오늘 테스트 결과가 모두 지워지고 되돌릴 수 없어요. 정말 처음부터 다시 할까요?"), el("div", {
    className: "flex gap-2"
  }, el("button", {
    type: "button",
    className: "day_chip flex-1 py-2.5 text-[14px]",
    onClick: () => setStep(0)
  }, "취소"), el("button", {
    type: "button",
    className: "main_btn flex-1 py-2.5 text-[14px]",
    onClick: () => {
      onReset();
      setStep(2);
    }
  }, "네, 처음부터")));
  return el("button", {
    type: "button",
    className: "day_chip py-2.5 text-[14px] flex items-center justify-center gap-2",
    onClick: () => setStep(1)
  }, el(RotateCcw, {
    size: 16
  }), "영어 진도 초기화 (처음부터 다시)");
}
/* 설정 화면의 아침 브리핑 · 영어 공부 카드 */
function studySettings(data, onSetting, Switch, onEngReset) {
  const st = data.settings,
    e = data.eng || engFresh();
  const toggle = (key, Icon, label) => el("button", {
    onClick: () => onSetting({
      [key]: !st[key]
    }),
    "aria-pressed": !!st[key],
    className: "flex items-center gap-3 text-[15px] tx_ink py-1"
  }, el(Icon, {
    size: 20,
    className: st[key] ? 'tx_accent' : 'tx_sub'
  }), el("span", {
    className: "flex-1 text-left"
  }, label), el(Switch, {
    on: !!st[key]
  }));
  return el("div", {
    className: "soft_card p-3 flex flex-col gap-2"
  }, toggle('lotto', Sparkles, '로또 번호 추천 카드 (홈)'), toggle('morningBrief', Sun, '아침 브리핑'), el("p", {
    className: "text-[12px] tx_sub leading-snug"
  }, "오전 5시~11시 사이 그날 화면을 처음 켤 때, 날씨·오늘 일정·뉴스 3건·오늘의 영어를 한 번에 알려 줘요."), toggle('eng', Brain, '매일 영어 공부 (홈·잠금화면)'), el("p", {
    className: "text-[12px] tx_sub leading-snug"
  }, "매일 그림 단어 10개와 자주 쓰는 문형 5개를 보여 주고, 저녁에 테스트해요. 문형마다 오늘 단어를 넣은 응용 문장을 AI가 만들어 함께 보여 줘요(AI가 준비됐을 때). 틀린 것은 다음 날 새 단어·문형과 함께 다시 나오고, 테스트를 안 본 날의 묶음은 다음 날 그대로 다시 나와요."), st.eng && el(React.Fragment, null, el("div", {
    className: "flex flex-wrap items-center gap-1.5",
    role: "radiogroup",
    "aria-label": "저녁 테스트 시각"
  }, el("span", {
    className: "text-[13px] tx_sub mr-1"
  }, "테스트 시각"), [19, 20, 21, 22].map(hh => el("button", {
    key: hh,
    type: "button",
    role: "radio",
    "aria-checked": (st.engHour || 20) === hh,
    onClick: () => onSetting({
      engHour: hh
    }),
    className: 'day_chip px-3 py-1 text-[12.5px] ' + ((st.engHour || 20) === hh ? 'day_chip_on' : '')
  }, `저녁 ${hh - 12}시`))), toggle('engAlarm', BellRing, '테스트 시각에 화면 켜서 알리기'), toggle('engPop', Sparkles, '비서의 깜짝 퀴즈'), el("p", {
    className: "text-[12px] tx_sub leading-snug"
  }, `깜짝 퀴즈는 화면이 켜져 있을 때 30분에 한 번쯤 오늘의 단어·문형을 물어봐요. 지금까지 배운 단어 ${fmtNum(e.hist ? e.hist.w.length : 0)}개 · 문형 ${fmtNum(e.hist ? e.hist.p.length : 0)}개 · 연속 ${e.streak || 0}일. 준비된 분량은 단어 ${fmtNum(ENG_WORDS.length)}개(하루 10개씩 약 ${Math.round(ENG_WORDS.length / ENG_DAILY_W / 30)}달) · 문형 ${ENG_PATS.length}개이고, 문형은 다 돌면 처음부터 다시 복습해요.`), el(EngResetButton, {
    onReset: onEngReset
  })));
}
/* ---------- 로또 6/45 번호 추천: 역대 당첨 번호 통계로 가중치를 줘서 뽑는다 (재미용 — 실제 당첨 확률은 모든 조합이 같다) ---------- */
const LOTTO_EXTRA_KEY = 'my_biseo_lotto_extra',
  LOTTO_SAVE_KEY = 'my_biseo_lotto_saved',
  LOTTO_TRY_KEY = 'my_biseo_lotto_try';
const LOTTO_API = 'https://www.dhlottery.co.kr/lt645/selectPstLt645Info.do',
  LOTTO_MIRROR = 'https://raw.githubusercontent.com/chpark924/ai-lotto-generator/main/data/lotto-draws.json';
const lottoValid = a => Array.isArray(a) && a.length === 7 && a.every(n => Number.isInteger(n) && n >= 1 && n <= 45) && new Set(a).size === 7;
/* 내장 자료 + 폰에 덧붙여 둔 이후 회차 → [번호6개(오름차순)..., 보너스] 의 배열 (순서 = 회차 - 1) */
function lottoLoad() {
  const base = String(window.LOTTO_DATA || '').split('|').filter(Boolean).map(x => x.split(' ').map(Number)).filter(lottoValid);
  let extra = {};
  try {
    extra = JSON.parse(localStorage.getItem(LOTTO_EXTRA_KEY) || '{}') || {};
  } catch (e) {
    extra = {};
  }
  for (let no = base.length + 1; lottoValid(extra[no]); no++) base.push(extra[no]);
  return base;
}
const LOTTO_BASE_COUNT = String(window.LOTTO_DATA || '').split('|').filter(Boolean).length;
/* 지금까지 추첨이 끝났어야 할 회차 (매주 토요일 저녁 추첨, 밤 9시 이후엔 결과가 나왔다고 본다) */
function lottoExpected(now) {
  const t0 = new Date(String(window.LOTTO_BASE_DATE || '2026-12-05') + 'T21:00:00+09:00').getTime();
  return LOTTO_BASE_COUNT + Math.max(0, Math.floor((now - t0) / (7 * 24 * 60 * 60 * 1000)));
}
const lottoDateOf = no => {
  const d = new Date(new Date('2002-12-07T12:00:00+09:00').getTime() + (no - 1) * 7 * 24 * 60 * 60 * 1000);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};
/* 빠진 최신 회차를 받아 폰에 저장한다: 동행복권(한 번에 범위 조회) → 안 되면 공개 미러 자료. 하루 4번까지만 시도 */
async function lottoUpdate(draws, force) {
  const want = lottoExpected(Date.now());
  if (draws.length >= want) return draws;
  let last = 0;
  try {
    last = Number(localStorage.getItem(LOTTO_TRY_KEY)) || 0;
  } catch (e) {
    last = 0;
  }
  if (!force && Date.now() - last < 6 * 60 * 60 * 1000) return draws;
  try {
    localStorage.setItem(LOTTO_TRY_KEY, String(Date.now()));
  } catch (e) {/* 무시 */}
  const found = {};
  const j = await netJson(`${LOTTO_API}?srchStrLtEpsd=${draws.length + 1}&srchEndLtEpsd=${want}`);
  const list = j && j.data && Array.isArray(j.data.list) ? j.data.list : null;
  if (list) list.forEach(x => {
    const row = [x.tm1WnNo, x.tm2WnNo, x.tm3WnNo, x.tm4WnNo, x.tm5WnNo, x.tm6WnNo].map(Number).sort((a, b) => a - b).concat(Number(x.bnsWnNo));
    if (Number.isInteger(x.ltEpsd) && lottoValid(row)) found[x.ltEpsd] = row;
  });
  if (!found[draws.length + 1]) {
    const m = await netJson(LOTTO_MIRROR);
    if (Array.isArray(m)) m.forEach(x => {
      if (!x || !(x.drawNumber > draws.length) || !Array.isArray(x.numbers)) return;
      const row = x.numbers.map(Number).sort((a, b) => a - b).concat(Number(x.bonusNumber));
      if (lottoValid(row)) found[x.drawNumber] = row;
    });
  }
  if (!found[draws.length + 1]) return draws;
  let extra = {};
  try {
    extra = JSON.parse(localStorage.getItem(LOTTO_EXTRA_KEY) || '{}') || {};
  } catch (e) {
    extra = {};
  }
  Object.keys(found).forEach(k => {
    extra[k] = found[k];
  });
  try {
    localStorage.setItem(LOTTO_EXTRA_KEY, JSON.stringify(extra));
  } catch (e) {/* 무시 */}
  return lottoLoad();
}
/* 통계: 전체 출현 횟수 · 최근 50회 출현 횟수 · 마지막으로 나온 뒤 지난 회차 수 (보너스 번호는 제외) */
function lottoStats(draws) {
  const all = Array(46).fill(0),
    recent = Array(46).fill(0),
    gap = Array(46).fill(draws.length);
  draws.forEach((d, i) => {
    for (let k = 0; k < 6; k++) {
      all[d[k]]++;
      if (i >= draws.length - 50) recent[d[k]]++;
      gap[d[k]] = draws.length - 1 - i;
    }
  });
  const z = arr => {
    const v = arr.slice(1),
      mean = v.reduce((a, b) => a + b, 0) / v.length,
      sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) * (b - mean), 0) / v.length) || 1;
    return arr.map((x, i) => i === 0 ? 0 : (x - mean) / sd);
  };
  return {
    all,
    recent,
    gap,
    zAll: z(all),
    zRecent: z(recent),
    zGap: z(gap)
  };
}
const LOTTO_STRATEGY = [{
  id: 'mix',
  label: '골고루',
  w: [0.4, 0.4, 0.2],
  desc: '전체 통계 · 최근 흐름 · 오래 안 나온 번호를 섞어요'
}, {
  id: 'hot',
  label: '최근 흐름',
  w: [0.15, 0.85, 0],
  desc: '최근 50회에 자주 나온 번호에 무게를 둬요'
}, {
  id: 'all',
  label: '전체 통계',
  w: [0.9, 0.1, 0],
  desc: '1회부터 지금까지 많이 나온 번호에 무게를 둬요'
}, {
  id: 'due',
  label: '오래 안 나온',
  w: [0.2, 0, 0.8],
  desc: '한동안 안 나온 번호에 무게를 둬요'
}];
const lottoScore = (st, sid) => {
  const w = (LOTTO_STRATEGY.find(x => x.id === sid) || LOTTO_STRATEGY[0]).w;
  return st.zAll.map((_, n) => n === 0 ? -99 : w[0] * st.zAll[n] + w[1] * st.zRecent[n] + w[2] * st.zGap[n]);
};
/* 점수가 높을수록 잘 뽑히게 6개를 고르되, 한쪽으로 쏠린 조합(전부 홀수, 연속 3개 등)과 과거 1등 조합은 다시 뽑는다 */
function lottoPick(st, sid, draws, taken) {
  const score = lottoScore(st, sid),
    past = {};
  draws.forEach(d => {
    past[d.slice(0, 6).join(',')] = true;
  });
  let best = null;
  for (let tries = 0; tries < 400; tries++) {
    const pool = [];
    for (let n = 1; n <= 45; n++) pool.push([n, Math.exp(0.9 * score[n])]);
    const pick = [];
    while (pick.length < 6) {
      let r = Math.random() * pool.reduce((a, b) => a + b[1], 0),
        k = 0;
      while (k < pool.length - 1 && r > pool[k][1]) {
        r -= pool[k][1];
        k++;
      }
      pick.push(pool[k][0]);
      pool.splice(k, 1);
    }
    pick.sort((a, b) => a - b);
    best = pick;
    const sum = pick.reduce((a, b) => a + b, 0),
      odd = pick.filter(n => n % 2).length,
      low = pick.filter(n => n <= 22).length;
    let run = 1,
      maxRun = 1;
    for (let i = 1; i < 6; i++) {
      run = pick[i] === pick[i - 1] + 1 ? run + 1 : 1;
      maxRun = Math.max(maxRun, run);
    }
    const ends = {};
    pick.forEach(n => {
      ends[n % 10] = (ends[n % 10] || 0) + 1;
    });
    const sameEnd = Math.max.apply(null, Object.keys(ends).map(k => ends[k]));
    const overlap = (taken || []).some(g => g.filter(n => pick.indexOf(n) >= 0).length >= 4);
    if (sum >= 90 && sum <= 180 && odd >= 2 && odd <= 4 && low >= 2 && low <= 4 && maxRun <= 2 && sameEnd <= 2 && !past[pick.join(',')] && !overlap) return pick;
  }
  return best;
}
const lottoGames = (st, sid, draws, count) => {
  const out = [];
  for (let i = 0; i < count; i++) out.push(lottoPick(st, sid, draws, out));
  return out;
};
/* 내가 저장한 번호가 그 회차에 몇 등인지 */
function lottoRank(nums, draw) {
  const hit = nums.filter(n => draw.slice(0, 6).indexOf(n) >= 0).length,
    bonus = nums.indexOf(draw[6]) >= 0;
  return {
    hit,
    text: hit === 6 ? '1등' : hit === 5 && bonus ? '2등' : hit === 5 ? '3등' : hit === 4 ? '4등' : hit === 3 ? '5등' : '낙첨'
  };
}
const lottoSavedLoad = () => {
  try {
    const a = JSON.parse(localStorage.getItem(LOTTO_SAVE_KEY) || '[]');
    return Array.isArray(a) ? a.filter(x => x && Array.isArray(x.nums) && x.nums.length === 6) : [];
  } catch (e) {
    return [];
  }
};
const lottoBallClass = n => 'lotto_ball lotto_ball_' + (n <= 10 ? 1 : n <= 20 ? 2 : n <= 30 ? 3 : n <= 40 ? 4 : 5);
function LottoBalls({
  nums,
  bonus,
  small,
  hits
}) {
  return el("span", {
    className: 'lotto_row ' + (small ? 'lotto_row_small' : '')
  }, nums.map(n => el("span", {
    key: n,
    className: lottoBallClass(n) + (hits && hits.indexOf(n) < 0 ? ' lotto_ball_miss' : '')
  }, n)), bonus != null && el(React.Fragment, null, el("span", {
    className: "lotto_plus tx_sub"
  }, "+"), el("span", {
    className: lottoBallClass(bonus)
  }, bonus)));
}
/* 홈 카드 */
function LottoCard({
  draws,
  onOpen
}) {
  if (!draws.length) return null;
  const last = draws[draws.length - 1];
  return el("button", {
    type: "button",
    onClick: onOpen,
    className: "soft_card eng_card",
    "aria-label": `로또 번호 추천 열기. 지난 ${draws.length}회 당첨 번호 ${last.slice(0, 6).join(', ')}`
  }, el("span", {
    className: "eng_card_pic",
    "aria-hidden": "true"
  }, "🎱"), el("span", {
    className: "eng_card_text"
  }, el("span", {
    className: "eng_card_label tx_sub"
  }, `로또 · 지난 ${draws.length}회 당첨 번호`), el(LottoBalls, {
    nums: last.slice(0, 6),
    bonus: last[6],
    small: true
  })), el("span", {
    className: "eng_card_go"
  }, "번호 추천"));
}
/* 번호 추천 화면 */
function LottoView({
  draws,
  onClose,
  onRefresh
}) {
  const st = lottoStats(draws),
    nextNo = Math.max(draws.length, lottoExpected(Date.now())) + 1;
  const [sid, setSid] = useState('mix');
  const [games, setGames] = useState(() => lottoGames(st, 'mix', draws, 5));
  const [saved, setSaved] = useState(lottoSavedLoad);
  const [busy, setBusy] = useState(false);
  const last = draws[draws.length - 1],
    behind = lottoExpected(Date.now()) - draws.length;
  const reroll = id => {
    setSid(id);
    setGames(lottoGames(st, id, draws, 5));
  };
  const store = list => {
    setSaved(list);
    try {
      localStorage.setItem(LOTTO_SAVE_KEY, JSON.stringify(list));
    } catch (e) {/* 무시 */}
  };
  const isSaved = g => saved.some(x => x.no === nextNo && x.nums.join(',') === g.join(','));
  const top = (arr, desc) => arr.map((v, n) => [n, v]).slice(1).sort((a, b) => desc ? b[1] - a[1] : a[1] - b[1]).slice(0, 6);
  const topRow = (title, list, unit) => el("div", {
    className: "lotto_top"
  }, el("span", {
    className: "tx_sub lotto_top_title"
  }, title), el("span", {
    className: "lotto_row lotto_row_small"
  }, list.map(([n, v]) => el("span", {
    key: n,
    className: "lotto_top_item"
  }, el("span", {
    className: lottoBallClass(n)
  }, n), el("span", {
    className: "tx_sub lotto_top_count num_tab"
  }, v, unit)))));
  const cur = LOTTO_STRATEGY.find(x => x.id === sid);
  return el("div", {
    className: "eng_view",
    role: "dialog",
    "aria-label": "로또 번호 추천"
  }, el("div", {
    className: "eng_head"
  }, el("span", {
    className: "font_display tx_ink eng_title"
  }, "로또 번호 추천"), el("button", {
    type: "button",
    className: "eng_close tx_sub",
    onClick: onClose,
    "aria-label": "닫기"
  }, el(X, {
    size: 22
  }))), el("div", {
    className: "eng_body"
  }, el("div", {
    className: "soft_card lotto_box"
  }, el("span", {
    className: "tx_sub lotto_top_title"
  }, `지난 ${draws.length}회 (${lottoDateOf(draws.length)}) 당첨 번호`), el(LottoBalls, {
    nums: last.slice(0, 6),
    bonus: last[6]
  }), behind > 0 && el("p", {
    className: "lotto_note",
    style: {
      color: '#e0465a'
    }
  }, `최신 ${behind}개 회차를 아직 받지 못했어요. 통계는 ${draws.length}회까지 기준이에요.`), behind > 0 && el("button", {
    type: "button",
    className: "day_chip lotto_small_btn",
    disabled: busy,
    onClick: async () => {
      setBusy(true);
      await onRefresh();
      setBusy(false);
    }
  }, busy ? '받는 중…' : '새 회차 받아 오기')), el("div", {
    className: "eng_log_chips",
    role: "radiogroup",
    "aria-label": "뽑는 방식"
  }, LOTTO_STRATEGY.map(x => el("button", {
    key: x.id,
    type: "button",
    role: "radio",
    "aria-checked": sid === x.id,
    onClick: () => reroll(x.id),
    className: 'day_chip eng_log_chip ' + (sid === x.id ? 'day_chip_on' : '')
  }, x.label))), el("p", {
    className: "tx_sub lotto_note"
  }, cur.desc, ` · ${nextNo}회용 5게임`), el("div", {
    className: "soft_card lotto_box"
  }, games.map((g, i) => el("div", {
    key: g.join(',') + i,
    className: "lotto_game"
  }, el("span", {
    className: "tx_sub lotto_game_no num_tab"
  }, String.fromCharCode(65 + i)), el(LottoBalls, {
    nums: g
  }), el("button", {
    type: "button",
    className: 'day_chip lotto_small_btn ' + (isSaved(g) ? 'day_chip_on' : ''),
    disabled: isSaved(g),
    onClick: () => store(saved.concat({
      no: nextNo,
      nums: g,
      at: Date.now()
    }).slice(-20))
  }, isSaved(g) ? '저장됨' : '저장')))), el("button", {
    type: "button",
    className: "main_btn eng_wide_btn",
    onClick: () => reroll(sid)
  }, "다시 뽑기"), el("div", {
    className: "soft_card lotto_box"
  }, topRow('최근 50회에 많이 나온 번호', top(st.recent, true), '회'), topRow(`전체 ${draws.length}회에서 많이 나온 번호`, top(st.all, true), '회'), topRow('가장 오래 안 나온 번호', top(st.gap, true), '회 전')), saved.length > 0 && el("div", {
    className: "soft_card lotto_box"
  }, el("span", {
    className: "tx_sub lotto_top_title"
  }, "저장한 번호"), saved.slice().reverse().map(x => {
    const d = draws[x.no - 1],
      r = d ? lottoRank(x.nums, d) : null;
    return el("div", {
      key: x.at + x.nums.join(','),
      className: "lotto_game"
    }, el("span", {
      className: "tx_sub lotto_game_no num_tab"
    }, x.no, "회"), el(LottoBalls, {
      nums: x.nums,
      small: true,
      hits: d ? d.slice(0, 6) : null
    }), el("span", {
      className: 'lotto_result ' + (r && r.hit >= 3 ? 'eng_ok_text' : 'tx_sub')
    }, r ? `${r.hit}개 · ${r.text}` : '추첨 전'), el("button", {
      type: "button",
      className: "note_del tx_sub",
      "aria-label": "저장한 번호 지우기",
      onClick: () => store(saved.filter(y => y !== x))
    }, el(X, {
      size: 15
    })));
  })), el("p", {
    className: "tx_sub lotto_note"
  }, "로또는 매 회차가 독립적인 무작위 추첨이라, 과거에 많이 나온 번호도 다음에 나올 확률은 다른 번호와 같아요(어떤 조합이든 1등 확률 약 814만분의 1). 이 추천은 통계를 반영한 재미용이고, 당첨을 보장하지 않아요.")));
}
/* ---------- 뉴스 코너: 분야별 최신 기사 ---------- */
const NEWS_CATS = [{
  id: 'politics',
  label: '정치',
  q: '정치'
}, {
  id: 'economy',
  label: '경제',
  topics: ['BUSINESS'],
  q: '경제'
}, {
  id: 'society',
  label: '사회',
  q: '사건 OR 사고 OR 법원 OR 경찰 OR 교육 OR 노동'
}, {
  id: 'life',
  label: '생활/문화',
  q: '문화 OR 여행 OR 건강 OR 공연 OR 전시 OR 음식'
}, {
  id: 'it',
  label: 'IT/과학',
  topics: ['TECHNOLOGY', 'SCIENCE'],
  q: 'IT OR 과학 OR 기술'
}, {
  id: 'world',
  label: '세계',
  topics: ['WORLD'],
  q: '국제'
}, {
  id: 'sports',
  label: '스포츠',
  topics: ['SPORTS'],
  q: '스포츠'
}, {
  id: 'ent',
  label: '엔터',
  topics: ['ENTERTAINMENT'],
  q: '연예'
}];
const NEWS_CACHE = {}; // 분야별로 받아 둔 기사 { items, at }
async function newsSection(cat) {
  let feedItems = [];
  if (cat.topics) {
    const lists = [];
    for (let k = 0; k < cat.topics.length; k++) lists.push(parseNewsFeed(await netGet(`https://news.google.com/rss/headlines/section/topic/${cat.topics[k]}?hl=ko&gl=KR&ceid=KR:ko`)));
    const longest = Math.max.apply(null, lists.map(l => l.length).concat(0));
    for (let i = 0; i < longest; i++) lists.forEach(l => {
      if (l[i]) feedItems.push(l[i]);
    });
  }
  if (feedItems.length < 5) {
    const t = await netGet(`https://news.google.com/rss/search?q=${encodeURIComponent(cat.q + ' when:1d')}&hl=ko&gl=KR&ceid=KR:ko`);
    feedItems = feedItems.concat(parseNewsFeed(t).sort((x, y) => (y.at || 0) - (x.at || 0)));
  }
  const seen = {},
    uniq = feedItems.filter(x => seen[x.title] ? false : seen[x.title] = true);
  const fresh = uniq.filter(x => x.at && Date.now() - x.at <= NEWS_DAY),
    old = uniq.filter(x => !(x.at && Date.now() - x.at <= NEWS_DAY)).sort((x, y) => (y.at || 0) - (x.at || 0));
  return fresh.concat(fresh.length < 10 ? old : []).slice(0, 20);
}
function NewsView() {
  const [cat, setCat] = useState(() => {
    try {
      const v = localStorage.getItem('my_biseo_news_cat');
      return NEWS_CATS.some(c => c.id === v) ? v : 'politics';
    } catch (e) {
      return 'politics';
    }
  });
  const [, bump] = useState(0);
  const [loading, setLoading] = useState(false);
  const load = async (id, force) => {
    const c = NEWS_CATS.find(x => x.id === id),
      have = NEWS_CACHE[id];
    if (!force && have && Date.now() - have.at < 10 * MIN) return;
    setLoading(true);
    const items = await newsSection(c);
    if (items.length || !have) NEWS_CACHE[id] = {
      items,
      at: Date.now()
    };
    setLoading(false);
    bump(n => n + 1);
  };
  useEffect(() => {
    try {
      localStorage.setItem('my_biseo_news_cat', cat);
    } catch (e) {/* 무시 */}
    load(cat, false);
  }, [cat]);
  const data = NEWS_CACHE[cat];
  return el("div", {
    className: "news_view"
  }, el("div", {
    className: "news_head"
  }, el("h2", {
    className: "font_display text-[19px] tx_ink flex items-center gap-2"
  }, el(Newspaper, {
    size: 20,
    className: "tx_accent"
  }), "뉴스"), el("button", {
    type: "button",
    className: "day_chip news_refresh",
    disabled: loading,
    onClick: () => load(cat, true)
  }, el(RotateCcw, {
    size: 14
  }), loading ? '받는 중…' : data ? `${pad2(new Date(data.at).getHours())}:${pad2(new Date(data.at).getMinutes())} 기준` : '새로 고침')), el("div", {
    className: "news_cats thin_scroll",
    role: "tablist",
    "aria-label": "뉴스 분야"
  }, NEWS_CATS.map(c => el("button", {
    key: c.id,
    type: "button",
    role: "tab",
    "aria-selected": cat === c.id,
    onClick: () => setCat(c.id),
    className: 'day_chip news_cat ' + (cat === c.id ? 'day_chip_on' : '')
  }, c.label))), el("div", {
    className: "news_list thin_scroll"
  }, !data && loading && el("p", {
    className: "tx_sub news_empty"
  }, "기사를 받아 오는 중…"), data && data.items.length === 0 && el("p", {
    className: "tx_sub news_empty"
  }, "기사를 받아 오지 못했어요. 인터넷 연결을 확인하고 새로 고침을 눌러 주세요."), data && data.items.length > 0 && el("div", {
    className: "soft_card news_card"
  }, data.items.map((x, i) => el("button", {
    key: i,
    type: "button",
    className: "link_row news_row",
    onClick: () => openLink(x.url)
  }, el("span", {
    className: "block text-[14.5px] tx_ink leading-snug"
  }, x.title), el("span", {
    className: "block text-[11.5px] tx_accent mt-0.5"
  }, x.source, x.at ? ' · ' + newsAgo(x.at) : '')))), el("p", {
    className: "tx_sub news_foot"
  }, "자료: 구글 뉴스 · 누르면 기사가 열려요. 정치·사회·생활/문화는 검색어로 모은 기사라 다른 분야 기사가 섞일 수 있어요.")));
}
/* 화면 테마: 밝게 · 어둡게 · 검정 · 폰 설정 따라가기. 고른 값을 <html data-theme> 에 적용하고, 설치형 앱에서는 상태바·배경색도 맞춘다 */
const THEMES = [{
  id: 'light',
  label: '밝게',
  page: '#fff4f0',
  ink: '#43343a'
}, {
  id: 'dark',
  label: '어둡게',
  page: '#211b23',
  ink: '#f7edf0'
}, {
  id: 'black',
  label: '검정',
  page: '#000000',
  ink: '#ffffff'
}, {
  id: 'auto',
  label: '폰 설정',
  page: 'linear-gradient(135deg, #fff4f0 50%, #211b23 50%)',
  ink: '#ff6f91'
}];
function systemDark() {
  try {
    if (NATIVE && NATIVE.systemDark) return !!NATIVE.systemDark();
    return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  } catch (e) {
    return false;
  }
}
function applyTheme(mode) {
  const shown = mode === 'dark' || mode === 'black' ? mode : mode === 'auto' && systemDark() ? 'dark' : 'light';
  if (document.documentElement.getAttribute('data-theme') !== shown) document.documentElement.setAttribute('data-theme', shown);
  if (applyTheme.sent === shown) return;
  applyTheme.sent = shown;
  try {
    if (NATIVE && NATIVE.setTheme) NATIVE.setTheme(shown);
  } catch (e) {/* 무시 */}
}
/* 앞으로 울릴 알림 목록(5분 전·정시·다시 알림)을 폰 알람으로 예약 → 화면이 꺼져 있어도 켜지며 알림 */
function syncNativeAlarms(d) {
  if (!NATIVE) return;
  try {
    const c = d.chars.find(x => x.id === d.activeId),
      now = Date.now(),
      list = [];
    if (c) {
      const L = linesOf(c);
      d.tasks.forEach(t => {
        if (t.done) return;
        const due = dueTs(t);
        if (!t.n5 && due - SOON_MS > now) list.push({
          id: t.id + '_s',
          at: due - SOON_MS,
          title: `${c.name} · 5분 전 · ${t.time} ${t.title}`,
          body: fillLine(L.soon[0], d.callName, t, 5)
        });
        if (!t.n0 && due > now) list.push({
          id: t.id + '_n',
          at: due,
          title: `${c.name} · ${t.time} ${t.title}`,
          body: fillLine(L.now[0], d.callName, t)
        });
        if (t.snoozeUntil && t.snoozeUntil > now) list.push({
          id: t.id + '_z',
          at: t.snoozeUntil,
          title: `${c.name} · 다시 알림 · ${t.title}`,
          body: fillLine(L.now[0], d.callName, t)
        });
      });
    }
    const st = d.settings || {};
    if (c && st.eng && st.engAlarm) {
      const at = new Date();
      at.setHours(st.engHour || 20, 0, 0, 0);
      const doneToday = d.eng && d.eng.day === dateKey(at) && d.eng.test && d.eng.test.done;
      if (doneToday || at.getTime() <= now) at.setDate(at.getDate() + 1);
      list.push({
        id: 'eng_test',
        at: at.getTime(),
        title: `${c.name} · 영어 테스트 시간`,
        body: speechOf(c) === 'casual' ? `${d.callName}, 오늘 배운 영어 테스트할 시간이야!` : `${d.callName}, 오늘 배운 영어를 테스트할 시간이에요!`
      });
    }
    NATIVE.syncAlarms(JSON.stringify(list));
  } catch (e) {/* 무시 */}
}
function saveData(d) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
  } catch (e) {/* 저장 불가 환경에서는 메모리로만 동작 */}
  syncNativeAlarms(d);
}

/* 사용자가 넣은 캐릭터 이미지는 캐릭터·슬롯별로 따로 저장 (용량 초과 시 false) */
function loadImages() {
  if (NATIVE) {
    try {
      return JSON.parse(NATIVE.allImages() || '{}');
    } catch (e) {
      return {};
    }
  }
  const out = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.indexOf(IMAGE_KEY) === 0) out[k.slice(IMAGE_KEY.length)] = localStorage.getItem(k);
    }
  } catch (e) {/* 무시 */}
  return out;
}
function storeImage(key, dataUrl) {
  if (NATIVE) {
    try {
      return !!NATIVE.putImage(key, dataUrl || '');
    } catch (e) {
      return false;
    }
  }
  try {
    if (dataUrl) localStorage.setItem(IMAGE_KEY + key, dataUrl);else localStorage.removeItem(IMAGE_KEY + key);
    return true;
  } catch (e) {
    return false;
  }
}
/* ---------- 바깥 정보 가져오기 (날씨·백과·뉴스) ----------
   앱에서는 폰이 대신 받아 오고(허용된 주소만), 웹에서는 브라우저가 직접 요청한다. 실패하면 null */
const netWaiters = {};
if (typeof window !== 'undefined') window.__biseoHttp = (id, ok, body) => {
  const w = netWaiters[id];
  if (w) {
    delete netWaiters[id];
    w(ok ? body : null);
  }
};
function netGet(url) {
  return new Promise(resolve => {
    if (NATIVE && NATIVE.httpGet) {
      const id = 'h' + Date.now() + Math.random().toString(36).slice(2, 7);
      netWaiters[id] = resolve;
      setTimeout(() => {
        if (netWaiters[id]) {
          delete netWaiters[id];
          resolve(null);
        }
      }, 15000);
      try {
        NATIVE.httpGet(id, url);
      } catch (e) {
        delete netWaiters[id];
        resolve(null);
      }
      return;
    }
    try {
      fetch(url).then(r => r.ok ? r.text() : null).then(resolve, () => resolve(null));
    } catch (e) {
      resolve(null);
    }
  });
}
const netJson = async url => {
  const t = await netGet(url);
  if (!t) return null;
  try {
    return JSON.parse(t);
  } catch (e) {
    return null;
  }
};
/* 날씨 코드(WMO) → 한글 표현과 아이콘 종류 */
const wmoOf = c => c === 0 ? {
  label: '맑음',
  icon: 'sun'
} : c <= 2 ? {
  label: '구름 조금',
  icon: 'cloudsun'
} : c === 3 ? {
  label: '흐림',
  icon: 'cloud'
} : c <= 48 ? {
  label: '안개',
  icon: 'fog'
} : c <= 57 ? {
  label: '이슬비',
  icon: 'drizzle'
} : c <= 67 ? {
  label: '비',
  icon: 'rain'
} : c <= 77 ? {
  label: '눈',
  icon: 'snow'
} : c <= 82 ? {
  label: '소나기',
  icon: 'rain'
} : c <= 86 ? {
  label: '눈',
  icon: 'snow'
} : {
  label: '뇌우',
  icon: 'storm'
};
/* ---------- 날씨 지역 찾기: 전국 시·군·구 목록(인터넷 없이) + Open-Meteo 지명 검색 ---------- */
const KR_REGION_DATA = "서울||37.57|126.98;종로구|서울|37.57|126.98;중구|서울|37.56|127.00;용산구|서울|37.53|126.99;성동구|서울|37.56|127.04;광진구|서울|37.54|127.08;동대문구|서울|37.57|127.04;중랑구|서울|37.61|127.09;성북구|서울|37.59|127.02;강북구|서울|37.64|127.03;도봉구|서울|37.67|127.05;노원구|서울|37.65|127.06;은평구|서울|37.60|126.93;서대문구|서울|37.58|126.94;마포구|서울|37.56|126.91;양천구|서울|37.52|126.87;강서구|서울|37.55|126.85;구로구|서울|37.50|126.89;금천구|서울|37.46|126.90;영등포구|서울|37.53|126.90;동작구|서울|37.51|126.94;관악구|서울|37.48|126.95;서초구|서울|37.48|127.03;강남구|서울|37.52|127.05;송파구|서울|37.51|127.11;강동구|서울|37.53|127.12;부산||35.18|129.08;중구|부산|35.11|129.03;서구|부산|35.10|129.02;동구|부산|35.13|129.05;영도구|부산|35.09|129.07;부산진구|부산|35.16|129.05;동래구|부산|35.20|129.08;남구|부산|35.14|129.08;북구|부산|35.20|129.01;해운대구|부산|35.16|129.16;사하구|부산|35.10|128.97;금정구|부산|35.24|129.09;강서구|부산|35.21|128.98;연제구|부산|35.18|129.08;수영구|부산|35.15|129.11;사상구|부산|35.15|128.99;기장군|부산|35.24|129.22;대구||35.87|128.60;중구|대구|35.87|128.61;동구|대구|35.89|128.64;서구|대구|35.87|128.56;남구|대구|35.85|128.60;북구|대구|35.89|128.58;수성구|대구|35.86|128.63;달서구|대구|35.83|128.53;달성군|대구|35.77|128.43;군위군|대구|36.24|128.57;인천||37.46|126.71;중구|인천|37.47|126.62;동구|인천|37.47|126.64;미추홀구|인천|37.46|126.65;연수구|인천|37.41|126.68;남동구|인천|37.45|126.73;부평구|인천|37.51|126.72;계양구|인천|37.54|126.74;서구|인천|37.55|126.68;강화군|인천|37.75|126.49;옹진군|인천|37.45|126.64;송도|인천|37.39|126.64;영종도|인천|37.49|126.53;광주||35.16|126.85;동구|광주|35.15|126.92;서구|광주|35.15|126.89;남구|광주|35.13|126.90;북구|광주|35.17|126.91;광산구|광주|35.14|126.79;대전||36.35|127.38;동구|대전|36.31|127.45;중구|대전|36.33|127.42;서구|대전|36.36|127.38;유성구|대전|36.36|127.36;대덕구|대전|36.35|127.42;울산||35.54|129.31;중구|울산|35.57|129.33;남구|울산|35.54|129.33;동구|울산|35.50|129.42;북구|울산|35.58|129.36;울주군|울산|35.52|129.24;세종||36.48|127.29;수원시|경기|37.26|127.03;성남시|경기|37.42|127.13;분당|경기 성남|37.38|127.12;판교|경기 성남|37.39|127.11;의정부시|경기|37.74|127.03;안양시|경기|37.39|126.95;부천시|경기|37.50|126.77;광명시|경기|37.48|126.86;평택시|경기|36.99|127.11;동두천시|경기|37.90|127.06;안산시|경기|37.32|126.83;고양시|경기|37.66|126.83;일산|경기 고양|37.66|126.77;과천시|경기|37.43|126.99;구리시|경기|37.59|127.13;남양주시|경기|37.64|127.22;오산시|경기|37.15|127.08;시흥시|경기|37.38|126.80;군포시|경기|37.36|126.94;의왕시|경기|37.34|126.97;하남시|경기|37.54|127.21;용인시|경기|37.24|127.18;파주시|경기|37.76|126.78;이천시|경기|37.27|127.44;안성시|경기|37.01|127.28;김포시|경기|37.62|126.72;화성시|경기|37.20|126.83;동탄|경기 화성|37.20|127.07;광주시|경기|37.43|127.26;양주시|경기|37.79|127.05;포천시|경기|37.89|127.20;여주시|경기|37.30|127.64;연천군|경기|38.10|127.07;가평군|경기|37.83|127.51;양평군|경기|37.49|127.49;춘천시|강원|37.88|127.73;원주시|강원|37.34|127.92;강릉시|강원|37.75|128.88;동해시|강원|37.52|129.11;태백시|강원|37.16|128.99;속초시|강원|38.21|128.59;삼척시|강원|37.45|129.17;홍천군|강원|37.70|127.89;횡성군|강원|37.49|127.99;영월군|강원|37.18|128.46;평창군|강원|37.37|128.39;정선군|강원|37.38|128.66;철원군|강원|38.15|127.31;화천군|강원|38.11|127.71;양구군|강원|38.11|127.99;인제군|강원|38.07|128.17;고성군|강원|38.38|128.47;양양군|강원|38.08|128.62;청주시|충북|36.64|127.49;충주시|충북|36.99|127.93;제천시|충북|37.13|128.19;보은군|충북|36.49|127.73;옥천군|충북|36.31|127.57;영동군|충북|36.17|127.78;증평군|충북|36.79|127.58;진천군|충북|36.86|127.44;괴산군|충북|36.82|127.79;음성군|충북|36.94|127.69;단양군|충북|36.98|128.37;천안시|충남|36.82|127.11;공주시|충남|36.45|127.12;보령시|충남|36.33|126.61;아산시|충남|36.79|127.00;서산시|충남|36.78|126.45;논산시|충남|36.19|127.10;계룡시|충남|36.27|127.25;당진시|충남|36.89|126.63;금산군|충남|36.11|127.49;부여군|충남|36.28|126.91;서천군|충남|36.08|126.69;청양군|충남|36.46|126.80;홍성군|충남|36.60|126.66;예산군|충남|36.68|126.85;태안군|충남|36.75|126.30;전주시|전북|35.82|127.15;군산시|전북|35.97|126.74;익산시|전북|35.95|126.96;정읍시|전북|35.57|126.86;남원시|전북|35.42|127.39;김제시|전북|35.80|126.88;완주군|전북|35.90|127.16;진안군|전북|35.79|127.42;무주군|전북|36.01|127.66;장수군|전북|35.65|127.52;임실군|전북|35.62|127.29;순창군|전북|35.37|127.14;고창군|전북|35.44|126.70;부안군|전북|35.73|126.73;목포시|전남|34.81|126.39;여수시|전남|34.76|127.66;순천시|전남|34.95|127.49;나주시|전남|35.02|126.71;광양시|전남|34.94|127.70;담양군|전남|35.32|126.99;곡성군|전남|35.28|127.29;구례군|전남|35.20|127.46;고흥군|전남|34.61|127.28;보성군|전남|34.77|127.08;화순군|전남|35.06|126.99;장흥군|전남|34.68|126.91;강진군|전남|34.64|126.77;해남군|전남|34.57|126.60;영암군|전남|34.80|126.70;무안군|전남|34.99|126.48;함평군|전남|35.07|126.52;영광군|전남|35.28|126.51;장성군|전남|35.30|126.78;완도군|전남|34.31|126.76;진도군|전남|34.49|126.26;신안군|전남|34.83|126.35;포항시|경북|36.02|129.34;경주시|경북|35.86|129.22;김천시|경북|36.14|128.11;안동시|경북|36.57|128.73;구미시|경북|36.12|128.34;영주시|경북|36.81|128.62;영천시|경북|35.97|128.94;상주시|경북|36.41|128.16;문경시|경북|36.59|128.19;경산시|경북|35.83|128.74;의성군|경북|36.35|128.70;청송군|경북|36.44|129.06;영양군|경북|36.67|129.11;영덕군|경북|36.42|129.37;청도군|경북|35.65|128.73;고령군|경북|35.73|128.26;성주군|경북|35.92|128.28;칠곡군|경북|35.99|128.40;예천군|경북|36.65|128.45;봉화군|경북|36.89|128.73;울진군|경북|36.99|129.40;울릉군|경북|37.48|130.91;창원시|경남|35.23|128.68;마산|경남 창원|35.21|128.58;진해|경남 창원|35.15|128.66;진주시|경남|35.18|128.11;통영시|경남|34.85|128.43;사천시|경남|35.00|128.06;김해시|경남|35.23|128.89;밀양시|경남|35.50|128.75;거제시|경남|34.88|128.62;양산시|경남|35.34|129.04;의령군|경남|35.32|128.26;함안군|경남|35.27|128.41;창녕군|경남|35.54|128.49;고성군|경남|34.97|128.32;남해군|경남|34.84|127.89;하동군|경남|35.07|127.75;산청군|경남|35.42|127.87;함양군|경남|35.52|127.73;거창군|경남|35.69|127.91;합천군|경남|35.57|128.17;제주시|제주|33.50|126.53;서귀포시|제주|33.25|126.56;제주||33.50|126.53";
const KR_REGIONS = KR_REGION_DATA.split(';').map(t => {
  const [nm, up, lat, lon] = t.split('|');
  return {
    nm,
    up,
    name: up ? up + ' ' + nm : nm,
    lat: Number(lat),
    lon: Number(lon)
  };
});
const KR_UP_ALIAS = {
  서울특별시: '서울', 서울시: '서울', 부산광역시: '부산', 부산시: '부산', 대구광역시: '대구', 대구시: '대구', 인천광역시: '인천', 인천시: '인천',
  광주광역시: '광주', 대전광역시: '대전', 대전시: '대전', 울산광역시: '울산', 울산시: '울산', 세종특별자치시: '세종', 세종시: '세종',
  경기도: '경기', 강원도: '강원', 강원특별자치도: '강원', 충청북도: '충북', 충청남도: '충남', 전라북도: '전북', 전북특별자치도: '전북',
  전라남도: '전남', 경상북도: '경북', 경상남도: '경남', 제주도: '제주', 제주특별자치도: '제주'
};
const regionBare = t => t.length > 2 ? t.replace(/(특별자치시|특별자치도|특별시|광역시|시|군|구)$/, '') : t;
/* 앱에 들어 있는 전국 시·군·구 목록에서 찾기 */
function regionLocal(q) {
  const toks = String(q || '').trim().split(/[\s,]+/).filter(Boolean).map(t => KR_UP_ALIAS[t] || t);
  if (!toks.length) return [];
  const last = toks[toks.length - 1],
    bare = regionBare(last),
    ups = toks.slice(0, -1).map(regionBare);
  const hit = KR_REGIONS.map(r => {
    const rb = regionBare(r.nm);
    let s = 0;
    if (r.nm === last || rb === last) s = 5;else if (rb === bare) s = 4;else if (bare.length >= 2 && rb.startsWith(bare)) s = 2;
    if (!s) return null;
    if (ups.length) {
      if (ups.some(u => r.up.includes(u))) s += 3;else return null;
    } else if (!r.up) s += 1;
    return {
      r,
      s
    };
  }).filter(Boolean).sort((a, b) => b.s - a.s);
  return hit.map(h => ({
    name: h.r.name,
    label: h.r.name,
    lat: h.r.lat,
    lon: h.r.lon
  }));
}
/* 인터넷 지명 검색 (동·읍·면, 해외 도시). 입력 그대로 → 행정 단위 글자를 뗀 이름 순으로 시도 */
async function regionRemote(q) {
  const toks = String(q || '').trim().split(/[\s,]+/).filter(Boolean),
    last = toks[toks.length - 1] || '';
  const tries = [...new Set([last, last.length > 2 ? last.replace(/(특별시|광역시|시|군|구|읍|면|동)$/, '') : last].filter(t => t.length >= 2))];
  const out = [];
  for (const t of tries) {
    const j = await netJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(t)}&count=10&language=ko&format=json`);
    (j && Array.isArray(j.results) ? j.results : []).forEach(r => {
      if (typeof r.latitude !== 'number' || typeof r.longitude !== 'number' || !r.name) return;
      const kr = r.country_code === 'KR';
      const where = [kr ? '' : r.country, r.admin1, r.admin2].filter(x => x && x !== r.name).join(' ');
      out.push({
        name: r.name,
        label: where ? `${r.name} (${where})` : r.name,
        lat: r.latitude,
        lon: r.longitude,
        kr
      });
    });
    if (out.length) break;
  }
  return out.sort((a, b) => (b.kr ? 1 : 0) - (a.kr ? 1 : 0));
}
/* 후보 목록: 앱 목록 → 인터넷 검색 순. 가까운 좌표는 한 번만 */
async function regionSearch(q) {
  const local = regionLocal(q);
  let remote = [];
  if (!local.length) {
    try {
      remote = await regionRemote(q);
    } catch (e) {/* 인터넷이 없으면 앱 목록만 */}
  }
  const out = [];
  [...local, ...remote].forEach(c => {
    if (!out.some(o => Math.abs(o.lat - c.lat) < 0.03 && Math.abs(o.lon - c.lon) < 0.03)) out.push(c);
  });
  return out.slice(0, 8);
}
/* 지역 이름 → 좌표 (첫 후보) */
async function geocode(name) {
  const list = await regionSearch(name);
  return list[0] ? {
    name: list[0].name,
    lat: list[0].lat,
    lon: list[0].lon
  } : null;
}
/* 7일 예보 + 시간별 예보 (Open-Meteo, 무료·키 없음) */
async function fetchWeather(region) {
  const j = await netJson(`https://api.open-meteo.com/v1/forecast?latitude=${region.lat}&longitude=${region.lon}&current=temperature_2m,weather_code,precipitation&hourly=temperature_2m,precipitation_probability,precipitation,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum&timezone=auto&forecast_days=7`);
  if (!j || !j.daily || !Array.isArray(j.daily.time)) return null;
  const dl = j.daily,
    hr = j.hourly && Array.isArray(j.hourly.time) ? j.hourly : null;
  return {
    name: region.name,
    at: Date.now(),
    now: j.current && typeof j.current.temperature_2m === 'number' ? {
      temp: Math.round(j.current.temperature_2m),
      code: j.current.weather_code,
      rain: typeof j.current.precipitation === 'number' ? j.current.precipitation : null
    } : null,
    days: dl.time.map((t, i) => ({
      date: t,
      code: dl.weather_code[i],
      max: Math.round(dl.temperature_2m_max[i]),
      min: Math.round(dl.temperature_2m_min[i]),
      pop: dl.precipitation_probability_max && dl.precipitation_probability_max[i] != null ? dl.precipitation_probability_max[i] : null,
      rain: dl.precipitation_sum && typeof dl.precipitation_sum[i] === 'number' ? dl.precipitation_sum[i] : null
    })),
    hours: hr ? hr.time.map((t, i) => ({
      date: String(t).slice(0, 10),
      hour: Number(String(t).slice(11, 13)),
      temp: Math.round(hr.temperature_2m[i]),
      code: hr.weather_code[i],
      pop: hr.precipitation_probability && hr.precipitation_probability[i] != null ? hr.precipitation_probability[i] : null,
      rain: hr.precipitation && typeof hr.precipitation[i] === 'number' ? hr.precipitation[i] : null
    })) : []
  };
}
/* 강수량 표기: 0 이면 빈 글자, 10mm 미만은 소수 한 자리 */
const rainMm = v => v == null || !(v > 0) ? '' : (v < 10 ? Math.round(v * 10) / 10 : Math.round(v)) + 'mm';
const rainText = (x, label) => x && rainMm(x.rain) ? ` · ${label || '강수량'} ${rainMm(x.rain)}` : '';
/* 어느 하루의 시간별 예보. 오늘이면 지금 시각부터 */
const hoursOf = (w, date, today) => (w.hours || []).filter(h => h.date === date && (date !== today || h.hour >= new Date().getHours()));
/* AI 에게 건넬 날씨 글: 7일 요약 + 고른 날의 3시간 간격 예보 */
const weatherText = (w, today, date) => {
  const pick = date || today,
    hs = hoursOf(w, pick, today).filter((h, i) => i % 3 === 0);
  return `${w.name} 날씨: ` + (w.now ? `지금 ${w.now.temp}도 ${wmoOf(w.now.code).label}. ` : '') + w.days.map(x => `${dayLabel(x.date, today)} ${wmoOf(x.code).label}, 최저 ${x.min}도 최고 ${x.max}도` + (x.pop != null ? `, 강수확률 ${x.pop}%` : '') + (rainMm(x.rain) ? `, 예상 강수량 ${rainMm(x.rain)}` : '')).join(' / ') + (hs.length ? `\n${dayLabel(pick, today)} 시간별: ` + hs.map(h => `${h.hour}시 ${h.temp}도 ${wmoOf(h.code).label}` + (h.pop != null ? ` 비${h.pop}%` : '') + (rainMm(h.rain) ? ` ${rainMm(h.rain)}` : '')).join(', ') : '');
};
/* 한국어 위키백과에서 관련 문서의 첫머리를 가져옴 */
async function wikiSearch(q) {
  const j = await netJson(`https://ko.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrlimit=2&prop=extracts&exintro=1&explaintext=1&exchars=420&exlimit=2&format=json&origin=*`);
  const pages = j && j.query && j.query.pages ? Object.keys(j.query.pages).map(k => j.query.pages[k]) : [];
  return pages.sort((a, b) => (a.index || 0) - (b.index || 0)).map(p => ({
    title: p.title,
    snippet: (p.extract || '').replace(/\s+/g, ' ').trim(),
    url: 'https://ko.wikipedia.org/wiki/' + encodeURIComponent(String(p.title).replace(/ /g, '_')),
    source: '위키백과'
  })).filter(x => x.snippet.length > 8);
}
/* 뉴스: 구글 뉴스 피드에서 기사(제목·링크·언론사·발행 시각)를 읽는다 */
const NEWS_DAY = 24 * 60 * 60 * 1000;
const newsAgo = at => {
  if (!at) return '';
  const m = Math.floor((Date.now() - at) / 60000);
  if (m < 1) return '방금';
  if (m < 60) return `${m}분 전`;
  if (m < 24 * 60) return `${Math.floor(m / 60)}시간 전`;
  const d = new Date(at);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
};
function parseNewsFeed(xml) {
  if (!xml) return [];
  try {
    const doc = new DOMParser().parseFromString(xml, 'text/xml'),
      txt = (it, tag) => {
        const el = it.querySelector(tag);
        return el ? (el.textContent || '').trim() : '';
      };
    return Array.prototype.slice.call(doc.querySelectorAll('item')).map(it => {
      const dt = new Date(txt(it, 'pubDate')),
        at = isNaN(dt.getTime()) ? 0 : dt.getTime(),
        src = txt(it, 'source');
      let title = txt(it, 'title');
      if (src && title.slice(-src.length - 3) === ' - ' + src) title = title.slice(0, -src.length - 3);
      return {
        title,
        url: txt(it, 'link'),
        source: src || '구글 뉴스',
        at,
        snippet: at ? `${dt.getMonth() + 1}월 ${dt.getDate()}일 ${pad2(dt.getHours())}:${pad2(dt.getMinutes())} 보도` : ''
      };
    }).filter(x => x.title);
  } catch (e) {
    return [];
  }
}
/* 뉴스 고르기: 최근 12시간 기사를 먼저 쓰고, 5건이 안 되면 그다음으로 최신인 기사로 채운다 */
const NEWS_FRESH = 12 * 60 * 60 * 1000,
  NEWS_MIN = 5;
function newsPick(fresh, more, max) {
  const out = fresh.slice(0, max),
    has = {};
  out.forEach(x => {
    has[x.title] = true;
  });
  more.slice().sort((x, y) => (y.at || 0) - (x.at || 0)).forEach(x => {
    if (out.length < NEWS_MIN && !has[x.title]) {
      has[x.title] = true;
      out.push(x);
    }
  });
  return out;
}
/* 주제 검색: 최근 12시간 → 하루 → 일주일 → 전체 순으로 넓혀 5건을 채운다 */
async function newsSearch(q) {
  const get = async when => {
    const t = await netGet(`https://news.google.com/rss/search?q=${encodeURIComponent(when ? q + ' ' + when : q)}&hl=ko&gl=KR&ceid=KR:ko`);
    return t ? parseNewsFeed(t).sort((x, y) => (y.at || 0) - (x.at || 0)) : null;
  };
  const day = await get('when:1d');
  if (!day) return [];
  let out = newsPick(day.filter(x => x.at && Date.now() - x.at <= NEWS_FRESH), day, 6);
  if (out.length < NEWS_MIN) out = newsPick(out, (await get('when:7d')) || [], 6);
  if (out.length < NEWS_MIN) out = newsPick(out, (await get('')) || [], 6);
  return out;
}
/* 주요 뉴스 머리기사: 최근 12시간 안에 나온 기사 위주 (관심 주제가 있으면 그 주제의 최신 기사) */
async function fetchHeadlines(topic) {
  if (topic) return await newsSearch(topic);
  const all = parseNewsFeed(await netGet('https://news.google.com/rss?hl=ko&gl=KR&ceid=KR:ko'));
  return newsPick(all.filter(x => x.at && Date.now() - x.at <= NEWS_FRESH), all, 8);
}
/* ---------- 대화로 화면 바꾸기: "잠금화면에 ○○ 적어 줘", "앞으로 ○○ 뉴스 보여 줘" 같은 말은 AI 없이 바로 처리한다 ---------- */
const SCREEN_WORD = '(?:잠금\\s*화면|대기\\s*화면|홈\\s*화면|화면)';
function chatIntent(raw) {
  const text = String(raw || '').trim().replace(/[.!?~]+$/, '');
  const clean = x => String(x || '').trim().replace(/^["'“”‘’「『]+|["'“”‘’」』]+$/g, '').replace(/\s+/g, ' ').trim();
  if (/메모/.test(text) && /(다|전부|모두|싹|전체)\s*(지워|삭제|없애)/.test(text)) return {
    kind: 'noteClear'
  };
  let m = /^(.+?)\s*메모\s*(?:는|를|은)?\s*(?:좀\s*)?(?:지워|삭제|없애)/.exec(text);
  if (m && clean(m[1]).length >= 1) return {
    kind: 'noteDel',
    text: clean(m[1].replace(new RegExp(SCREEN_WORD + '\\S*\\s*'), ''))
  };
  /* 뉴스 주제 */
  m = new RegExp('(?:앞으로는?|이제부터|이제|' + SCREEN_WORD + '\\S*)\\s*(?:뉴스(?:는|를|은)?\\s*)?(.+?)\\s*(?:관련|쪽|분야)?\\s*(?:뉴스|소식)\\S*\\s*(?:위주로\\s*)?(?:좀\\s*)?(?:보여|알려|띄워|바꿔|나오게|해\\s*줘|틀어)').exec(text) || /뉴스\s*(?:주제)?(?:를|는|은)?\s*(.+?)\s*(?:관련|쪽|분야|위주)?\s*(?:으로|로)\s*(?:좀\s*)?(?:바꿔|해\s*줘|설정|보여|맞춰)/.exec(text);
  if (m) {
    const t = clean(m[1]).replace(/^(오늘|요즘|최근|최신)\s*/, '');
    if (/^(주요|전체|일반|종합|기본|원래|오늘|최신)?$/.test(t)) return {
      kind: 'topic',
      topic: ''
    };
    if (t.length <= 20 && t.split(' ').length <= 2) return {
      kind: 'topic',
      topic: t
    };
  }
  /* 화면 메모 */
  m = new RegExp(SCREEN_WORD + '에\\s*(\\S.*?)\\s*(?:이?라고)?\\s*(?:좀\\s*)?(?:적어|써\\s*[줘둬놔]|띄워|표시해|메모해|올려|남겨)').exec(text) || new RegExp('^(.+?)\\s*(?:이?라고)?\\s*' + SCREEN_WORD + '에\\s*(?:좀\\s*)?(?:적어|써\\s*[줘둬놔]|띄워|표시|메모|올려|남겨)').exec(text) || /^메모\s*[:：]\s*(.+)$/.exec(text) || /^(.+?)\s*(?:이?라고)?\s*메모\s*(?:좀\s*)?(?:해|남겨|적어)\s*(?:줘|둬|놔|주세요|줄래)/.exec(text);
  if (m) {
    let t = clean(m[1]);
    if (t.length > 2) t = clean(t.replace(/[을를]$/, ''));
    if (t && !/뉴스|날씨/.test(t)) return {
      kind: 'note',
      text: t.slice(0, 40)
    };
  }
  return null;
}
/* 홈·잠금화면에 띄워 두는 메모 (대화로 추가, 홈에서 X 로 지움) */
function NoteCard({
  notes,
  onDelete
}) {
  if (!notes || !notes.length) return null;
  return /*#__PURE__*/React.createElement("div", {
    className: "soft_card px-3.5 py-2.5 flex items-start gap-2.5",
    role: "group",
    "aria-label": "화면 메모"
  }, /*#__PURE__*/React.createElement("span", {
    className: "w-9 h-9 rounded-full flex items-center justify-center shrink-0",
    style: {
      background: 'var(--accent_soft)',
      color: 'var(--accent)'
    }
  }, /*#__PURE__*/React.createElement(Pin, {
    size: 17
  })), /*#__PURE__*/React.createElement("span", {
    className: "flex-1 min-w-0 flex flex-col gap-1 py-0.5"
  }, /*#__PURE__*/React.createElement("span", {
    className: "block text-[11.5px] tx_sub leading-tight"
  }, "메모"), notes.map(n => /*#__PURE__*/React.createElement("span", {
    key: n.id,
    className: "flex items-start gap-2"
  }, /*#__PURE__*/React.createElement("span", {
    className: "flex-1 min-w-0 text-[14px] tx_ink leading-snug"
  }, n.text), onDelete && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => onDelete(n.id),
    "aria-label": `'${n.text}' 메모 지우기`,
    className: "note_del tx_sub shrink-0"
  }, /*#__PURE__*/React.createElement(X, {
    size: 15
  }))))));
}
/* 똑똑한 AI 호출이 최근에 실패했는지 기억해 두었다가 설정 화면에 알려 준다 (성공하면 지움) */
const AI_FAIL_KEY = 'my_biseo_ai_fail';
const aiFailMark = text => {
  try {
    if (text) localStorage.setItem(AI_FAIL_KEY, JSON.stringify({
      at: Date.now(),
      text: String(text).slice(0, 80)
    }));else localStorage.removeItem(AI_FAIL_KEY);
  } catch (e) {/* 무시 */}
};
const aiFailNote = () => {
  try {
    const f = JSON.parse(localStorage.getItem(AI_FAIL_KEY) || 'null');
    if (!f || Date.now() - f.at > 24 * 60 * 60 * 1000) return '';
    const d = new Date(f.at);
    return `참고: ${d.getMonth() + 1}월 ${d.getDate()}일 ${pad2(d.getHours())}:${pad2(d.getMinutes())}에 똑똑한 AI가 답하지 못해 폰 기본 AI가 대신 답했어요 (${f.text}). 연결은 그대로 유지되고, 다음 대화에서 다시 시도해요.`;
  } catch (e) {
    return '';
  }
};
/* ---------- 똑똑한 AI: 사용자가 넣은 무료 키로 Gemini API 를 부른다 (설치형 앱 전용) ---------- */
const gemWaiters = {};
if (typeof window !== 'undefined') window.__biseoGem = (id, status, body) => {
  const w = gemWaiters[id];
  if (w) {
    delete gemWaiters[id];
    w({
      status,
      body
    });
  }
};
const gemCall = (model, key, body) => new Promise(resolve => {
  if (!NATIVE || !NATIVE.gemini) {
    resolve({
      status: 0,
      body: ''
    });
    return;
  }
  const id = 'g' + Date.now() + Math.random().toString(36).slice(2, 7);
  gemWaiters[id] = resolve;
  setTimeout(() => {
    if (gemWaiters[id]) {
      delete gemWaiters[id];
      resolve({
        status: 0,
        body: ''
      });
    }
  }, 75000);
  try {
    NATIVE.gemini(id, model || '', key, body || '');
  } catch (e) {
    delete gemWaiters[id];
    resolve({
      status: 0,
      body: ''
    });
  }
});
/* 이 키로 쓸 수 있는 대화용 모델 목록. 새 Flash 모델이 앞에 오도록 정렬 */
async function gemModels(key) {
  const r = await gemCall('', key, '');
  if (r.status !== 200) return {
    ok: false,
    status: r.status,
    models: []
  };
  try {
    const list = (JSON.parse(r.body).models || []).filter(m => (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0).map(m => String(m.name || '').replace(/^models\//, '')).filter(n => /^(gemini|gemma)/.test(n) && !/(image|tts|live|transcribe|embedding|audio|vision|aqa|robotics|computer-use)/.test(n));
    const ver = n => {
      const m = /(\d+(?:\.\d+)?)/.exec(n);
      return m ? Number(m[1]) : 0;
    };
    const rank = n => (/^gemini/.test(n) ? 1000 : 0) + (/flash/.test(n) && !/lite/.test(n) ? 300 : /flash-lite/.test(n) ? 200 : 0) + (/preview|exp/.test(n) ? -50 : 0) + (/latest/.test(n) ? -20 : 0) + ver(n);
    return {
      ok: true,
      status: 200,
      models: list.sort((a, b) => rank(b) - rank(a))
    };
  } catch (e) {
    return {
      ok: false,
      status: 200,
      models: []
    };
  }
}
const GEM_ERR = {
  0: '인터넷 연결이 안 돼요.',
  400: 'AI 키가 올바르지 않아요.',
  401: 'AI 키가 올바르지 않아요.',
  403: '이 AI 키로는 쓸 수 없어요.',
  404: '고른 AI 모델을 찾을 수 없어요. 설정에서 모델을 다시 골라 주세요.',
  429: '무료 사용 한도를 넘었어요. 잠시 뒤에 다시 해 주세요.'
};
/* turns: [{role:'user'|'assistant', content}] → { ok, text, status } */
async function gemAsk(model, key, system, turns) {
  const contents = [];
  turns.forEach(m => {
    const role = m.role === 'user' ? 'user' : 'model',
      last = contents[contents.length - 1];
    if (last && last.role === role) last.parts[0].text += '\n' + m.content;else contents.push({
      role,
      parts: [{
        text: m.content
      }]
    });
  });
  while (contents.length && contents[0].role !== 'user') contents.shift();
  const r = await gemCall(model, key, JSON.stringify({
    system_instruction: {
      parts: [{
        text: system
      }]
    },
    contents,
    generationConfig: {
      temperature: 0.95,
      maxOutputTokens: 4096
    }
  }));
  if (r.status !== 200) return {
    ok: false,
    status: r.status,
    text: GEM_ERR[r.status] || `AI 서버 오류 (${r.status})`
  };
  try {
    const j = JSON.parse(r.body),
      c = j.candidates && j.candidates[0];
    const text = c && c.content && c.content.parts ? c.content.parts.filter(p => !p.thought && typeof p.text === 'string').map(p => p.text).join('') : '';
    return text.trim() ? {
      ok: true,
      status: 200,
      text: text.trim()
    } : {
      ok: false,
      status: 200,
      text: 'AI가 답을 내지 못했어요.'
    };
  } catch (e) {
    return {
      ok: false,
      status: 200,
      text: 'AI 응답을 읽지 못했어요.'
    };
  }
}
/* ---------- 음성 ---------- */
const voiceOk = () => {
  try {
    return !!(NATIVE && NATIVE.voiceAvailable && NATIVE.voiceAvailable());
  } catch (e) {
    return false;
  }
};
/* 읽어 줄 글: 괄호 속 지문·기호를 빼고 소리 내기 좋게 다듬음 */
const speakable = t => String(t || '').replace(/\([^)]*\)/g, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/[*_#~`>|\[\]]/g, ' ').replace(/[ㅋㅎㅠㅜ]{2,}/g, ' ').replace(/\s+/g, ' ').trim();
const VOICE_TONE = {
  sweet: [1.15, 1.0],
  tsun: [1.2, 1.08],
  cool: [0.95, 1.0],
  genki: [1.3, 1.15],
  lazy: [1.0, 0.85],
  strict: [0.9, 1.05]
};
const speakOut = (text, personality) => {
  const v = VOICE_TONE[personality] || [1.1, 1.0],
    t = speakable(text);
  if (!t) return false;
  try {
    if (NATIVE && NATIVE.speak) {
      NATIVE.speak(t, v[0], v[1]);
      return true;
    }
  } catch (e) {/* 무시 */}
  return false;
};
const speakStop = () => {
  try {
    if (NATIVE && NATIVE.speakStop) NATIVE.speakStop();
  } catch (e) {/* 무시 */}
};
const hostOf = u => {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch (e) {
    return '';
  }
};
const tidy = x => String(x || '').replace(/\s+/g, ' ').trim();
/* 검색 결과 페이지(HTML)에서 제목·주소·요약을 뽑는다 */
function parseDdg(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html'),
    out = [];
  Array.prototype.forEach.call(doc.querySelectorAll('.result, .web-result'), r => {
    const a = r.querySelector('a.result__a'),
      sn = r.querySelector('.result__snippet');
    if (!a) return;
    let href = a.getAttribute('href') || '';
    if (/duckduckgo\.com\/y\.js/.test(href)) return; // 광고
    const m = /[?&]uddg=([^&]+)/.exec(href);
    if (m) {
      try {
        href = decodeURIComponent(m[1]);
      } catch (e) {
        return;
      }
    }
    if (href.indexOf('//') === 0) href = 'https:' + href;
    if (/^https?:\/\//.test(href) && tidy(a.textContent)) out.push({
      title: tidy(a.textContent),
      url: href,
      snippet: tidy(sn && sn.textContent),
      source: hostOf(href)
    });
  });
  return out;
}
function parseBing(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html'),
    out = [];
  Array.prototype.forEach.call(doc.querySelectorAll('li.b_algo'), r => {
    const a = r.querySelector('h2 a'),
      sn = r.querySelector('.b_caption p, p');
    if (!a) return;
    let href = a.getAttribute('href') || '';
    const m = /[?&]u=a1([^&]+)/.exec(href);
    if (m) {
      try {
        href = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'));
      } catch (e) {/* 원래 주소 유지 */}
    }
    if (/^https?:\/\//.test(href) && tidy(a.textContent)) out.push({
      title: tidy(a.textContent),
      url: href,
      snippet: tidy(sn && sn.textContent),
      source: hostOf(href)
    });
  });
  return out;
}
/* 웹 전체 검색: 덕덕고 → 안 되면 빙. 결과 상위 6개 */
async function webSearch(q) {
  let out = [];
  try {
    const t = await netGet('https://html.duckduckgo.com/html/?kl=kr-kr&q=' + encodeURIComponent(q));
    if (t) out = parseDdg(t);
  } catch (e) {
    out = [];
  }
  if (!out.length) {
    try {
      const t = await netGet('https://www.bing.com/search?setlang=ko&cc=KR&q=' + encodeURIComponent(q));
      if (t) out = parseBing(t);
    } catch (e) {
      out = [];
    }
  }
  const seen = {};
  return out.filter(x => seen[x.url] ? false : seen[x.url] = true).slice(0, 6);
}
const itemsText = items => items.map(x => `- ${x.title}${x.snippet ? ': ' + x.snippet.slice(0, 170) : ''} (${x.source})`).join('\n');
/* 바깥 브라우저로 주소 열기 */
const openLink = url => {
  if (!/^https?:\/\//.test(url)) return;
  try {
    if (NATIVE && NATIVE.openUrl) NATIVE.openUrl(url);else window.open(url, '_blank', 'noopener');
  } catch (e) {/* 무시 */}
};

/* 가장자리에서 이어진 배경색을 지워 캐릭터만 남김 (단색·단순 배경용). px: RGBA 배열, tol: 색 허용치 */
function removeBackground(px, w, h, tol) {
  const n = w * h,
    mark = new Uint8Array(n),
    stack = new Int32Array(n),
    ref = new Int32Array(n),
    t2 = tol * tol * 3;
  let sp = 0;
  const near = (o, c) => {
    const dr = px[o] - (c >> 16 & 255),
      dg = px[o + 1] - (c >> 8 & 255),
      db = px[o + 2] - (c & 255);
    return dr * dr + dg * dg + db * db <= t2;
  };
  const push = (i, c) => {
    if (mark[i]) return;
    const o = i * 4;
    if (px[o + 3] < 16 || near(o, c)) {
      mark[i] = 1;
      stack[sp] = i;
      ref[sp++] = c;
    }
  };
  const corners = [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]].map(([x, y]) => {
    const o = (y * w + x) * 4;
    return px[o] << 16 | px[o + 1] << 8 | px[o + 2];
  });
  const seed = i => {
    for (const c of corners) {
      if (near(i * 4, c) || px[i * 4 + 3] < 16) {
        push(i, c);
        return;
      }
    }
  };
  for (let x = 0; x < w; x++) {
    seed(x);
    seed(n - w + x);
  }
  for (let y = 0; y < h; y++) {
    seed(y * w);
    seed(y * w + w - 1);
  }
  while (sp) {
    sp--;
    const i = stack[sp],
      c = ref[sp],
      x = i % w;
    if (x > 0) push(i - 1, c);
    if (x < w - 1) push(i + 1, c);
    if (i >= w) push(i - w, c);
    if (i < n - w) push(i + w, c);
  }
  let removed = 0;
  for (let i = 0; i < n; i++) {
    if (mark[i]) {
      px[i * 4 + 3] = 0;
      removed++;
      continue;
    }
    const x = i % w;
    if (x > 0 && mark[i - 1] || x < w - 1 && mark[i + 1] || i >= w && mark[i - w] || i < n - w && mark[i + w]) px[i * 4 + 3] = Math.round(px[i * 4 + 3] * 0.55); // 테두리는 반투명으로 부드럽게
  }
  return removed;
}
const readFileUrl = file => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onerror = () => reject(new Error('read'));
  r.onload = () => resolve(r.result);
  r.readAsDataURL(file);
});
const loadImageEl = src => new Promise((resolve, reject) => {
  const img = new Image();
  img.onerror = () => reject(new Error('decode'));
  img.onload = () => resolve(img);
  img.src = src;
});
const canvasUrl = cv => {
  const url = cv.toDataURL('image/webp', 0.86);
  return url.indexOf('data:image/webp') === 0 ? url : cv.toDataURL('image/png');
};
/* 캐릭터 그림: 줄이고 → (선택) 배경 제거 → 빈 여백을 잘라 캐릭터만 남긴 저장용 주소로 */
function processCharImage(img, tol) {
  const k = Math.min(1, 760 / img.height, 620 / img.width),
    cv = document.createElement('canvas');
  cv.width = Math.max(4, Math.round(img.width * k));
  cv.height = Math.max(4, Math.round(img.height * k));
  const ctx = cv.getContext('2d');
  ctx.drawImage(img, 0, 0, cv.width, cv.height);
  const id = ctx.getImageData(0, 0, cv.width, cv.height),
    px = id.data,
    w = cv.width,
    h = cv.height;
  if (tol > 0) removeBackground(px, w, h, tol);
  let x0 = w,
    y0 = h,
    x1 = -1,
    y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 12) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  if (x1 < x0 || (x1 - x0) * (y1 - y0) < w * h * 0.02) return null; // 거의 다 지워졌으면 실패로 처리
  ctx.putImageData(id, 0, 0);
  const out = document.createElement('canvas');
  out.width = x1 - x0 + 1;
  out.height = y1 - y0 + 1;
  out.getContext('2d').drawImage(cv, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return canvasUrl(out);
}
function processBgImage(img) {
  const k = Math.min(1, 900 / img.height, 900 / img.width),
    cv = document.createElement('canvas');
  cv.width = Math.round(img.width * k);
  cv.height = Math.round(img.height * k);
  cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
  return cv.toDataURL('image/jpeg', 0.82);
}

/* ---------- 효과음 (Web Audio API) ---------- */
const SOUNDS = {
  tap: [[660, 0.06]],
  poke: [[880, 0.07], [1175, 0.09]],
  pat: [[659, 0.08], [784, 0.08], [988, 0.14]],
  alarm: [[988, 0.12], [1319, 0.12], [988, 0.12], [1319, 0.22]],
  joy: [[523, 0.09], [659, 0.09], [784, 0.09], [1047, 0.2]],
  sad: [[392, 0.16], [330, 0.26]]
};
function useBeeper(enabledRef) {
  const ctxRef = useRef(null);
  const unlock = useCallback(() => {
    try {
      if (!ctxRef.current) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) ctxRef.current = new AC();
      }
      if (ctxRef.current && ctxRef.current.state === 'suspended') ctxRef.current.resume();
    } catch (e) {/* 오디오 불가 환경 */}
  }, []);
  const beep = useCallback(name => {
    if (!enabledRef.current) return;
    try {
      const ctx = ctxRef.current;
      if (!ctx || ctx.state !== 'running') return;
      let at = ctx.currentTime + 0.01;
      (SOUNDS[name] || SOUNDS.tap).forEach(([freq, len]) => {
        const osc = ctx.createOscillator(),
          gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.12, at);
        gain.gain.exponentialRampToValueAtTime(0.001, at + len);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(at);
        osc.stop(at + len + 0.02);
        at += len + 0.03;
      });
    } catch (e) {/* 무시 */}
  }, []);
  return {
    unlock,
    beep
  };
}
const notifSupported = () => typeof window !== 'undefined' && 'Notification' in window;
const notifPermission = () => {
  try {
    return notifSupported() ? Notification.permission : 'unsupported';
  } catch (e) {
    return 'unsupported';
  }
};
function pushNotification(title, body) {
  try {
    if (notifPermission() === 'granted') new Notification(title, {
      body,
      tag: 'my-biseo'
    });
  } catch (e) {/* 일부 모바일 브라우저는 생성자 미지원 */}
}

/* ---------- 배경: 사용자가 넣은 이미지만 사용 (없으면 단색 바탕) ---------- */
function SceneBackdrop({
  bg,
  images,
  tone
}) {
  if (bg && images['bg_' + bg]) return /*#__PURE__*/React.createElement("img", {
    className: "scene_bg",
    src: images['bg_' + bg],
    alt: "",
    style: {
      objectFit: 'cover'
    }
  });
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("i", {
    className: "scene_bg scene_tone",
    style: {
      background: `linear-gradient(180deg, ${shade(tone, 0.55)}, ${shade(tone, 0.86)})`
    }
  }), /*#__PURE__*/React.createElement("i", {
    className: "scene_glow scene_tone",
    style: {
      background: 'radial-gradient(circle, #ffffffcc, transparent 68%)'
    }
  }), /*#__PURE__*/React.createElement("i", {
    className: "scene_floor scene_tone",
    style: {
      background: shade(tone, 0.4)
    }
  }));
}

/* =========================== 화면 컴포넌트 =========================== */
const sceneTone = () => '#ff9ab6';

/* 캐릭터 한 명 그리기: 사용자가 슬롯(기본·기쁨·알림 포즈)에 넣은 그림을 상황에 맞춰 보여 줌 */
function CharFigure({
  char,
  images,
  slot = 'idle',
  size = 220,
  free
}) {
  let sl = slot;
  while (sl && !images[char.id + '_' + sl]) sl = SLOT_FALLBACK[sl];
  const src = images[char.id + '_' + (sl || 'idle')] || images[char.id + '_idle'];
  if (!src) return /*#__PURE__*/React.createElement("span", {
    className: "image_empty flex flex-col items-center justify-center gap-1 text-center tx_sub",
    style: {
      width: size * 0.8,
      height: size * 1.28,
      fontSize: Math.max(10, size / 16)
    }
  }, /*#__PURE__*/React.createElement(ImagePlus, {
    size: Math.max(16, size / 7)
  }), "이미지를 넣어 주세요");
  return /*#__PURE__*/React.createElement("img", {
    src: src,
    alt: "",
    draggable: "false",
    style: {
      height: size * 1.28,
      maxWidth: free ? 'none' : size * 1.25,
      objectFit: 'contain',
      display: 'block'
    }
  });
}
/* 보여 주는 방식: 상반신 크게(기본) 또는 전신. 상반신은 그림을 키워 위쪽만 보이게 함 */
const isBust = char => char.view !== 'full';
/* 상반신 보기에서 그림을 아래로 내리는 정도(px). 기본 28 */
const dropOf = char => isBust(char) ? typeof char.offY === 'number' ? char.offY : 28 : 0;
const zoomOf = char => isBust(char) ? Math.min(3, Math.max(1.2, char.zoom || 1.8)) : 1;

/* 표정 효과: 그림 위에 만화식 기호(반짝이·하트·화남·땀·홍조 등)를 얹어 감정을 표현 */
const FX_ICON = {
  sparkle: /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 24 24",
    width: "100%",
    height: "100%"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M12 0 L14.6 9.4 L24 12 L14.6 14.6 L12 24 L9.4 14.6 L0 12 L9.4 9.4 Z",
    fill: "#ffd34d"
  })),
  heart: /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 24 24",
    width: "100%",
    height: "100%"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M12 21s-8-5.2-8-11a4.6 4.6 0 0 1 8-3 4.6 4.6 0 0 1 8 3c0 5.8-8 11-8 11z",
    fill: "#ff6f91"
  })),
  anger: /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 24 24",
    width: "100%",
    height: "100%"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M9 2 Q9 9 2 9 M15 2 Q15 9 22 9 M9 22 Q9 15 2 15 M15 22 Q15 15 22 15",
    fill: "none",
    stroke: "#ff4d5e",
    strokeWidth: "3.4",
    strokeLinecap: "round"
  })),
  sweat: /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 24 24",
    width: "100%",
    height: "100%"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M12 2 C12 2 5 12 5 16 a7 7 0 0 0 14 0 C19 12 12 2 12 2z",
    fill: "#7cc8f5"
  }), /*#__PURE__*/React.createElement("ellipse", {
    cx: "9.5",
    cy: "16",
    rx: "1.6",
    ry: "3",
    fill: "#fff",
    opacity: ".8"
  })),
  blush: /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 24 24",
    width: "100%",
    height: "100%"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M3 16 L8 6 M10 16 L15 6 M17 16 L22 6",
    fill: "none",
    stroke: "#ff7f9c",
    strokeWidth: "3",
    strokeLinecap: "round"
  })),
  gloom: /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 24 24",
    width: "100%",
    height: "100%"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M4 2 V16 M10 2 V20 M16 2 V14 M21 2 V18",
    fill: "none",
    stroke: "#7a86b8",
    strokeWidth: "2.6",
    strokeLinecap: "round"
  }))
};
/* 효과는 캐릭터 뒤(장면의 양옆 위쪽)에 놓아 얼굴을 가리지 않는다. [종류, 왼쪽%, 위%, 크기, 지연] */
const FX_SET = {
  happy: [['sparkle', 6, 8, 30, 0], ['sparkle', 84, 4, 24, .4], ['note', 86, 30, 26, .2]],
  laugh: [['kk', 4, 6, 26, 0], ['kk', 78, 2, 30, .25], ['sparkle', 86, 34, 20, .5]],
  excited: [['sparkle', 5, 4, 34, 0], ['sparkle', 82, 2, 30, .2], ['note', 8, 34, 26, .4], ['sparkle', 88, 36, 20, .6]],
  proud: [['star', 82, 2, 36, 0], ['star', 6, 8, 26, .3], ['hm', 84, 36, 24, .5]],
  playful: [['note', 84, 4, 30, 0], ['wink', 6, 8, 30, .3]],
  shy: [['heart', 84, 6, 28, 0], ['heart', 6, 12, 22, .3], ['heart', 78, 36, 18, .7]],
  touched: [['tear', 84, 6, 24, 0], ['sparkle', 6, 8, 26, .3], ['heart', 80, 36, 18, .6]],
  pout: [['anger', 82, 4, 36, 0], ['puff', 6, 14, 24, .3]],
  angry: [['anger', 82, 2, 40, 0], ['anger', 6, 6, 30, .2], ['puff', 84, 38, 24, .4]],
  worried: [['sweat', 84, 6, 28, 0], ['gloom', 6, 2, 30, .2]],
  sad: [['tear', 84, 8, 28, 0], ['tear', 8, 14, 22, .4], ['gloom', 6, 0, 26, .2]],
  surprised: [['bang', 85, 0, 42, 0], ['bang', 7, 6, 30, .15]],
  confused: [['ask', 84, 0, 42, 0], ['ask', 8, 8, 28, .3]],
  sleepy: [['zzz', 74, 4, 26, 0]],
  thinking: [['dots', 76, 6, 30, 0]]
};
function MoodFx({
  mood
}) {
  const set = FX_SET[MOOD_DEF[mood] && MOOD_DEF[mood].fx || mood];
  if (!set) return null;
  const text = {
    note: ['♪', '#ff6f91'],
    bang: ['!', '#ffb13d'],
    zzz: ['Z z z', '#8f8cf2'],
    dots: ['· · ·', '#9b878d'],
    puff: ['=3', '#ff4d5e'],
    kk: ['ㅋㅋ', '#ff9f43'],
    ask: ['?', '#6aa5ff'],
    star: ['★', '#ffc93d'],
    hm: ['흥', '#ff8a5c'],
    wink: ['✦', '#ffb13d']
  };
  const tear = /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 24 24",
    width: "100%",
    height: "100%"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M12 2 C12 2 5 12 5 16 a7 7 0 0 0 14 0 C19 12 12 2 12 2z",
    fill: "#8fd0ff"
  }));
  return /*#__PURE__*/React.createElement(React.Fragment, null, set.map(([k, x, y, size, delay], i) => /*#__PURE__*/React.createElement("span", {
    key: mood + i,
    className: 'mood_fx ' + (k === 'blush' || k === 'gloom' ? 'mood_fx_still' : k === 'tear' ? 'mood_fx_drop' : ''),
    style: {
      left: x + '%',
      top: y + '%',
      width: text[k] ? 'auto' : size,
      height: text[k] ? 'auto' : size,
      fontSize: size,
      color: text[k] ? text[k][1] : undefined,
      animationDelay: delay + 's'
    }
  }, text[k] ? text[k][0] : k === 'tear' ? tear : FX_ICON[k])));
}
/* 상황(반응 종류·표정)에 맞는 몸짓 */
const animOf = r => !r ? 'girl_anim_breathe' : r.kind === 'joy' ? 'girl_anim_jump' : r.pose === 'wave' ? 'girl_anim_tilt' : r.mood && r.mood !== 'normal' && MOOD_DEF[r.mood] ? MOOD_DEF[r.mood].anim : r.kind === 'poke' ? 'girl_anim_hop' : 'girl_anim_breathe';
function CharScene({
  char,
  images,
  bg,
  speech,
  reaction,
  onPoke,
  onPat,
  compact
}) {
  const g = useRef({
    down: false,
    dist: 0,
    moved: 0,
    x: 0,
    y: 0,
    last: 0
  });
  const tone = sceneTone(char),
    kind = reaction ? reaction.kind : null;
  const anim = animOf(reaction);
  const down = e => {
    const s = g.current;
    s.down = true;
    s.dist = 0;
    s.moved = 0;
    s.x = e.clientX;
    s.y = e.clientY;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (err) {/* 무시 */}
  };
  const move = e => {
    const s = g.current;
    if (!s.down) return;
    const d = Math.hypot(e.clientX - s.x, e.clientY - s.y);
    s.x = e.clientX;
    s.y = e.clientY;
    s.dist += d;
    s.moved += d;
    if (s.dist > 140 && Date.now() - s.last > 1800) {
      s.last = Date.now();
      s.dist = 0;
      onPat();
    }
  };
  const up = () => {
    const s = g.current;
    if (s.down && s.moved < 12) onPoke();
    s.down = false;
  };
  return /*#__PURE__*/React.createElement("section", {
    className: 'char_scene flex-1 flex flex-col ' + (compact ? 'min-h-[300px]' : 'min-h-[372px]'),
    "aria-label": `${char.name} 비서`
  }, /*#__PURE__*/React.createElement(SceneBackdrop, {
    bg: bg,
    images: images,
    tone: tone
  }), /*#__PURE__*/React.createElement("p", {
    className: 'speech_bubble relative z-10 mx-4 mt-4 px-4 py-2.5 text-[14.5px] leading-snug min-h-[46px] flex items-center justify-center text-center ' + (speech.kind === 'alert' ? 'speech_bubble_alert' : ''),
    "aria-live": "polite"
  }, speech.text), isBust(char) ? /*#__PURE__*/React.createElement("div", {
    className: "relative flex-1 overflow-hidden"
  }, /*#__PURE__*/React.createElement(MoodFx, {
    mood: reaction ? reaction.mood : null
  }), /*#__PURE__*/React.createElement("div", {
    className: "absolute inset-x-0 bottom-0 flex justify-center items-start",
    style: {
      top: dropOf(char)
    }
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: 'girl_holder ' + anim,
    "aria-label": `${char.name} 터치하기 (누르거나 문지르기)`,
    onPointerDown: down,
    onPointerMove: move,
    onPointerUp: up,
    onPointerCancel: () => {
      g.current.down = false;
    },
    onKeyDown: e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onPoke();
      }
    }
  }, /*#__PURE__*/React.createElement(CharFigure, {
    char: char,
    images: images,
    slot: slotOfMood(reaction),
    size: 236 * zoomOf(char),
    free: true
  }))), /*#__PURE__*/React.createElement("p", {
    className: "scene_hint absolute left-1/2 -translate-x-1/2 bottom-2 text-[11.5px] px-2.5 py-0.5 flex items-center gap-1 whitespace-nowrap"
  }, /*#__PURE__*/React.createElement(Hand, {
    size: 12
  }), "콕 누르거나 쓰다듬어 보세요")) : /*#__PURE__*/React.createElement("div", {
    className: "relative flex-1 flex flex-col items-center justify-end pb-4"
  }, /*#__PURE__*/React.createElement(MoodFx, {
    mood: reaction ? reaction.mood : null
  }), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: 'girl_holder ' + anim,
    "aria-label": `${char.name} 터치하기 (누르거나 문지르기)`,
    onPointerDown: down,
    onPointerMove: move,
    onPointerUp: up,
    onPointerCancel: () => {
      g.current.down = false;
    },
    onKeyDown: e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onPoke();
      }
    }
  }, /*#__PURE__*/React.createElement(CharFigure, {
    char: char,
    images: images,
    slot: slotOfMood(reaction),
    size: 236
  })), /*#__PURE__*/React.createElement("div", {
    className: "girl_shadow"
  }), /*#__PURE__*/React.createElement("p", {
    className: "scene_hint text-[11.5px] mt-1 px-2.5 py-0.5 flex items-center gap-1"
  }, /*#__PURE__*/React.createElement(Hand, {
    size: 12
  }), "콕 누르거나 쓰다듬어 보세요")));
}
const WEATHER_ICON = {
  sun: Sun,
  cloudsun: CloudSun,
  cloud: Cloud,
  fog: CloudFog,
  drizzle: CloudDrizzle,
  rain: CloudRain,
  snow: CloudSnow,
  storm: CloudLightning
};
/* 시간별 예보 한 줄 (옆으로 밀어서 봄) */
function HourStrip({
  hours
}) {
  if (!hours || !hours.length) return /*#__PURE__*/React.createElement("p", {
    className: "text-[12.5px] tx_sub py-1"
  }, "이 날의 시간별 예보가 없어요.");
  return /*#__PURE__*/React.createElement("div", {
    className: "hour_strip thin_scroll",
    role: "list",
    "aria-label": "시간별 날씨"
  }, hours.map(h => {
    const Icon = WEATHER_ICON[wmoOf(h.code).icon] || Cloud;
    return /*#__PURE__*/React.createElement("div", {
      key: h.date + h.hour,
      role: "listitem",
      className: "hour_cell",
      "aria-label": `${h.hour}시 ${h.temp}도 ${wmoOf(h.code).label}`
    }, /*#__PURE__*/React.createElement("span", {
      className: "text-[11.5px] tx_sub num_tab"
    }, h.hour, "시"), /*#__PURE__*/React.createElement(Icon, {
      size: 18,
      style: {
        color: '#3f8fe0'
      }
    }), /*#__PURE__*/React.createElement("span", {
      className: "text-[14px] tx_ink num_tab"
    }, h.temp, "°"), /*#__PURE__*/React.createElement("span", {
      className: "text-[10.5px] num_tab",
      style: {
        color: h.pop >= 50 ? '#3f8fe0' : 'var(--sub)'
      }
    }, h.pop != null ? h.pop + '%' : '-'), /*#__PURE__*/React.createElement("span", {
      className: "hour_rain num_tab"
    }, rainMm(h.rain) || '\u00a0'));
  }));
}
/* 홈 화면 날씨: 지금 기온 + 오늘 최고·최저·강수확률 + 내일. 누르면 날짜별 시간별 예보가 펼쳐짐 */
function WeatherCard({
  weather,
  today
}) {
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState(today);
  const t0 = weather.days.find(x => x.date === today) || weather.days[0],
    t1 = weather.days.find(x => x.date === addDays(today, 1));
  const cur = wmoOf(weather.now ? weather.now.code : t0.code),
    Icon = WEATHER_ICON[cur.icon] || Cloud,
    NextIcon = t1 ? WEATHER_ICON[wmoOf(t1.code).icon] || Cloud : null;
  const sel = weather.days.find(x => x.date === pick) || t0;
  return /*#__PURE__*/React.createElement("div", {
    className: "soft_card",
    "aria-label": `${weather.name} 날씨`
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => setOpen(!open),
    "aria-expanded": open,
    className: "w-full px-3.5 py-2.5 flex items-center gap-3 text-left"
  }, /*#__PURE__*/React.createElement("span", {
    className: "w-10 h-10 rounded-full flex items-center justify-center shrink-0",
    style: {
      background: 'var(--chip_blue)',
      color: '#3f8fe0'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    size: 22
  })), /*#__PURE__*/React.createElement("span", {
    className: "flex-1 min-w-0 block"
  }, /*#__PURE__*/React.createElement("span", {
    className: "block text-[15px] tx_ink leading-tight num_tab"
  }, /*#__PURE__*/React.createElement("span", {
    className: "font_display text-[19px]"
  }, weather.now ? weather.now.temp : t0.max, "°"), " ", cur.label, " ", /*#__PURE__*/React.createElement("span", {
    className: "tx_sub text-[12.5px]"
  }, "· ", weather.name)), /*#__PURE__*/React.createElement("span", {
    className: "block text-[12px] tx_sub leading-tight mt-0.5 num_tab"
  }, "최고 ", t0.max, "° · 최저 ", t0.min, "°", t0.pop != null ? ` · 비 올 확률 ${t0.pop}%` : '', rainText(t0, '예상 강수량'), weather.now && rainMm(weather.now.rain) ? ` · 지금 ${rainMm(weather.now.rain)}` : '')), t1 && /*#__PURE__*/React.createElement("span", {
    className: "shrink-0 text-right block"
  }, /*#__PURE__*/React.createElement("span", {
    className: "block text-[11.5px] tx_sub leading-tight"
  }, "내일"), /*#__PURE__*/React.createElement("span", {
    className: "text-[13px] tx_ink leading-tight num_tab flex items-center gap-1 justify-end"
  }, /*#__PURE__*/React.createElement(NextIcon, {
    size: 15
  }), t1.max, "° / ", t1.min, "°")), /*#__PURE__*/React.createElement(ChevronDown, {
    size: 17,
    className: "tx_sub shrink-0",
    style: {
      transform: open ? 'rotate(180deg)' : 'none'
    }
  })), open && /*#__PURE__*/React.createElement("div", {
    className: "px-3 pb-3 flex flex-col gap-2"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex gap-1.5 overflow-x-auto thin_scroll pb-0.5"
  }, weather.days.map(x => /*#__PURE__*/React.createElement("button", {
    key: x.date,
    type: "button",
    onClick: () => setPick(x.date),
    className: 'day_chip shrink-0 px-2.5 py-1 text-[12.5px] ' + (x.date === sel.date ? 'day_chip_on' : '')
  }, dayLabel(x.date, today)))), /*#__PURE__*/React.createElement("p", {
    className: "text-[12.5px] tx_sub num_tab"
  }, dayLabel(sel.date, today), " · ", wmoOf(sel.code).label, " · 최고 ", sel.max, "° 최저 ", sel.min, "°", sel.pop != null ? ` · 비 ${sel.pop}%` : '', rainText(sel)), /*#__PURE__*/React.createElement(HourStrip, {
    hours: hoursOf(weather, sel.date, today)
  })));
}
/* 대화창에 붙는 자료 카드: 시간별 날씨 또는 찾은 글 목록 */
function ChatCard({
  card
}) {
  const today = dateKey(new Date());
  if (card.kind === 'weather') return /*#__PURE__*/React.createElement("div", {
    className: "chat_card self-start"
  }, /*#__PURE__*/React.createElement("p", {
    className: "text-[13px] tx_ink mb-1.5 num_tab"
  }, card.name, " · ", dayLabel(card.date, today), card.day ? ` · ${wmoOf(card.day.code).label} · 최고 ${card.day.max}° 최저 ${card.day.min}°` + rainText(card.day) : ''), /*#__PURE__*/React.createElement(HourStrip, {
    hours: card.hours
  }), /*#__PURE__*/React.createElement("p", {
    className: "text-[10.5px] tx_sub mt-1"
  }, "아래 숫자는 비 올 확률 · 자료: Open-Meteo"));
  const items = card.items || [],
    q = encodeURIComponent(card.q || '');
  return /*#__PURE__*/React.createElement("div", {
    className: "chat_card self-start"
  }, /*#__PURE__*/React.createElement("p", {
    className: "text-[12px] tx_sub mb-1 flex items-center gap-1"
  }, /*#__PURE__*/React.createElement(Search, {
    size: 13
  }), card.label, " · ", card.q), items.length === 0 && /*#__PURE__*/React.createElement("p", {
    className: "text-[13px] tx_sub py-1"
  }, "가져온 결과가 없어요. 아래 버튼으로 열어 보세요."), items.map((x, i) => /*#__PURE__*/React.createElement("button", {
    key: i,
    type: "button",
    onClick: () => openLink(x.url),
    className: "link_row"
  }, /*#__PURE__*/React.createElement("span", {
    className: "block text-[13.5px] tx_ink leading-snug"
  }, x.title), x.snippet && /*#__PURE__*/React.createElement("span", {
    className: "link_snip block text-[12px] tx_sub leading-snug mt-0.5"
  }, x.snippet), /*#__PURE__*/React.createElement("span", {
    className: "block text-[11px] tx_accent mt-0.5"
  }, x.source))), /*#__PURE__*/React.createElement("div", {
    className: "flex gap-1.5 mt-2"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => openLink('https://www.google.com/search?q=' + q),
    className: "sub_btn flex-1 px-2 py-1.5 text-[12.5px] rounded-full flex items-center justify-center gap-1"
  }, /*#__PURE__*/React.createElement(ExternalLink, {
    size: 13
  }), "구글에서 보기"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => openLink('https://search.naver.com/search.naver?query=' + q),
    className: "sub_btn flex-1 px-2 py-1.5 text-[12.5px] rounded-full flex items-center justify-center gap-1"
  }, /*#__PURE__*/React.createElement(ExternalLink, {
    size: 13
  }), "네이버에서 보기")));
}

/* 주요 뉴스: 머리기사가 몇 초마다 바뀌고, 누르면 목록이 펼쳐짐 */
function NewsCard({
  news,
  now
}) {
  const [open, setOpen] = useState(false);
  if (!news || !news.items.length) return null;
  const items = news.items.slice(0, 6),
    cur = items[Math.floor(now / 7000) % items.length];
  return /*#__PURE__*/React.createElement("div", {
    className: "soft_card",
    "aria-label": "주요 뉴스"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => setOpen(!open),
    "aria-expanded": open,
    className: "w-full px-3.5 py-2.5 flex items-center gap-3 text-left"
  }, /*#__PURE__*/React.createElement("span", {
    className: "w-9 h-9 rounded-full flex items-center justify-center shrink-0",
    style: {
      background: 'var(--chip_orange)',
      color: '#e58a1f'
    }
  }, /*#__PURE__*/React.createElement(Newspaper, {
    size: 18
  })), /*#__PURE__*/React.createElement("span", {
    className: "flex-1 min-w-0 block"
  }, /*#__PURE__*/React.createElement("span", {
    className: "block text-[11.5px] tx_sub leading-tight"
  }, news.topic ? `관심 뉴스 · ${news.topic}` : '주요 뉴스', cur.at ? ` · ${cur.source} · ${newsAgo(cur.at)}` : ''), /*#__PURE__*/React.createElement("span", {
    key: cur.title,
    className: "news_line block text-[13.5px] tx_ink leading-snug"
  }, cur.title)), /*#__PURE__*/React.createElement(ChevronDown, {
    size: 17,
    className: "tx_sub shrink-0",
    style: {
      transform: open ? 'rotate(180deg)' : 'none'
    }
  })), open && /*#__PURE__*/React.createElement("div", {
    className: "px-3.5 pb-2.5"
  }, items.map((x, i) => /*#__PURE__*/React.createElement("button", {
    key: i,
    type: "button",
    onClick: () => openLink(x.url),
    className: "link_row"
  }, /*#__PURE__*/React.createElement("span", {
    className: "block text-[13.5px] tx_ink leading-snug"
  }, x.title), /*#__PURE__*/React.createElement("span", {
    className: "block text-[11px] tx_accent mt-0.5"
  }, x.source, x.at ? ' · ' + newsAgo(x.at) : ''))), /*#__PURE__*/React.createElement("p", {
    className: "text-[10.5px] tx_sub mt-1.5"
  }, "자료: 구글 뉴스 · ", pad2(new Date(news.at).getHours()), ":", pad2(new Date(news.at).getMinutes()), " 갱신 · 누르면 기사가 열려요", ' ', "(잠금 해제 필요)")));
}
function HomeView({
  data,
  char,
  images,
  now,
  speech,
  reaction,
  weather,
  news,
  onPoke,
  onPat,
  onOpenSchedule,
  locked,
  onUnlock,
  steps,
  onDeleteNote,
  brief,
  onCloseBrief,
  onOpenEng,
  pop,
  onPickPop,
  onClosePop,
  lotto,
  onOpenLotto
}) {
  const d = new Date(now),
    today = dateKey(d);
  const upcoming = data.tasks.filter(t => !t.done && dueTs(t) > now).sort((x, y) => dueTs(x) - dueTs(y))[0];
  const lateCount = data.tasks.filter(t => !t.done && t.missed).length;
  const left = data.tasks.filter(t => !t.done && t.date === today).length,
    done = data.tasks.filter(t => t.done).length;
  return /*#__PURE__*/React.createElement("div", {
    className: "flex flex-col gap-3 min-h-full"
  }, locked && /*#__PURE__*/React.createElement("div", {
    className: "lock_clock text-center pt-1",
    "aria-label": "현재 시각"
  }, /*#__PURE__*/React.createElement("p", {
    className: "lock_clock_time font_display num_tab tx_ink"
  }, pad2(d.getHours()), /*#__PURE__*/React.createElement("span", {
    className: "lock_clock_colon"
  }, ":"), pad2(d.getMinutes())), /*#__PURE__*/React.createElement("p", {
    className: "text-[16px] tx_sub -mt-1"
  }, d.getMonth() + 1, "월 ", d.getDate(), "일 ", ['일', '월', '화', '수', '목', '금', '토'][d.getDay()], "요일")), /*#__PURE__*/React.createElement(CharScene, {
    char: char,
    images: images,
    bg: data.bg,
    speech: speech,
    reaction: reaction,
    onPoke: onPoke,
    onPat: onPat,
    compact: locked
  }), pop && /*#__PURE__*/React.createElement(PopQuizCard, {
    pop: pop,
    onPick: onPickPop,
    onClose: onClosePop
  }), brief && /*#__PURE__*/React.createElement(BriefCard, {
    data: data,
    weather: weather,
    news: news,
    today: today,
    onClose: onCloseBrief
  }), /*#__PURE__*/React.createElement(NoteCard, {
    notes: data.notes,
    onDelete: locked ? null : onDeleteNote
  }), data.settings.eng && data.eng && data.eng.day === today && /*#__PURE__*/React.createElement(EngCard, {
    eng: data.eng,
    now: now,
    testHour: data.settings.engHour || 20,
    onOpen: onOpenEng
  }), steps && /*#__PURE__*/React.createElement(StepCard, {
    steps: steps.steps || 0,
    goal: stepGoalOf(data.settings)
  }), weather && /*#__PURE__*/React.createElement(WeatherCard, {
    weather: weather,
    today: today
  }), /*#__PURE__*/React.createElement(NewsCard, {
    news: news,
    now: now
  }), lotto && !locked && /*#__PURE__*/React.createElement(LottoCard, {
    draws: lotto,
    onOpen: onOpenLotto
  }), /*#__PURE__*/React.createElement("button", {
    onClick: onOpenSchedule,
    className: "soft_card px-3.5 py-3 text-left flex items-center gap-2.5"
  }, /*#__PURE__*/React.createElement("span", {
    className: "w-9 h-9 rounded-full bg_accent_soft tx_accent flex items-center justify-center shrink-0"
  }, /*#__PURE__*/React.createElement(Clock, {
    size: 18
  })), /*#__PURE__*/React.createElement("span", {
    className: "flex-1 min-w-0"
  }, /*#__PURE__*/React.createElement("span", {
    className: "block text-[14px] tx_ink truncate"
  }, upcoming ? `다음 일정: ${upcoming.date !== today ? dayLabel(upcoming.date, today) + ' ' : ''}${upcoming.time} ${upcoming.title}${upcoming.date === today ? ` (${remainText(dueTs(upcoming) - now)})` : ''}` : '다음 일정이 없어요. 일정을 추가해 보세요'), /*#__PURE__*/React.createElement("span", {
    className: "block text-[12px] tx_sub num_tab"
  }, "오늘 남은 일정 ", left, "개 · 완료 ", done, "개")), lateCount > 0 && /*#__PURE__*/React.createElement("span", {
    className: "shrink-0 flex items-center gap-1 text-[12px] px-2 py-1 rounded-full",
    style: {
      background: 'var(--chip_red)',
      color: '#e0465a'
    }
  }, /*#__PURE__*/React.createElement(AlertTriangle, {
    size: 13
  }), "놓침 ", lateCount), !locked && /*#__PURE__*/React.createElement(ChevronRight, {
    size: 18,
    className: "shrink-0 tx_sub"
  })), locked && /*#__PURE__*/React.createElement("button", {
    onClick: onUnlock,
    className: "main_btn py-3.5 text-[16px] flex items-center justify-center gap-2"
  }, /*#__PURE__*/React.createElement(Hand, {
    size: 18
  }), "잠금 해제"));
}

/* 알림 등장 연출: 화면 전체를 덮고 비서가 포즈를 잡으며 일정을 알려 줌 */
function AlarmOverlay({
  alarm,
  char,
  images,
  onClose
}) {
  const tone = sceneTone(char);
  return /*#__PURE__*/React.createElement("div", {
    className: "alarm_layer fixed inset-0 z-50 flex flex-col items-center justify-between overflow-hidden",
    role: "alertdialog",
    "aria-modal": "true",
    "aria-label": "일정 알림",
    style: {
      background: `radial-gradient(circle at 50% 46%, ${shade(tone, 0.25)}, #2a1f33 78%)`
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "alarm_rays"
  }), [[12, 16, 0, 22], [82, 12, .3, 28], [20, 54, .6, 18], [86, 48, .9, 22], [50, 8, 1.2, 16], [8, 78, .45, 20], [90, 76, .75, 24]].map(([l, t, dl, fs], i) => /*#__PURE__*/React.createElement("span", {
    key: i,
    className: "alarm_star",
    style: {
      left: l + '%',
      top: t + '%',
      animationDelay: dl + 's',
      fontSize: fs
    }
  }, "✦")), /*#__PURE__*/React.createElement("div", {
    className: "relative z-10 text-center text-white pt-10 px-6"
  }, /*#__PURE__*/React.createElement("span", {
    className: "alarm_chip font_display inline-flex items-center gap-1.5 px-4 py-1.5 text-[15px]"
  }, /*#__PURE__*/React.createElement(AlarmClock, {
    size: 16
  }), alarm.kind === 'soon' ? `${alarm.m}분 전` : '지금이에요!'), /*#__PURE__*/React.createElement("p", {
    className: "font_display num_tab text-[64px] leading-none mt-3 alarm_time"
  }, alarm.task.time), /*#__PURE__*/React.createElement("p", {
    className: "font_display text-[26px] mt-1 break-keep"
  }, alarm.task.title)), /*#__PURE__*/React.createElement("div", {
    className: "relative z-10 flex flex-col items-center"
  }, /*#__PURE__*/React.createElement("span", {
    className: "girl_holder alarm_enter"
  }, /*#__PURE__*/React.createElement(CharFigure, {
    char: char,
    images: images,
    slot: "alert",
    size: 250
  }))), /*#__PURE__*/React.createElement("div", {
    className: "relative z-10 w-full max-w-[430px] px-5 pb-6 flex flex-col gap-3"
  }, /*#__PURE__*/React.createElement("p", {
    className: "speech_bubble speech_bubble_up px-4 py-3 text-[15px] text-center leading-snug"
  }, alarm.text), /*#__PURE__*/React.createElement("div", {
    className: "flex gap-2"
  }, alarm.kind === 'now' && /*#__PURE__*/React.createElement("button", {
    onClick: () => onClose('snooze'),
    className: "flex-1 alarm_btn_ghost py-3.5 text-[15px] font_display"
  }, "5분 뒤 다시"), /*#__PURE__*/React.createElement("button", {
    onClick: () => onClose('ok'),
    className: "flex-1 alarm_btn_ghost py-3.5 text-[15px] font_display"
  }, "확인"), /*#__PURE__*/React.createElement("button", {
    onClick: () => onClose('done'),
    className: "flex-1 main_btn py-3.5 text-[15px] flex items-center justify-center gap-1"
  }, /*#__PURE__*/React.createElement(Check, {
    size: 17
  }), "완료했어요"))));
}
function ScheduleView({
  data,
  char,
  now,
  onAdd,
  onToggle,
  onDelete
}) {
  const nowD = new Date(now),
    today = dateKey(nowD);
  const [title, setTitle] = useState('');
  const [sel, setSel] = useState(today); // 고른 날짜
  const [ym, setYm] = useState({
    y: nowD.getFullYear(),
    m: nowD.getMonth()
  }); // 보고 있는 달
  const [hh, setHh] = useState(pad2((nowD.getHours() + 1) % 24));
  const [mm, setMm] = useState('00');
  const [priority, setPriority] = useState('mid');
  const time = `${hh}:${mm}`,
    past = new Date(`${sel}T${time}:00`).getTime() <= now;
  const ok = title.trim() && !past;
  const submit = e => {
    e.preventDefault();
    if (!ok) return;
    onAdd({
      title: title.trim(),
      time,
      priority,
      date: sel
    });
    setTitle('');
  };
  const quick = min => {
    const d = new Date(now + min * MIN);
    setSel(dateKey(d));
    setYm({
      y: d.getFullYear(),
      m: d.getMonth()
    });
    setHh(pad2(d.getHours()));
    setMm(pad2(d.getMinutes()));
  };
  /* 달력 칸: 앞쪽 빈칸 + 그 달의 날짜 */
  const first = new Date(ym.y, ym.m, 1),
    days = new Date(ym.y, ym.m + 1, 0).getDate();
  const cells = Array.from({
    length: first.getDay()
  }, () => null).concat(Array.from({
    length: days
  }, (_, i) => `${ym.y}-${pad2(ym.m + 1)}-${pad2(i + 1)}`));
  const busy = {};
  data.tasks.forEach(t => {
    if (!t.done) busy[t.date] = true;
  });
  const isThisMonth = ym.y === nowD.getFullYear() && ym.m === nowD.getMonth();
  const move = n => {
    const d = new Date(ym.y, ym.m + n, 1);
    setYm({
      y: d.getFullYear(),
      m: d.getMonth()
    });
  };
  const tasks = [...data.tasks].sort((x, y) => x.done - y.done || dueTs(x) - dueTs(y));
  const groups = [];
  tasks.forEach(t => {
    const k = t.done ? 'done' : t.date;
    const g = groups.find(x => x.k === k);
    if (g) g.items.push(t);else groups.push({
      k,
      items: [t]
    });
  });
  const pColor = {
    low: '#9b878d',
    mid: '#ff9f43',
    high: '#e0465a'
  };
  return /*#__PURE__*/React.createElement("div", {
    className: "flex flex-col gap-3 min-h-full"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "text-[22px] tx_ink flex items-center gap-2"
  }, /*#__PURE__*/React.createElement(CalendarClock, {
    size: 22,
    className: "tx_accent"
  }), "스케줄 · 할 일"), /*#__PURE__*/React.createElement("form", {
    onSubmit: submit,
    className: "soft_card p-3 flex flex-col gap-3"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between mb-1.5"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => move(-1),
    disabled: isThisMonth,
    "aria-label": "이전 달",
    className: "cal_nav flex items-center justify-center"
  }, /*#__PURE__*/React.createElement(ChevronLeft, {
    size: 20
  })), /*#__PURE__*/React.createElement("p", {
    className: "font_display text-[18px] tx_ink num_tab",
    "aria-live": "polite"
  }, ym.y, "년 ", ym.m + 1, "월"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => move(1),
    "aria-label": "다음 달",
    className: "cal_nav flex items-center justify-center"
  }, /*#__PURE__*/React.createElement(ChevronRight, {
    size: 20
  }))), /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-7 text-center text-[12px] tx_sub mb-1"
  }, WEEKDAYS.map((w, i) => /*#__PURE__*/React.createElement("span", {
    key: w,
    style: i === 0 ? {
      color: '#e0465a'
    } : i === 6 ? {
      color: '#4f8fe0'
    } : null
  }, w))), /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-7 gap-y-1",
    role: "group",
    "aria-label": "날짜 고르기"
  }, cells.map((k, i) => k === null ? /*#__PURE__*/React.createElement("span", {
    key: 'e' + i
  }) : /*#__PURE__*/React.createElement("button", {
    type: "button",
    key: k,
    onClick: () => setSel(k),
    disabled: k < today,
    "aria-pressed": sel === k,
    "aria-label": `${ym.m + 1}월 ${Number(k.slice(8))}일${busy[k] ? ', 일정 있음' : ''}`,
    className: 'cal_day num_tab ' + (sel === k ? 'cal_day_on ' : '') + (k === today ? 'cal_day_today' : '')
  }, Number(k.slice(8)), busy[k] && /*#__PURE__*/React.createElement("i", {
    className: "cal_dot"
  }))))), /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2 flex-wrap"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-[13px] tx_sub shrink-0"
  }, "시간"), /*#__PURE__*/React.createElement("select", {
    id: "task_hour_select",
    className: "field_input px-2.5 py-2.5 text-[16px] num_tab",
    value: hh,
    onChange: e => setHh(e.target.value),
    "aria-label": "시"
  }, Array.from({
    length: 24
  }, (_, i) => /*#__PURE__*/React.createElement("option", {
    key: i,
    value: pad2(i)
  }, i < 12 ? '오전' : '오후', " ", i % 12 === 0 ? 12 : i % 12, "시"))), /*#__PURE__*/React.createElement("select", {
    id: "task_min_select",
    className: "field_input px-2.5 py-2.5 text-[16px] num_tab",
    value: mm,
    onChange: e => setMm(e.target.value),
    "aria-label": "분"
  }, Array.from({
    length: 60
  }, (_, i) => /*#__PURE__*/React.createElement("option", {
    key: i,
    value: pad2(i)
  }, pad2(i), "분"))), /*#__PURE__*/React.createElement("div", {
    className: "flex gap-1.5 ml-auto"
  }, [[10, '10분 뒤'], [30, '30분 뒤'], [60, '1시간 뒤']].map(([n, l]) => /*#__PURE__*/React.createElement("button", {
    type: "button",
    key: n,
    onClick: () => quick(n),
    className: "sub_btn px-2.5 py-1.5 text-[12.5px] rounded-full"
  }, l)))), /*#__PURE__*/React.createElement("input", {
    id: "task_title_input",
    className: "field_input px-4 py-3 text-[15px]",
    placeholder: "일정 제목 (예: 주간 회의)",
    maxLength: 24,
    value: title,
    onChange: e => setTitle(e.target.value),
    "aria-label": "일정 제목"
  }), /*#__PURE__*/React.createElement("div", {
    className: "flex gap-1.5 items-center",
    role: "group",
    "aria-label": "중요도"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-[13px] tx_sub shrink-0 mr-1"
  }, "중요도"), PRIORITIES.map(p => /*#__PURE__*/React.createElement("button", {
    type: "button",
    key: p.id,
    onClick: () => setPriority(p.id),
    "aria-pressed": priority === p.id,
    className: 'flex-1 py-2 text-[13.5px] rounded-[14px] ' + (priority === p.id ? 'bg_accent' : 'sub_btn')
  }, p.label))), /*#__PURE__*/React.createElement("button", {
    type: "submit",
    disabled: !ok,
    className: "main_btn py-3 text-[16px] flex items-center justify-center gap-1.5"
  }, /*#__PURE__*/React.createElement(Plus, {
    size: 18
  }), dayLabel(sel, today), " ", time, " 일정 추가"), /*#__PURE__*/React.createElement("p", {
    className: "text-[12px] leading-snug",
    style: {
      color: past ? '#e0465a' : 'var(--sub)'
    }
  }, past ? '이미 지난 시각이에요. 날짜나 시간을 다시 골라 주세요.' : `5분 전과 정시에 ${char.name}이(가) 등장해서 알려 드려요.`)), /*#__PURE__*/React.createElement("div", {
    className: "flex flex-col gap-2"
  }, tasks.length === 0 && /*#__PURE__*/React.createElement("p", {
    className: "soft_card text-center text-[14px] tx_sub py-8"
  }, "아직 일정이 없어요.", /*#__PURE__*/React.createElement("br", null), "달력에서 날짜를 고르고 첫 일정을 추가해 보세요."), groups.map(g => /*#__PURE__*/React.createElement("section", {
    key: g.k,
    className: "flex flex-col gap-2"
  }, /*#__PURE__*/React.createElement("h3", {
    className: "font_display text-[15px] tx_sub px-1 mt-1"
  }, g.k === 'done' ? '완료한 일정' : dayLabel(g.k, today) + (g.k === today || g.k === addDays(today, 1) ? ` · ${parseDate(g.k).getMonth() + 1}월 ${parseDate(g.k).getDate()}일` : '')), /*#__PURE__*/React.createElement("ul", {
    className: "flex flex-col gap-2"
  }, g.items.map(t => {
    const p = PRIORITIES.find(x => x.id === t.priority) || PRIORITIES[1],
      late = !t.done && dueTs(t) <= now;
    return /*#__PURE__*/React.createElement("li", {
      key: t.id,
      className: 'soft_card px-3 py-2.5 flex items-center gap-3 ' + (t.done ? 'opacity-60' : '')
    }, /*#__PURE__*/React.createElement("button", {
      onClick: () => onToggle(t.id),
      "aria-label": t.done ? `${t.title} 완료 취소` : `${t.title} 완료`,
      "aria-pressed": t.done,
      className: 'task_check shrink-0 flex items-center justify-center ' + (t.done ? 'task_check_on' : '')
    }, t.done && /*#__PURE__*/React.createElement(Check, {
      size: 20
    })), /*#__PURE__*/React.createElement("div", {
      className: "flex-1 min-w-0"
    }, /*#__PURE__*/React.createElement("p", {
      className: 'text-[15px] tx_ink truncate leading-tight ' + (t.done ? 'line-through' : '')
    }, t.title), /*#__PURE__*/React.createElement("p", {
      className: "text-[12px] tx_sub leading-tight mt-1 flex items-center gap-1.5 flex-wrap"
    }, /*#__PURE__*/React.createElement("span", {
      className: "num_tab tx_ink"
    }, t.done ? dayLabel(t.date, today) + ' ' : '', t.time), /*#__PURE__*/React.createElement("span", {
      className: "px-1.5 rounded-full text-white",
      style: {
        background: pColor[p.id]
      }
    }, p.label), t.done ? /*#__PURE__*/React.createElement("span", null, "완료") : t.snoozeUntil ? /*#__PURE__*/React.createElement("span", null, "5분 뒤 다시 알림") : late ? /*#__PURE__*/React.createElement("span", {
      className: "flex items-center gap-0.5",
      style: {
        color: '#e0465a'
      }
    }, /*#__PURE__*/React.createElement(AlertTriangle, {
      size: 12
    }), t.missed ? '놓쳤어요' : '지금이에요') : t.date === today ? /*#__PURE__*/React.createElement("span", null, remainText(dueTs(t) - now)) : null)), /*#__PURE__*/React.createElement("button", {
      onClick: () => onDelete(t.id),
      "aria-label": `${t.title} 삭제`,
      className: "p-2 shrink-0 tx_sub"
    }, /*#__PURE__*/React.createElement(Trash2, {
      size: 18
    })));
  }))))));
}
function RosterView({
  data,
  images,
  first,
  onSelect,
  onEdit,
  onNew,
  onBg,
  onBgAdd,
  onBgDelete
}) {
  const [bgErr, setBgErr] = useState('');
  useEffect(() => {
    if (first) return;
    const h = e => {
      const f = pastedImage(e);
      if (f) {
        e.preventDefault();
        pickBg(f);
      }
    };
    document.addEventListener('paste', h);
    return () => document.removeEventListener('paste', h);
  }, [first]);
  const pickBg = async file => {
    if (!file) return;
    setBgErr('');
    try {
      const img = await loadImageEl(await readFileUrl(file));
      if (!onBgAdd(processBgImage(img))) setBgErr('저장 공간이 부족해요. 더 작은 이미지를 골라 주세요.');
    } catch (e) {
      setBgErr('이 파일은 이미지로 읽을 수 없어요.');
    }
  };
  return /*#__PURE__*/React.createElement("div", {
    className: "flex flex-col gap-3 min-h-full"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h2", {
    className: "text-[22px] tx_ink flex items-center gap-2"
  }, /*#__PURE__*/React.createElement(Users, {
    size: 22,
    className: "tx_accent"
  }), first ? data.chars.length ? '함께할 비서를 골라 주세요' : '첫 비서를 만들어 주세요' : '비서 캐릭터'), /*#__PURE__*/React.createElement("p", {
    className: "text-[13px] tx_sub"
  }, "캐릭터 그림을 넣고 이름과 성격을 정하면 내 비서가 돼요. 여러 명을 만들어 두고 바꿔 가며 쓸 수 있어요.")), /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-2 gap-2.5"
  }, data.chars.map(c => {
    const on = c.id === data.activeId,
      p = personalityOf(c.personality);
    return /*#__PURE__*/React.createElement("div", {
      key: c.id,
      className: 'pick_card p-2.5 flex flex-col items-center text-center gap-1 ' + (on ? 'pick_card_on' : '')
    }, /*#__PURE__*/React.createElement(CharFigure, {
      char: c,
      images: images,
      mood: on ? 'happy' : 'normal',
      pose: "idle",
      size: 92
    }), /*#__PURE__*/React.createElement("span", {
      className: "font_display text-[17px] tx_ink leading-tight"
    }, c.name), /*#__PURE__*/React.createElement("span", {
      className: "text-[12px] tx_sub leading-tight"
    }, p.label), /*#__PURE__*/React.createElement("div", {
      className: "flex gap-1.5 w-full mt-1"
    }, /*#__PURE__*/React.createElement("button", {
      onClick: () => onSelect(c.id),
      disabled: on,
      "aria-label": `${c.name} 선택`,
      className: "flex-1 main_btn py-2 text-[13.5px]"
    }, on ? '함께하는 중' : '선택'), /*#__PURE__*/React.createElement("button", {
      onClick: () => onEdit(c),
      "aria-label": `${c.name} 꾸미기`,
      className: "sub_btn px-3 py-2"
    }, /*#__PURE__*/React.createElement(PencilLine, {
      size: 16
    }))));
  }), /*#__PURE__*/React.createElement("button", {
    onClick: onNew,
    className: "pick_card pick_card_new p-3 flex flex-col items-center justify-center gap-2 min-h-[190px] tx_sub"
  }, /*#__PURE__*/React.createElement(UserPlus, {
    size: 30
  }), /*#__PURE__*/React.createElement("span", {
    className: "font_display text-[16px]"
  }, "새 비서 만들기"), /*#__PURE__*/React.createElement("span", {
    className: "text-[12px] leading-tight"
  }, "캐릭터 그림을 넣고", /*#__PURE__*/React.createElement("br", null), "이름·성격을 정해요"))), !first && /*#__PURE__*/React.createElement("div", {
    className: "soft_card p-3 flex flex-col gap-2.5"
  }, /*#__PURE__*/React.createElement("h3", {
    className: "font_display text-[17px] tx_ink flex items-center gap-1.5"
  }, /*#__PURE__*/React.createElement(Palette, {
    size: 18,
    className: "tx_accent"
  }), "배경"), /*#__PURE__*/React.createElement("p", {
    className: "text-[12.5px] tx_sub leading-snug"
  }, "배경 이미지를 여러 장 넣어 두고 골라 쓸 수 있어요. 세로로 긴 그림이 화면에 잘 맞아요."), /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-3 gap-2"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => onBg(null),
    "aria-pressed": !data.bg,
    "aria-label": "배경 없음",
    className: 'bg_thumb ' + (!data.bg ? 'bg_thumb_on' : '')
  }, /*#__PURE__*/React.createElement(SceneBackdrop, {
    bg: null,
    images: images,
    tone: "#ff9ab6"
  }), /*#__PURE__*/React.createElement("span", {
    className: "bg_thumb_label"
  }, "배경 없음")), data.bgs.map((b, i) => /*#__PURE__*/React.createElement("div", {
    key: b.id,
    className: 'bg_thumb ' + (data.bg === b.id ? 'bg_thumb_on' : '')
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => onBg(b.id),
    "aria-pressed": data.bg === b.id,
    "aria-label": `내 배경 ${i + 1} 사용`,
    className: "scene_bg"
  }, /*#__PURE__*/React.createElement(SceneBackdrop, {
    bg: b.id,
    images: images,
    tone: "#ff9ab6"
  })), /*#__PURE__*/React.createElement("button", {
    onClick: () => onBgDelete(b.id),
    "aria-label": `내 배경 ${i + 1} 삭제`,
    className: "bg_thumb_del flex items-center justify-center"
  }, /*#__PURE__*/React.createElement(X, {
    size: 14
  })), /*#__PURE__*/React.createElement("span", {
    className: "bg_thumb_label pointer-events-none"
  }, data.bg === b.id ? '사용 중' : `내 배경 ${i + 1}`))), /*#__PURE__*/React.createElement("label", {
    htmlFor: "bg_file_input",
    className: "bg_thumb bg_thumb_add cursor-pointer flex flex-col items-center justify-center gap-1 tx_sub text-[12.5px]"
  }, /*#__PURE__*/React.createElement(ImagePlus, {
    size: 24
  }), "배경 추가", /*#__PURE__*/React.createElement("input", {
    id: "bg_file_input",
    type: "file",
    accept: "image/*",
    multiple: true,
    className: "sr-only",
    onChange: async e => {
      const files = Array.from(e.target.files || []);
      e.target.value = '';
      for (const f of files) await pickBg(f);
    }
  }))), /*#__PURE__*/React.createElement(PasteBox, {
    id: "bg_paste_box",
    label: "복사한 배경 이미지를 여기에 붙여넣기 (길게 눌러 붙여넣기 · PC는 Ctrl+V)",
    onImage: f => f ? pickBg(f) : setBgErr('클립보드에 이미지가 없어요. 이미지를 복사한 뒤 다시 붙여넣어 주세요.')
  }), bgErr && /*#__PURE__*/React.createElement("p", {
    className: "text-[13px]",
    style: {
      color: '#e0465a'
    },
    role: "alert"
  }, bgErr)));
}

/* 붙여넣기 이벤트에서 이미지 파일 꺼내기 (없으면 null) */
function pastedImage(e) {
  const cd = e.clipboardData;
  if (!cd) return null;
  const items = cd.items ? Array.from(cd.items) : [];
  const it = items.find(x => x.kind === 'file' && x.type.indexOf('image/') === 0);
  if (it) return it.getAsFile();
  return (cd.files ? Array.from(cd.files) : []).find(f => f.type.indexOf('image/') === 0) || null;
}
/* 붙여넣기 칸: 폰에서는 길게 눌러 '붙여넣기', PC에서는 Ctrl+V. onImage(file 또는 null) */
function PasteBox({
  id,
  label,
  onImage
}) {
  return /*#__PURE__*/React.createElement("div", {
    id: id,
    className: "paste_box px-3 py-2.5 text-[13px]",
    contentEditable: true,
    suppressContentEditableWarning: true,
    role: "textbox",
    "aria-label": label,
    "data-placeholder": label,
    onPaste: e => {
      e.preventDefault();
      e.stopPropagation();
      onImage(pastedImage(e));
    },
    onInput: e => {
      e.currentTarget.textContent = '';
    },
    onDrop: e => e.preventDefault()
  });
}
function Chip({
  on,
  onClick,
  children
}) {
  return /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onClick,
    "aria-pressed": on,
    className: 'px-3 py-1.5 text-[13.5px] rounded-full ' + (on ? 'bg_accent' : 'sub_btn')
  }, children);
}
function CharEditor({
  initial,
  isNew,
  canDelete,
  images,
  callName,
  previewBg,
  onImage,
  onSave,
  onCancel,
  onDelete
}) {
  const [c, setC] = useState(initial);
  const [err, setErr] = useState('');
  const [askDelete, setAskDelete] = useState(false);
  const p = personalityOf(c.personality);
  const [cut, setCut] = useState(true);
  const [tol, setTol] = useState(36);
  const originals = useRef({});
  /* 원본에서 캐릭터만 오려 저장 (배경 제거를 끄면 그대로 저장) */
  const applyImage = (slot, img, useCut, t) => {
    const url = processCharImage(img, useCut ? t : 0);
    if (!url) {
      setErr('배경과 캐릭터 색이 비슷해서 캐릭터까지 지워졌어요. 강도를 낮추거나 배경 지우기를 꺼 주세요.');
      return;
    }
    if (!onImage(c.id, slot, url)) setErr('저장 공간이 부족해요. 더 작은 이미지를 넣거나 다른 이미지를 지워 주세요.');
  };
  const pickFile = async (slot, file) => {
    if (!file) return;
    setErr('');
    try {
      const img = await loadImageEl(await readFileUrl(file));
      originals.current[slot] = img;
      applyImage(slot, img, cut, tol);
    } catch (e) {
      setErr('이 파일은 이미지로 읽을 수 없어요. PNG, JPG, WebP 파일을 골라 주세요.');
    }
  };
  const [target, setTarget] = useState('idle'); // 붙여넣기가 들어갈 칸
  const live = useRef({});
  live.current = {
    target,
    pickFile
  };
  /* 화면 어디서든 Ctrl+V 로 이미지를 붙여넣으면 선택한 칸에 넣음 */
  useEffect(() => {
    const h = e => {
      const f = pastedImage(e);
      if (f) {
        e.preventDefault();
        live.current.pickFile(live.current.target, f);
      }
    };
    document.addEventListener('paste', h);
    return () => document.removeEventListener('paste', h);
  }, []);
  const recut = (useCut, t) => {
    setErr('');
    Object.keys(originals.current).forEach(slot => applyImage(slot, originals.current[slot], useCut, t));
  };
  const ok = c.name.trim() && images[c.id + '_idle'];
  return /*#__PURE__*/React.createElement("div", {
    className: "flex flex-col gap-3 min-h-full"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center justify-between"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "text-[22px] tx_ink"
  }, isNew ? '새 비서 만들기' : '비서 꾸미기'), /*#__PURE__*/React.createElement("button", {
    onClick: onCancel,
    "aria-label": "닫기",
    className: "p-2 tx_sub"
  }, /*#__PURE__*/React.createElement(X, {
    size: 22
  }))), /*#__PURE__*/React.createElement("div", {
    className: "soft_card p-3 flex items-end gap-3"
  }, /*#__PURE__*/React.createElement("span", {
    className: "shrink-0"
  }, /*#__PURE__*/React.createElement(CharFigure, {
    char: c,
    images: images,
    mood: "happy",
    pose: "wave",
    slot: "happy",
    size: 112
  })), /*#__PURE__*/React.createElement("p", {
    className: "speech_bubble speech_bubble_left flex-1 px-3.5 py-2.5 text-[13.5px] leading-snug mb-6"
  }, fillLine(linesOf(c).greet[0], callName))), /*#__PURE__*/React.createElement("div", {
    className: "soft_card p-3 flex flex-col gap-3"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex flex-col gap-1.5"
  }, /*#__PURE__*/React.createElement("label", {
    htmlFor: "char_name_input",
    className: "text-[13px] tx_sub"
  }, "이름"), /*#__PURE__*/React.createElement("input", {
    id: "char_name_input",
    className: "field_input px-4 py-2.5 text-[15px]",
    maxLength: 8,
    placeholder: "이름 (최대 8자)",
    value: c.name,
    onChange: e => setC({
      ...c,
      name: e.target.value
    })
  }))), /*#__PURE__*/React.createElement("div", {
    className: "soft_card p-3 flex flex-col gap-2.5"
  }, /*#__PURE__*/React.createElement("p", {
    className: "text-[12.5px] tx_sub leading-snug"
  }, "그림을 넣으면 배경을 지우고 캐릭터만 오려서 장면 위에 세워요. 기본 한 장만 넣어도 상황에 따라 몸짓과 표정 효과가 자동으로 붙고, 표정·포즈 그림을 더 넣어 두면 상황에 맞는 그림으로 알아서 바뀌어요."), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => {
      setCut(!cut);
      recut(!cut, tol);
    },
    "aria-pressed": cut,
    className: "flex items-center gap-2.5 text-[14px] tx_ink py-1"
  }, /*#__PURE__*/React.createElement(Wand2, {
    size: 18,
    className: cut ? 'tx_accent' : 'tx_sub'
  }), /*#__PURE__*/React.createElement("span", {
    className: "flex-1 text-left"
  }, "배경 지우고 캐릭터만 남기기"), /*#__PURE__*/React.createElement("span", {
    className: "w-11 h-6 rounded-full p-0.5 flex shrink-0",
    style: {
      background: cut ? 'var(--accent)' : 'var(--line)',
      justifyContent: cut ? 'flex-end' : 'flex-start'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "block w-5 h-5 rounded-full bg-white"
  }))), cut && /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2.5"
  }, /*#__PURE__*/React.createElement("label", {
    htmlFor: "cut_tol_input",
    className: "text-[12.5px] tx_sub shrink-0"
  }, "지우는 강도"), /*#__PURE__*/React.createElement("input", {
    id: "cut_tol_input",
    type: "range",
    min: "8",
    max: "90",
    value: tol,
    onChange: e => setTol(Number(e.target.value)),
    onPointerUp: () => recut(true, tol),
    onKeyUp: () => recut(true, tol),
    className: "flex-1 accent-[#ff6f91]"
  }), /*#__PURE__*/React.createElement("span", {
    className: "text-[12.5px] tx_ink num_tab w-6 text-right"
  }, tol)), /*#__PURE__*/React.createElement("p", {
    className: "text-[11.5px] tx_sub leading-snug"
  }, "단색이나 단순한 배경에서 잘 지워져요. 복잡한 배경 그림은 깔끔하게 안 지워지니 배경이 투명한 PNG를 넣어 주세요. 강도는 방금 넣은 그림에만 다시 적용돼요."), /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-4 gap-2"
  }, IMAGE_SLOTS.map(s => {
    const src = images[c.id + '_' + s.id];
    return /*#__PURE__*/React.createElement("div", {
      key: s.id,
      className: "flex flex-col items-center gap-1.5 text-center"
    }, /*#__PURE__*/React.createElement("label", {
      htmlFor: 'img_slot_' + s.id,
      onClick: () => setTarget(s.id),
      className: 'image_slot image_slot_checker flex items-center justify-center overflow-hidden cursor-pointer ' + (target === s.id ? 'image_slot_on' : '')
    }, src ? /*#__PURE__*/React.createElement("img", {
      src: src,
      alt: `${s.label} 이미지`,
      className: "max-h-full max-w-full object-contain"
    }) : /*#__PURE__*/React.createElement(ImagePlus, {
      size: 24,
      className: "tx_sub"
    })), /*#__PURE__*/React.createElement("input", {
      id: 'img_slot_' + s.id,
      type: "file",
      accept: "image/*",
      className: "sr-only",
      onChange: e => {
        pickFile(s.id, e.target.files && e.target.files[0]);
        e.target.value = '';
      }
    }), /*#__PURE__*/React.createElement("span", {
      className: "text-[13px] tx_ink leading-tight"
    }, s.label), /*#__PURE__*/React.createElement("span", {
      className: "text-[11px] tx_sub leading-tight"
    }, s.hint), src && /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => onImage(c.id, s.id, null),
      className: "text-[12px] tx_sub underline"
    }, "지우기"));
  })), /*#__PURE__*/React.createElement("div", {
    className: "flex flex-col gap-1.5"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-1.5 flex-wrap"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-[12.5px] tx_sub"
  }, "붙여넣을 칸"), IMAGE_SLOTS.map(sl => /*#__PURE__*/React.createElement(Chip, {
    key: sl.id,
    on: target === sl.id,
    onClick: () => setTarget(sl.id)
  }, sl.label))), /*#__PURE__*/React.createElement(PasteBox, {
    id: "char_paste_box",
    label: `복사한 그림을 여기에 붙여넣기 → '${IMAGE_SLOTS.find(x => x.id === target).label}' 칸 (길게 눌러 붙여넣기 · PC는 Ctrl+V)`,
    onImage: f => f ? pickFile(target, f) : setErr('클립보드에 이미지가 없어요. 이미지를 복사한 뒤 다시 붙여넣어 주세요.')
  })), err && /*#__PURE__*/React.createElement("p", {
    className: "text-[13px]",
    style: {
      color: '#e0465a'
    },
    role: "alert"
  }, err)), /*#__PURE__*/React.createElement("div", {
    className: "soft_card p-3 flex flex-col gap-2.5"
  }, /*#__PURE__*/React.createElement("p", {
    className: "text-[13px] tx_sub"
  }, "화면에 보여 주는 방식"), /*#__PURE__*/React.createElement("div", {
    className: "flex gap-1.5"
  }, /*#__PURE__*/React.createElement(Chip, {
    on: isBust(c),
    onClick: () => setC({
      ...c,
      view: 'bust'
    })
  }, "상반신 크게"), /*#__PURE__*/React.createElement(Chip, {
    on: !isBust(c),
    onClick: () => setC({
      ...c,
      view: 'full'
    })
  }, "전신")), isBust(c) && /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2.5"
  }, /*#__PURE__*/React.createElement("label", {
    htmlFor: "char_zoom_input",
    className: "text-[12.5px] tx_sub shrink-0"
  }, "확대"), /*#__PURE__*/React.createElement("input", {
    id: "char_zoom_input",
    type: "range",
    min: "1.2",
    max: "3",
    step: "0.1",
    value: zoomOf(c),
    onChange: e => setC({
      ...c,
      zoom: Number(e.target.value)
    }),
    className: "flex-1 accent-[#ff6f91]"
  }), /*#__PURE__*/React.createElement("span", {
    className: "text-[12.5px] tx_ink num_tab w-8 text-right"
  }, zoomOf(c).toFixed(1), "배")), isBust(c) && /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-2.5"
  }, /*#__PURE__*/React.createElement("label", {
    htmlFor: "char_drop_input",
    className: "text-[12.5px] tx_sub shrink-0"
  }, "위아래"), /*#__PURE__*/React.createElement("input", {
    id: "char_drop_input",
    type: "range",
    min: "-30",
    max: "120",
    step: "2",
    value: dropOf(c),
    onChange: e => setC({
      ...c,
      offY: Number(e.target.value)
    }),
    className: "flex-1 accent-[#ff6f91]"
  }), /*#__PURE__*/React.createElement("span", {
    className: "text-[12.5px] tx_ink num_tab w-8 text-right"
  }, dropOf(c))), /*#__PURE__*/React.createElement("div", {
    className: "char_scene h-[168px] flex justify-center",
    style: {
      alignItems: isBust(c) ? 'flex-start' : 'flex-end'
    },
    "aria-label": "화면 미리보기"
  }, /*#__PURE__*/React.createElement(SceneBackdrop, {
    bg: previewBg,
    images: images,
    tone: "#ff9ab6"
  }), /*#__PURE__*/React.createElement("span", {
    className: "girl_holder girl_anim_breathe",
    style: {
      marginTop: dropOf(c) * 0.55
    }
  }, /*#__PURE__*/React.createElement(CharFigure, {
    char: c,
    images: images,
    slot: "idle",
    size: isBust(c) ? 132 * zoomOf(c) : 118,
    free: isBust(c)
  }))), /*#__PURE__*/React.createElement("p", {
    className: "text-[11.5px] tx_sub leading-snug"
  }, "상반신 크게는 그림 위쪽을 키워서 보여 줘요. 알림 등장 화면에서는 전신이 나와요.")), /*#__PURE__*/React.createElement("div", {
    className: "soft_card p-3 flex flex-col gap-2"
  }, /*#__PURE__*/React.createElement("p", {
    className: "text-[13px] tx_sub"
  }, "성격 (말투와 터치 반응이 달라져요)"), /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-2 gap-1.5"
  }, PERSONALITIES.map(o => /*#__PURE__*/React.createElement("button", {
    type: "button",
    key: o.id,
    onClick: () => setC({
      ...c,
      personality: o.id
    }),
    "aria-pressed": c.personality === o.id,
    className: 'px-3 py-2 text-left rounded-[14px] ' + (c.personality === o.id ? 'bg_accent' : 'sub_btn')
  }, /*#__PURE__*/React.createElement("span", {
    className: "block font_display text-[15px] leading-tight"
  }, o.label), /*#__PURE__*/React.createElement("span", {
    className: "block text-[11.5px] leading-tight opacity-80"
  }, o.desc))))), /*#__PURE__*/React.createElement("div", {
    className: "soft_card p-3 flex flex-col gap-2"
  }, /*#__PURE__*/React.createElement("p", {
    className: "text-[13px] tx_sub"
  }, "말투"), /*#__PURE__*/React.createElement("div", {
    className: "flex gap-1.5"
  }, /*#__PURE__*/React.createElement(Chip, {
    on: speechOf(c) === 'polite',
    onClick: () => setC({
      ...c,
      speech: 'polite'
    })
  }, "존댓말"), /*#__PURE__*/React.createElement(Chip, {
    on: speechOf(c) === 'casual',
    onClick: () => setC({
      ...c,
      speech: 'casual'
    })
  }, "반말")), /*#__PURE__*/React.createElement("p", {
    className: "text-[12px] tx_sub leading-snug"
  }, "알림·터치 반응·AI 대화가 모두 이 말투로 바뀌어요. 위 말풍선에서 미리 볼 수 있어요.")), /*#__PURE__*/React.createElement("div", {
    className: "flex gap-2"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: onCancel,
    className: "flex-1 sub_btn py-3 text-[15px]"
  }, "취소"), /*#__PURE__*/React.createElement("button", {
    onClick: () => onSave({
      ...c,
      name: c.name.trim()
    }),
    disabled: !ok,
    className: "flex-[2] main_btn py-3 text-[16px]"
  }, "저장")), !ok && /*#__PURE__*/React.createElement("p", {
    className: "text-[12.5px] tx_sub text-center"
  }, "기본 이미지를 한 장 넣으면 저장할 수 있어요."), !isNew && canDelete && (!askDelete ? /*#__PURE__*/React.createElement("button", {
    onClick: () => setAskDelete(true),
    className: "text-[13px] tx_sub py-1 flex items-center justify-center gap-1.5"
  }, /*#__PURE__*/React.createElement(Trash2, {
    size: 14
  }), "이 비서 삭제") : /*#__PURE__*/React.createElement("div", {
    className: "soft_card p-3 flex flex-col gap-2"
  }, /*#__PURE__*/React.createElement("p", {
    className: "text-[14px] tx_ink"
  }, c.name, "을(를) 삭제할까요? 넣어 둔 이미지도 함께 지워져요."), /*#__PURE__*/React.createElement("div", {
    className: "flex gap-2"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => setAskDelete(false),
    className: "flex-1 sub_btn py-2.5 text-[14px]"
  }, "취소"), /*#__PURE__*/React.createElement("button", {
    onClick: () => onDelete(c.id),
    className: "flex-1 main_btn py-2.5 text-[14px]"
  }, "삭제")))));
}
function SettingsView({
  data,
  perm,
  onCallName,
  onToggleSound,
  onToggleNotif,
  onTestAlarm,
  onReset,
  lock,
  aiNative,
  onToggleLock,
  onPickModel,
  onRemoveModel,
  weather,
  onRegion,
  onSetting,
  onMemo,
  steps,
  onToggleSteps,
  onEngReset
}) {
  const [goalText, setGoalText] = useState(String(stepGoalOf(data.settings)));
  const [keyText, setKeyText] = useState(data.settings.aiKey || '');
  const [models, setModels] = useState(data.settings.aiModel ? [data.settings.aiModel] : []);
  const [keyMsg, setKeyMsg] = useState('');
  const [topic, setTopic] = useState(data.settings.newsTopic || '');
  const checkKey = async e => {
    if (e) e.preventDefault();
    const k = keyText.trim();
    if (!k) {
      onSetting({
        aiKey: '',
        aiModel: ''
      });
      setModels([]);
      setKeyMsg('키를 지웠어요. 폰 기본 AI로 대화해요.');
      return;
    }
    setKeyMsg('확인하는 중…');
    const r = await gemModels(k);
    if (!r.ok || !r.models.length) {
      setKeyMsg(r.ok ? '이 키로 쓸 수 있는 대화 모델이 없어요.' : GEM_ERR[r.status] || `확인하지 못했어요 (${r.status})`);
      return;
    }
    setModels(r.models);
    const keep = r.models.indexOf(data.settings.aiModel) >= 0 ? data.settings.aiModel : r.models[0];
    onSetting({
      aiKey: k,
      aiModel: keep
    });
    setKeyMsg(`연결됐어요. 모델: ${keep}`);
  };
  const [regionName, setRegionName] = useState(data.region.name);
  const [regionMsg, setRegionMsg] = useState('');
  const [regionList, setRegionList] = useState([]);
  const saveRegion = async e => {
    e.preventDefault();
    const n = regionName.trim();
    if (!n) return;
    setRegionMsg('찾는 중…');
    setRegionList([]);
    let list = [];
    try {
      list = await regionSearch(n);
    } catch (e) {/* 무시 */}
    if (!list.length) {
      setRegionMsg('지역을 찾지 못했어요. "강남구", "부산 해운대", "분당"처럼 시·군·구 이름으로 입력해 보세요. 동·읍·면이나 해외 도시는 인터넷 연결이 필요해요.');
      return;
    }
    if (list.length === 1) {
      pickRegion(list[0]);
      return;
    }
    setRegionList(list);
    setRegionMsg('어느 곳인지 골라 주세요.');
  };
  const pickRegion = async c => {
    await onRegion(c);
    setRegionList([]);
    setRegionName(c.name);
    setRegionMsg(`날씨 지역을 "${c.name}"(으)로 바꿨어요.`);
  };
  let aiProvider = '';
  try {
    aiProvider = NATIVE && NATIVE.aiProvider ? NATIVE.aiProvider() : '';
  } catch (e) {/* 무시 */}
  const aiText = aiNative === 'ready' ? aiProvider === 'nano' ? '준비됨 · 폰 기본 AI(Gemini Nano) 사용 중' : '준비됨 · 넣어 둔 모델 파일 사용 중' : aiNative === 'nano-download' ? '폰 기본 AI를 준비하는 중… (처음 한 번, 몇 분 걸릴 수 있어요)' : aiNative === 'loading' ? '모델을 불러오는 중…' : aiNative.indexOf('copying') === 0 ? `모델 파일 복사 중… ${aiNative.split(':')[1] || 0}%` : aiNative.indexOf('error') === 0 ? `오류: ${aiNative.slice(6)}` : '모델 파일이 아직 없어요';
  const [call, setCall] = useState(data.callName);
  const [askReset, setAskReset] = useState(false);
  const permText = {
    granted: '허용됨',
    denied: '차단됨 (브라우저 설정에서 변경)',
    default: '아직 요청 전',
    unsupported: '이 환경에서는 지원되지 않음'
  }[perm];
  const Switch = ({
    on
  }) => /*#__PURE__*/React.createElement("span", {
    className: "w-11 h-6 rounded-full p-0.5 flex shrink-0",
    style: {
      background: on ? 'var(--accent)' : 'var(--line)',
      justifyContent: on ? 'flex-end' : 'flex-start'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "block w-5 h-5 rounded-full bg-white"
  }));
  return /*#__PURE__*/React.createElement("div", {
    className: "flex flex-col gap-3 min-h-full"
  }, /*#__PURE__*/React.createElement("h2", {
    className: "text-[22px] tx_ink flex items-center gap-2"
  }, /*#__PURE__*/React.createElement(Settings, {
    size: 22,
    className: "tx_accent"
  }), "설정"), /*#__PURE__*/React.createElement("div", {
    className: "soft_card p-3 flex flex-col gap-2"
  }, /*#__PURE__*/React.createElement("p", {
    className: "text-[15px] tx_ink flex items-center gap-2"
  }, /*#__PURE__*/React.createElement(Palette, {
    size: 20,
    className: "tx_accent"
  }), "화면 테마"), /*#__PURE__*/React.createElement("div", {
    className: "grid grid-cols-4 gap-2",
    role: "radiogroup",
    "aria-label": "화면 테마"
  }, THEMES.map(t => /*#__PURE__*/React.createElement("button", {
    key: t.id,
    type: "button",
    role: "radio",
    "aria-checked": (data.settings.theme || 'light') === t.id,
    onClick: () => onSetting({
      theme: t.id
    }),
    className: 'theme_pick ' + ((data.settings.theme || 'light') === t.id ? 'theme_pick_on' : '')
  }, /*#__PURE__*/React.createElement("span", {
    className: "theme_pick_chip font_display",
    style: {
      background: t.page,
      color: t.ink
    }
  }, "가"), /*#__PURE__*/React.createElement("span", {
    className: "text-[12.5px]"
  }, t.label)))), /*#__PURE__*/React.createElement("p", {
    className: "text-[12px] tx_sub leading-snug"
  }, "잠금화면·대기화면을 포함한 앱 전체 색이 바뀌어요. '폰 설정'은 폰의 다크 모드를 따라가요.")), /*#__PURE__*/React.createElement("form", {
    className: "soft_card p-3 flex flex-col gap-2",
    onSubmit: e => {
      e.preventDefault();
      if (call.trim()) onCallName(call.trim());
    }
  }, /*#__PURE__*/React.createElement("label", {
    htmlFor: "call_name_input",
    className: "text-[13px] tx_sub"
  }, "비서가 나를 부르는 호칭"), /*#__PURE__*/React.createElement("div", {
    className: "flex gap-2"
  }, /*#__PURE__*/React.createElement("input", {
    id: "call_name_input",
    className: "field_input flex-1 px-4 py-2.5 text-[15px]",
    maxLength: 8,
    value: call,
    onChange: e => setCall(e.target.value)
  }), /*#__PURE__*/React.createElement("button", {
    type: "submit",
    disabled: !call.trim() || call.trim() === data.callName,
    className: "main_btn px-4 text-[14px] shrink-0"
  }, "저장")), /*#__PURE__*/React.createElement("div", {
    className: "flex flex-wrap gap-1.5"
  }, ['대표님', '선배', '주인님', '팀장님', '오빠', '언니'].map(n => /*#__PURE__*/React.createElement(Chip, {
    key: n,
    on: data.callName === n,
    onClick: () => {
      setCall(n);
      onCallName(n);
    }
  }, n)))), /*#__PURE__*/React.createElement("form", {
    className: "soft_card p-3 flex flex-col gap-2",
    onSubmit: saveRegion
  }, /*#__PURE__*/React.createElement("label", {
    htmlFor: "region_input",
    className: "text-[13px] tx_sub flex items-center gap-1.5"
  }, /*#__PURE__*/React.createElement(MapPin, {
    size: 15
  }), "날씨 지역 (지금: ", data.region.name, ")"), /*#__PURE__*/React.createElement("div", {
    className: "flex gap-2"
  }, /*#__PURE__*/React.createElement("input", {
    id: "region_input",
    className: "field_input flex-1 px-4 py-2.5 text-[15px]",
    maxLength: 30,
    placeholder: "예: 강남구, 부산 해운대, 분당",
    value: regionName,
    onChange: e => setRegionName(e.target.value)
  }), /*#__PURE__*/React.createElement("button", {
    type: "submit",
    disabled: !regionName.trim(),
    className: "main_btn px-4 text-[14px] shrink-0"
  }, "찾기")), regionList.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "region_pick_list"
  }, regionList.map((c, i) => /*#__PURE__*/React.createElement("button", {
    key: i,
    type: "button",
    className: "region_pick_item",
    onClick: () => pickRegion(c)
  }, c.label))), regionMsg && /*#__PURE__*/React.createElement("p", {
    className: "text-[12.5px] tx_ink leading-snug",
    role: "status"
  }, regionMsg), /*#__PURE__*/React.createElement("p", {
    className: "text-[12px] tx_sub leading-snug"
  }, weather ? '홈 화면 날씨와 대화의 날씨 답변에 쓰여요.' : '지금은 날씨를 받아 오지 못하고 있어요. 설치형 앱에서 인터넷에 연결되면 표시돼요.', " 날씨 자료: Open-Meteo")), /*#__PURE__*/React.createElement("div", {
    className: "soft_card p-3 flex flex-col gap-1"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: onToggleSound,
    "aria-pressed": data.settings.sound,
    className: "flex items-center gap-3 text-[15px] tx_ink py-2"
  }, data.settings.sound ? /*#__PURE__*/React.createElement(Volume2, {
    size: 20,
    className: "tx_accent"
  }) : /*#__PURE__*/React.createElement(VolumeX, {
    size: 20,
    className: "tx_sub"
  }), /*#__PURE__*/React.createElement("span", {
    className: "flex-1 text-left"
  }, "효과음 · 알림음"), /*#__PURE__*/React.createElement(Switch, {
    on: data.settings.sound
  })), /*#__PURE__*/React.createElement("button", {
    onClick: () => onSetting({
      alarmScreen: data.settings.alarmScreen === false
    }),
    "aria-pressed": data.settings.alarmScreen !== false,
    className: "alarm_way_row flex items-center gap-3 text-[15px] tx_ink py-2"
  }, /*#__PURE__*/React.createElement(Sun, {
    size: 20,
    className: data.settings.alarmScreen !== false ? "tx_accent" : "tx_sub"
  }), /*#__PURE__*/React.createElement("span", {
    className: "flex-1 text-left"
  }, "일정 알림 · 화면 켜기"), /*#__PURE__*/React.createElement(Switch, {
    on: data.settings.alarmScreen !== false
  })), /*#__PURE__*/React.createElement("button", {
    onClick: () => onSetting({
      alarmVibrate: data.settings.alarmVibrate === false
    }),
    "aria-pressed": data.settings.alarmVibrate !== false,
    className: "alarm_way_row flex items-center gap-3 text-[15px] tx_ink py-2"
  }, /*#__PURE__*/React.createElement(BellRing, {
    size: 20,
    className: data.settings.alarmVibrate !== false ? "tx_accent" : "tx_sub"
  }), /*#__PURE__*/React.createElement("span", {
    className: "flex-1 text-left"
  }, "일정 알림 · 진동"), /*#__PURE__*/React.createElement(Switch, {
    on: data.settings.alarmVibrate !== false
  })), /*#__PURE__*/React.createElement("button", {
    onClick: () => onSetting({
      alarmSound: data.settings.alarmSound === false
    }),
    "aria-pressed": data.settings.alarmSound !== false,
    className: "alarm_way_row flex items-center gap-3 text-[15px] tx_ink py-2"
  }, /*#__PURE__*/React.createElement(Volume2, {
    size: 20,
    className: data.settings.alarmSound !== false ? "tx_accent" : "tx_sub"
  }), /*#__PURE__*/React.createElement("span", {
    className: "flex-1 text-left"
  }, "일정 알림 · 소리"), /*#__PURE__*/React.createElement(Switch, {
    on: data.settings.alarmSound !== false
  })), /*#__PURE__*/React.createElement("p", {
    className: "alarm_way_note text-[12px] tx_sub leading-snug"
  }, "일정 5분 전·정시 알림과 영어 테스트 알림이 울리는 방식이에요. 폰이 무음·방해 금지 상태면 폰 설정이 먼저 적용돼요."), NATIVE ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("button", {
    onClick: () => {
      try {
        NATIVE.openAlarmSettings();
      } catch (e) {/* 무시 */}
    },
    className: "flex items-center gap-3 text-[15px] tx_ink py-2"
  }, /*#__PURE__*/React.createElement(Bell, {
    size: 20,
    className: "tx_accent"
  }), /*#__PURE__*/React.createElement("span", {
    className: "flex-1 text-left"
  }, "폰 알림 권한 설정 열기"), /*#__PURE__*/React.createElement(ChevronRight, {
    size: 18,
    className: "tx_sub"
  })), /*#__PURE__*/React.createElement("p", {
    className: "text-[12px] tx_sub leading-snug"
  }, "앱을 닫아 두거나 화면이 꺼져 있어도 일정 시각에 화면이 켜지며 알려 드려요. 알림이 안 오면 여기서 알림과 '전체 화면 알림', '알람 및 리마인더' 권한을 켜 주세요.")) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("button", {
    onClick: onToggleNotif,
    "aria-pressed": data.settings.notif,
    className: "flex items-center gap-3 text-[15px] tx_ink py-2"
  }, data.settings.notif ? /*#__PURE__*/React.createElement(Bell, {
    size: 20,
    className: "tx_accent"
  }) : /*#__PURE__*/React.createElement(BellOff, {
    size: 20,
    className: "tx_sub"
  }), /*#__PURE__*/React.createElement("span", {
    className: "flex-1 text-left"
  }, "브라우저 알림"), /*#__PURE__*/React.createElement(Switch, {
    on: data.settings.notif
  })), /*#__PURE__*/React.createElement("p", {
    className: "text-[12px] tx_sub leading-snug"
  }, "알림 권한: ", permText, ". 이 화면을 열어 둔 동안에는 권한이 없어도 등장 알림이 떠요."))), NATIVE && /*#__PURE__*/React.createElement("div", {
    className: "soft_card p-3 flex flex-col gap-2"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: onToggleLock,
    "aria-pressed": lock.enabled,
    className: "flex items-center gap-3 text-[15px] tx_ink py-1"
  }, /*#__PURE__*/React.createElement(Sparkles, {
    size: 20,
    className: lock.enabled ? 'tx_accent' : 'tx_sub'
  }), /*#__PURE__*/React.createElement("span", {
    className: "flex-1 text-left"
  }, "잠금화면에서 비서 보기"), /*#__PURE__*/React.createElement(Switch, {
    on: lock.enabled
  })), /*#__PURE__*/React.createElement("p", {
    className: "text-[12px] tx_sub leading-snug"
  }, "켜 두면 화면을 껐다 켰을 때 잠금화면 위에 비서가 먼저 보여요. 콕 누르기·쓰다듬기와 다음 일정 확인만 되고, 나머지는 잠금을 풀어야 쓸 수 있어요."), lock.enabled && !lock.overlay && /*#__PURE__*/React.createElement("p", {
    className: "text-[12.5px] leading-snug",
    style: {
      color: '#e0465a'
    }
  }, "'다른 앱 위에 표시' 권한이 꺼져 있어요. 이 권한이 있어야 다른 앱을 쓰다가 화면을 꺼도 비서가 나타나요. 스위치를 껐다 켜면 권한 화면이 열려요."), /*#__PURE__*/React.createElement("p", {
    className: "text-[12px] tx_sub leading-snug"
  }, "잠금화면에 다음 일정 제목이 보이니, 남이 보면 안 되는 일정이 있으면 꺼 두세요. 상시 알림이 하나 떠 있고 배터리를 조금 더 써요.")), STEP_OK && /*#__PURE__*/React.createElement("div", {
    className: "soft_card p-3 flex flex-col gap-2"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: onToggleSteps,
    "aria-pressed": !!data.settings.steps,
    className: "flex items-center gap-3 text-[15px] tx_ink py-1"
  }, /*#__PURE__*/React.createElement(Footprints, {
    size: 20,
    className: data.settings.steps ? 'tx_accent' : 'tx_sub'
  }), /*#__PURE__*/React.createElement("span", {
    className: "flex-1 text-left"
  }, "걸음 수 보기 (홈·잠금화면)"), /*#__PURE__*/React.createElement(Switch, {
    on: !!data.settings.steps
  })), /*#__PURE__*/React.createElement("p", {
    className: "text-[12px] tx_sub leading-snug"
  }, "폰의 걸음 센서가 센 오늘 걸음을 보여 주고, 목표의 절반과 달성 때 비서가 칭찬해요. 실제로 걸은 만큼만 올라가요."), data.settings.steps && steps && !steps.sensor && /*#__PURE__*/React.createElement("p", {
    className: "text-[12.5px] leading-snug",
    style: {
      color: '#e0465a'
    }
  }, "이 폰에는 걸음 센서가 없어서 걸음 수를 셀 수 없어요."), data.settings.steps && steps && steps.sensor && !steps.perm && /*#__PURE__*/React.createElement("p", {
    className: "text-[12.5px] leading-snug",
    style: {
      color: '#e0465a'
    }
  }, "'신체 활동' 권한이 꺼져 있어요. 스위치를 껐다 켜면 권한 창이 열려요. 창이 안 뜨면 폰 설정 > 앱 > 마이 비서 > 권한에서 허용해 주세요."), data.settings.steps && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("label", {
    htmlFor: "step_goal_input",
    className: "text-[13px] tx_sub"
  }, "하루 목표 걸음"), /*#__PURE__*/React.createElement("div", {
    className: "flex gap-2"
  }, /*#__PURE__*/React.createElement("input", {
    id: "step_goal_input",
    type: "number",
    inputMode: "numeric",
    min: 500,
    max: 100000,
    step: 500,
    className: "field_input flex-1 px-4 py-2.5 text-[15px] num_tab",
    value: goalText,
    onChange: e => setGoalText(e.target.value)
  }), /*#__PURE__*/React.createElement("button", {
    type: "button",
    disabled: !(parseInt(goalText, 10) >= 500) || parseInt(goalText, 10) === stepGoalOf(data.settings),
    onClick: () => {
      const g = stepGoalOf({
        stepGoal: goalText
      });
      setGoalText(String(g));
      onSetting({
        stepGoal: g
      });
    },
    className: "main_btn px-4 text-[14px]"
  }, "저장")), /*#__PURE__*/React.createElement("div", {
    className: "flex flex-wrap gap-1.5"
  }, [3000, 5000, 8000, 10000].map(g => /*#__PURE__*/React.createElement("button", {
    key: g,
    type: "button",
    onClick: () => {
      setGoalText(String(g));
      onSetting({
        stepGoal: g
      });
    },
    className: 'day_chip px-3 py-1 text-[12.5px] num_tab ' + (stepGoalOf(data.settings) === g ? 'day_chip_on' : '')
  }, fmtNum(g)))), /*#__PURE__*/React.createElement("button", {
    onClick: () => onSetting({
      walkRemind: !data.settings.walkRemind
    }),
    "aria-pressed": !!data.settings.walkRemind,
    className: "flex items-center gap-3 text-[15px] tx_ink py-1 mt-1"
  }, data.settings.walkRemind ? /*#__PURE__*/React.createElement(BellRing, {
    size: 20,
    className: "tx_accent"
  }) : /*#__PURE__*/React.createElement(BellOff, {
    size: 20,
    className: "tx_sub"
  }), /*#__PURE__*/React.createElement("span", {
    className: "flex-1 text-left"
  }, "오래 앉아 있으면 걷기 알림"), /*#__PURE__*/React.createElement(Switch, {
    on: !!data.settings.walkRemind
  })), data.settings.walkRemind && /*#__PURE__*/React.createElement("div", {
    className: "flex flex-wrap items-center gap-1.5",
    role: "radiogroup",
    "aria-label": "걷기 알림 간격"
  }, /*#__PURE__*/React.createElement("span", {
    className: "text-[13px] tx_sub mr-1"
  }, "안 움직인 지"), [[30, '30분'], [60, '1시간'], [90, '1시간 30분'], [120, '2시간']].map(([m, label]) => /*#__PURE__*/React.createElement("button", {
    key: m,
    type: "button",
    role: "radio",
    "aria-checked": (data.settings.walkEvery || 60) === m,
    onClick: () => onSetting({
      walkEvery: m
    }),
    className: 'day_chip px-3 py-1 text-[12.5px] ' + ((data.settings.walkEvery || 60) === m ? 'day_chip_on' : '')
  }, label))), /*#__PURE__*/React.createElement("p", {
    className: "text-[12px] tx_sub leading-snug"
  }, "걷기 알림은 오전 9시~오후 9시에만 오고, 오늘 목표를 채우면 그날은 더 재촉하지 않아요. 폰을 두고 걸으면 걸음이 세어지지 않아요."))), NATIVE && /*#__PURE__*/React.createElement("form", {
    className: "soft_card p-3 flex flex-col gap-2",
    onSubmit: checkKey
  }, /*#__PURE__*/React.createElement("p", {
    className: "text-[15px] tx_ink flex items-center gap-2"
  }, /*#__PURE__*/React.createElement(Brain, {
    size: 20,
    className: "tx_accent"
  }), "똑똑한 AI 연결 (Gemini 무료 키)"), /*#__PURE__*/React.createElement("p", {
    className: "text-[13px] tx_ink leading-snug",
    role: "status"
  }, "상태: ", data.settings.aiKey && data.settings.aiModel ? `연결됨 · ${data.settings.aiModel}` : '연결 안 됨 · 폰 기본 AI로 대화 중'), /*#__PURE__*/React.createElement("label", {
    htmlFor: "ai_key_input",
    className: "text-[12.5px] tx_sub flex items-center gap-1.5"
  }, /*#__PURE__*/React.createElement(KeyRound, {
    size: 14
  }), "Google AI Studio에서 받은 API 키"), /*#__PURE__*/React.createElement("div", {
    className: "flex gap-2"
  }, /*#__PURE__*/React.createElement("input", {
    id: "ai_key_input",
    type: "password",
    className: "field_input flex-1 min-w-0 px-4 py-2.5 text-[14px]",
    autoComplete: "off",
    placeholder: "키 붙여넣기",
    value: keyText,
    onChange: e => setKeyText(e.target.value)
  }), /*#__PURE__*/React.createElement("button", {
    type: "submit",
    className: "main_btn px-4 text-[14px] shrink-0"
  }, keyText.trim() ? keyText.trim() === data.settings.aiKey && data.settings.aiModel ? '다시 확인' : '연결' : '지우기')), data.settings.aiKey && data.settings.aiModel && /*#__PURE__*/React.createElement("p", {
    className: "text-[12px] leading-snug",
    style: {
      color: '#3fae74'
    }
  }, "한 번 연결하면 키가 폰에 저장돼서, 앱을 껐다 켜도 계속 연결돼 있어요. 다시 누를 필요가 없어요."), data.settings.aiKey && data.settings.aiModel && aiFailNote() && /*#__PURE__*/React.createElement("p", {
    className: "text-[12px] leading-snug",
    style: {
      color: '#e0465a'
    }
  }, aiFailNote()), models.length > 1 && /*#__PURE__*/React.createElement("label", {
    className: "text-[12.5px] tx_sub flex items-center gap-2"
  }, "모델", /*#__PURE__*/React.createElement("select", {
    className: "field_input flex-1 min-w-0 px-3 py-2 text-[13.5px]",
    value: data.settings.aiModel,
    onChange: e => onSetting({
      aiModel: e.target.value
    })
  }, models.map(m => /*#__PURE__*/React.createElement("option", {
    key: m,
    value: m
  }, m)))), keyMsg && /*#__PURE__*/React.createElement("p", {
    className: "text-[12.5px] tx_ink leading-snug",
    role: "status"
  }, keyMsg), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => openLink('https://aistudio.google.com/apikey'),
    className: "sub_btn py-2 text-[13px] rounded-full flex items-center justify-center gap-1"
  }, /*#__PURE__*/React.createElement(ExternalLink, {
    size: 13
  }), "무료 키 받으러 가기 (Google AI Studio)"), /*#__PURE__*/React.createElement("p", {
    className: "text-[12px] tx_sub leading-snug"
  }, "폰 기본 AI는 작은 모델이라 이해력이 떨어져요. 키를 넣으면 훨씬 큰 모델이 답해서 말귀를 잘 알아듣고 자료 정리도 잘해요. 무료 한도 안에서는 돈이 들지 않아요. 대신 대화 내용이 구글 서버로 전송되고, 무료 등급에서는 구글이 서비스 개선에 쓸 수 있어요. 한도를 넘거나 인터넷이 끊기면 폰 기본 AI가 대신 답해요.")), NATIVE && /*#__PURE__*/React.createElement("div", {
    className: "soft_card p-3 flex flex-col gap-1"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => onSetting({
      voiceOut: !data.settings.voiceOut
    }),
    "aria-pressed": data.settings.voiceOut,
    className: "flex items-center gap-3 text-[15px] tx_ink py-2"
  }, /*#__PURE__*/React.createElement(Mic, {
    size: 20,
    className: data.settings.voiceOut ? 'tx_accent' : 'tx_sub'
  }), /*#__PURE__*/React.createElement("span", {
    className: "flex-1 text-left"
  }, "말로 대화할 때 소리로 답하기"), /*#__PURE__*/React.createElement(Switch, {
    on: data.settings.voiceOut
  })), /*#__PURE__*/React.createElement("button", {
    onClick: () => onSetting({
      newsReport: !data.settings.newsReport
    }),
    "aria-pressed": data.settings.newsReport,
    className: "flex items-center gap-3 text-[15px] tx_ink py-2"
  }, /*#__PURE__*/React.createElement(Newspaper, {
    size: 20,
    className: data.settings.newsReport ? 'tx_accent' : 'tx_sub'
  }), /*#__PURE__*/React.createElement("span", {
    className: "flex-1 text-left"
  }, "주요 뉴스 보고 (홈·잠금화면)"), /*#__PURE__*/React.createElement(Switch, {
    on: data.settings.newsReport
  })), /*#__PURE__*/React.createElement("form", {
    className: "flex gap-2 pb-1",
    onSubmit: e => {
      e.preventDefault();
      onSetting({
        newsTopic: topic.trim()
      });
    }
  }, /*#__PURE__*/React.createElement("input", {
    className: "field_input flex-1 min-w-0 px-4 py-2.5 text-[14px]",
    maxLength: 20,
    "aria-label": "관심 뉴스 주제",
    placeholder: "관심 주제 (비우면 주요 뉴스)",
    value: topic,
    onChange: e => setTopic(e.target.value)
  }), /*#__PURE__*/React.createElement("button", {
    type: "submit",
    disabled: topic.trim() === (data.settings.newsTopic || ''),
    className: "main_btn px-4 text-[14px] shrink-0"
  }, "저장")), /*#__PURE__*/React.createElement("p", {
    className: "text-[12px] tx_sub leading-snug"
  }, "목소리는 폰의 음성 합성(TTS) 설정을 따라요. 목소리를 바꾸려면 폰 설정 → 일반 → 글자 읽어주기에서 바꿔 주세요.")), studySettings(data, onSetting, Switch, onEngReset), /*#__PURE__*/React.createElement("div", {
    className: "soft_card p-3 flex flex-col gap-2"
  }, /*#__PURE__*/React.createElement("p", {
    className: "text-[15px] tx_ink flex items-center gap-2"
  }, /*#__PURE__*/React.createElement(Brain, {
    size: 20,
    className: "tx_accent"
  }), "비서가 기억하는 것 (", (data.memo || []).length, ")"), (data.memo || []).length === 0 ? /*#__PURE__*/React.createElement("p", {
    className: "text-[12.5px] tx_sub leading-snug"
  }, "대화하다가 \"이거 기억해 둬\"라고 하거나, 비서가 알아 두면 좋겠다고 판단한 내용이 여기에 쌓여요.") : (data.memo || []).map((m, i) => /*#__PURE__*/React.createElement("p", {
    key: i,
    className: "flex items-start gap-2 text-[13.5px] tx_ink leading-snug"
  }, /*#__PURE__*/React.createElement("span", {
    className: "flex-1"
  }, "· ", m), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => onMemo(i),
    "aria-label": "이 기억 지우기",
    className: "tx_sub shrink-0 p-0.5"
  }, /*#__PURE__*/React.createElement(X, {
    size: 15
  }))))), NATIVE && /*#__PURE__*/React.createElement("div", {
    className: "soft_card p-3 flex flex-col gap-2"
  }, /*#__PURE__*/React.createElement("p", {
    className: "text-[15px] tx_ink flex items-center gap-2"
  }, /*#__PURE__*/React.createElement(MessageCircle, {
    size: 20,
    className: "tx_accent"
  }), "폰 내장 AI 대화"), /*#__PURE__*/React.createElement("p", {
    className: "text-[13px] tx_ink leading-snug",
    role: "status"
  }, "상태: ", aiText), aiProvider === 'nano' ? /*#__PURE__*/React.createElement("p", {
    className: "text-[12px] tx_sub leading-snug"
  }, "이 폰에 기본으로 들어 있는 AI를 그대로 써요. 따로 받을 파일이 없고, 인터넷 없이 무료로 대화해요.") : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    className: "flex gap-2"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: onPickModel,
    disabled: aiNative === 'loading' || aiNative === 'nano-download' || aiNative.indexOf('copying') === 0,
    className: "flex-1 main_btn py-2.5 text-[14px]"
  }, aiNative === 'ready' ? '다른 모델로 바꾸기' : 'AI 모델 파일 고르기'), (aiNative === 'ready' || aiNative.indexOf('error') === 0) && /*#__PURE__*/React.createElement("button", {
    onClick: onRemoveModel,
    className: "sub_btn px-4 py-2.5 text-[14px]"
  }, "모델 지우기")), /*#__PURE__*/React.createElement("p", {
    className: "text-[12px] tx_sub leading-snug"
  }, "폰 기본 AI를 쓸 수 있으면 자동으로 그것을 써요. 기본 AI가 없는 폰에서만 ", /*#__PURE__*/React.createElement("b", null, ".litertlm"), " 모델 파일을 직접 넣어 주세요."))), /*#__PURE__*/React.createElement("div", {
    className: "soft_card p-3 flex flex-col gap-2"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: onTestAlarm,
    className: "main_btn py-3 text-[15px] flex items-center justify-center gap-1.5"
  }, /*#__PURE__*/React.createElement(Sparkles, {
    size: 17
  }), "알림 등장 미리 보기"), !NATIVE && /*#__PURE__*/React.createElement("p", {
    className: "text-[12px] tx_sub leading-snug"
  }, "웹 테스트 버전은 화면을 열어 둔 동안에만 알려요. 꺼진 폰 화면을 켜서 등장하는 알림은 설치형 앱에서 됩니다.")), /*#__PURE__*/React.createElement("div", {
    className: "soft_card p-3"
  }, !askReset ? /*#__PURE__*/React.createElement("button", {
    onClick: () => setAskReset(true),
    className: "w-full flex items-center justify-center gap-2 text-[14px] tx_sub py-1.5"
  }, /*#__PURE__*/React.createElement(RotateCcw, {
    size: 16
  }), "전체 초기화") : /*#__PURE__*/React.createElement("div", {
    className: "flex flex-col gap-2.5"
  }, /*#__PURE__*/React.createElement("p", {
    className: "text-[14px] tx_ink leading-snug"
  }, "만든 비서, 넣은 이미지, 모든 일정이 지워져요. 되돌릴 수 없어요."), /*#__PURE__*/React.createElement("div", {
    className: "flex gap-2"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => setAskReset(false),
    className: "flex-1 sub_btn py-2.5 text-[14px]"
  }, "취소"), /*#__PURE__*/React.createElement("button", {
    onClick: onReset,
    className: "flex-1 main_btn py-2.5 text-[14px]"
  }, "초기화")))));
}

/* AI 대화: 비서 성격 그대로 답하고, 말로 일정을 추가·확인·완료할 수 있음 */
function ChatView({
  data,
  char,
  images,
  reaction,
  ai,
  busy,
  draft,
  onSend,
  onClear,
  voice,
  onMic,
  onToggleVoiceOut,
  onStopSpeak,
  onToggleEng
}) {
  const [text, setText] = useState('');
  const endRef = useRef(null);
  useEffect(() => {
    try {
      endRef.current && endRef.current.scrollIntoView({
        block: 'end'
      });
    } catch (e) {/* 무시 */}
  }, [data.chat.length, draft, busy]);
  const send = e => {
    e.preventDefault();
    const t = text.trim();
    if (!t || busy || ai !== 'ready') return;
    setText('');
    onSend(t);
  };
  const hearing = voice && voice.state === 'listening',
    canVoice = voice && voice.ok;
  const engOn = !!(NATIVE && data.settings.engChat),
    topic = engTopicOf(Date.now());
  const tips = engOn ? ['How was your day?', 'Can you check my English?', '오늘 주요 뉴스 찾아줘'] : NATIVE ? ['오늘 브리핑해줘', '내일 날씨 시간별로 알려줘', '오늘 주요 뉴스 찾아줘'] : ['오늘 일정 알려줘', '30분 뒤에 스트레칭 잡아줘', '오늘 좀 지치네'];
  return /*#__PURE__*/React.createElement("div", {
    className: "flex flex-col gap-2.5 h-full min-h-0"
  }, /*#__PURE__*/React.createElement("section", {
    className: 'char_scene shrink-0 h-[176px] flex justify-center ' + (isBust(char) ? 'items-start pt-1.5' : 'items-end'),
    "aria-label": `${char.name}와 대화`
  }, /*#__PURE__*/React.createElement(SceneBackdrop, {
    bg: data.bg,
    images: images,
    tone: sceneTone(char)
  }), /*#__PURE__*/React.createElement(MoodFx, {
    mood: busy ? 'thinking' : reaction ? reaction.mood : null
  }), /*#__PURE__*/React.createElement("span", {
    className: 'girl_holder ' + (busy ? 'girl_anim_breathe' : animOf(reaction)),
    style: {
      marginBottom: isBust(char) ? 0 : -34,
      marginTop: dropOf(char) * 0.6
    }
  }, /*#__PURE__*/React.createElement(CharFigure, {
    char: char,
    images: images,
    slot: busy ? 'idle' : slotOfMood(reaction),
    size: 150 * (isBust(char) ? zoomOf(char) * 1.15 : 1),
    free: isBust(char)
  })), NATIVE && /*#__PURE__*/React.createElement("button", {
    onClick: onToggleEng,
    "aria-pressed": engOn,
    className: 'scene_hint absolute left-3 top-3 px-2.5 py-1 text-[12px] ' + (engOn ? 'eng_chat_on' : '')
  }, engOn ? '영어 회화 켜짐' : '영어 회화 꺼짐'), data.chat.length > 0 && /*#__PURE__*/React.createElement("button", {
    onClick: onClear,
    className: "scene_hint absolute right-3 top-3 px-2.5 py-1 text-[12px]"
  }, "대화 지우기"), canVoice && /*#__PURE__*/React.createElement("button", {
    onClick: voice.state === 'speaking' ? onStopSpeak : onToggleVoiceOut,
    "aria-pressed": data.settings.voiceOut,
    className: "scene_hint absolute left-3 top-3 px-2.5 py-1 text-[12px] flex items-center gap-1"
  }, voice.state === 'speaking' ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(Square, {
    size: 12
  }), "말 멈추기") : data.settings.voiceOut ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(Volume2, {
    size: 13
  }), "소리로 답함") : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(VolumeX, {
    size: 13
  }), "글로만 답함"))), /*#__PURE__*/React.createElement("div", {
    className: "flex-1 min-h-0 overflow-y-auto thin_scroll flex flex-col gap-2 px-0.5",
    role: "log",
    "aria-live": "polite"
  }, ai === 'none' && /*#__PURE__*/React.createElement("p", {
    className: "soft_card p-3 text-[13.5px] tx_sub leading-snug"
  }, NATIVE ? '폰의 AI가 아직 준비되지 않았어요. 설정 탭의 폰 내장 AI 대화에서 상태를 확인해 주세요.' : '이 화면에서는 AI 대화를 쓸 수 없어요. Claude에 로그인한 상태로 이 페이지를 열고, 처음 한 번 사용 동의를 하면 대화할 수 있어요.'), ai === 'loading' && /*#__PURE__*/React.createElement("p", {
    className: "text-[13px] tx_sub text-center py-2"
  }, "대화 준비 중…"), data.chat.length === 0 && ai === 'ready' && /*#__PURE__*/React.createElement("div", {
    className: "flex flex-col items-start gap-1.5"
  }, /*#__PURE__*/React.createElement("p", {
    className: "chat_bubble chat_bubble_ai px-3.5 py-2.5 text-[14.5px] leading-snug"
  }, engOn ? `Hi, ${data.callName}! Let's chat in English. ${topic[0]}` : fillLine(linesOf(char).greet[1], data.callName)), engOn && /*#__PURE__*/React.createElement("p", {
    className: "text-[12px] tx_sub leading-snug"
  }, "영어로 편하게 써 보세요. 틀린 곳은 한국어로 고쳐 드려요. 한국어로 써도 영어 표현을 알려 줘요."), engOn && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "tutor_hint",
    onClick: () => setText(topic[1] + ' ')
  }, /*#__PURE__*/React.createElement("b", {
    className: "tx_ink"
  }, topic[1], " ..."), /*#__PURE__*/React.createElement("span", {
    className: "tutor_why tx_sub"
  }, "이렇게 시작해 보세요 (누르면 입력창에 들어가요)")), /*#__PURE__*/React.createElement("div", {
    className: "flex flex-wrap gap-1.5"
  }, tips.map(t => /*#__PURE__*/React.createElement("button", {
    key: t,
    onClick: () => onSend(t),
    disabled: busy,
    className: "sub_btn px-3 py-1.5 text-[13px] rounded-full"
  }, t)))), data.chat.map((m, i) => /*#__PURE__*/React.createElement(React.Fragment, {
    key: i
  }, /*#__PURE__*/React.createElement("p", {
    className: 'chat_bubble px-3.5 py-2.5 text-[14.5px] leading-snug whitespace-pre-wrap ' + (m.role === 'user' ? 'chat_bubble_me self-end' : 'chat_bubble_ai self-start')
  }, m.content, m.en && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "chat_speak",
    onClick: () => speakEn(m.content),
    "aria-label": "영어로 듣기"
  }, /*#__PURE__*/React.createElement(Volume2, {
    size: 15
  }))), m.tutor && /*#__PURE__*/React.createElement(TutorCard, {
    tutor: m.tutor,
    onUse: t => {
      setText(t);
      try {
        document.getElementById('chat_input').focus();
      } catch (e) {/* 무시 */}
    }
  }), m.card && /*#__PURE__*/React.createElement(ChatCard, {
    card: m.card
  }))), busy && /*#__PURE__*/React.createElement("p", {
    className: "chat_bubble chat_bubble_ai self-start px-3.5 py-2.5 text-[14.5px] leading-snug whitespace-pre-wrap"
  }, draft || /*#__PURE__*/React.createElement("span", {
    className: "typing_dots",
    "aria-label": "답을 쓰는 중"
  }, /*#__PURE__*/React.createElement("i", null), /*#__PURE__*/React.createElement("i", null), /*#__PURE__*/React.createElement("i", null))), hearing && /*#__PURE__*/React.createElement("p", {
    className: "chat_bubble chat_bubble_me self-end px-3.5 py-2.5 text-[14.5px] leading-snug",
    style: {
      opacity: .75
    }
  }, voice.partial || '듣고 있어요… 말씀하세요'), voice && voice.note && !hearing && /*#__PURE__*/React.createElement("p", {
    className: "text-[12.5px] tx_sub text-center"
  }, voice.note), /*#__PURE__*/React.createElement("span", {
    ref: endRef
  })), /*#__PURE__*/React.createElement("form", {
    onSubmit: send,
    className: "flex gap-2 shrink-0"
  }, canVoice && /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onMic,
    disabled: ai !== 'ready' || busy,
    "aria-label": hearing ? '듣기 멈추기' : '말로 하기',
    "aria-pressed": hearing,
    className: 'mic_btn w-12 flex items-center justify-center shrink-0 ' + (hearing ? 'mic_btn_on' : '')
  }, hearing ? /*#__PURE__*/React.createElement(MicOff, {
    size: 20
  }) : /*#__PURE__*/React.createElement(Mic, {
    size: 20
  })), /*#__PURE__*/React.createElement("input", {
    id: "chat_input",
    className: "field_input flex-1 min-w-0 px-4 py-3 text-[15px]",
    placeholder: ai === 'ready' ? engOn ? '영어로 말 걸어 보세요 (한국어도 돼요)' : `${char.name}에게 말 걸기` : 'AI 대화를 쓸 수 없어요',
    maxLength: 300,
    value: text,
    onChange: e => setText(e.target.value),
    disabled: ai !== 'ready',
    "aria-label": "메시지",
    autoComplete: "off"
  }), /*#__PURE__*/React.createElement("button", {
    type: "submit",
    disabled: !text.trim() || busy || ai !== 'ready',
    "aria-label": "보내기",
    className: "main_btn w-12 flex items-center justify-center shrink-0"
  }, /*#__PURE__*/React.createElement(Send, {
    size: 19
  }))));
}

/* =========================== 앱 본체 =========================== */
function App() {
  const [data, setData] = useState(loadData);
  const dataRef = useRef(data);
  const [images, setImages] = useState(loadImages);
  const [now, setNow] = useState(Date.now());
  const [view, setView] = useState('home');
  const [speech, setSpeech] = useState({
    text: '',
    kind: 'idle',
    until: 0
  });
  const speechRef = useRef(speech);
  const [reaction, setReaction] = useState(null);
  const reactionTimer = useRef(null);
  const [alarm, setAlarm] = useState(null);
  const alarmRef = useRef(null);
  const alarmQueue = useRef([]);
  const [toast, setToast] = useState(null);
  const [editing, setEditing] = useState(null);
  const [perm, setPerm] = useState(notifPermission);
  const [ai, setAi] = useState('loading'); // loading | ready | none
  const sampleRef = useRef(null);
  const [chatBusy, setChatBusy] = useState(false);
  const [draft, setDraft] = useState('');
  const [weather, setWeather] = useState(null); // 홈 화면 날씨 (받아 오지 못하면 null → 카드 숨김)
  const refreshWeather = async () => {
    const w = await fetchWeather(dataRef.current.region);
    if (w) setWeather(w);
  };
  useEffect(() => {
    refreshWeather();
    const id = setInterval(refreshWeather, 30 * MIN);
    return () => clearInterval(id);
  }, [data.region.name]);
  /* 지역 이름으로 날씨 지역 바꾸기. 못 찾으면 false */
  const setRegion = async pick => {
    const r = pick && typeof pick === 'object' ? {
      name: pick.name,
      lat: pick.lat,
      lon: pick.lon
    } : await geocode(pick);
    if (!r) return false;
    update(p => ({
      ...p,
      region: r
    }));
    return true;
  };
  const [aiNative, setAiNative] = useState('none'); // 설치형 앱의 폰 내장 AI 상태: none | copying:NN | loading | ready | error:…
  const aiReq = useRef({
    id: null,
    resolve: null
  });
  const pendingCard = useRef(null);
  const sendChatRef = useRef(null),
    listenAgainRef = useRef(() => {}),
    viewRef = useRef('home'),
    voiceTurn = useRef(false);
  const [voice, setVoice] = useState({
    ok: false,
    state: 'idle',
    partial: '',
    note: ''
  }); // 음성 대화 상태: idle | listening | speaking
  const [news, setNews] = useState(null); // 홈·잠금화면의 주요 뉴스
  const newsSeen = useRef((() => {
    try {
      return localStorage.getItem('my_biseo_news_seen') || '';
    } catch (e) {
      return '';
    }
  })());
  const briefNow = useRef(false),
    touchRun = useRef({
      poke: 0,
      pat: 0,
      at: 0
    });
  const refreshNews = async () => {
    const st = dataRef.current.settings;
    if (!st.newsReport) {
      setNews(null);
      return;
    }
    newsTry.current = Date.now();
    const items = await fetchHeadlines(st.newsTopic || '');
    if (items.length) {
      newsRef.current = {
        items,
        topic: st.newsTopic || '',
        at: Date.now()
      };
      setNews(newsRef.current);
    }
  };
  const newsRef = useRef(null),
    newsTry = useRef(0);
  /* 받은 지 오래됐으면 다시 받는다 (연속 요청은 2분 간격으로 제한) */
  const newsIfOld = maxAge => {
    const nw = newsRef.current,
      t = Date.now();
    if (!dataRef.current.settings.newsReport || t - newsTry.current < 2 * MIN) return;
    if (!nw || t - nw.at > maxAge) refreshNews();
  };
  useEffect(() => {
    newsRef.current = null;
    setNews(null);
    refreshNews();
    const onShow = () => {
      if (!document.hidden) newsIfOld(5 * MIN);
    };
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, [data.settings.newsReport, data.settings.newsTopic]);
  const [lock, setLock] = useState({
    enabled: false,
    overlay: false,
    locked: false
  }); // 설치형 앱의 잠금화면 비서 상태
  const readLock = () => {
    try {
      const v = JSON.parse(NATIVE.lockStatus() || '{}');
      setLock(p => p.enabled === !!v.enabled && p.overlay === !!v.overlay && p.locked === !!v.locked ? p : {
        enabled: !!v.enabled,
        overlay: !!v.overlay,
        locked: !!v.locked
      });
    } catch (e) {/* 무시 */}
  };
  const soundRef = useRef(data.settings.sound);
  soundRef.current = data.settings.sound;
  const popRef = useRef(null),
    popSet = useRef(null),
    popLast = useRef(Date.now() - 20 * 60000); // 앱을 켜고 10분쯤 뒤부터 깜짝 퀴즈 가능
  const [steps, setSteps] = useState(() => readStepStatus()); // 걸음 센서 상태와 오늘 걸음
  const stepsRef = useRef(steps);
  const readSteps = () => {
    const v = readStepStatus();
    if (!v) return;
    const p = stepsRef.current;
    if (p && p.steps === v.steps && p.perm === v.perm && p.sensor === v.sensor && p.day === v.day && p.nudgeAt === v.nudgeAt) return;
    stepsRef.current = v;
    setSteps(v);
  };
  const stepShown = !!(STEP_OK && data.settings.steps && steps && steps.sensor && steps.perm);
  const toggleSteps = () => {
    const on = !dataRef.current.settings.steps;
    update(p => ({
      ...p,
      settings: {
        ...p.settings,
        steps: on
      }
    }));
    if (on) {
      try {
        NATIVE.stepRequest();
      } catch (e) {/* 무시 */}
    }
    setTimeout(readSteps, 400);
  };
  /* 걸음 설정과 걷기 알림 문구(비서 이름·호칭·말투)를 폰에 넘겨, 앱이 닫혀 있어도 알림이 오게 한다 */
  useEffect(() => {
    try {
      if (NATIVE && NATIVE.alarmConfig) NATIVE.alarmConfig(data.settings.alarmScreen !== false, data.settings.alarmVibrate !== false, data.settings.alarmSound !== false);
    } catch (e) {/* 무시 */}
  }, [data.settings.alarmScreen, data.settings.alarmVibrate, data.settings.alarmSound]);
  const stepChar = data.chars.find(c => c.id === data.activeId) || null;
  useEffect(() => {
    if (!STEP_OK) return;
    const st = data.settings;
    try {
      NATIVE.stepConfig(JSON.stringify({
        on: !!st.steps,
        goal: stepGoalOf(st),
        remind: !!st.walkRemind,
        every: st.walkEvery || 60,
        title: stepChar ? `${stepChar.name}의 걷기 알림` : '',
        body: stepChar ? stepLine('nudge', stepChar, data.callName, '{n}') : ''
      }));
    } catch (e) {/* 무시 */}
    readSteps();
  }, [data.settings.steps, data.settings.stepGoal, data.settings.walkRemind, data.settings.walkEvery, data.callName, stepChar && stepChar.name, stepChar && speechOf(stepChar)]);
  useEffect(() => {
    const mode = data.settings.theme || 'light';
    const run = () => applyTheme(mode);
    run();
    if (mode !== 'auto') return undefined;
    window.__biseoTheme = run;
    document.addEventListener('visibilitychange', run);
    let mq = null;
    try {
      mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', run);
    } catch (e) {
      mq = null;
    }
    return () => {
      window.__biseoTheme = null;
      document.removeEventListener('visibilitychange', run);
      if (mq) mq.removeEventListener('change', run);
    };
  }, [data.settings.theme]);
  const {
    unlock,
    beep
  } = useBeeper(soundRef);
  useEffect(() => {
    if (NATIVE) {
      unlock();
      syncNativeAlarms(dataRef.current);
    }
  }, []); // 앱에서는 터치 없이도 알림음이 나도록 미리 준비

  /* 상태 갱신 + localStorage 자동 저장 */
  const update = useCallback(fn => {
    const prev = dataRef.current,
      next = fn(prev);
    if (next === prev) return prev;
    dataRef.current = next;
    setData(next);
    saveData(next);
    return next;
  }, []);
  const say = useCallback((text, ms = 5000, kind = 'talk') => {
    const s = {
      text,
      kind,
      until: Date.now() + ms
    };
    speechRef.current = s;
    setSpeech(s);
  }, []);
  /* 걸음 반응: 목표의 절반·달성 때 칭찬, 폰이 걷기 알림을 보낼 때가 됐다고 하면 화면에서 재촉 (목표를 채운 날은 재촉 없음) */
  const stepReact = t => {
    const d = dataRef.current,
      v = stepsRef.current,
      c = activeOf(d);
    if (!STEP_OK || !d.settings.steps || !v || !v.perm || !v.sensor || !c || alarmRef.current) return;
    let seen = {};
    try {
      seen = JSON.parse(localStorage.getItem(STEP_SEEN_KEY) || '{}') || {};
    } catch (e) {
      seen = {};
    }
    if (seen.day !== v.day) seen = {
      day: v.day,
      level: 0,
      nudge: seen.nudge || 0
    };
    const goal = stepGoalOf(d.settings),
      level = v.steps >= goal ? 2 : v.steps >= goal / 2 ? 1 : 0;
    let changed = false;
    if (level > (seen.level || 0)) {
      seen.level = level;
      changed = true;
      say(stepLine(level === 2 ? 'goal' : 'half', c, d.callName), 12000, 'idle');
      react({
        kind: 'idle',
        mood: level === 2 ? 'excited' : 'proud',
        pose: 'idle'
      }, 6000);
    } else if (v.nudgeAt && v.nudgeAt > (seen.nudge || 0)) {
      seen.nudge = v.nudgeAt;
      changed = true;
      if (d.settings.walkRemind && level < 2 && t - v.nudgeAt < 30 * MIN) {
        say(stepLine('nudge', c, d.callName, fmtNum(goal - v.steps)), 14000, 'idle');
        react({
          kind: 'idle',
          mood: 'cheer',
          pose: 'idle'
        }, 6000);
      }
    }
    if (changed) {
      try {
        localStorage.setItem(STEP_SEEN_KEY, JSON.stringify(seen));
      } catch (e) {/* 무시 */}
    }
  };
  const react = useCallback((r, ms = 2200) => {
    clearTimeout(reactionTimer.current);
    setReaction(r);
    reactionTimer.current = setTimeout(() => setReaction(null), ms);
  }, []);
  const activeOf = d => d.chars.find(c => c.id === d.activeId) || null;
  const line = (kind, task, m) => {
    const d = dataRef.current,
      c = activeOf(d);
    return c ? fillLine(pick(linesOf(c)[kind]), d.callName, task, m) : '';
  };

  /* 등장 알림 열기 (이미 떠 있으면 대기열에 넣었다가 차례로 보여 줌) */
  const openAlarm = useCallback((kind, task, m) => {
    const d = dataRef.current,
      c = activeOf(d);
    if (!c) return;
    const a = {
      id: Date.now() + Math.random(),
      kind,
      task,
      m,
      text: line(kind, task, m)
    };
    if (d.settings.notif) pushNotification(`${c.name}의 알림`, a.text);
    if (alarmRef.current) {
      alarmQueue.current.push(a);
      return;
    }
    alarmRef.current = a;
    setAlarm(a);
    if (d.settings.sound && d.settings.voiceOut) setTimeout(() => speakOut(a.text, c.personality), 900);
  }, []);
  const completeTask = id => {
    const task = dataRef.current.tasks.find(t => t.id === id);
    if (!task || task.done) return;
    update(p => ({
      ...p,
      tasks: p.tasks.map(t => t.id === id ? {
        ...t,
        done: true,
        snoozeUntil: null
      } : t)
    }));
    say(line('praise', task), 7000);
    react({
      kind: 'joy',
      mood: 'happy',
      pose: 'cheer'
    }, 3200);
    beep('joy');
    setView('home');
  };
  const closeAlarm = action => {
    const a = alarmRef.current;
    if (!a) return;
    if (action === 'done' && a.task.id) completeTask(a.task.id);
    if (action === 'snooze' && a.task.id) {
      update(p => ({
        ...p,
        tasks: p.tasks.map(t => t.id === a.task.id ? {
          ...t,
          snoozeUntil: Date.now() + SNOOZE_MS
        } : t)
      }));
      say('5분 뒤에 다시 알려 드릴게요.', 5000);
    }
    if (action === 'ok') say(a.text, 8000, 'alert');
    const next = alarmQueue.current.shift() || null;
    alarmRef.current = next;
    setAlarm(next);
  };
  /* 등장 알림이 떠 있는 동안 알림음을 반복 (최대 10회) */
  useEffect(() => {
    if (!alarm) return;
    const st = dataRef.current.settings;
    if (!NATIVE && st.alarmVibrate !== false) {
      try {
        if (navigator.vibrate) navigator.vibrate([400, 200, 400]);
      } catch (e) {/* 무시 */}
    }
    if (st.alarmSound === false) return;
    let n = 0;
    beep('alarm');
    const id = setInterval(() => {
      if (++n >= 10) clearInterval(id);else beep('alarm');
    }, 2600);
    return () => clearInterval(id);
  }, [alarm && alarm.id]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 12000);
    return () => clearTimeout(id);
  }, [toast]);

  /* 가만히 있을 때: 시간대와 일정 상태를 보고 대사·표정·몸짓을 알아서 고름 */
  const idleAct = t => {
    const d = dataRef.current,
      hr = new Date(t).getHours(),
      today = dateKey(new Date(t));
    const open = d.tasks.filter(x => !x.done),
      late = open.filter(x => x.missed);
    const next = open.filter(x => dueTs(x) > t).sort((a, b) => dueTs(a) - dueTs(b))[0];
    const todays = d.tasks.filter(x => x.date === today);
    const roll = Math.random(),
      cand = [];
    /* 새 주요 뉴스가 있거나 잠금화면이 막 켜졌으면 먼저 보고한다 */
    const nw = newsRef.current,
      head = nw && d.settings.newsReport ? nw.items[0] : null,
      cc = activeOf(d);
    if (head && cc && (head.title !== newsSeen.current || briefNow.current)) {
      const fresh = head.title !== newsSeen.current;
      briefNow.current = false;
      newsSeen.current = head.title;
      try {
        localStorage.setItem('my_biseo_news_seen', head.title);
      } catch (e) {/* 무시 */}
      const casual = speechOf(cc) === 'casual';
      say((fresh ? casual ? `${d.callName}, 새 뉴스야. ` : `${d.callName}, 새 소식 보고드려요. ` : casual ? '지금 주요 뉴스는 이거야. ' : '지금 주요 뉴스예요. ') + `「${head.title}」`, 16000, 'idle');
      react({
        kind: 'idle',
        mood: fresh ? 'surprised' : 'normal',
        pose: 'idle'
      }, 5000);
      return;
    }
    briefNow.current = false;
    if (next && dueTs(next) - t <= 30 * MIN) cand.push(['near', 'surprised', 'idle', next, Math.max(1, Math.ceil((dueTs(next) - t) / MIN))]);
    if (late.length) cand.push(['missed', Math.random() < 0.5 ? 'worried' : 'sad', 'idle', late[0]]);
    if (todays.length && todays.every(x => x.done)) cand.push(['clear', Math.random() < 0.5 ? 'proud' : 'excited', 'idle']);
    if (hr >= 5 && hr < 10) cand.push(['morning', 'happy', 'wave']);
    if (hr >= 12 && hr < 13) cand.push(['lunch', 'happy', 'idle']);
    if (hr >= 23 || hr < 5) cand.push(['night', 'sleepy', 'idle']);
    const idleMoods = hr >= 23 || hr < 6 ? ['sleepy', 'normal', 'thinking'] : ['normal', 'happy', 'playful', 'thinking', 'proud', 'cheer', 'normal'];
    const eg = d.settings.eng && d.eng && d.eng.day === today && d.eng.words.length ? d.eng : null;
    if (eg && cc) {
      const casualE = speechOf(cc) === 'casual',
        tested = eg.test && eg.test.done;
      if (!tested && hr >= (d.settings.engHour || 20) && roll < 0.5) {
        say(casualE ? `${d.callName}, 오늘 영어 테스트 아직 안 봤어. 지금 5분만 하자!` : `${d.callName}, 오늘 영어 테스트가 남았어요. 지금 5분만 해 볼까요?`, 10000, 'idle');
        react({
          kind: 'idle',
          mood: 'cheer',
          pose: 'idle'
        }, 5000);
        return;
      }
      if (d.settings.engPop !== false && !popRef.current && t - popLast.current > 30 * MIN && !document.hidden && popSet.current) {
        popLast.current = t;
        const missW = eg.words.filter(i => eg.miss.w[i] > 0),
          missP = eg.pats.filter(i => eg.miss.p[i] > 0);
        const useP = Math.random() < 0.4 && eg.pats.length > 0,
          pool = useP ? missP.length && Math.random() < 0.6 ? missP : eg.pats : missW.length && Math.random() < 0.6 ? missW : eg.words;
        const id = pool[Math.floor(Math.random() * pool.length)];
        const q = engQuiz(eg, useP ? {
          w: [],
          p: [id]
        } : {
          w: [id],
          p: []
        })[0];
        popSet.current({
          q,
          picked: null,
          at: t
        });
        say(casualE ? `${d.callName}, 깜짝 퀴즈! 아래 문제 맞혀 봐.` : `${d.callName}, 깜짝 퀴즈예요! 아래 문제를 맞혀 보세요.`, 12000, 'idle');
        react({
          kind: 'idle',
          mood: 'playful',
          pose: 'idle'
        }, 5000);
        return;
      }
      if (roll < 0.3) {
        const w = ENG_WORDS[eg.words[Math.floor(Math.random() * eg.words.length)]];
        say(casualE ? `${w.pic} ${w.en}, 기억나? 뜻은 '${w.ko}'. ${w.scene.replace(/요$/, '')}.` : `${w.pic} ${w.en}, 기억나세요? 뜻은 '${w.ko}'. ${w.scene}.`, 11000, 'idle');
        return;
      }
    }
    const nts = d.notes || [];
    if (nts.length && cc && roll > 0.75) {
      const nt = nts[Math.floor(Math.random() * nts.length)];
      say((speechOf(cc) === 'casual' ? '메모해 둔 거 잊지 마. ' : '메모해 두신 것 잊지 마세요. ') + `「${nt.text}」`, 10000, 'idle');
      return;
    }
    const c = cand.length && roll < 0.7 ? cand[Math.floor(Math.random() * cand.length)] : ['greet', idleMoods[Math.floor(Math.random() * idleMoods.length)], 'idle'];
    say(line(c[0], c[3], c[4]), 10000, 'idle');
    if (c[1] !== 'normal') react({
      kind: 'idle',
      mood: c[1],
      pose: c[2]
    }, 6000);
  };

  /* 1초 주기 루프: 시계, 일정 감시, 혼잣말 */
  useEffect(() => {
    const tick = () => {
      const t = Date.now();
      setNow(t);
      if (NATIVE && NATIVE.lockStatus) readLock();
      if (Math.floor(t / 1000) % 30 === 0) newsIfOld(30 * MIN);
      if (STEP_OK && Math.floor(t / 1000) % 3 === 0) {
        readSteps();
        stepReact(t);
      }
      const d = dataRef.current;
      if (!activeOf(d)) return;
      const alerts = [];
      update(prev => {
        let touched = false;
        const tasks = prev.tasks.map(task => {
          if (task.done) return task;
          const due = dueTs(task),
            diff = due - t;
          if (task.snoozeUntil) {
            if (t < task.snoozeUntil) return task;
            touched = true;
            alerts.push(['now', task]);
            return {
              ...task,
              snoozeUntil: null,
              lastRing: t
            };
          }
          if (!task.missed && t - Math.max(due, task.lastRing || 0) >= MISS_MS) {
            touched = true;
            alerts.push(['missed', task]);
            return {
              ...task,
              missed: true,
              n5: true,
              n0: true
            };
          }
          if (diff <= 0 && !task.n0) {
            touched = true;
            alerts.push(['now', task]);
            return {
              ...task,
              n0: true,
              n5: true,
              lastRing: t
            };
          }
          if (diff > 0 && diff <= SOON_MS && !task.n5) {
            touched = true;
            alerts.push(['soon', task, Math.max(1, Math.ceil(diff / MIN))]);
            return {
              ...task,
              n5: true
            };
          }
          return task;
        });
        return touched ? {
          ...prev,
          tasks
        } : prev;
      });
      alerts.forEach(([kind, task, m]) => {
        if (kind !== 'missed') {
          openAlarm(kind, task, m);
          return;
        }
        const text = line('missed', task);
        say(text, 12000, 'alert');
        react({
          kind: 'sad',
          mood: 'worried',
          pose: 'idle'
        }, 5000);
        beep('sad');
        setToast({
          id: Date.now(),
          text: `놓침 · ${task.time} ${task.title}`
        });
        if (dataRef.current.settings.notif) pushNotification(`${activeOf(dataRef.current).name}의 알림`, text);
      });
      if (Date.now() > speechRef.current.until && !alarmRef.current) idleAct(t);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  /* ---------- 터치 반응 ---------- */
  const char = activeOf(data);
  const touchStep = key => {
    const r = touchRun.current,
      t = Date.now();
    if (t - r.at > 5000) {
      r.poke = 0;
      r.pat = 0;
    }
    r.at = t;
    return r[key]++;
  };
  const POKE_MORE = {
    polite: ['자꾸 그러시면 곤란해요!', '간지러워요, 그만요!', '저 지금 일하는 중이거든요?', '한 번만 더 누르시면 삐질 거예요.'],
    casual: ['아, 자꾸 왜 그래!', '간지럽다니까!', '나 지금 일하는 중이거든?', '한 번만 더 누르면 진짜 삐진다.']
  };
  const PAT_MORE = {
    polite: ['계속 쓰다듬으시면 졸려요…', '기분 좋아요. 조금만 더요.', '이러다 일 못 하겠어요.'],
    casual: ['계속 그러면 졸려…', '기분 좋다. 조금만 더.', '이러다 일 못 하겠어.']
  };
  const onPoke = () => {
    const n = touchStep('poke'),
      seq = POKE_MOODS[char.personality] || POKE_MOODS.sweet,
      mood = seq[Math.min(n, seq.length - 1)];
    react({
      kind: 'poke',
      mood,
      pose: 'idle'
    }, 1900);
    say(n >= 2 ? pick(POKE_MORE[speechOf(char) === 'casual' ? 'casual' : 'polite']) : line('poke'), 4000);
    beep('poke');
  };
  const onPat = () => {
    const n = touchStep('pat'),
      seq = PAT_MOODS[char.personality] || PAT_MOODS.sweet,
      mood = seq[n % seq.length];
    react({
      kind: 'pat',
      mood,
      pose: mood === 'shy' ? 'shy' : 'idle'
    }, 2800);
    say(n >= 2 ? pick(PAT_MORE[speechOf(char) === 'casual' ? 'casual' : 'polite']) : line('pat'), 4500);
    beep('pat');
  };

  /* ---------- 일정 관리 ---------- */
  const addTask = ({
    title,
    time,
    priority,
    tomorrow,
    date: picked
  }) => {
    const n = new Date();
    let date = picked || dateKey(n);
    if (!picked && (tomorrow || new Date(`${date}T${time}:00`).getTime() <= n.getTime())) {
      const tm = new Date(n);
      tm.setDate(tm.getDate() + 1);
      date = dateKey(tm);
    }
    const task = {
      id: 't' + Date.now() + Math.floor(Math.random() * 1000),
      title,
      time,
      priority,
      date,
      done: false,
      missed: false,
      n5: false,
      n0: false
    };
    update(p => ({
      ...p,
      tasks: [...p.tasks, task]
    }));
    beep('tap');
    return task;
  };
  const toggleTask = id => {
    const task = dataRef.current.tasks.find(t => t.id === id);
    if (!task) return;
    if (task.done) update(p => ({
      ...p,
      tasks: p.tasks.map(t => t.id === id ? {
        ...t,
        done: false
      } : t)
    }));else completeTask(id);
  };
  const deleteTask = id => update(p => ({
    ...p,
    tasks: p.tasks.filter(t => t.id !== id)
  }));

  /* ---------- 캐릭터 ---------- */
  const greet = () => setTimeout(() => {
    say(line('greet'), 7000);
    react({
      kind: 'joy',
      mood: 'happy',
      pose: 'wave'
    }, 2600);
    beep('joy');
  }, 50);
  const selectChar = id => {
    update(p => ({
      ...p,
      activeId: id
    }));
    setView('home');
    greet();
  };
  const setImage = (charId, slot, url) => {
    if (!storeImage(charId + '_' + slot, url)) return false;
    setImages(m => {
      const n = {
        ...m
      };
      if (url) n[charId + '_' + slot] = url;else delete n[charId + '_' + slot];
      return n;
    });
    return true;
  };
  /* 배경: 넣은 이미지를 목록에 추가하고 바로 적용 / 삭제 */
  const addBg = url => {
    const id = 'b' + Date.now() + Math.floor(Math.random() * 1000);
    if (!setImage('bg', id, url)) return false;
    update(p => ({
      ...p,
      bgs: [...p.bgs, {
        id
      }],
      bg: id
    }));
    return true;
  };
  const deleteBg = id => {
    setImage('bg', id, null);
    update(p => ({
      ...p,
      bgs: p.bgs.filter(b => b.id !== id),
      bg: p.bg === id ? null : p.bg
    }));
  };
  const dropImages = charId => IMAGE_SLOTS.forEach(s => setImage(charId, s.id, null));
  const newChar = () => setEditing({
    isNew: true,
    char: {
      id: 'c' + Date.now(),
      name: '',
      kind: 'image',
      personality: 'sweet'
    }
  });
  const saveChar = c => {
    const first = !activeOf(dataRef.current);
    update(p => ({
      ...p,
      chars: p.chars.some(x => x.id === c.id) ? p.chars.map(x => x.id === c.id ? c : x) : [...p.chars, c],
      activeId: p.activeId || c.id
    }));
    setEditing(null);
    if (first) {
      setView('home');
      greet();
    }
  };
  const cancelEdit = () => {
    if (editing && editing.isNew) dropImages(editing.char.id);
    setEditing(null);
  };
  const deleteChar = id => {
    dropImages(id);
    update(p => {
      const chars = p.chars.filter(x => x.id !== id);
      return {
        ...p,
        chars,
        activeId: p.activeId === id ? chars[0] ? chars[0].id : null : p.activeId
      };
    });
    setEditing(null);
  };

  /* ---------- AI 대화 (Claude에게 물어 비서 말투로 답함) ---------- */
  useEffect(() => {
    let alive = true;
    if (NATIVE && NATIVE.aiStatus) {
      // 설치형 앱: 폰 내장 AI
      const apply = st => {
        setAiNative(st);
        setAi(st === 'ready' ? 'ready' : 'none');
      };
      window.__biseoAiStatus = apply;
      window.__biseoAiPart = (id, text) => {
        if (aiReq.current.id === id && !aiReq.current.silent) setDraft(String(text || '').split('\n').map(l => l.replace(/^\s*\[[a-z]*\]?\s*/, '')).filter(l => l && !/^\s*\[/.test(l)).join('\n'));
      };
      window.__biseoAiDone = (id, ok, text) => {
        const r = aiReq.current;
        if (r.id === id && r.resolve) {
          aiReq.current = {
            id: null,
            resolve: null
          };
          r.resolve({
            ok,
            text
          });
        }
      };
      window.__biseoLock = () => {
        setView('home');
        setEditing(null);
        briefNow.current = true;
        speechRef.current = {
          ...speechRef.current,
          until: 0
        };
        const nw = newsRef.current;
        if (!nw || Date.now() - nw.at > 5 * MIN) {
          refreshNews();
          refreshWeather();
        }
      };
      try {
        apply(NATIVE.aiStatus());
      } catch (e) {
        apply('none');
      }
      readLock();
      return () => {
        alive = false;
      };
    }
    try {
      if (window.claude && window.claude.use) window.claude.use('sample').then(fn => {
        if (alive) {
          sampleRef.current = fn;
          setAi(fn ? 'ready' : 'none');
        }
      }, () => alive && setAi('none'));else setAi('none');
    } catch (e) {
      setAi('none');
    }
    return () => {
      alive = false;
    };
  }, []);
  const stripMood = t => {
    const m = /^\s*\[(\w+)\]\s*/.exec(t || '');
    return m ? {
      mood: MOODS.indexOf(m[1]) >= 0 ? m[1] : 'normal',
      text: t.slice(m[0].length)
    } : {
      mood: 'normal',
      text: (t || '').replace(/^\s*\[\w*$/, '')
    };
  };
  /* 답을 줄마다 표정이 붙은 말풍선 조각으로 나눈다: "[happy] 좋아요\n[worried] 근데…" → 두 조각 */
  const splitMoods = t => {
    const segs = [];
    String(t || '').split('\n').forEach(ln => {
      const m = /^\s*\[([a-z]+)\]\s*(.*)$/.exec(ln),
        body = (m ? m[2] : ln).trim();
      if (m && MOODS.indexOf(m[1]) >= 0) {
        if (body) segs.push({
          mood: m[1],
          text: body
        });
        return;
      }
      if (!body) return;
      if (segs.length) segs[segs.length - 1].text += '\n' + body;else segs.push({
        mood: 'normal',
        text: body
      });
    });
    while (segs.length > 4) {
      const last = segs.pop();
      segs[segs.length - 1].text += '\n' + last.text;
    }
    return segs;
  };
  const taskLine = t => `${t.date} ${t.time} ${t.title} (${t.done ? '완료' : t.missed ? '놓침' : '예정'})`;
  const POSE_OF = {
    happy: 'wave',
    excited: 'wave',
    cheer: 'wave'
  };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const sendChat = async (text, viaVoice) => {
    const d = dataRef.current,
      c = activeOf(d),
      sample = sampleRef.current;
    if (!c || chatBusy || !NATIVE && !sample) return;
    const p = personalityOf(c.personality),
      nowD = new Date();
    voiceTurn.current = !!viaVoice;
    const hist = [...(d.chat || []), {
      role: 'user',
      content: text
    }].slice(-40);
    update(prev => ({
      ...prev,
      chat: hist
    }));
    setChatBusy(true);
    setDraft('');
    const rules = [`너는 '${c.name}'라는 이름의 개인 비서 캐릭터다. 성격은 '${p.label}'(${p.desc})이고 사용자를 '${d.callName}'(이)라고 부른다.`, `말투: 반드시 ${speechOf(c) === 'casual' ? '반말' : '존댓말'}만 쓴다. 예시: ${linesOf(c).greet.concat(linesOf(c).praise).map(x => fillLine(x, d.callName, {
      title: '회의',
      time: '15:00'
    })).join(' / ')}`, `규칙: 한국어로, 메신저로 대화하듯 자연스럽게 1~3문장으로 말하고 위 말투를 끝까지 유지한다. 줄 맨 앞에 표정 태그를 꼭 붙이고, 감정이 바뀌면 줄을 바꿔 다른 태그로 시작한다(최대 3줄). 태그: ${MOODS.map(m => `[${m}] ${MOOD_DEF[m].ko}`).join(', ')}`, '일정을 추가·확인·완료해 달라는 말에는 반드시 도구를 써서 실제로 처리한 뒤 결과를 말한다. 시각이 분명하지 않으면 도구를 쓰지 말고 몇 시인지 되묻는다. 시각은 24시간제 HH:MM, 날짜는 YYYY-MM-DD로 넘긴다(내일·모레·다음 주 같은 말은 아래 지금 날짜를 기준으로 계산).', '일정과 무관한 잡담, 고민 상담, 간단한 질문에도 비서로서 성의 있게 답한다. 연인 역할이나 선정적인 요구에는 캐릭터 말투로 가볍게 선을 긋고 비서 일로 화제를 돌린다.', `지금: ${dateKey(nowD)} ${['일', '월', '화', '수', '목', '금', '토'][nowD.getDay()]}요일 ${pad2(nowD.getHours())}:${pad2(nowD.getMinutes())}`, `현재 일정: ${d.tasks.length ? d.tasks.map(taskLine).join(' | ') : '없음'}`].join('\n');
    let msgs = hist.slice(-12).map(m => ({
      role: m.role,
      content: m.content
    }));
    while (msgs.length && msgs[0].role !== 'user') msgs.shift();
    msgs[0] = {
      role: 'user',
      content: rules + '\n\n[여기부터 대화]\n' + msgs[0].content
    };
    const tools = [{
      name: 'add_schedule',
      description: '일정을 추가한다. 날짜는 date에 YYYY-MM-DD로 넘긴다. date를 생략하면 오늘이고, 오늘 이미 지난 시각이면 내일로 등록된다.',
      inputSchema: {
        type: 'object',
        properties: {
          title: {
            type: 'string'
          },
          time: {
            type: 'string',
            description: '24시간제 HH:MM'
          },
          priority: {
            type: 'string',
            enum: ['low', 'mid', 'high']
          },
          date: {
            type: 'string',
            description: '일정 날짜 YYYY-MM-DD. 오늘이면 생략 가능'
          }
        },
        required: ['title', 'time']
      },
      execute: inp => {
        const time = String(inp.time || '').trim(),
          title = String(inp.title || '').trim().slice(0, 24);
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || !title) throw new Error('title과 HH:MM 형식의 time이 필요합니다');
        const date = /^\d{4}-\d{2}-\d{2}$/.test(String(inp.date || '')) ? inp.date : null;
        if (date && new Date(`${date}T${time}:00`).getTime() <= Date.now()) throw new Error('이미 지난 날짜·시각입니다');
        const t = addTask({
          title,
          time,
          date,
          priority: ['low', 'mid', 'high'].indexOf(inp.priority) >= 0 ? inp.priority : 'mid'
        });
        return {
          ok: true,
          date: t.date,
          time: t.time,
          title: t.title
        };
      }
    }, {
      name: 'list_schedules',
      description: '등록된 일정 목록을 가져온다.',
      inputSchema: {
        type: 'object',
        properties: {}
      },
      execute: () => dataRef.current.tasks.map(taskLine)
    }, {
      name: 'complete_schedule',
      description: '제목이 일치하는 미완료 일정을 완료 처리한다.',
      inputSchema: {
        type: 'object',
        properties: {
          title: {
            type: 'string'
          }
        },
        required: ['title']
      },
      execute: inp => {
        const key = String(inp.title || '').trim();
        const t = dataRef.current.tasks.find(x => !x.done && key && (x.title.indexOf(key) >= 0 || key.indexOf(x.title) >= 0));
        if (!t) throw new Error('해당하는 미완료 일정이 없습니다');
        update(prev => ({
          ...prev,
          tasks: prev.tasks.map(x => x.id === t.id ? {
            ...x,
            done: true,
            snoozeUntil: null
          } : x)
        }));
        return {
          ok: true,
          title: t.title,
          time: t.time
        };
      }
    }];
    /* 대화로 요청한 것을 홈·잠금화면에 반영 */
    const addNote = t => update(prev => (prev.notes || []).some(n => n.text === t) ? prev : {
      ...prev,
      notes: [...(prev.notes || []), {
        id: 'n' + Date.now() + Math.random().toString(36).slice(2, 6),
        text: t,
        at: Date.now()
      }].slice(-5)
    });
    const setTopic = t => update(prev => ({
      ...prev,
      settings: {
        ...prev.settings,
        newsReport: true,
        newsTopic: t
      }
    }));
    const polite = speechOf(c) !== 'casual',
      intent = chatIntent(text);
    const engMode = !!(NATIVE && d.settings.engChat),
      tutor = {
        fix: [],
        say: [],
        hints: [],
        ko: ''
      };
    let answer = '';
    if (intent && intent.kind === 'note') {
      addNote(intent.text);
      answer = polite ? `[happy] 홈·잠금화면에 '${intent.text}' 메모해 뒀어요.` : `[happy] 홈이랑 잠금화면에 '${intent.text}' 적어 뒀어.`;
    } else if (intent && intent.kind === 'noteClear') {
      update(prev => ({
        ...prev,
        notes: []
      }));
      answer = polite ? '[normal] 화면 메모를 모두 지웠어요.' : '[normal] 화면 메모 다 지웠어.';
    } else if (intent && intent.kind === 'noteDel') {
      const hit = (d.notes || []).find(n => n.text.indexOf(intent.text) >= 0 || intent.text.indexOf(n.text) >= 0);
      if (hit) update(prev => ({
        ...prev,
        notes: (prev.notes || []).filter(n => n.id !== hit.id)
      }));
      answer = hit ? polite ? `[normal] '${hit.text}' 메모를 지웠어요.` : `[normal] '${hit.text}' 메모 지웠어.` : polite ? '[confused] 그런 메모는 화면에 없어요.' : '[confused] 그런 메모는 화면에 없어.';
    } else if (intent && intent.kind === 'topic') {
      setTopic(intent.topic);
      answer = intent.topic ? polite ? `[happy] 이제 홈·잠금화면 뉴스는 '${intent.topic}' 최신 소식으로 보여 드릴게요.` : `[happy] 이제 홈이랑 잠금화면 뉴스는 '${intent.topic}' 최신 소식으로 보여 줄게.` : polite ? '[happy] 홈·잠금화면 뉴스를 주요 뉴스로 되돌렸어요.' : '[happy] 홈이랑 잠금화면 뉴스를 주요 뉴스로 되돌렸어.';
    }
    if (answer) {/* 위에서 바로 처리함 */} else if (NATIVE) {
      const cloud = d.settings.aiKey && d.settings.aiModel ? {
        key: d.settings.aiKey,
        model: d.settings.aiModel
      } : null;
      const casual = speechOf(c) === 'casual';
      /* 폰에서는 도구 호출 대신 약속한 형식의 줄([일정추가] 등)로 일을 처리한다 */
      const sys = [`너는 '${c.name}'라는 이름의 개인 비서다. 성격은 '${p.label}'(${p.desc})이고 사용자를 '${d.callName}'(이)라고 부른다. 기계나 AI처럼 말하지 않고, 이 성격을 가진 실제 사람처럼 말한다.`, `말투: 반드시 ${casual ? '반말' : '존댓말'}만 쓴다. 예시: ${linesOf(c).greet.concat(linesOf(c).praise).map(x => fillLine(x, d.callName, {
        title: '회의',
        time: '15:00'
      })).join(' / ')}`, '대화 방식: 메신저로 수다 떨듯 자연스럽고 짧게 말한다. 먼저 상대 말에 감정으로 반응하고(맞장구·놀람·걱정·농담), 필요한 내용을 말하고, 가끔은 되묻거나 한마디 덧붙인다. 앞에서 한 말과 같은 표현을 되풀이하지 않는다. 보통 1~3문장, 설명이 필요할 때만 더 길게. 목록 기호·별표·이모지는 쓰지 않는다(소리 내어 읽어 주기 때문).', `표정: 줄 맨 앞에 표정 태그를 꼭 붙인다. 감정이 바뀌면 줄을 바꿔 다른 태그로 시작한다(최대 3줄). 쓸 수 있는 태그: ${MOODS.map(m => `[${m}] ${MOOD_DEF[m].ko}`).join(', ')}. 내용에 맞게 다양하게 고르고 [normal]만 계속 쓰지 않는다.`, "일정: 추가해 달라고 하면 마지막 줄에 '[일정추가] 제목|HH:MM|YYYY-MM-DD'(오늘이면 today, 내일이면 tomorrow 도 됨), 끝냈다고 하면 '[일정완료] 제목', 지워 달라고 하면 '[일정삭제] 제목' 한 줄을 덧붙인다. '30분 뒤' 같은 말은 아래 지금 시각으로 계산한다. 시각이 분명하지 않으면 그 줄을 쓰지 말고 몇 시인지 되묻는다. 일정 확인은 아래 '현재 일정'을 보고 답한다.", "화면: 홈·잠금화면에 적어 두거나 띄워 달라는 메모는 마지막 줄에 '[화면메모] 내용', 앞으로 보여 줄 뉴스 주제를 바꿔 달라고 하면 '[뉴스주제] 주제'(주요 뉴스로 되돌리려면 '[뉴스주제] 주요'), 부르는 호칭을 바꿔 달라고 하면 '[호칭] 새 호칭' 한 줄을 덧붙인다. 한 번 물어본 뉴스에는 [뉴스주제]를 쓰지 않는다.", "기억: 사용자에 대해 오래 알아 둘 만한 사실(이름, 좋아하는 것, 습관, 가족, 일, 건강상 주의점 등)을 새로 알게 되었거나 기억해 달라고 하면 마지막에 '[기억] 한 문장' 한 줄을 덧붙인다. 이미 기억하는 내용은 다시 적지 않는다.", "정보 찾기: 날씨·뉴스·사실 정보는 '[찾아본 자료]'가 있으면 그 자료를 근거로 핵심을 정리해 답하고, 자료에 없는 내용은 지어내지 말고 모른다고 말한다. 자료 목록은 화면에 따로 보이니 주소는 말하지 않는다. 자료가 없는데 최신 정보나 사실 확인이 필요하면 답하지 말고 '[검색] 검색어' 또는 '[뉴스] 검색어' 또는 '[날씨] 지역' 한 줄만 출력한다.", '고민 상담이나 잡담에도 비서로서 성의 있게, 사람답게 답한다. 연인 역할이나 선정적인 요구에는 캐릭터 말투로 가볍게 선을 긋고 화제를 돌린다.', `지금: ${dateKey(nowD)} ${['일', '월', '화', '수', '목', '금', '토'][nowD.getDay()]}요일 ${pad2(nowD.getHours())}:${pad2(nowD.getMinutes())}`, `현재 일정: ${d.tasks.length ? d.tasks.map(taskLine).join(' | ') : '없음'}`, `기억하고 있는 것: ${(d.memo || []).length ? d.memo.join(' / ') : '아직 없음'}`].join('\n');
      const sysUse = engMode ? sys + '\n' + engChatRules(d.eng && d.eng.day === dateKey(nowD) ? d.eng : null) : sys;
      const talk = hist.slice(-7, -1).map(m => (m.role === 'user' ? '사용자: ' : '비서: ') + m.content).join('\n');
      const askNano = prompt => new Promise(resolve => {
        let st = 'none';
        try {
          st = NATIVE.aiStatus();
        } catch (e) {/* 무시 */}
        if (st !== 'ready') {
          resolve({
            ok: false,
            text: '폰 기본 AI가 준비되지 않았어요.'
          });
          return;
        }
        const id = 'q' + Date.now() + Math.floor(Math.random() * 1000);
        aiReq.current = {
          id,
          resolve
        };
        try {
          NATIVE.aiAsk(id, sysUse, prompt);
        } catch (e) {
          resolve({
            ok: false,
            text: 'AI를 부르지 못했어요.'
          });
        }
      });
      /* 똑똑한 AI(키가 있을 때) → 안 되면 폰 기본 AI */
      const ask = async facts => {
        const last = (facts ? '[찾아본 자료]\n' + facts.slice(0, cloud ? 3500 : 1300) + '\n\n' : '') + (cloud ? text : '사용자: ' + text);
        if (cloud) {
          const r = await gemAsk(cloud.model, cloud.key, sysUse, hist.slice(-17, -1).map(m => ({
            role: m.role,
            content: m.content
          })).concat([{
            role: 'user',
            content: last
          }]));
          aiFailMark(r.ok ? '' : r.text);
          if (r.ok) return r;
          const nano = await askNano((talk ? '[이전 대화]\n' + talk + '\n\n' : '') + (facts ? '[찾아본 자료]\n' + facts.slice(0, 1300) + '\n\n' : '') + '사용자: ' + text);
          return nano.ok ? nano : r;
        }
        return await askNano((talk ? '[이전 대화]\n' + talk + '\n\n' : '') + last);
      };
      let card = null; // 찾아본 자료를 대화창에 그대로 보여 주는 카드
      const dayOff = /글피/.test(text) ? 3 : /모레/.test(text) ? 2 : /내일/.test(text) ? 1 : 0;
      const gather = async (kind, q) => {
        setDraft('찾아보는 중…');
        if (kind === 'weather' || kind === 'brief') {
          let region = d.region;
          if (q && kind === 'weather') {
            const r = await geocode(q);
            if (r) region = r;
          }
          const w = await fetchWeather(region),
            today = dateKey(new Date()),
            date = addDays(today, dayOff);
          if (w) card = {
            kind: 'weather',
            name: w.name,
            date,
            day: w.days.find(x => x.date === date) || null,
            hours: hoursOf(w, date, today)
          };
          if (kind === 'weather') return w ? weatherText(w, today, date) : '';
          const heads = await fetchHeadlines(d.settings.newsTopic || '');
          return [w && weatherText(w, today, date), heads.length && '[주요 뉴스]\n' + heads.slice(0, 6).map(x => `- ${x.title} (${x.source})`).join('\n')].filter(Boolean).join('\n');
        }
        if (kind === 'news') {
          const items = q ? await newsSearch(q) : await fetchHeadlines(d.settings.newsTopic || '');
          if (items.length) card = {
            kind: 'links',
            q: q || '주요 뉴스',
            label: '뉴스',
            items: items.slice(0, 6)
          };
          return items.map(x => `- ${x.title} (${x.source}${x.snippet ? ', ' + x.snippet : ''})`).join('\n');
        }
        let items = await webSearch(q),
          label = '웹 검색';
        if (!items.length) {
          const both = await Promise.all([wikiSearch(q), newsSearch(q)]);
          items = both[0].concat(both[1]);
          label = '백과·뉴스';
        }
        card = {
          kind: 'links',
          q,
          label,
          items
        }; // 결과가 없어도 구글·네이버로 여는 버튼은 보여 준다
        return items.length ? itemsText(items) : '';
      };
      const cleanQ = x => x.replace(/(좀|한번|제발|혹시)\s*/g, '').replace(/(에 대해서?|에 관해서?|이 뭐야|가 뭐야|뭐야|뭔지|누구야|어디야|언제야)/g, ' ').replace(/(찾아|검색해|검색|알아봐|알아 봐|알려|조사해|확인해|추천해|보여)\s*(줘|주세요|줄래|봐|봐줘|봐 줘)?[.!?~]*\s*$/g, '').replace(/[?!.~]+$/g, '').replace(/\s+/g, ' ').trim();
      let facts = '';
      if (/브리핑|오늘 어때|하루 요약|보고해/.test(text)) facts = await gather('brief', '');else if (/날씨|기온|우산|비\s?(가|는|도)?\s?(와|오|올|내)|눈\s?(이|은|도)?\s?(와|오|올|내)|더워|추워|덥|춥/.test(text)) {
        const pm = /([가-힣A-Za-z]{2,10})\s*(?:의|은|는|에|쪽)?\s*날씨/.exec(text);
        facts = await gather('weather', pm && !/^(오늘|내일|모레|글피|이번|주말|지금|현재|요즘|이번주|다음주|오늘의|내일의|시간별|시간대별)$/.test(pm[1]) ? pm[1] : '');
      } else if (/뉴스|소식|속보|기사/.test(text)) {
        const q = cleanQ(text.replace(/뉴스|소식|속보|기사/g, ' ')).replace(/^(오늘|요즘|최근|지금)?\s*(주요|중요한|새로운|최신)?$/, '');
        facts = await gather('news', q);
      } else if (/찾아|검색|알아봐|알아 봐|조사|뭐야|누구야|알려|추천|맛집|가격|얼마|어디|언제|영업|방법|어떻게|후기|순위|주가|환율|결과|스코어/.test(text) && !/일정|스케줄|할 일|약속|알림|기분|힘들|지치|기억/.test(text)) {
        const q = cleanQ(text);
        if (q.length >= 2) facts = await gather('search', q);
      }
      setDraft('');
      const noFacts = () => ({
        ok: true,
        text: card ? '[sorry] 요약할 자료는 가져오지 못했어요. 아래 버튼으로 바로 찾아보실 수 있어요.' : '[worried] 찾아봤는데 자료를 가져오지 못했어요. 인터넷 연결을 확인해 주세요.'
      });
      let res = await ask(facts);
      const want = res.ok && !facts ? /^\s*(?:\[[a-z]+\]\s*)?\[(검색|뉴스|날씨)\]\s*(.*)$/m.exec(res.text) : null;
      if (want) {
        // AI 가 찾아봐야 한다고 판단 → 찾아서 한 번 더 묻는다
        facts = await gather(want[1] === '날씨' ? 'weather' : want[1] === '뉴스' ? 'news' : 'search', cleanQ(want[2]) || cleanQ(text));
        setDraft('');
        res = facts ? await ask(facts) : noFacts();
      }
      if (res.ok) res = {
        ok: true,
        text: res.text.split('\n').filter(ln => !/^\s*(?:\[[a-z]+\]\s*)?\[(검색|뉴스|날씨)\]/.test(ln)).join('\n').trim() || '[confused] 그 내용은 찾지 못했어요.'
      };
      if (!res.ok && card) res = {
        ok: true,
        text: '[sorry] 정리는 못 했지만 찾은 자료는 아래에 있어요.'
      };
      pendingCard.current = card;
      if (!res.ok) answer = '[worried] ' + res.text;else {
        const notes = [],
          findTask = key => dataRef.current.tasks.find(x => key && (x.title.indexOf(key) >= 0 || key.indexOf(x.title) >= 0));
        answer = res.text.split('\n').filter(raw => {
          const ln = raw.replace(/^\s*\[[a-z]+\]\s*(?=\[)/, '');
          const a = /^\s*\[일정추가\]\s*(.+?)\s*\|\s*(\d{1,2}):(\d{2})\s*(?:\|\s*(\d{4}-\d{2}-\d{2}|today|tomorrow)\s*)?$/.exec(ln);
          if (a) {
            const time = pad2(Number(a[2])) + ':' + a[3],
              today = dateKey(new Date());
            const date = /^\d{4}/.test(a[4] || '') ? a[4] : a[4] === 'tomorrow' ? addDays(today, 1) : null;
            if (Number(a[2]) > 23 || Number(a[3]) > 59 || date && new Date(`${date}T${time}:00`).getTime() <= Date.now()) notes.push('(시각이 올바르지 않아 일정은 등록하지 못했어요)');else addTask({
              title: a[1].slice(0, 24),
              time,
              date,
              priority: 'mid'
            });
            return false;
          }
          const k = /^\s*\[일정완료\]\s*(.+?)\s*$/.exec(ln);
          if (k) {
            const t = dataRef.current.tasks.find(x => !x.done && (x.title.indexOf(k[1]) >= 0 || k[1].indexOf(x.title) >= 0));
            if (t) update(prev => ({
              ...prev,
              tasks: prev.tasks.map(x => x.id === t.id ? {
                ...x,
                done: true,
                snoozeUntil: null
              } : x)
            }));
            return false;
          }
          const del = /^\s*\[일정삭제\]\s*(.+?)\s*$/.exec(ln);
          if (del) {
            const t = findTask(del[1]);
            if (t) deleteTask(t.id);else notes.push('(지울 일정을 찾지 못했어요)');
            return false;
          }
          const tu = /^\s*\[(교정|영작|해석|힌트)\]\s*(.+?)\s*$/.exec(ln);
          if (tu) {
            const v = tu[2].replace(/\*\*/g, '').trim();
            if (tu[1] === '교정' && tutor.fix.length < 3) tutor.fix.push(v);
            if (tu[1] === '영작' && tutor.say.length < 2) tutor.say.push(v);
            if (tu[1] === '힌트' && tutor.hints.length < 3) tutor.hints.push(v);
            if (tu[1] === '해석') tutor.ko = (tutor.ko ? tutor.ko + ' ' : '') + v;
            return false;
          }
          const scr = /^\s*\[(화면메모|뉴스주제|호칭)\]\s*(.+?)\s*$/.exec(ln);
          if (scr) {
            const v = scr[2].replace(/^["'「]+|["'」]+$/g, '').trim();
            if (scr[1] === '화면메모' && v) addNote(v.slice(0, 40));
            if (scr[1] === '뉴스주제' && v) setTopic(/^(주요|전체|기본|없음)$/.test(v) ? '' : v.slice(0, 20));
            if (scr[1] === '호칭' && v) update(prev => ({
              ...prev,
              callName: v.slice(0, 12)
            }));
            return false;
          }
          const mem = /^\s*\[기억\]\s*(.+?)\s*$/.exec(ln);
          if (mem) {
            const fact = mem[1].slice(0, 80);
            update(prev => (prev.memo || []).indexOf(fact) >= 0 ? prev : {
              ...prev,
              memo: [...(prev.memo || []), fact].slice(-40)
            });
            return false;
          }
          return true;
        }).concat(notes).join('\n').trim();
      }
    } else {
      try {
        const res = await sample(msgs, {
          cache: false,
          modelTier: 'quick',
          tools,
          onText: ({
            text: whole
          }) => setDraft(stripMood(whole).text)
        });
        answer = res && res.text ? res.text : '';
      } catch (e) {
        if (e && e.code === 'not_granted') {
          setAi('none');
          answer = '[worried] AI 대화 사용 동의가 없어서 답할 수 없어요.';
        } else if (e && e.code === 'rate_limited') answer = '[worried] 지금은 대화 요청이 많아요. 잠시 뒤에 다시 말을 걸어 주세요.';else answer = e && e.text || '[worried] 답을 가져오지 못했어요. 잠시 뒤에 다시 시도해 주세요.';
      }
    }
    const cardNow = pendingCard.current;
    pendingCard.current = null;
    let segs = splitMoods(answer);
    if (!segs.length) segs = [{
      mood: 'confused',
      text: '…'
    }];
    const hasTutor = engMode && (tutor.fix.length > 0 || tutor.say.length > 0 || tutor.hints.length > 0 || !!tutor.ko),
      isEnText = t => engMode && /[A-Za-z]{3}/.test(t) && !/[가-힣]/.test(t);
    /* 표정이 바뀌는 줄마다 말풍선을 나눠 차례로 보여 준다 */
    for (let i = 0; i < segs.length; i++) {
      const sg = segs[i],
        isLast = i === segs.length - 1;
      if (i > 0) await sleep(Math.min(1600, 500 + segs[i - 1].text.length * 22));
      update(prev => ({
        ...prev,
        chat: [...(prev.chat || []), {
          role: 'assistant',
          content: sg.text,
          ...(isLast && cardNow ? {
            card: cardNow
          } : {}),
          ...(isEnText(sg.text) ? {
            en: true
          } : {}),
          ...(isLast && hasTutor ? {
            tutor
          } : {})
        }].slice(-40)
      }));
      react({
        kind: 'talk',
        mood: sg.mood,
        pose: POSE_OF[sg.mood] || 'idle'
      }, 6500);
    }
    setChatBusy(false);
    setDraft('');
    if (voiceTurn.current) {
      // 말로 물었으면 말로 답하고, 이어서 다시 듣는다
      const whole = segs.map(x => x.text).join(' ');
      let spoke = false;
      if (dataRef.current.settings.voiceOut) {
        if (isEnText(whole) && NATIVE && NATIVE.speakEn) {
          try {
            NATIVE.speakEn(speakable(whole));
            spoke = true;
          } catch (e) {
            spoke = false;
          }
        } else spoke = speakOut(whole, c.personality);
      }
      if (!spoke) listenAgain();else setVoice(v => ({
        ...v,
        state: 'speaking'
      }));
    }
  };
  sendChatRef.current = sendChat;

  /* ---------- 음성 대화 ---------- */
  const startListen = () => {
    try {
      speakStop();
      setVoice(v => ({
        ...v,
        state: 'listening',
        partial: '',
        note: ''
      }));
      if (dataRef.current.settings.engChat && NATIVE.voiceStartLang) NATIVE.voiceStartLang('en-US');else NATIVE.voiceStart();
    } catch (e) {
      setVoice(v => ({
        ...v,
        state: 'idle',
        note: '음성 인식을 시작하지 못했어요.'
      }));
    }
  };
  const listenAgain = () => {
    if (voiceTurn.current && viewRef.current === 'chat') setTimeout(startListen, 350);
  };
  listenAgainRef.current = listenAgain;
  const onMic = () => {
    if (voice.state === 'listening') {
      voiceTurn.current = false;
      try {
        NATIVE.voiceStop();
      } catch (e) {/* 무시 */}
      setVoice(v => ({
        ...v,
        state: 'idle'
      }));
    } else startListen();
  };
  const stopSpeak = () => {
    voiceTurn.current = false;
    speakStop();
    setVoice(v => ({
      ...v,
      state: 'idle'
    }));
  };
  useEffect(() => {
    if (!NATIVE || !NATIVE.voiceStart) return undefined;
    setVoice(v => ({
      ...v,
      ok: voiceOk()
    }));
    const WHY = {
      nomatch: '말소리를 듣지 못했어요. 마이크 버튼을 눌러 다시 말해 주세요.',
      permission: '마이크 권한이 필요해요. 권한을 허용한 뒤 다시 눌러 주세요.',
      network: '음성 인식에 인터넷이 필요해요. 연결을 확인해 주세요.',
      unavailable: '이 폰에서 음성 인식을 쓸 수 없어요.'
    };
    window.__biseoVoice = (kind, text) => {
      if (kind === 'partial') setVoice(v => ({
        ...v,
        partial: text
      }));else if (kind === 'final') {
        setVoice(v => ({
          ...v,
          state: 'idle',
          partial: ''
        }));
        const t = String(text || '').trim();
        if (t) sendChatRef.current(t, true);else voiceTurn.current = false;
      } else if (kind === 'error') {
        voiceTurn.current = false;
        setVoice(v => ({
          ...v,
          state: 'idle',
          partial: '',
          note: WHY[text] || '음성 인식 중 문제가 생겼어요. 다시 시도해 주세요.'
        }));
      }
    };
    window.__biseoSpeak = state => {
      if (state === 'start') setVoice(v => ({
        ...v,
        state: 'speaking'
      }));else {
        setVoice(v => v.state === 'speaking' ? {
          ...v,
          state: 'idle'
        } : v);
        listenAgainRef.current();
      }
    };
    return () => {
      window.__biseoVoice = null;
      window.__biseoSpeak = null;
    };
  }, []);
  useEffect(() => {
    viewRef.current = view;
    if (view !== 'chat' && NATIVE && NATIVE.voiceStop) {
      voiceTurn.current = false;
      try {
        NATIVE.voiceStop();
      } catch (e) {/* 무시 */}
      speakStop();
      setVoice(v => v.state === 'idle' ? v : {
        ...v,
        state: 'idle',
        partial: ''
      });
    }
  }, [view]);

  /* ---------- 설정 ---------- */
  const toggleNotif = async () => {
    if (dataRef.current.settings.notif) {
      update(p => ({
        ...p,
        settings: {
          ...p.settings,
          notif: false
        }
      }));
      return;
    }
    let result = notifPermission();
    try {
      if (result === 'default') result = await Notification.requestPermission();
    } catch (e) {
      result = 'unsupported';
    }
    setPerm(result);
    update(p => ({
      ...p,
      settings: {
        ...p.settings,
        notif: result === 'granted'
      }
    }));
    if (result !== 'granted') {
      say('이 환경에서는 브라우저 알림을 켤 수 없어요. 화면의 등장 알림으로 알려 드릴게요!', 6000);
      setView('home');
    }
  };
  const testAlarm = () => openAlarm('now', {
    id: null,
    title: '테스트 일정',
    time: `${pad2(new Date().getHours())}:${pad2(new Date().getMinutes())}`
  });
  const reset = () => {
    try {
      if (NATIVE) NATIVE.clearImages();
    } catch (e) {/* 무시 */}
    try {
      Object.keys(localStorage).filter(k => k === STORAGE_KEY || k.indexOf(IMAGE_KEY) === 0).forEach(k => localStorage.removeItem(k));
    } catch (e) {/* 무시 */}
    const f = freshData();
    dataRef.current = f;
    setData(f);
    setImages({});
    setView('home');
    setToast(null);
    setEditing(null);
  };
  const tabs = [{
    id: 'home',
    label: '홈',
    icon: Home
  }, {
    id: 'chat',
    label: '대화',
    icon: MessageCircle
  }, {
    id: 'schedule',
    label: '스케줄',
    icon: CalendarClock
  }, {
    id: 'news',
    label: '뉴스',
    icon: Newspaper
  }, {
    id: 'chars',
    label: '캐릭터',
    icon: Users
  }, {
    id: 'settings',
    label: '설정',
    icon: Settings
  }];
  const pendingCount = data.tasks.filter(t => !t.done).length;
  const clock = new Date(now);
  const locked = !!(NATIVE && lock.locked); // 폰이 잠긴 채로 잠금화면 위에 떠 있는 상태
  /* 매일 영어: 날짜가 바뀌면 오늘 공부할 묶음을 만든다 */
  const todayKey = dateKey(clock);
  const [engOpen, setEngOpen] = useState(null); // 공부 화면: null | 'word' | 'pat' | 'test'
  const [pop, setPop] = useState(null); // 깜짝 퀴즈: { q, picked, at }
  const [lotto, setLotto] = useState(lottoLoad); // 로또 역대 당첨 번호
  const [lottoOpen, setLottoOpen] = useState(false);
  const refreshLotto = async force => {
    const next = await lottoUpdate(lottoLoad(), force);
    setLotto(prev => next.length > prev.length ? next : prev);
  };
  useEffect(() => {
    if (data.settings.lotto !== false && char) refreshLotto(false);
  }, [todayKey, lottoOpen, !!char]);
  popSet.current = setPop;
  popRef.current = pop;
  useEffect(() => {
    if (!pop) return undefined;
    const id = setTimeout(() => setPop(null), pop.picked != null ? 6000 : 120000); // 답하면 6초 뒤, 안 하면 2분 뒤 사라짐
    return () => clearTimeout(id);
  }, [pop]);
  const answerPop = c => {
    if (!pop || pop.picked != null) return;
    const q = pop.q,
      ok = c === q.answer,
      cz = speechOf(char) === 'casual';
    setPop({
      ...pop,
      picked: c
    });
    if (!ok) update(p => p.eng ? {
      ...p,
      eng: {
        ...p.eng,
        miss: engMiss(p.eng, q.kind === 'w' ? [q.id] : [], q.kind === 'p' ? [q.id] : [])
      }
    } : p);
    say(ok ? cz ? '정답! 역시 대단해.' : '정답이에요! 역시 대단해요.' : cz ? `아쉽다. 정답은 '${q.answer}'. 다시 물어볼게!` : `아쉬워요. 정답은 '${q.answer}'. 또 물어볼게요!`, 8000, 'idle');
    react({
      kind: 'idle',
      mood: ok ? 'excited' : 'cheer',
      pose: 'idle'
    }, 5000);
  };
  useEffect(() => {
    if (!data.settings.eng || !char) return;
    if (!data.eng || data.eng.day !== todayKey || !(data.eng.test && data.eng.test.done) && data.eng.words.length - data.eng.review.w.length < ENG_DAILY_W) update(p => ({
      ...p,
      eng: engRoll(p.eng, todayKey)
    }));
  }, [todayKey, data.settings.eng, !!char]);
  /* 오늘의 응용 문장: AI(넣어 둔 키 → 폰 기본 AI)에게 한 번 부탁해 저장해 둔다 */
  const mixBusy = useRef(false),
    mixTried = useRef('');
  const mixKeyNow = data.eng && data.eng.day === todayKey ? engMixKey(data.eng) : '';
  useEffect(() => {
    const e = dataRef.current.eng,
      st = dataRef.current.settings;
    if (!NATIVE || !st.eng || !char || !e || e.day !== todayKey || !e.words.length || !e.pats.length) return;
    const key = engMixKey(e);
    if (e.mix && e.mix.day === todayKey && e.mix.key === key) return;
    const cloud = st.aiKey && st.aiModel ? {
      key: st.aiKey,
      model: st.aiModel
    } : null;
    if (!cloud && aiNative !== 'ready' || chatBusy || mixBusy.current || mixTried.current === key) return;
    mixBusy.current = true;
    mixTried.current = key;
    (async () => {
      const prompt = engMixPrompt(e);
      let r = null;
      try {
        if (cloud) r = await gemAsk(cloud.model, cloud.key, ENG_MIX_SYS, [{
          role: 'user',
          content: prompt
        }]);
        if ((!r || !r.ok) && aiNative === 'ready' && !aiReq.current.id) r = await new Promise(resolve => {
          const id = 'm' + Date.now();
          aiReq.current = {
            id,
            resolve,
            silent: true
          };
          setTimeout(() => {
            if (aiReq.current.id === id) {
              aiReq.current = {
                id: null,
                resolve: null
              };
              resolve({
                ok: false
              });
            }
          }, 60000);
          try {
            NATIVE.aiAsk(id, ENG_MIX_SYS, prompt);
          } catch (err) {
            resolve({
              ok: false
            });
          }
        });
      } catch (err) {
        r = null;
      }
      mixBusy.current = false;
      const items = r && r.ok ? engMixParse(r.text, e) : {};
      if (Object.keys(items).length) update(p => p.eng && p.eng.day === e.day && engMixKey(p.eng) === key ? {
        ...p,
        eng: {
          ...p.eng,
          mix: {
            day: e.day,
            key,
            items
          }
        }
      } : p);
    })();
  }, [todayKey, mixKeyNow, aiNative, chatBusy, data.settings.aiKey, data.settings.aiModel, !!char]);
  /* 아침 브리핑: 오전에 그날 화면을 처음 켰을 때 한 번 */
  const [brief, setBrief] = useState(() => {
    try {
      return localStorage.getItem('my_biseo_brief') || '';
    } catch (e) {
      return '';
    }
  });
  const briefWait = useRef(0);
  const briefOn = !!(data.settings.morningBrief && brief === todayKey && clock.getHours() < 12);
  useEffect(() => {
    const d = dataRef.current,
      hr = clock.getHours();
    if (!d.settings.morningBrief || !char || hr < 5 || hr >= 11 || brief.slice(0, 10) === todayKey || document.hidden || alarmRef.current) return;
    if (!briefWait.current) briefWait.current = now;
    const ready = !!weather && (!!newsRef.current || !d.settings.newsReport) && (!d.settings.eng || d.eng && d.eng.day === todayKey);
    if (!ready && now - briefWait.current < 8000) return; // 날씨·뉴스를 잠깐 기다린다
    briefWait.current = 0;
    try {
      localStorage.setItem('my_biseo_brief', todayKey);
    } catch (e) {/* 무시 */}
    setBrief(todayKey);
    const b = briefParts(d, weather, newsRef.current, todayKey),
      casual = speechOf(char) === 'casual',
      u = d.callName;
    const first = b.tasks[0];
    const short = (casual ? `좋은 아침, ${u}! 아침 브리핑 준비했어. ` : `좋은 아침이에요, ${u}. 아침 브리핑을 준비했어요. `) + (b.rain ? casual ? '오늘 비 소식 있으니까 우산 챙겨. ' : '오늘은 비 소식이 있으니 우산을 챙기세요. ' : '') + (first ? casual ? `첫 일정은 ${first.time} ${first.title}.` : `첫 일정은 ${first.time} ${first.title}예요.` : '');
    const full = short + ' ' + [b.wx && (casual ? `날씨는 ${b.wx}.` : `날씨는 ${b.wx}예요.`), b.tasks.length ? casual ? `오늘 일정은 모두 ${b.tasks.length}개야.` : `오늘 일정은 모두 ${b.tasks.length}개예요.` : casual ? '오늘 등록된 일정은 없어.' : '오늘 등록된 일정은 없어요.', b.heads.length && (casual ? '주요 뉴스야. ' : '주요 뉴스예요. ') + b.heads.join('. ') + '.', b.eng.length && (casual ? '오늘의 영어 단어는 ' : '오늘의 영어 단어는 ') + b.eng.map(w => `${w.en}, ${w.ko}`).join('. ') + '.'].filter(Boolean).join(' ');
    say(short, 16000, 'idle');
    react({
      kind: 'idle',
      mood: 'happy',
      pose: 'wave'
    }, 6000);
    if (d.settings.sound && d.settings.voiceOut) setTimeout(() => speakOut(full, char.personality), 700);
  }, [Math.floor(now / 2000)]);
  const showChrome = char && (!editing || locked);
  const shownView = locked ? 'home' : view;
  return /*#__PURE__*/React.createElement("div", {
    className: "h-full flex justify-center",
    onPointerDown: unlock
  }, /*#__PURE__*/React.createElement("div", {
    className: "w-full max-w-[430px] h-full flex flex-col relative"
  }, lottoOpen && char && !locked && lotto.length > 0 && /*#__PURE__*/React.createElement(LottoView, {
    draws: lotto,
    onClose: () => setLottoOpen(false),
    onRefresh: () => refreshLotto(true)
  }), engOpen && char && data.eng && data.eng.words.length > 0 && /*#__PURE__*/React.createElement(EngView, {
    eng: data.eng,
    startTab: engOpen,
    testHour: data.settings.engHour || 20,
    onClose: () => setEngOpen(null),
    onSeen: () => {
      if (!dataRef.current.eng || !dataRef.current.eng.seen) update(p => p.eng ? {
        ...p,
        eng: {
          ...p.eng,
          seen: true
        }
      } : p);
    },
    onFinish: res => {
      update(p => {
        if (!p.eng) return p;
        const e = p.eng,
          yesterday = addDays(e.day, -1);
        return {
          ...p,
          eng: {
            ...e,
            test: res,
            miss: engMiss(e, res.wrongW, res.wrongP),
            streak: e.lastDone === e.day ? e.streak : e.lastDone === yesterday ? (e.streak || 0) + 1 : 1,
            lastDone: e.day,
            learned: (e.learned || 0) + e.words.filter(i => res.wrongW.indexOf(i) < 0 && e.review.w.indexOf(i) < 0).length
          }
        };
      });
      const cz = speechOf(char) === 'casual',
        miss = res.wrongW.length + res.wrongP.length;
      say(miss === 0 ? cz ? `${data.callName}, 전부 맞혔어! 최고야.` : `${data.callName}, 전부 맞히셨어요! 정말 대단해요.` : cz ? `${data.callName}, ${res.score}개 맞혔어. 틀린 ${miss}개는 내일 다시 하자.` : `${data.callName}, ${res.score}개 맞히셨어요. 틀린 ${miss}개는 내일 다시 같이 봐요.`, 12000, 'idle');
      react({
        kind: 'idle',
        mood: miss === 0 ? 'excited' : 'proud',
        pose: 'idle'
      }, 6000);
    }
  }), toast && char && /*#__PURE__*/React.createElement("button", {
    key: toast.id,
    onClick: () => {
      setToast(null);
      setView('schedule');
    },
    className: "toast_bar absolute top-3 inset-x-4 z-20 bg_accent px-4 py-3 text-[14px] flex items-center gap-2.5 text-left",
    role: "alert"
  }, /*#__PURE__*/React.createElement(AlertTriangle, {
    size: 18,
    className: "shrink-0"
  }), /*#__PURE__*/React.createElement("span", {
    className: "flex-1 truncate"
  }, toast.text), /*#__PURE__*/React.createElement(X, {
    size: 18,
    className: "shrink-0"
  })), showChrome && /*#__PURE__*/React.createElement("header", {
    className: "px-4 pt-4 pb-1 flex items-center gap-3"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex-1 min-w-0"
  }, /*#__PURE__*/React.createElement("h1", {
    className: "text-[22px] tx_ink leading-tight truncate"
  }, char.name), /*#__PURE__*/React.createElement("p", {
    className: "text-[12.5px] tx_sub leading-tight"
  }, personalityOf(char.personality).label, " 비서 · ", data.callName, " 담당")), !locked && /*#__PURE__*/React.createElement("span", {
    className: "font_display text-[22px] tx_ink num_tab shrink-0"
  }, pad2(clock.getHours()), ":", pad2(clock.getMinutes()))), /*#__PURE__*/React.createElement("main", {
    className: "flex-1 min-h-0 overflow-y-auto thin_scroll px-4 py-3"
  }, editing && !locked ? /*#__PURE__*/React.createElement(CharEditor, {
    initial: editing.char,
    isNew: editing.isNew,
    canDelete: true,
    images: images,
    callName: data.callName,
    previewBg: data.bg,
    onImage: setImage,
    onSave: saveChar,
    onCancel: cancelEdit,
    onDelete: deleteChar
  }) : !char ? /*#__PURE__*/React.createElement(RosterView, {
    data: data,
    images: images,
    first: true,
    onSelect: selectChar,
    onEdit: c => setEditing({
      isNew: false,
      char: c
    }),
    onNew: newChar
  }) : shownView === 'home' ? /*#__PURE__*/React.createElement(HomeView, {
    data: data,
    char: char,
    images: images,
    now: now,
    speech: speech,
    reaction: reaction,
    weather: weather,
    news: news,
    onPoke: onPoke,
    onPat: onPat,
    onOpenSchedule: () => {
      if (!locked) setView('schedule');
    },
    locked: locked,
    onUnlock: () => {
      try {
        NATIVE.unlock();
      } catch (e) {/* 무시 */}
    },
    steps: stepShown ? steps : null,
    brief: briefOn,
    onCloseBrief: () => {
      try {
        localStorage.setItem('my_biseo_brief', todayKey + ':x');
      } catch (e) {/* 무시 */}
      setBrief(todayKey + ':x');
    },
    onOpenEng: tab => setEngOpen(tab),
    pop: data.settings.eng ? pop : null,
    lotto: data.settings.lotto !== false ? lotto : null,
    onOpenLotto: () => setLottoOpen(true),
    onPickPop: answerPop,
    onClosePop: () => setPop(null),
    onDeleteNote: id => update(p => ({
      ...p,
      notes: (p.notes || []).filter(n => n.id !== id)
    }))
  }) : shownView === 'chat' ? /*#__PURE__*/React.createElement(ChatView, {
    data: data,
    char: char,
    images: images,
    reaction: reaction,
    ai: NATIVE && data.settings.aiKey && data.settings.aiModel ? 'ready' : ai,
    busy: chatBusy,
    draft: draft,
    onSend: sendChat,
    onClear: () => update(p => ({
      ...p,
      chat: []
    })),
    voice: voice,
    onMic: onMic,
    onStopSpeak: stopSpeak,
    onToggleEng: () => update(p => ({
      ...p,
      settings: {
        ...p.settings,
        engChat: !p.settings.engChat
      }
    })),
    onToggleVoiceOut: () => update(p => ({
      ...p,
      settings: {
        ...p.settings,
        voiceOut: !p.settings.voiceOut
      }
    }))
  }) : shownView === 'schedule' ? /*#__PURE__*/React.createElement(ScheduleView, {
    data: data,
    char: char,
    now: now,
    onAdd: addTask,
    onToggle: toggleTask,
    onDelete: deleteTask
  }) : shownView === 'news' ? /*#__PURE__*/React.createElement(NewsView, null) : shownView === 'chars' ? /*#__PURE__*/React.createElement(RosterView, {
    data: data,
    images: images,
    onSelect: selectChar,
    onEdit: c => setEditing({
      isNew: false,
      char: c
    }),
    onNew: newChar,
    onBg: bg => update(p => ({
      ...p,
      bg
    })),
    onBgAdd: addBg,
    onBgDelete: deleteBg
  }) : /*#__PURE__*/React.createElement(SettingsView, {
    data: data,
    perm: perm,
    onCallName: callName => update(p => ({
      ...p,
      callName
    })),
    onToggleSound: () => update(p => ({
      ...p,
      settings: {
        ...p.settings,
        sound: !p.settings.sound
      }
    })),
    onToggleNotif: toggleNotif,
    onTestAlarm: testAlarm,
    onReset: reset,
    lock: lock,
    steps: steps,
    onToggleSteps: toggleSteps,
    onEngReset: () => {
      setPop(null);
      setEngOpen(null);
      update(p => ({
        ...p,
        eng: engRoll(null, todayKey)
      }));
    },
    aiNative: aiNative,
    weather: weather,
    onRegion: setRegion,
    onSetting: patch => update(p => ({
      ...p,
      settings: {
        ...p.settings,
        ...patch
      }
    })),
    onMemo: i => update(p => ({
      ...p,
      memo: (p.memo || []).filter((_, k) => k !== i)
    })),
    onToggleLock: () => {
      try {
        NATIVE.setLockScreen(!lock.enabled);
      } catch (e) {/* 무시 */}
      setTimeout(readLock, 300);
    },
    onPickModel: () => {
      try {
        NATIVE.aiPickModel();
      } catch (e) {/* 무시 */}
    },
    onRemoveModel: () => {
      try {
        NATIVE.aiRemoveModel();
      } catch (e) {/* 무시 */}
    }
  })), showChrome && !locked && /*#__PURE__*/React.createElement("nav", {
    className: "tab_bar tab_grid_6 mx-4 mb-3 p-1.5 grid gap-1",
    "aria-label": "화면 전환"
  }, tabs.map(t => /*#__PURE__*/React.createElement("button", {
    key: t.id,
    onClick: () => {
      setView(t.id);
      beep('tap');
    },
    "aria-current": view === t.id ? 'page' : undefined,
    className: 'tab_btn relative py-1.5 text-[12px] font_display flex flex-col items-center justify-center gap-0.5 ' + (view === t.id ? 'tab_btn_on' : '')
  }, /*#__PURE__*/React.createElement(t.icon, {
    size: 19
  }), t.label, t.id === 'schedule' && pendingCount > 0 && /*#__PURE__*/React.createElement("span", {
    className: "absolute top-0.5 right-2 text-[10.5px] px-1.5 rounded-full bg_accent num_tab"
  }, pendingCount)))), alarm && char && /*#__PURE__*/React.createElement(AlarmOverlay, {
    alarm: alarm,
    char: char,
    images: images,
    onClose: closeAlarm
  })));
}
ReactDOM.createRoot(document.getElementById('root')).render(/*#__PURE__*/React.createElement(App, null));