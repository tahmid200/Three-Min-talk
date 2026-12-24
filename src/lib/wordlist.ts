import AsyncStorage from '@react-native-async-storage/async-storage';

import { WORDS } from './words';

const KEY = 'offlineWords:v1';

const sortWords = (list: string[]) => [...list].sort((a, b) => a.localeCompare(b));

function defaults(): string[] {
  return sortWords(Array.from(new Set(WORDS)));
}

async function save(list: string[]): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(sortWords(list)));
}

/** Returns the user's offline words (defaults if nothing stored or stored list is empty/corrupt). */
export async function getOfflineWords(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const list = parsed.filter((w): w is string => typeof w === 'string' && w.length > 0);
        if (list.length) return sortWords(list);
      }
    }
  } catch {
    // fall through to defaults
  }
  return defaults();
}

export async function addOfflineWord(input: string): Promise<{ ok: boolean; error?: string }> {
  const w = input.trim().toLowerCase();
  if (w.length < 2 || w.length > 30) return { ok: false, error: 'Word must be 2–30 characters.' };
  if (!/^[a-z](?:[a-z'-]*[a-z])?$/.test(w)) {
    return { ok: false, error: 'Use letters only (hyphens and apostrophes allowed inside).' };
  }
  const list = await getOfflineWords();
  if (list.includes(w)) return { ok: false, error: `"${w}" is already in the list.` };
  await save([...list, w]);
  return { ok: true };
}

export async function removeOfflineWord(word: string): Promise<{ ok: boolean; error?: string }> {
  const list = await getOfflineWords();
  if (list.length <= 1 && list.includes(word)) {
    return { ok: false, error: 'You need at least one word. Add another before removing this one.' };
  }
  await save(list.filter((w) => w !== word));
  return { ok: true };
}

export async function resetOfflineWords(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}
