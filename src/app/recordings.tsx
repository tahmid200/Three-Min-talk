import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import * as Sharing from 'expo-sharing';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { deleteRecording, listRecordings, type Recording } from '@/lib/recordings';

function fmt(sec: number) {
  return `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
}

/** Accent colors that tell the two kinds of recording apart at a glance. */
const WORD_COLOR = '#3c87f7';
const INTERVIEW_COLOR = '#8e4ec6';

function Row({ item, onDelete }: { item: Recording; onDelete: () => void }) {
  const player = useAudioPlayer(item.uri);
  const status = useAudioPlayerStatus(player);

  const toggle = async () => {
    if (status.playing) {
      player.pause();
      return;
    }
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    if (status.duration > 0 && status.currentTime >= status.duration - 0.1) await player.seekTo(0);
    player.play();
  };

  const share = async () => {
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(item.uri);
    else Alert.alert('Sharing is not available on this device.');
  };

  const confirmDelete = () =>
    Alert.alert('Delete recording?', `"${item.word}" will be removed from this device.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: onDelete },
    ]);

  const isQuestion = item.kind === 'question';
  const accent = isQuestion ? INTERVIEW_COLOR : WORD_COLOR;

  return (
    <ThemedView type="backgroundElement" style={styles.row}>
      <View style={[styles.stripe, { backgroundColor: accent }]} />
      <Pressable onPress={toggle} style={[styles.play, { backgroundColor: accent }]}>
        <ThemedText style={{ color: '#fff' }}>{status.playing ? '❚❚' : '▶'}</ThemedText>
      </Pressable>
      <View style={{ flex: 1, gap: Spacing.half }}>
        <View style={[styles.badge, { backgroundColor: accent }]}>
          <ThemedText style={styles.badgeText}>{isQuestion ? 'INTERVIEW' : 'WORD'}</ThemedText>
        </View>
        {isQuestion ? (
          <ThemedText type="small" numberOfLines={2} style={styles.questionTitle}>
            {`\u201C${item.word}\u201D`}
          </ThemedText>
        ) : (
          <ThemedText type="smallBold" numberOfLines={1} style={{ textTransform: 'capitalize' }}>
            {item.word}
          </ThemedText>
        )}
        <ThemedText type="small" themeColor="textSecondary">
          {new Date(item.createdAt).toLocaleString()} · {fmt(status.playing ? status.currentTime : item.durationSec)}
        </ThemedText>
      </View>
      <Pressable onPress={share} hitSlop={8}>
        <ThemedText type="link">Share</ThemedText>
      </Pressable>
      <Pressable onPress={confirmDelete} hitSlop={8}>
        <ThemedText type="link" style={{ color: '#e5484d' }}>Delete</ThemedText>
      </Pressable>
    </ThemedView>
  );
}

type Filter = 'all' | 'word' | 'question';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'word', label: 'Random Words' },
  { key: 'question', label: 'Interview' },
];

export default function RecordingsScreen() {
  const [items, setItems] = useState<Recording[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const load = useCallback(() => {
    listRecordings().then(setItems);
  }, []);
  useFocusEffect(load);

  // Recordings saved before interview mode existed have no `kind`; they are random words.
  const visible = useMemo(
    () => (filter === 'all' ? items : items.filter((r) => (r.kind ?? 'word') === filter)),
    [items, filter],
  );

  const emptyText =
    items.length === 0
      ? 'No recordings yet. Finish a conversation to see it here.'
      : filter === 'question'
        ? 'No interview recordings yet.'
        : 'No random word recordings yet.';

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safe}>
        <ThemedText type="subtitle">Recordings</ThemedText>
        <View style={styles.filters}>
          {FILTERS.map(({ key, label }) => {
            const selected = filter === key;
            return (
              <Pressable
                key={key}
                onPress={() => setFilter(key)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={({ pressed }) => [
                  styles.filterBtn,
                  selected ? styles.filterOn : styles.filterOff,
                  pressed && { opacity: 0.7 },
                ]}>
                <ThemedText type="smallBold" style={selected ? { color: '#fff' } : undefined}>
                  {label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
        <FlatList
          data={visible}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ gap: Spacing.two, paddingBottom: BottomTabInset + Spacing.three }}
          ListEmptyComponent={<ThemedText themeColor="textSecondary">{emptyText}</ThemedText>}
          renderItem={({ item }) => (
            <Row
              item={item}
              onDelete={async () => {
                await deleteRecording(item.id);
                load();
              }}
            />
          )}
        />
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safe: { flex: 1, width: '100%', maxWidth: MaxContentWidth, paddingHorizontal: Spacing.three, gap: Spacing.three },
  filters: { flexDirection: 'row', gap: Spacing.two },
  filterBtn: { flex: 1, paddingVertical: 10, borderRadius: 14, alignItems: 'center' },
  filterOn: { backgroundColor: '#3c87f7' },
  filterOff: { backgroundColor: 'rgba(128,128,128,0.18)' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    paddingLeft: Spacing.three + 4,
    borderRadius: 14,
    overflow: 'hidden',
  },
  stripe: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  play: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '700', letterSpacing: 0.6, lineHeight: 14 },
  questionTitle: { fontWeight: '400', fontSize: 15, lineHeight: 21 },
});
