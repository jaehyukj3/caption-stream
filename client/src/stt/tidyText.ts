/**
 * 인식 결과 띄어쓰기 다듬기 (SenseVoice용). SenseVoice는 낱말을 음절 단위로 떼어 내는 일이 잦다
 * ("사업 장 내 에", "피해 를 주 거나", "보 시는 것 처럼"): 강당 녹음에서 한 글자 어절이 28% (자연스러운 한국어는 7%).
 *  - 홀로 떨어진 조사·어미·접미사는 앞말에 붙인다 ("피해 를" → "피해를", "사업 장" → "사업장")
 *  - 그 밖의 한 글자도, 혼자 쓰는 낱말이 아니면 뒷말에 붙인다 ("보 유한" → "보유한", "주 거나" → "주거나")
 * 결과: 한 글자 어절 28% → 8%. 띄어쓰기가 맞는 문장(갤럭시 변환 312어절)은 거의 바꾸지 않는다.
 * 폰·브라우저 음성인식 결과는 띄어쓰기가 맞으므로 쓰지 않는다.
 */
import { COMMON_NOUNS, NOUNS, PARTICLES, VERB_NOUNS } from './koLexicon';

const SUFFIX = new Set(['을', '를', '은', '는', '이', '가', '에', '의', '와', '과', '로', '도', '만', '께', '요', '죠', '고', '며', '면', '서', '지', '게', '다', '데', '니', '듯', '든', '나', '랑', '적', '들', '님', '씩', '째', '쯤', '용', '상', '간', '장', '성', '화', '자', '점', '권', '부', '팀', '실', '과', '측', '량', '률', '형', '식', '법']);
const MULTI_SUFFIX = new Set(['에서', '으로', '에게', '한테', '처럼', '까지', '부터', '이랑', '어요', '아요', '어서', '아서', '었다', '았다', '습니다', '니다', '으며', '리며', '리고', '으면', '거나', '는데', '지만', '도록', '이다', '입니다', '이라고', '라고', '에는', '에도', '으로는', '에만', '에서는', '이라는', '라는', '에요', '예요', '이에요', '인데', '이고', '이며', '로서', '으로서']);
/** 혼자 쓰는 한 글자 낱말 (붙이지 않음) */
const STANDALONE = new Set(['그', '이', '저', '수', '것', '거', '및', '등', '안', '못', '더', '또', '꼭', '잘', '좀', '왜', '뭐', '제', '내', '네', '예', '각', '몇', '한', '두', '세', '첫', '새', '총', '약', '별', '딱', '쭉', '즉', '곧', '늘', '막', '꽤', '참', '아', '어', '음', '자', '뭘', '날', '때', '데', '중', '전', '후', '위', '앞', '뒤', '옆', '밖', '속', '말', '일', '분', '번', '건', '개', '년', '월', '시', '명', '원', '살', '초', '회', '차', '층', '대',
  // 한 글자 명사·꾸밈말 ("집 아이", "큰 실수")
  // 홀로 쓰는 '다'(모두), 앞으로의 일('할 거예요', '될 수'), 부르는 말·감탄 ('야', '와', '나 아직')
  '다', '할', '될', '볼', '갈', '올', '살', '알', '쓸', '탈', '돼', '야', '와', '나', '요',
  '본', '된', '난', '낼', '쓴', '온', '준', '걸', '줘', '써', '봐', '펴', '삶', '피', '바', '창', '너', '떠', '먼', '백', '앱', '순', '법',
  '집', '물', '돈', '길', '손', '눈', '몸', '꿈', '빛', '산', '강', '땅', '밥', '책', '문', '방', '옷', '표', '값', '힘', '맛', '곳', '팔', '발', '목', '귀', '입', '코', '배', '해', '달', '별', '불', '술', '차', '뜻', '글', '꽃', '잠', '키', '역', '반', '편', '쪽', '줄', '큰', '긴', '센', '옛', '온', '헌', '딴', '웬', '왠', '뭔', '첫']);
const HANGUL = /^[가-힣]+$/;
/** 뒷말을 꾸미는 한 글자·말 ("이 상을", "한 국가"): 명사 사전으로 뒷말과 붙이지 않는다 */
const DETERMINER = new Set(['이', '그', '저', '한', '두', '세', '네', '몇', '각', '새', '첫', '온', '헌', '딴', '웬', '약', '총', '매', '이런', '그런', '저런', '어떤', '무슨', '모든', '여러']);
/** 명사 뒤 '이다' 꼴 (조사 목록에 없는 것) */
const COPULA = ['입니다', '이에요', '예요', '이다', '이야', '인데', '이고', '이며', '이라고', '라고', '이라는', '라는', '인', '다', '요', '죠'];
/** 명사 뒤에 붙는 '-하다/-되다' 꼴 ("변화 된" → "변화된", "관리 해야" → "관리해야") */
const VERB_AFTER_NOUN = /^(하[가-힣]|되[가-힣]?|돼|해|했|됐|된|될|함|됨|합|됩|한[가-힣]|할[가-힣])/;

