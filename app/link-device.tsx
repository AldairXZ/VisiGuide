import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
// IMPORTAMOS EL STACK AQUÍ
import { router, useLocalSearchParams, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function LinkDeviceScreen() {
  const [serialCode, setSerialCode] = useState('');
  const [cargando, setCargando] = useState(false);
  const [misBastones, setMisBastones] = useState([]);
  const [cargandoLista, setCargandoLista] = useState(true);

  const { emailUsuario } = useLocalSearchParams();
  const API_URL = 'https://visiguide-backend.onrender.com';

  useEffect(() => {
    if (emailUsuario) obtenerMisBastones();
  }, [emailUsuario]);

  const obtenerMisBastones = async () => {
    try {
      const respuesta = await fetch(`${API_URL}/api/mis-bastones/${emailUsuario}`);
      const datos = await respuesta.json();
      if (respuesta.ok) setMisBastones(datos);
    } catch (error) {
      console.error(error);
    } finally {
      setCargandoLista(false);
    }
  };

  const handleLink = async () => {
    if (!serialCode) return Alert.alert('Error', 'Ingresa un código.');
    setCargando(true);
    try {
      const respuesta = await fetch(`${API_URL}/api/vincular`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo_serie: serialCode, email_usuario: emailUsuario, parentesco: 'Familiar' }),
      });
      if (respuesta.ok) {
        Alert.alert('¡Éxito!', 'Bastón vinculado.');
        setSerialCode('');
        obtenerMisBastones();
      } else {
        const datos = await respuesta.json();
        Alert.alert('Aviso', datos.error);
      }
    } catch (error) {
      Alert.alert('Error', 'Sin conexión.');
    } finally {
      setCargando(false);
    }
  };

  const confirmarDesvinculacion = (codigo) => {
    Alert.alert(
      "Eliminar dispositivo",
      `¿Estás seguro de que deseas dejar de recibir alertas del bastón ${codigo}?`,
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Sí, desvincular", style: "destructive", onPress: () => handleDesvincular(codigo) }
      ]
    );
  };

  const handleDesvincular = async (codigo) => {
    setCargandoLista(true);
    try {
      const respuesta = await fetch(`${API_URL}/api/desvincular`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo_serie: codigo, email_usuario: emailUsuario }),
      });
      if (respuesta.ok) {
        obtenerMisBastones();
      } else {
        Alert.alert('Error', 'No se pudo desvincular.');
        setCargandoLista(false);
      }
    } catch (error) {
      Alert.alert('Error', 'Sin conexión.');
      setCargandoLista(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* AQUÍ ESTÁ LA LÍNEA QUE ESCONDE LA CABECERA POR DEFECTO */}
      <Stack.Screen options={{ headerShown: false }} />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
              <Ionicons name="chevron-back" size={28} color="#1F2937" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Mis Dispositivos</Text>
            <View style={{ width: 28 }} /> 
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Bastones Vinculados</Text>
            {cargandoLista ? (
              <ActivityIndicator size="small" color="#2563EB" style={{ marginTop: 20 }} />
            ) : misBastones.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="hardware-chip-outline" size={40} color="#9CA3AF" />
                <Text style={styles.emptyText}>No tienes dispositivos.</Text>
              </View>
            ) : (
              misBastones.map((baston, index) => (
                <View key={index} style={styles.deviceCard}>
                  <View style={styles.deviceIcon}>
                    <Ionicons name="hardware-chip" size={28} color="#2563EB" />
                  </View>
                  <View style={styles.deviceInfo}>
                    <Text style={styles.deviceCode}>{baston.codigo_serie}</Text>
                    <Text style={styles.deviceRole}>Vinculado como: {baston.parentesco}</Text>
                  </View>
                  {/* BOTÓN DE ELIMINAR */}
                  <TouchableOpacity 
                    style={styles.deleteButton} 
                    onPress={() => confirmarDesvinculacion(baston.codigo_serie)}
                  >
                    <Ionicons name="trash-outline" size={22} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              ))
            )}
          </View>

          <View style={styles.divider} />

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Vincular Nuevo</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="barcode-outline" size={24} color="#6B7280" style={styles.inputIcon} />
              <TextInput style={styles.input} placeholder="Ej. VG-12345678" autoCapitalize="characters" value={serialCode} onChangeText={setSerialCode} editable={!cargando} />
            </View>
            {cargando ? (
              <ActivityIndicator size="large" color="#2563EB" style={{ marginVertical: 20 }} />
            ) : (
              <TouchableOpacity style={styles.button} onPress={handleLink}>
                <Text style={styles.buttonText}>Vincular Dispositivo</Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F9FAFB' },
  scrollContainer: { paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: Platform.OS === 'android' ? 15 : 0, paddingBottom: 15, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  backButton: { padding: 5 },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#1F2937' },
  section: { paddingHorizontal: 20, paddingTop: 25 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: '#1F2937', marginBottom: 15 },
  deviceCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', padding: 16, borderRadius: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2, borderWidth: 1, borderColor: '#E5E7EB' },
  deviceIcon: { width: 50, height: 50, borderRadius: 12, backgroundColor: '#DBEAFE', justifyContent: 'center', alignItems: 'center', marginRight: 15 },
  deviceInfo: { flex: 1 },
  deviceCode: { fontSize: 16, fontWeight: '700', color: '#1F2937', marginBottom: 4 },
  deviceRole: { fontSize: 13, color: '#6B7280' },
  deleteButton: { padding: 8, backgroundColor: '#FEE2E2', borderRadius: 8 },
  emptyCard: { alignItems: 'center', backgroundColor: '#F3F4F6', padding: 20, borderRadius: 16, borderStyle: 'dashed', borderWidth: 2, borderColor: '#D1D5DB' },
  emptyText: { color: '#6B7280', marginTop: 10, fontWeight: '500' },
  divider: { height: 1, backgroundColor: '#E5E7EB', marginVertical: 10, marginHorizontal: 20 },
  inputContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 16, marginBottom: 20, paddingHorizontal: 15, borderWidth: 1, borderColor: '#D1D5DB' },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, paddingVertical: 16, fontSize: 16, color: '#1F2937', fontWeight: '600', letterSpacing: 1 },
  button: { flexDirection: 'row', backgroundColor: '#2563EB', paddingVertical: 16, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 16 },
});