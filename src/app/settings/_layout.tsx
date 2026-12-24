import { Stack } from 'expo-router';

export default function SettingsLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="offline-words" options={{ title: 'Offline words', headerBackTitle: 'Settings' }} />
    </Stack>
  );
}
