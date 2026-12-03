import React, { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Switch, Dimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import * as Speech from 'expo-speech';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

const { height } = Dimensions.get('window');

export default function HomeScreen() {
  const [asistenteVoz, setAsistenteVoz] = useState(true);

  useFocusEffect(
    React.useCallback(() => {
      if (asistenteVoz) {
        Speech.stop();
        Speech.speak(
          'Bienvenido a VisiGuide. Toca cualquier parte de arriba para iniciar el bastón. Toca la parte de abajo para el menú familiar.',
          { language: 'es-MX', rate: 1.0, pitch: 1.0 }
        );
      }
      return () => Speech.stop();
    }, [asistenteVoz])
  );

  const irABaston = () => {
    Speech.stop();
    if (asistenteVoz) Speech.speak('Abriendo cámara del bastón inteligente.', { language: 'es-MX' });
    router.push('/baston'); 
  };

  const irAFamilia = () => {
    Speech.stop();
    if (asistenteVoz) Speech.speak('Abriendo panel de monitoreo familiar.', { language: 'es-MX' });
    router.push('/login'); 
  };

  const toggleVoz = (valor) => {
    setAsistenteVoz(valor);
    Speech.stop();
    if (valor) {
      Speech.speak('Asistente de voz activado.', { language: 'es-MX' });
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTextContainer}>
          <Text style={styles.title}>VisiGuide</Text>
          <Text style={styles.subtitle}>Modo Accesible</Text>
        </View>
        <View style={styles.toggleContainer} accessible={true} accessibilityLabel="Activar o desactivar instrucciones por voz">
          <Ionicons name={asistenteVoz ? "volume-high" : "volume-mute"} size={24} color={asistenteVoz ? "#2563EB" : "#9CA3AF"} />
          <Switch
            trackColor={{ false: "#D1D5DB", true: "#BFDBFE" }}
            thumbColor={asistenteVoz ? "#2563EB" : "#F3F4F6"}
            onValueChange={toggleVoz}
            value={asistenteVoz}
            style={{ marginLeft: 8 }}
          />
        </View>
      </View>

      <TouchableOpacity 
        style={[styles.blindZone, styles.bastonZone]} 
        onPress={irABaston}
        accessible={true}
        accessibilityRole="button"
        accessibilityLabel="Iniciar Bastón Inteligente"
        accessibilityHint="Toca dos veces para abrir la cámara de detección de obstáculos"
      >
        <Ionicons name="scan-circle" size={80} color="#FFFFFF" />
        <Text style={styles.zoneTitle}>BASTÓN IA</Text>
        <Text style={styles.zoneDesc}>Tocar aquí para escanear</Text>
      </TouchableOpacity>

      <TouchableOpacity 
        style={[styles.blindZone, styles.familyZone]} 
        onPress={irAFamilia}
        accessible={true}
        accessibilityRole="button"
        accessibilityLabel="Entrar a Familia"
        accessibilityHint="Toca dos veces para ver el panel de monitoreo y alertas"
      >
        <Ionicons name="people" size={80} color="#1F2937" />
        <Text style={[styles.zoneTitle, { color: '#1F2937' }]}>FAMILIA</Text>
        <Text style={[styles.zoneDesc, { color: '#4B5563' }]}>Panel de monitoreo</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 15, backgroundColor: '#FFFFFF',
    borderBottomWidth: 1, borderBottomColor: '#E5E7EB',
  },
  headerTextContainer: { flexDirection: 'column' },
  title: { fontSize: 24, fontWeight: '900', color: '#111827' },
  subtitle: { fontSize: 14, color: '#6B7280', fontWeight: '600' },
  toggleContainer: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#F3F4F6',
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20,
  },
  blindZone: {
    flex: 1, justifyContent: 'center', alignItems: 'center', margin: 15, borderRadius: 30,
    shadowColor: "#000", shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1, shadowRadius: 12, elevation: 5,
  },
  bastonZone: { backgroundColor: '#2563EB' },
  familyZone: { backgroundColor: '#F3F4F6', borderWidth: 2, borderColor: '#E5E7EB' },
  zoneTitle: { fontSize: 32, fontWeight: '900', color: '#FFFFFF', marginTop: 15, letterSpacing: 1 },
  zoneDesc: { fontSize: 16, color: '#DBEAFE', marginTop: 5, fontWeight: '600' }
});