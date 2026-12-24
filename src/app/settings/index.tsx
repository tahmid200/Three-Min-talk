import { Link } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';

export default function SettingsScreen() {
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safe}>
        <ThemedText type="subtitle">Settings</ThemedText>

        <Link href="/settings/offline-words" asChild>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [styles.btn, pressed && { opacity: 0.7 }]}>
            <ThemedText type="smallBold" style={{ color: '#fff' }}>
              Offline words
            </ThemedText>
          </Pressable>
        </Link>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  safe: { flex: 1, width: '100%', maxWidth: MaxContentWidth, paddingHorizontal: Spacing.three, gap: Spacing.three },
  btn: { paddingVertical: 16, borderRadius: 14, alignItems: 'center', backgroundColor: '#3c87f7' },
});
