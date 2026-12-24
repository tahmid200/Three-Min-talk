import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import * as Sharing from 'expo-sharing';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { deleteRecording, listRecordings, type Recording } from '@/lib/recordings';

function fmt(sec: number) {
  return `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
}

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

  return (
    <ThemedView type="backgroundElement" style={styles.row}>
      <Pressable onPress={toggle} style={styles.play}>
        <ThemedText style={{ color: '#fff' }}>{status.playing ? '❚❚' : '▶'}</ThemedText>
      </Pressable>
      <View style={{ flex: 1 }}>
        <ThemedText type="smallBold" style={{ textTransform: 'capitalize' }}>
          {item.word}
        </ThemedText>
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

export default function RecordingsScreen() {
  const [items, setItems] = useState<Recording[]>([]);
  const load = useCallback(() => {
    listRecordings().then(setItems);
  }, []);
  useFocusEffect(load);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safe}>
        <ThemedText type="subtitle">Recordings</ThemedText>
        <FlatList
          data={items}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ gap: Spacing.two, paddingBottom: BottomTabInset + Spacing.three }}
          ListEmptyComponent={
            <ThemedText themeColor="textSecondary">No recordings yet. Finish a conversation to see it here.</ThemedText>
          }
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
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: 14 },
  play: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#3c87f7', alignItems: 'center', justifyContent: 'center' },
});
