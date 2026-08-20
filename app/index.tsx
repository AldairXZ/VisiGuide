import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function IndexScreen() {
  // Eliminamos 'baston' del estado porque ahora tiene su propia pantalla
  const [modo, setModo] = useState<'seleccion' | 'familiar'>('seleccion');
  
  // Estados originales de tu Login
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cargando, setCargando] = useState(false);

  const API_URL = 'https://visiguide-backend.onrender.com';

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Por favor ingresa tus credenciales.');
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
        router.replace({ 
          pathname: '/dashboard', 
          params: { emailUsuario: datos.usuario.email } 
        }); 
      } else {
        Alert.alert('Aviso', datos.error);
      }
    } catch (error) {
      Alert.alert('Error de red', 'No se pudo conectar al servidor.');
    } finally {
      setCargando(false);
    }
  };

  // --- VISTA 1: SELECCIÓN DE MODO ---
  if (modo === 'seleccion') {
    return (
      <View style={styles.container}>
        <View style={styles.logoContainer}>
          <Ionicons name="eye" size={90} color="#2563EB" />
          <Text style={styles.title}>VisiGuide</Text>
          <Text style={styles.subtitle}>Selecciona tu modo de uso</Text>
        </View>

        <View style={styles.selectionContainer}>
          {/* Navega directamente a la nueva pantalla baston.tsx */}
          <TouchableOpacity 
            style={[styles.modeButton, { backgroundColor: '#1F2937' }]} 
            onPress={() => router.push('/baston')}
          >
            <Ionicons name="scan-outline" size={40} color="#FFFFFF" style={{ marginBottom: 10 }} />
            <Text style={styles.modeButtonText}>Modo Bastón</Text>
            <Text style={styles.modeButtonSubText}>Cámara, IA y Detección</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.modeButton, { backgroundColor: '#2563EB' }]} 
            onPress={() => setModo('familiar')}
          >
            <Ionicons name="people-outline" size={40} color="#FFFFFF" style={{ marginBottom: 10 }} />
            <Text style={styles.modeButtonText}>Modo Familiar</Text>
            <Text style={styles.modeButtonSubText}>Monitoreo y Alertas</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // --- VISTA 2: INICIO DE SESIÓN (Modo Familiar) ---
  if (modo === 'familiar') {
    return (
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
        {/* Botón para regresar a la selección */}
        <TouchableOpacity style={styles.backButton} onPress={() => setModo('seleccion')}>
          <Ionicons name="arrow-back" size={28} color="#1F2937" />
        </TouchableOpacity>

        <View style={styles.logoContainerLogin}>
          <Ionicons name="people-circle-outline" size={70} color="#2563EB" />
          <Text style={styles.titleLogin}>Acceso Familiar</Text>
          <Text style={styles.subtitle}>Monitoreo inteligente</Text>
        </View>

        <View style={styles.formContainer}>
          <View style={styles.inputContainer}>
            <Ionicons name="mail-outline" size={20} color="#6B7280" style={styles.icon} />
            <TextInput 
              style={styles.input} 
              placeholder="Correo electrónico" 
              placeholderTextColor="#9CA3AF"
              keyboardType="email-address" 
              autoCapitalize="none" 
              value={email} 
              onChangeText={setEmail} 
            />
          </View>

          <View style={styles.inputContainer}>
            <Ionicons name="lock-closed-outline" size={20} color="#6B7280" style={styles.icon} />
            <TextInput 
              style={styles.input} 
              placeholder="Contraseña" 
              placeholderTextColor="#9CA3AF"
              secureTextEntry 
              value={password} 
              onChangeText={setPassword} 
            />
          </View>

          {cargando ? (
            <ActivityIndicator size="large" color="#2563EB" style={{ marginTop: 20 }} />
          ) : (
            <TouchableOpacity style={styles.button} onPress={handleLogin}>
              <Text style={styles.buttonText}>Ingresar</Text>
              <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.registerButton} onPress={() => router.push('/register')}>
            <Text style={styles.registerText}>¿No tienes cuenta? <Text style={styles.registerTextBold}>Regístrate aquí</Text></Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    );
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F4F6', justifyContent: 'center' },
  
  // Estilos de la Pantalla de Selección
  selectionContainer: { paddingHorizontal: 20, marginTop: 20 },
  modeButton: { 
    paddingVertical: 30, 
    borderRadius: 20, 
    alignItems: 'center', 
    marginBottom: 20,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 5, elevation: 5 
  },
  modeButtonText: { color: '#FFFFFF', fontSize: 22, fontWeight: 'bold' },
  modeButtonSubText: { color: '#D1D5DB', fontSize: 14, marginTop: 5 },

  // Estilos del Login
  backButton: { position: 'absolute', top: 50, left: 20, zIndex: 10, padding: 10 },
  logoContainer: { alignItems: 'center', marginBottom: 30 },
  logoContainerLogin: { alignItems: 'center', marginBottom: 40 },
  title: { fontSize: 38, fontWeight: '900', color: '#1F2937', marginTop: 10, letterSpacing: 0.5 },
  titleLogin: { fontSize: 32, fontWeight: '800', color: '#1F2937', marginTop: 10 },
  subtitle: { fontSize: 16, color: '#6B7280', marginTop: 5 },
  
  formContainer: { paddingHorizontal: 30 },
  inputContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 12, marginBottom: 16, paddingHorizontal: 15, borderWidth: 1, borderColor: '#E5E7EB', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 2, elevation: 1 },
  icon: { marginRight: 10 },
  input: { flex: 1, paddingVertical: 16, fontSize: 16, color: '#1F2937' },
  button: { flexDirection: 'row', backgroundColor: '#2563EB', paddingVertical: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 10, shadowColor: '#2563EB', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 5, elevation: 4 },
  buttonText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 18, marginRight: 8 },
  registerButton: { marginTop: 30, alignItems: 'center', padding: 10 },
  registerText: { color: '#6B7280', fontSize: 15 },
  registerTextBold: { color: '#2563EB', fontWeight: '700' }
});