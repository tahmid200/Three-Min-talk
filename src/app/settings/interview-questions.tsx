import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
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
import {
  addQuestion,
  getQuestions,
  removeQuestion,
  resetQuestions,
  updateQuestion,
  type Question,
} from '@/lib/questions';

export default function InterviewQuestionsScreen() {
  const router = useRouter();
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const [questions, setQuestions] = useState<Question[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const load = useCallback(() => {
    getQuestions().then(setQuestions);
  }, []);
  useFocusEffect(load);

  const add = async () => {
    const res = await addQuestion(draft);
    if (!res.ok) {
      setError(res.error ?? 'Could not add question.');
      return;
    }
    setError(null);
    setDraft('');
    load();
  };

  const startEdit = (q: Question) => {
    setEditingId(q.id);
    setEditText(q.text);
    setEditError(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditError(null);
  };

  const saveEdit = async () => {
    if (!editingId) return;
    const res = await updateQuestion(editingId, editText);
    if (!res.ok) {
      setEditError(res.error ?? 'Could not save question.');
      return;
    }
    cancelEdit();
    load();
  };

  const confirmRemove = (q: Question) =>
    Alert.alert('Delete question?', `"${q.text}"`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const res = await removeQuestion(q.id);
          if (!res.ok) Alert.alert('Cannot delete', res.error);
          if (editingId === q.id) cancelEdit();
          load();
        },
      },
    ]);

  const reset = () =>
    Alert.alert(
      'Reset to defaults?',
      'Your custom and edited questions will be replaced with the built-in interview questions.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            await resetQuestions();
            setError(null);
            cancelEdit();
            load();
          },
        },
      ],
    );

  const inputStyle = [styles.input, { backgroundColor: colors.backgroundElement, color: colors.text }];

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          style={{ flex: 1, gap: Spacing.three }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button">
            <ThemedText type="link" style={{ color: '#3c87f7' }}>‹ Settings</ThemedText>
          </Pressable>
          <ThemedText type="subtitle">Interview questions</ThemedText>
          <ThemedText themeColor="textSecondary">Questions used in Interview Questions mode.</ThemedText>

          <View style={styles.addRow}>
            <TextInput
              style={[inputStyle, styles.addInput]}
              value={draft}
              onChangeText={(t) => {
                setDraft(t);
                if (error) setError(null);
              }}
              placeholder="Add your own question"
              placeholderTextColor={colors.textSecondary}
              multiline
              maxLength={200}
              returnKeyType="done"
              blurOnSubmit
              onSubmitEditing={add}
            />
            <Pressable onPress={add} style={styles.addBtn} hitSlop={6} accessibilityRole="button">
              <ThemedText type="smallBold" style={{ color: '#fff' }}>Add</ThemedText>
            </Pressable>
          </View>
          {error && <ThemedText type="small" style={{ color: '#e5484d' }}>{error}</ThemedText>}

          <View style={styles.countRow}>
            <ThemedText type="small" themeColor="textSecondary" style={{ flex: 1 }}>
              {questions.length} {questions.length === 1 ? 'question' : 'questions'}
            </ThemedText>
            <Pressable onPress={reset} hitSlop={8}>
              <ThemedText type="link">Reset to defaults</ThemedText>
            </Pressable>
          </View>

          <FlatList
            data={questions}
            keyExtractor={(q) => q.id}
            extraData={editingId}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={{ gap: Spacing.two, paddingBottom: BottomTabInset + Spacing.three }}
            renderItem={({ item }) =>
              item.id === editingId ? (
                <ThemedView type="backgroundElement" style={styles.editCard}>
                  <TextInput
                    style={[styles.editInput, { backgroundColor: colors.background, color: colors.text }]}
                    value={editText}
                    onChangeText={(t) => {
                      setEditText(t);
                      if (editError) setEditError(null);
                    }}
                    multiline
                    autoFocus
                    maxLength={200}
                  />
                  {editError && <ThemedText type="small" style={{ color: '#e5484d' }}>{editError}</ThemedText>}
                  <View style={styles.editActions}>
                    <Pressable onPress={cancelEdit} hitSlop={8} style={styles.actionBtn}>
                      <ThemedText type="link">Cancel</ThemedText>
                    </Pressable>
                    <Pressable onPress={saveEdit} hitSlop={8} style={styles.actionBtn}>
                      <ThemedText type="link" style={{ color: '#3c87f7', fontWeight: '700' }}>Save</ThemedText>
                    </Pressable>
                  </View>
                </ThemedView>
              ) : (
                <ThemedView type="backgroundElement" style={styles.row}>
                  <ThemedText style={{ flex: 1 }}>{item.text}</ThemedText>
                  <View style={styles.rowActions}>
                    <Pressable onPress={() => startEdit(item)} hitSlop={8} style={styles.actionBtn}>
                      <ThemedText type="link" style={{ color: '#3c87f7' }}>Edit</ThemedText>
                    </Pressable>
                    <Pressable onPress={() => confirmRemove(item)} hitSlop={8} style={styles.actionBtn}>
                      <ThemedText type="link" style={{ color: '#e5484d' }}>Delete</ThemedText>
                    </Pressable>
                  </View>
                </ThemedView>
              )
            }
          />
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safe: { flex: 1, width: '100%', maxWidth: MaxContentWidth, paddingHorizontal: Spacing.three, gap: Spacing.three },
  addRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two },
  input: { borderRadius: 14, paddingHorizontal: Spacing.three, fontSize: 16 },
  addInput: { flex: 1, minHeight: 44, maxHeight: 110, paddingTop: 12, paddingBottom: 12 },
  addBtn: {
    height: 44,
    paddingHorizontal: Spacing.four,
    borderRadius: 14,
    backgroundColor: '#3c87f7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: 14 },
  rowActions: { gap: Spacing.one, alignItems: 'flex-end' },
  actionBtn: { paddingVertical: Spacing.one, paddingHorizontal: Spacing.one },
  editCard: { gap: Spacing.two, padding: Spacing.three, borderRadius: 14 },
  editInput: { borderRadius: 10, padding: Spacing.two, fontSize: 16, minHeight: 60, maxHeight: 140 },
  editActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: Spacing.three },
});
