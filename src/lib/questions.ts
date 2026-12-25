import AsyncStorage from '@react-native-async-storage/async-storage';

export type Question = { id: string; text: string };

const KEY = 'interviewQuestions:v1';

const DEFAULT_TEXTS = [
  'Tell me about yourself.',
  'Why do you want to work here?',
  'Why are you interested in this role?',
  'What are your greatest strengths?',
  'What is your greatest weakness?',
  'Where do you see yourself in five years?',
  'Why should we hire you?',
  'Why are you leaving your current job?',
  'Tell me about a challenge you faced and how you overcame it.',
  'Describe a time you worked well in a team.',
  'Tell me about a time you disagreed with a coworker. How did you handle it?',
  'Tell me about a time you failed. What did you learn?',
  'Describe a time you showed leadership.',
  'How do you handle stress and pressure?',
  'How do you prioritize your work when you have multiple deadlines?',
  'Tell me about a time you had to learn something quickly.',
  'Describe a time you went above and beyond.',
  'How would your colleagues describe you?',
  'What motivates you?',
  'What is your proudest professional accomplishment?',
  'Tell me about a time you received difficult feedback.',
  'How do you handle conflict with a manager?',
  'Describe a time you had to adapt to a big change.',
  'What do you know about our company?',
  'What are your salary expectations?',
  'What kind of work environment do you work best in?',
  'Tell me about a time you made a mistake at work.',
  'How do you keep yourself organized?',
  'Describe a time you solved a difficult problem.',
  'Do you have any questions for us?',
];

export const DEFAULT_QUESTIONS: Question[] = DEFAULT_TEXTS.map((text, i) => ({
  id: `d${i + 1}`,
  text,
}));

const MIN_LEN = 5;
const MAX_LEN = 200;

type Result = { ok: boolean; error?: string };

function validate(input: string): { text: string; error?: string } {
  const text = input.trim().replace(/\s+/g, ' ');
  if (text.length < MIN_LEN || text.length > MAX_LEN) {
    return { text, error: `Question must be ${MIN_LEN}-${MAX_LEN} characters.` };
  }
  return { text };
}

const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

async function save(list: Question[]): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(list));
}

/** The user's questions in saved order (defaults if nothing stored or stored data is empty/corrupt). */
export async function getQuestions(): Promise<Question[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const list = parsed.filter(
          (q): q is Question =>
            !!q && typeof q.id === 'string' && typeof q.text === 'string' && q.text.trim().length > 0,
        );
        if (list.length) return list;
      }
    }
  } catch {
    // fall through to defaults
  }
  return DEFAULT_QUESTIONS;
}

export async function addQuestion(input: string): Promise<Result> {
  const { text, error } = validate(input);
  if (error) return { ok: false, error };
  const list = await getQuestions();
  if (list.some((q) => sameText(q.text, text))) {
    return { ok: false, error: 'That question is already in the list.' };
  }
  const id = `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  await save([{ id, text }, ...list]);
  return { ok: true };
}

export async function updateQuestion(id: string, input: string): Promise<Result> {
  const { text, error } = validate(input);
  if (error) return { ok: false, error };
  const list = await getQuestions();
  if (list.some((q) => q.id !== id && sameText(q.text, text))) {
    return { ok: false, error: 'That question is already in the list.' };
  }
  await save(list.map((q) => (q.id === id ? { ...q, text } : q)));
  return { ok: true };
}

export async function removeQuestion(id: string): Promise<Result> {
  const list = await getQuestions();
  if (list.length <= 1 && list.some((q) => q.id === id)) {
    return { ok: false, error: 'You need at least one question. Add another before removing this one.' };
  }
  await save(list.filter((q) => q.id !== id));
  return { ok: true };
}

export async function resetQuestions(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
  deck = [];
}

// --- Shuffle-through picking -------------------------------------------------

let deck: string[] = [];

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Returns the next question, going through every question in random order before any repeats.
 * Never returns `excludeId` back-to-back when there is more than one question.
 */
export async function pickQuestion(excludeId?: string): Promise<Question> {
  const list = await getQuestions();
  const byId = new Map(list.map((q) => [q.id, q]));
  deck = deck.filter((id) => byId.has(id)); // drop questions that were removed

  if (deck.length === 0) {
    deck = shuffle(list.map((q) => q.id));
    // Avoid showing the same question twice in a row across a refill boundary.
    if (deck.length > 1 && deck[0] === excludeId) {
      [deck[0], deck[deck.length - 1]] = [deck[deck.length - 1], deck[0]];
    }
  }

  let id = deck.shift() as string;
  if (id === excludeId && deck.length > 0) {
    const next = deck.shift() as string;
    deck.push(id);
    id = next;
  }
  return byId.get(id) as Question;
}
