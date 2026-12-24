/** Offline fallback list (100 conversation-friendly words). */
export const WORDS = [
  'adventure', 'balance', 'bridge', 'candle', 'challenge', 'community', 'curiosity', 'deadline',
  'discovery', 'dream', 'energy', 'envelope', 'festival', 'forest', 'friendship', 'garden',
  'habit', 'harvest', 'horizon', 'journey', 'kitchen', 'lantern', 'library', 'memory',
  'mountain', 'neighbor', 'ocean', 'passport', 'pattern', 'promise', 'puzzle', 'rainbow',
  'recipe', 'routine', 'secret', 'shadow', 'silence', 'storm', 'surprise', 'teacher',
  'tradition', 'umbrella', 'village', 'weekend', 'window', 'wonder', 'workshop', 'yesterday',
  'birthday', 'breakfast', 'camera', 'celebration', 'childhood', 'coffee', 'confidence', 'courage',
  'creativity', 'culture', 'decision', 'dinner', 'earthquake', 'education', 'elevator', 'emergency',
  'experience', 'family', 'fashion', 'future', 'generation', 'gratitude', 'hobby', 'holiday',
  'imagination', 'invention', 'island', 'laughter', 'lesson', 'luck', 'market', 'mistake',
  'music', 'nature', 'opinion', 'patience', 'photograph', 'picnic', 'priority', 'reunion',
  'season', 'sunrise', 'technology', 'thunder', 'traffic', 'vacation', 'volunteer', 'weather',
  'success', 'hometown', 'movie', 'neighborhood',
];

export type WordResult = { word: string; source: 'online' | 'offline' };

export function randomLocalWord(exclude?: string): string {
  const pool = WORDS.filter((w) => w !== exclude);
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Picks a word from the offline list. Async so the list can later be user-editable
 * (stored on device). Currently uses the built-in list.
 */
export async function pickOfflineWord(exclude?: string): Promise<string> {
  try {
    const { getOfflineWords } = await import('./wordlist');
    const list = await getOfflineWords();
    const pool = list.filter((w) => w !== exclude);
    const src = pool.length ? pool : list;
    if (src.length) return src[Math.floor(Math.random() * src.length)];
  } catch {
    // fall back to built-in list
  }
  return randomLocalWord(exclude);
}

const WORD_API = 'https://random-word-api.herokuapp.com/word';
const FREQ_API = 'https://api.datamuse.com/words';
const TIMEOUT_MS = 4000;
const CANDIDATES = 30;
/** Occurrences per million words; filters out obscure/archaic words. */
const MIN_FREQUENCY = 2;

/** Rough check for inflected forms: -ing, -ed, plural -s/-es, adverb -ly. */
function isInflected(w: string): boolean {
  return /(ing|ed|es|ly)$/.test(w) || (/s$/.test(w) && !/(ss|us|is)$/.test(w));
}

async function getJson(url: string): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function frequency(word: string): Promise<number> {
  const data = await getJson(`${FREQ_API}?sp=${encodeURIComponent(word)}&md=f&max=1`);
  const tag: string | undefined = data?.[0]?.word === word ? data[0].tags?.find((t: string) => t.startsWith('f:')) : undefined;
  return tag ? parseFloat(tag.slice(2)) : 0;
}

/**
 * Fetches a random word online (random-word-api, no key needed), keeping only
 * common words. Falls back to the local list if offline, slow, or nothing qualifies.
 */
export async function fetchRandomWord(exclude?: string): Promise<WordResult> {
  try {
    const candidates: string[] = (await getJson(`${WORD_API}?number=${CANDIDATES}`)).filter(
      (w: unknown): w is string => typeof w === 'string' && /^[a-z]{4,10}$/.test(w) && w !== exclude && !isInflected(w),
    );
    const freqs = await Promise.all(candidates.map((w) => frequency(w).catch(() => 0)));
    const common = candidates.filter((_, i) => freqs[i] >= MIN_FREQUENCY);
    if (common.length) {
      return { word: common[Math.floor(Math.random() * common.length)], source: 'online' };
    }
  } catch {
    // network error or timeout: fall through to local list
  }
  return { word: await pickOfflineWord(exclude), source: 'offline' };
}
