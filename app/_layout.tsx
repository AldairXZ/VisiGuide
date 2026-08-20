import { Stack } from 'expo-router';

export default function RootLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="register" options={{ title: 'Crear Cuenta', presentation: 'modal' }} />
      <Stack.Screen name="dashboard" options={{ headerShown: false }} />
      <Stack.Screen name="link-device" options={{ title: 'Vincular Dispositivo', presentation: 'modal' }} />
    </Stack>
  );
}