/** 조사·'이다' 꼬리인지: 조사 하나, '이다' 꼴 하나, 또는 조사 + 는·도·만·은 ("의", "에서는", "이에요"; 빈 꼬리도 참) */
function particleTail(t: string): boolean {
  if (!t || PARTICLES.has(t) || COPULA.includes(t)) return true;
  const last = t.slice(-1);
  return '는도만은'.includes(last) && PARTICLES.has(t.slice(0, -1));
}

/** 어떤 명사로 시작하는지 ("해결책" → 해결) */
const startsWithNoun = (w: string) => [2, 3, 4].some((k) => k <= w.length && NOUNS.has(w.slice(0, k)));

/**
 * 명사 사전으로 앞 조각을 뒷말에 붙일지: 앞 조각 + 뒷말 앞 1~2글자가 사전의 명사이고 뒷말의 나머지가 조사뿐이면 붙인다
 * ("바 다의" → "바다의", "시 간이" → "시간이", "의 미로" → "의미로"). 조사가 없으면 '바·자·시'처럼 혼자 쓰는 말은 그대로.
 */
function nounJoin(cur: string, next: string | undefined): string | null {
  // 앞 조각이 이미 명사면 합성어를 만들지 않는다 ("아침 식사" 그대로). 두 글자는 명사가 아닐 때만 ("커리 어를")
  if (!next || !HANGUL.test(cur) || [...cur].length > 2 || DETERMINER.has(cur) || NO_PARTICLE.has(cur) || NOUNS.has(cur)) return null;
  const nc = next.replace(TRAILING_PUNCT, '');
  if (!HANGUL.test(nc)) return null;
  for (const k of [2, 1]) {
    if (k > nc.length) continue;
    const noun = cur + nc.slice(0, k);
    if (noun.length < 2 || !NOUNS.has(noun)) continue;
    const tail = nc.slice(k);
    // 혼자 쓰는 한 글자('바·자·개')는 조사가 붙고 아주 흔한 명사가 될 때만 ("바 다의" → "바다의", "열 개 정도"는 그대로)
    if (STANDALONE.has(cur) && (!tail || !COMMON_NOUNS.has(noun))) continue;
    // 조사뿐인 꼬리, 또는 '-하다/-되다'로 대개 쓰는 명사 뒤의 '하다' 꼴 ("중 요한" → "중요한", "성 장할" → "성장할")
    if (particleTail(tail) || (VERB_NOUNS.has(noun) && VERB_AFTER_NOUN.test(tail))) return cur + next;
  }
  return null;
}
/** 조사가 붙지 않는 한 글자 꾸밈말: 뒤에 떨어진 조각은 이 말이 아니라 뒷말에 붙인다 ("좀 고 생하셨을" → "좀 고생하셨을") */
const NO_PARTICLE = new Set(['좀', '잘', '꼭', '왜', '안', '못', '막', '꽤', '참', '늘', '곧', '즉', '딱', '쭉', '훨', '확']);
/** 숫자 뒤에 붙여 쓰는 단위 ("10 시에" → "10시에") */
const UNIT = /^(시간|시|분|초|개월|개|명|번|년|월|일|주|층|원|살|회|등|위|점|도|퍼센트|프로|km|kg|cm|mm|m|g)(?![가-힣]{2,}$)/;
/** '-ㄴ/-ㄹ' 꾸밈 끝 ("하신", "본", "할"): 뒤의 '적'·'데'·'지'는 따로 쓰는 말 ("본 적", "갈 데") */
const MODIFIER_END = /(신|은|는|던|든|본|한|된|할|을|볼|갈|올|난|쓴|간|온|준|인)$/;
const AFTER_MODIFIER = new Set(['적', '데', '지', '줄', '바', '척', '뻔', '게', '만큼', '대로', '듯']);
const TRAILING_PUNCT = /[.,?!…~]+$/;

