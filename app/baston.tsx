import React, { useEffect, useState, useRef } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Dimensions } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location'; 
// NUEVA IMPORTACIÓN: Herramienta para comprimir la imagen
import * as ImageManipulator from 'expo-image-manipulator';

import * as tf from '@tensorflow/tfjs';
import { decodeJpeg } from '@tensorflow/tfjs-react-native';
import * as cocoSsd from '@tensorflow-models/coco-ssd';

import { sendEmergencyAlert } from '../services/locationService';

const { width, height } = Dimensions.get('window');
const CLASES_PELIGROSAS = ['car', 'bus', 'truck', 'motorcycle', 'bicycle'];

export default function BastonScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [locPermission, requestLocPermission] = Location.useForegroundPermissions(); 
  
  const cameraRef = useRef<CameraView>(null);
  const [iaLista, setIaLista] = useState(false);
  const [modelo, setModelo] = useState<cocoSsd.ObjectDetection | null>(null);
  const [estadoEntorno, setEstadoEntorno] = useState('Iniciando motor de IA...');
  const [ultimoPeligro, setUltimoPeligro] = useState('');
  
  const [objetosDetectados, setObjetosDetectados] = useState('Esperando escaneo...');
  
  const escaneandoRef = useRef(false);
  const [escaneando, setEscaneando] = useState(false);
  
  const tiempoUltimaAlerta = useRef(0);
  const codigoBaston = 'VG-12345678';

  useEffect(() => {
    let montado = true;
    if (!locPermission?.granted) requestLocPermission();

    const inicializarIA = async () => {
      try {
        await tf.ready();
        if (montado) setEstadoEntorno('Motor listo. Cargando modelo visual...');
        const modeloCargado = await cocoSsd.load({ base: 'lite_mobilenet_v2' });
        if (montado) {
          setModelo(modeloCargado);
          setIaLista(true);
          setEstadoEntorno('Sistema Listo. Presiona Iniciar Escaneo.');
        }
      } catch (error) {
        console.error('Error al inicializar la IA:', error);
      }
    };

    inicializarIA();
    return () => { montado = false; escaneandoRef.current = false; };
  }, [locPermission]);

  const reportarPeligro = (claseObjeto: string) => {
    const ahora = Date.now();
    if (ahora - tiempoUltimaAlerta.current < 10000) {
      return; 
    }
    tiempoUltimaAlerta.current = ahora;

    const mensajeAlerta = `Riesgo de colisión con: ${claseObjeto.toUpperCase()}`;
    sendEmergencyAlert(codigoBaston, 'IA_Vision', mensajeAlerta);
    setEstadoEntorno('🚨 Alerta enviada a familiares');
  };

  const cicloAnalisis = async () => {
    if (!escaneandoRef.current || !cameraRef.current || !modelo) return;

    try {
      // 1. Tomamos la foto normal
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.1, skipProcessing: true });
      
      if (photo && photo.uri) {
        setObjetosDetectados('Comprimiendo imagen...');

        // 2. SOLUCIÓN: Redimensionamos la foto a 300px para no ahogar al teléfono
        const resizedPhoto = await ImageManipulator.manipulateAsync(
          photo.uri,
          [{ resize: { width: 600 } }], 
          { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
        );

        setObjetosDetectados('Analizando tensores...');

        // 3. Le pasamos la imagen pequeña y procesable a TensorFlow
        const respuesta = await fetch(resizedPhoto.uri);
        const buffer = await respuesta.arrayBuffer();
        const imageTensor = decodeJpeg(new Uint8Array(buffer));
        
        const predicciones = await modelo.detect(imageTensor);
        
        if (predicciones.length > 0) {
           const objetosVistos = predicciones.map(p => `${p.class} (${Math.round(p.score * 100)}%)`).join(', ');
           console.log(`👁️ IA detecta: ${objetosVistos}`);
           setObjetosDetectados(`Viendo: ${objetosVistos}`);
        } else {
           console.log(`👀 IA analizando... (ningún objeto claro)`);
           setObjetosDetectados('Buscando objetos...');
        }

        const peligros = predicciones.filter(p => CLASES_PELIGROSAS.includes(p.class));

        if (peligros.length > 0) {
          const peligroPrincipal = peligros[0];
          
          // Como la imagen ahora mide 300px, ajustamos el tamaño de detección
          const [x, y, w, h] = peligroPrincipal.bbox;
          if (w > 80 || h > 80) { 
            setUltimoPeligro(`¡${peligroPrincipal.class.toUpperCase()} MUY CERCA!`);
            reportarPeligro(peligroPrincipal.class);
          } else {
            setUltimoPeligro(`${peligroPrincipal.class} detectado a lo lejos.`);
          }
        } else {
          setUltimoPeligro('Camino despejado');
        }
        
        // Es MUY importante borrar la memoria del tensor para que no se trabe después de unos minutos
        tf.dispose(imageTensor);
      }
    } catch (error) {
      console.log('⚠️ Error procesando frame de la cámara:', error);
      setObjetosDetectados('Reintentando...');
    }

    // Volvemos a llamar al ciclo después de terminar de procesar
    if (escaneandoRef.current) setTimeout(cicloAnalisis, 1000); 
  };

  const toggleEscaneo = () => {
    escaneandoRef.current = !escaneandoRef.current;
    setEscaneando(escaneandoRef.current);
    
    if (escaneandoRef.current) {
      setEstadoEntorno('Analizando entorno...');
      setObjetosDetectados('Iniciando captura...');
      cicloAnalisis();
    } else {
      setEstadoEntorno('Escaneo en pausa.');
      setUltimoPeligro('');
      setObjetosDetectados('Esperando escaneo...');
    }
  };

  if (!permission) return <View style={styles.container} />;
  
  if (!permission.granted) {
    return (
      <View style={styles.permissionContainer}>
        <Ionicons name="camera-outline" size={60} color="#4B5563" />
        <Text style={styles.permissionText}>VisiGuide necesita acceso a la cámara.</Text>
        <TouchableOpacity style={styles.permissionButton} onPress={requestPermission}>
          <Text style={styles.permissionButtonText}>Otorgar Permisos</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView ref={cameraRef} style={styles.camera} facing="back" />
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.backButton} onPress={() => { escaneandoRef.current = false; router.replace('/'); }}>
          <Ionicons name="arrow-back-circle" size={40} color="#FFFFFF" />
          <Text style={styles.backText}>Salir</Text>
        </TouchableOpacity>
        
        <View style={styles.indicatorContainer}>
          <Ionicons name={ultimoPeligro.includes('MUY CERCA') ? "warning" : "scan-outline"} size={80} color={ultimoPeligro.includes('MUY CERCA') ? "#EF4444" : "#10B981"} />
          <Text style={[styles.scanText, { color: ultimoPeligro.includes('MUY CERCA') ? '#EF4444' : '#10B981', textAlign: 'center' }]}>
            {ultimoPeligro.includes('MUY CERCA') ? '¡ALERTA!' : (escaneando ? 'ESCANEANDO' : 'LISTO')}
          </Text>
          <Text style={styles.scanSubText}>{ultimoPeligro || estadoEntorno}</Text>
          
          {escaneando && (
            <View style={styles.debugBox}>
              <Text style={styles.debugText}>{objetosDetectados}</Text>
            </View>
          )}
        </View>

        <TouchableOpacity style={[styles.simulateButton, { backgroundColor: escaneando ? '#EF4444' : '#2563EB', opacity: iaLista ? 1 : 0.5 }]} onPress={toggleEscaneo} disabled={!iaLista}>
          <Ionicons name={escaneando ? "stop-circle" : "play-circle"} size={28} color="#FFFFFF" />
          <Text style={styles.simulateButtonText}>{!iaLista ? 'Cargando Motor IA...' : (escaneando ? 'Detener Escaneo' : 'Iniciar Escaneo IA')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  camera: { ...StyleSheet.absoluteFillObject },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.2)', justifyContent: 'space-between', padding: 20, paddingTop: 50 },
  backButton: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start' },
  backText: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold', marginLeft: 8 },
  indicatorContainer: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.7)', padding: 20, borderRadius: 20 },
  scanText: { fontSize: 24, fontWeight: '900', marginTop: 10, letterSpacing: 2 },
  scanSubText: { color: '#FFFFFF', fontSize: 16, marginTop: 5, textAlign: 'center', fontWeight: '600' },
  debugBox: { marginTop: 15, padding: 10, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 8, width: '100%' },
  debugText: { color: '#FCD34D', fontSize: 14, textAlign: 'center', fontWeight: 'bold' },
  simulateButton: { flexDirection: 'row', paddingVertical: 18, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginBottom: 30 },
  simulateButtonText: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold', marginLeft: 10 },
  permissionContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F3F4F6', padding: 20 },
  permissionText: { fontSize: 16, color: '#4B5563', textAlign: 'center', marginVertical: 20 },
  permissionButton: { backgroundColor: '#2563EB', paddingVertical: 14, paddingHorizontal: 30, borderRadius: 12 },
  permissionButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' }
});