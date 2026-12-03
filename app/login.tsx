import React, { useState } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ActivityIndicator, Alert } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cargando, setCargando] = useState(false);
  
  const API_URL = 'https://visiguide-backend.onrender.com';

  const iniciarSesion = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Por favor ingresa tu correo y contraseña.');
      return;
    }

    setCargando(true);
    try {
      const respuesta = await fetch(`${API_URL}/api/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      
      const datos = await respuesta.json();
      
      if (respuesta.ok) {
        // Redirige al Dashboard y le pasa el emailUsuario para que cargue sus datos
        router.replace({ 
          pathname: '/dashboard', 
          params: { emailUsuario: email } 
        });
      } else {
        Alert.alert('Acceso Denegado', datos.error || 'Correo o contraseña incorrectos.');
      }
    } catch (error) {
      Alert.alert('Error de red', 'No se pudo conectar al servidor.');
    } finally {
      setCargando(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
        <Ionicons name="arrow-back" size={28} color="#1F2937" />
      </TouchableOpacity>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.content}>
        <Ionicons name="person-circle-outline" size={80} color="#2563EB" style={styles.icon} />
        <Text style={styles.title}>Iniciar Sesión</Text>
        <Text style={styles.subtitle}>Ingresa a tu panel de monitoreo familiar</Text>

        <View style={styles.inputContainer}>
          <Ionicons name="mail-outline" size={24} color="#6B7280" style={styles.inputIcon} />
          <TextInput
            style={styles.input}
            placeholder="Correo electrónico"
            placeholderTextColor="#9CA3AF"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
        </View>

        <View style={styles.inputContainer}>
          <Ionicons name="lock-closed-outline" size={24} color="#6B7280" style={styles.inputIcon} />
          <TextInput
            style={styles.input}
            placeholder="Contraseña"
            placeholderTextColor="#9CA3AF"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />
        </View>

        {cargando ? (
          <ActivityIndicator size="large" color="#2563EB" style={{ marginVertical: 20 }} />
        ) : (
          <TouchableOpacity style={styles.loginButton} onPress={iniciarSesion}>
            <Text style={styles.loginButtonText}>Ingresar</Text>
            <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        )}

        <TouchableOpacity style={styles.registerLink} onPress={() => router.push('/register')}>
          <Text style={styles.registerText}>¿No tienes cuenta? <Text style={styles.registerTextBold}>Regístrate aquí</Text></Text>
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  backButton: { padding: 20 },
  content: { flex: 1, justifyContent: 'center', paddingHorizontal: 30, paddingBottom: 50 },
  icon: { alignSelf: 'center', marginBottom: 20 },
  title: { fontSize: 28, fontWeight: '900', color: '#111827', textAlign: 'center' },
  subtitle: { fontSize: 16, color: '#6B7280', textAlign: 'center', marginTop: 10, marginBottom: 40 },
  inputContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F3F4F6', borderRadius: 12, paddingHorizontal: 15, marginBottom: 16, borderWidth: 1, borderColor: '#E5E7EB' },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, height: 55, fontSize: 16, color: '#1F2937' },
  loginButton: { flexDirection: 'row', backgroundColor: '#2563EB', paddingVertical: 16, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginTop: 10 },
  loginButtonText: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold', marginRight: 10 },
  registerLink: { marginTop: 25, alignItems: 'center' },
  registerText: { color: '#6B7280', fontSize: 15 },
  registerTextBold: { color: '#2563EB', fontWeight: 'bold' }
});