export function tidySpacing(text: string): string {
  // 한글 낱말에 숫자가 붙어 나온 경우 떼기: "저희2분" → "저희 2분", "의26년" → "의 26년" ('제1회', '4월1일', '5만3천'처럼 숫자 사이의 한글은 그대로)
  const words = text
    .replace(/(\d)\. (\d)/g, '$1.$2') // 소수점에서 갈라진 숫자 잇기: "3. 5%" → "3.5%"
    .replace(/(^|\s)([가-힣]{2,}|(?!제)[가-힣])(?=\d)/g, '$1$2 ')
    .split(' ')
    .filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i < words.length; i++) {
    const cur = words[i]!;
    const core = cur.replace(TRAILING_PUNCT, '');
    const prev = out[out.length - 1];
    const n = [...core].length;
    const isSuffix = (n === 1 && SUFFIX.has(core) && !STANDALONE.has(core)) || MULTI_SUFFIX.has(core);
    // 숫자 + 단위: "10 시에" → "10시에"
    if (prev !== undefined && /\d$/.test(prev) && UNIT.test(cur)) {
      out[out.length - 1] = prev + cur;
      continue;
    }
    // 명사 + 하다/되다: "변화 된" → "변화된". 말뭉치에서 대개 붙여 쓴 명사만 (뒷말이 명사면 그대로: "문제 해결")
    if (prev !== undefined && VERB_NOUNS.has(prev) && HANGUL.test(core) && VERB_AFTER_NOUN.test(core) && !startsWithNoun(core) && !core.startsWith('하나')) {
      out[out.length - 1] = prev + cur;
      continue;
    }
    // 명사 사전: "바 다의" → "바다의", "의 미로" → "의미로" (조사로 앞말에 붙이기보다 먼저)
    const joined = prev !== undefined && /\d$/.test(prev) ? null : nounJoin(cur, words[i + 1]);
    if (joined) {
      words[i + 1] = joined;
      continue;
    }
    if (prev !== undefined && /[가-힣]$/.test(prev) && !NO_PARTICLE.has(prev) && HANGUL.test(core) && isSuffix && !(AFTER_MODIFIER.has(core) && MODIFIER_END.test(prev))) {
      out[out.length - 1] = prev + cur; // 조사·어미 → 앞말
      continue;
    }
    const next = words[i + 1];
    const dependent = prev !== undefined && AFTER_MODIFIER.has(core) && MODIFIER_END.test(prev);
    if (!dependent && n === 1 && core === cur && HANGUL.test(core) && !STANDALONE.has(core) && next && /^[가-힣]/.test(next) && !STANDALONE.has(next.replace(TRAILING_PUNCT, ''))) {
      words[i + 1] = cur + next; // 그 밖의 한 글자 → 뒷말
      continue;
    }
    out.push(cur);
  }
  return out.map(splitMerged).join(' ');
}

/**
 * 붙어 나온 낱말 떼기: SenseVoice는 반대로 띄어쓰기를 빼먹기도 한다 ("거리를둘이", "흩날리는벚꽃잎이").
 * 어절을 끝내는 '를'·'는' 뒤에 낱말이 더 붙어 있으면 뗀다. '는데'·'는지'처럼 이어지는 어미는 그대로 둔다.
 */
const SPLIT_AFTER = /([가-힣]{1,}?(?:를|는))(?=[가-힣]{2,})/g;
const CONTINUES = /^(데|지|가|구|군|다|걸|커|요|게|거|건|대|냐|듯|한|바|척|만|것|줄|까|래|텐|테|니|이야)/;
/** 자주 쓰는 꾸밈말: 뒤에 붙어 나온 낱말을 뗀다 ("자꾸겹쳐" → "자꾸 겹쳐"). '-하다/-되다'로 이어지면 그대로 ("계속되는") */
const ADVERB = /^(자꾸|너무|정말|진짜|아주|다시|이제|그냥|많이|조금|항상|벌써|아직|먼저|모두|혹시|아마|가장|제일|굉장히|빨리|천천히|같이|서로|이미|결국|특히|보통|원래|거의|전혀|별로|약간|그대로)(?=[가-힣]{2,})/;
const VERBALIZE = /^(하|되|돼|해|했|됐|씩|히|요)/;
function splitMerged(word: string): string {
  if (!/^[가-힣]{4,}/.test(word)) return word;
  let out = '';
  let rest = word;
  const adv = ADVERB.exec(rest);
  if (adv) {
    const tail = rest.slice(adv[1]!.length);
    const first = tail[0]!;
    const particle = SUFFIX.has(first) || [...MULTI_SUFFIX].some((x) => tail.startsWith(x));
    if (!particle && !VERBALIZE.test(tail)) {
      out = adv[1]! + ' ';
      rest = tail;
    }
  }
  for (;;) {
    SPLIT_AFTER.lastIndex = 0;
    const m = SPLIT_AFTER.exec(rest);
    if (!m) break;
    const cut = m.index + m[1]!.length;
    const tail = rest.slice(cut);
    if (CONTINUES.test(tail)) {
      out += rest.slice(0, cut);
      rest = tail;
      continue;
    }
    out += rest.slice(0, cut) + ' ';
    rest = tail;
  }
  return out + rest;
}

/** 자막 줄로 내보낼 가치가 없는 인식 결과: 점·물음표만, 또는 '그'·'어' 같은 한 글자 (잡음·웅성거림에서 나옴). '네'·'예' 같은 대답은 남긴다 */
const KEEP_SHORT = new Set(['네', '예', '응', '왜', '뭐', '자', '아니']);
export function isNoiseLine(text: string): boolean {
  const core = text.replace(/[\s.,?!…~]/g, '');
  return !core || (/^[가-힣]$/.test(core) && !KEEP_SHORT.has(core));
}

/**
 * 군말 지우기: 낱말로 홀로 쓰인 "음", "어" 같은 머뭇거림을 뺀다 (읽기 좋은 자막용).
 * 발화를 그대로 남겨야 하는 기록(연구 인터뷰, 감사 기록)에는 끄고 쓴다.
 */
const FILLERS = new Set(['음', '음음', '어', '어어', '으', '흠', '엄', '에', '아']);
export function dropFillers(text: string): string {
  return text
    .split(' ')
    .filter((w) => !FILLERS.has(w.replace(/[.,?!…~]+$/, '')))
    .join(' ')
    .trim();
}
