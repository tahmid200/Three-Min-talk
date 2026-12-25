import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';

export default function SettingsScreen() {
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safe}>
        <ThemedText type="subtitle">Settings</ThemedText>

        <Link href="/settings/offline-words" asChild>
          <Pressable accessibilityRole="button" style={({ pressed }) => pressed && { opacity: 0.7 }}>
            <ThemedView type="backgroundElement" style={styles.row}>
              <View style={{ flex: 1 }}>
                <ThemedText type="smallBold">Offline words</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  View, add or remove the words used offline
                </ThemedText>
              </View>
              <ThemedText themeColor="textSecondary">›</ThemedText>
            </ThemedView>
          </Pressable>
        </Link>

        <Link href="/settings/interview-questions" asChild>
          <Pressable accessibilityRole="button" style={({ pressed }) => pressed && { opacity: 0.7 }}>
            <ThemedView type="backgroundElement" style={styles.row}>
              <View style={{ flex: 1 }}>
                <ThemedText type="smallBold">Interview questions</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  View, add, edit or remove practice questions
                </ThemedText>
              </View>
              <ThemedText themeColor="textSecondary">›</ThemedText>
            </ThemedView>
          </Pressable>
        </Link>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safe: { flex: 1, width: '100%', maxWidth: MaxContentWidth, paddingHorizontal: Spacing.three, paddingBottom: BottomTabInset, gap: Spacing.three },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: 14 },
});
