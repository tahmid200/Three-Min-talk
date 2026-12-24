import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Colors, MaxContentWidth, Spacing } from '@/constants/theme';
import { addOfflineWord, getOfflineWords, removeOfflineWord, resetOfflineWords } from '@/lib/wordlist';

export default function OfflineWordsScreen() {
  const router = useRouter();
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const [words, setWords] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    getOfflineWords().then(setWords);
  }, []);
  useFocusEffect(load);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? words.filter((w) => w.includes(q)) : words;
  }, [words, query]);

  const add = async () => {
    const res = await addOfflineWord(draft);
    if (!res.ok) {
      setError(res.error ?? 'Could not add word.');
      return;
    }
    setError(null);
    setDraft('');
    load();
  };

  const remove = async (w: string) => {
    const res = await removeOfflineWord(w);
    if (!res.ok) Alert.alert('Cannot remove', res.error);
    load();
  };

  const reset = () =>
    Alert.alert('Reset to defaults?', 'Your custom offline word list will be replaced with the built-in words.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset',
        style: 'destructive',
        onPress: async () => {
          await resetOfflineWords();
          setError(null);
          load();
        },
      },
    ]);

  const inputStyle = [styles.input, { backgroundColor: colors.backgroundElement, color: colors.text }];

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView style={{ flex: 1, gap: Spacing.three }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button">
            <ThemedText type="link" style={{ color: '#3c87f7' }}>‹ Settings</ThemedText>
          </Pressable>
          <ThemedText type="subtitle">Offline words</ThemedText>
          <ThemedText themeColor="textSecondary">Words used when offline or when Offline mode is on.</ThemedText>

          <View style={styles.addRow}>
            <TextInput
              style={[inputStyle, { flex: 1 }]}
              value={draft}
              onChangeText={(t) => {
                setDraft(t);
                if (error) setError(null);
              }}
              placeholder="Add a word"
              placeholderTextColor={colors.textSecondary}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={add}
            />
            <Pressable onPress={add} style={styles.addBtn} hitSlop={6}>
              <ThemedText type="smallBold" style={{ color: '#fff' }}>Add</ThemedText>
            </Pressable>
          </View>
          {error && <ThemedText type="small" style={{ color: '#e5484d' }}>{error}</ThemedText>}

          <View style={styles.addRow}>
            <TextInput
              style={[inputStyle, { flex: 1 }]}
              value={query}
              onChangeText={setQuery}
              placeholder="Search words"
              placeholderTextColor={colors.textSecondary}
              autoCapitalize="none"
              autoCorrect={false}
              clearButtonMode="while-editing"
            />
            <Pressable onPress={reset} hitSlop={8} style={styles.resetBtn}>
              <ThemedText type="link">Reset to defaults</ThemedText>
            </Pressable>
          </View>

          <ThemedText type="small" themeColor="textSecondary">
            {query.trim() ? `${filtered.length} of ${words.length} words` : `${words.length} words`}
          </ThemedText>

          <FlatList
            data={filtered}
            keyExtractor={(w) => w}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={{ gap: Spacing.two, paddingBottom: BottomTabInset + Spacing.three }}
            ListEmptyComponent={<ThemedText themeColor="textSecondary">No matching words.</ThemedText>}
            renderItem={({ item }) => (
              <ThemedView type="backgroundElement" style={styles.row}>
                <ThemedText style={{ flex: 1, textTransform: 'capitalize' }}>{item}</ThemedText>
                <Pressable onPress={() => remove(item)} hitSlop={8} style={styles.removeBtn}>
                  <ThemedText type="link" style={{ color: '#e5484d' }}>Remove</ThemedText>
                </Pressable>
              </ThemedView>
            )}
          />
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safe: { flex: 1, width: '100%', maxWidth: MaxContentWidth, paddingHorizontal: Spacing.three, gap: Spacing.three },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  input: { height: 44, borderRadius: 14, paddingHorizontal: Spacing.three, fontSize: 16 },
  addBtn: {
    height: 44,
    paddingHorizontal: Spacing.four,
    borderRadius: 14,
    backgroundColor: '#3c87f7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetBtn: { height: 44, justifyContent: 'center', paddingHorizontal: Spacing.one },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingLeft: Spacing.three, borderRadius: 14 },
  removeBtn: { paddingVertical: Spacing.three, paddingHorizontal: Spacing.three },
});
