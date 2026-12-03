import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { precalentarIA } from '../services/aiService';

export default function RootLayout() {
  useEffect(() => {
    // El modelo se empieza a cargar apenas abre la app, mientras el usuario
    // escucha el saludo y decide qué opción tocar.
    precalentarIA();
  }, []);

  return (
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="register" options={{ title: 'Crear Cuenta', presentation: 'modal' }} />
      <Stack.Screen name="dashboard" options={{ headerShown: false }} />
      <Stack.Screen name="red-familiar" options={{ headerShown: false }} />
      <Stack.Screen name="link-device" options={{ title: 'Vincular Dispositivo', presentation: 'modal' }} />
    </Stack>
  );
}