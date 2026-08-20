import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
// IMPORTAMOS EL STACK AQUÍ
import { router, useLocalSearchParams, useFocusEffect, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function RedFamiliarScreen() {
  const [miembros, setMiembros] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [codigoBaston, setCodigoBaston] = useState(null);

  const { emailUsuario } = useLocalSearchParams();
  const API_URL = 'https://visiguide-backend.onrender.com';

  useFocusEffect(
    useCallback(() => {
      if (emailUsuario) {
        obtenerDatos();
      }
    }, [emailUsuario])
  );

  const obtenerDatos = async () => {
    setCargando(true);
    try {
      const resBastones = await fetch(`${API_URL}/api/mis-bastones/${emailUsuario}`);
      if (!resBastones.ok) throw new Error('Error al buscar bastones');
      const bastones = await resBastones.json();

      if (bastones.length > 0) {
        const miCodigo = bastones[0].codigo_serie;
        setCodigoBaston(miCodigo);

        const resRed = await fetch(`${API_URL}/api/red-familiar/${miCodigo}`);
        if (resRed.ok) {
          const red = await resRed.json();
          setMiembros(red);
        }
      } else {
        setCodigoBaston(null);
        setMiembros([]);
      }
    } catch (error) {
      console.log('Error de red:', error);
    } finally {
      setCargando(false);
    }
  };

  const renderMiembro = ({ item, index }) => {
    const esAdmin = index === 0;
    return (
      <View style={styles.card}>
        <View style={styles.avatarContainer}>
          <Ionicons name="person" size={24} color={esAdmin ? '#2563EB' : '#6B7280'} />
        </View>
        <View style={styles.infoContainer}>
          <Text style={styles.nombre}>{item.nombre}</Text>
          <Text style={styles.rol}>{item.parentesco || 'Familiar / Cuidador'}</Text>
        </View>
        {esAdmin && (
          <View style={styles.badgeAdmin}>
            <Text style={styles.badgeText}>Admin</Text>
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* AQUÍ ESTÁ LA LÍNEA QUE ESCONDE LA CABECERA POR DEFECTO */}
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={28} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Círculo de Cuidado</Text>
        <View style={{ width: 28 }} /> 
      </View>

      <View style={styles.container}>
        <Text style={styles.subtitle}>
          {codigoBaston ? `Personas vinculadas al bastón ${codigoBaston}` : 'Gestión de tu red de seguridad'}
        </Text>

        {cargando ? (
          <ActivityIndicator size="large" color="#2563EB" style={{ marginTop: 40 }} />
        ) : !codigoBaston ? (
          <View style={styles.emptyState}>
            <Ionicons name="hardware-chip-outline" size={60} color="#9CA3AF" />
            <Text style={[styles.emptyText, { fontWeight: 'bold', color: '#4B5563' }]}>No hay bastones vinculados</Text>
            <Text style={styles.emptyText}>Vincula un dispositivo primero para poder agregar familiares.</Text>
          </View>
        ) : (
          <FlatList
            data={miembros}
            keyExtractor={(item, index) => index.toString()}
            renderItem={renderMiembro}
            contentContainerStyle={styles.listContainer}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Ionicons name="people-outline" size={60} color="#9CA3AF" />
                <Text style={styles.emptyText}>Aún no hay más familiares vinculados a este dispositivo.</Text>
              </View>
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F9FAFB' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: Platform.OS === 'android' ? 15 : 0, paddingBottom: 15, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  backButton: { padding: 5 },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#1F2937' },
  container: { flex: 1, paddingHorizontal: 20, paddingTop: 20 },
  subtitle: { fontSize: 15, color: '#6B7280', marginBottom: 25, lineHeight: 22 },
  listContainer: { paddingBottom: 40 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', padding: 16, borderRadius: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  avatarContainer: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#F3F4F6', justifyContent: 'center', alignItems: 'center', marginRight: 15 },
  infoContainer: { flex: 1 },
  nombre: { fontSize: 17, fontWeight: '600', color: '#1F2937', marginBottom: 4 },
  rol: { fontSize: 14, color: '#6B7280' },
  badgeAdmin: { backgroundColor: '#DBEAFE', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  badgeText: { color: '#1D4ED8', fontSize: 12, fontWeight: '700' },
  emptyState: { alignItems: 'center', marginTop: 60, paddingHorizontal: 20 },
  emptyText: { textAlign: 'center', color: '#6B7280', fontSize: 16, marginTop: 15, lineHeight: 22 }
});