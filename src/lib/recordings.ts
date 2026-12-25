import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';

export type Recording = {
  id: string;
  /** The prompt that was practiced: a random word or an interview question. */
  word: string;
  /** Older recordings have no kind and are treated as words. */
  kind?: 'word' | 'question';
  createdAt: number;
  durationSec: number;
  uri: string;
};

const KEY = 'recordings:v1';

function recordingsDir(): Directory {
  const dir = new Directory(Paths.document, 'recordings');
  if (!dir.exists) dir.create({ idempotent: true });
  return dir;
}

export async function listRecordings(): Promise<Recording[]> {
  const raw = await AsyncStorage.getItem(KEY);
  const items: Recording[] = raw ? JSON.parse(raw) : [];
  return items.sort((a, b) => b.createdAt - a.createdAt);
}

async function writeAll(items: Recording[]) {
  await AsyncStorage.setItem(KEY, JSON.stringify(items));
}

/** Moves the temporary recording into permanent app storage and records its metadata. */
export async function saveRecording(
  tempUri: string,
  word: string,
  durationSec: number,
  kind: 'word' | 'question' = 'word',
): Promise<Recording> {
  const id = String(Date.now());
  const ext = tempUri.split('.').pop()?.split('?')[0] || 'm4a';
  const dest = new File(recordingsDir(), `${id}.${ext}`);
  new File(tempUri).move(dest);
  const rec: Recording = { id, word, kind, createdAt: Date.now(), durationSec, uri: dest.uri };
  await writeAll([rec, ...(await listRecordings())]);
  return rec;
}

export async function deleteRecording(id: string) {
  const items = await listRecordings();
  const target = items.find((r) => r.id === id);
  if (target) {
    const file = new File(target.uri);
    if (file.exists) file.delete();
  }
  await writeAll(items.filter((r) => r.id !== id));
}
