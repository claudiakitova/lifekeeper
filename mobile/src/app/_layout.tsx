import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LifeProvider } from '../ui/LifeContext';
import { useColors } from '../ui/theme';

export default function Layout() {
  const c = useColors();
  return (
    <SafeAreaProvider>
      <LifeProvider>
        <StatusBar style="auto" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: c.bg },
            headerTintColor: c.accent,
            headerTitleStyle: { color: c.ink },
            headerShadowVisible: false,
            headerBackTitle: 'Back',
            contentStyle: { backgroundColor: c.bg },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Back' }} />
          <Stack.Screen name="year/[year]" options={{ title: '' }} />
          <Stack.Screen name="month/[month]" options={{ title: '' }} />
          <Stack.Screen name="photo/[id]" options={{ title: '' }} />
          <Stack.Screen name="homes" options={{ title: 'Where I lived' }} />
          <Stack.Screen name="more" options={{ title: 'Add chats, posts, music' }} />
          <Stack.Screen name="add" options={{ title: 'From my computer' }} />
          <Stack.Screen name="note" options={{ presentation: 'modal', title: 'A note of my own' }} />
        </Stack>
      </LifeProvider>
    </SafeAreaProvider>
  );
}
