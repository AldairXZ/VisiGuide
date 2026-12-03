import React, { useEffect, useState, useRef } from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location'; 
import * as ImageManipulator from 'expo-image-manipulator';
import * as Speech from 'expo-speech';
import * as tf from '@tensorflow/tfjs';
import { decodeJpeg } from '@tensorflow/tfjs-react-native';
import { getModelo, type Predictor } from '../services/aiService';
import { sendEmergencyAlert } from '../services/locationService';

// Ajustables en el dispositivo de la demo.
const UMBRAL_SCORE = 0.5;          // score mínimo para mostrar/confirmar un objeto
const MIN_SCORE_MODELO = 0.45;     // umbral que se le pasa al modelo (NMS)
const HISTORIAL_FRAMES = 3;        // votación temporal
const VOTOS_NECESARIOS = 2;
const AREA_MINIMA_CERCA = 0.06;    // parte del area del frame que ocupa el objeto
const ALTURA_CERCA = 0.78;         // borde inferior del bbox dentro del frame
const INTERVALO_NORMAL = 1000;    // ms entre capturas cuando no hay peligro
const INTERVALO_ALERTA = 1500;    // ms cuando acaba de haber una alerta

const CLASES_PELIGROSAS = [
  'person', 'car', 'bus', 'truck', 'motorcycle', 'bicycle',
  'dog', 'cat', 'fire hydrant', 'stop sign', 'parking meter', 
  'bench', 'chair', 'potted plant', 'backpack', 'umbrella'
];

const TRADUCCIONES: { [key: string]: string } = {
  'person': 'persona',
  'car': 'carro',
  'bus': 'autobús',
  'truck': 'camión',
  'motorcycle': 'motocicleta',
  'bicycle': 'bicicleta',
  'dog': 'perro',
  'cat': 'gato',
  'fire hydrant': 'hidrante',
  'stop sign': 'señal',
  'parking meter': 'parquímetro',
  'bench': 'banca',
  'chair': 'silla',
  'potted plant': 'maceta',
  'backpack': 'mochila',
  'umbrella': 'paraguas'
};

type Peligro = { clase: string; score: number; bbox: [number, number, number, number] };

export default function BastonScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [locPermission, requestLocPermission] = Location.useForegroundPermissions(); 
  
  const cameraRef = useRef<CameraView>(null);
  const [iaLista, setIaLista] = useState(false);
  const [modelo, setModelo] = useState<Predictor | null>(null);
  const [estadoEntorno, setEstadoEntorno] = useState('Iniciando motor de IA...');
  const [ultimoPeligro, setUltimoPeligro] = useState('');
  
  const [objetosDetectados, setObjetosDetectados] = useState('Esperando inicialización...');
  
  const escaneandoRef = useRef(false);
  const [escaneando, setEscaneando] = useState(false);
  
  const tiempoUltimaAlerta = useRef(0);
  const historialPeligros = useRef<Map<string, Peligro>[]>([]);
  const codigoBaston = 'VG-12345678';

  // Permisos: efecto separado para que el cambio de estado no recargue el modelo.
  useEffect(() => {
    if (!locPermission?.granted) requestLocPermission();
  }, [locPermission, requestLocPermission]);

  // IA: el modelo ya viene precargado desde el inicio de la app (singleton).
  useEffect(() => {
    let montado = true;

    const inicializarIA = async () => {
      try {
        if (montado) setEstadoEntorno('Cargando modelo visual...');
        const modeloCargado = await getModelo();
        if (montado) {
          setModelo(modeloCargado);
          setIaLista(true);
        }
      } catch (error) {
        console.error('Error al inicializar la IA:', error);
      }
    };

    inicializarIA();
    return () => { montado = false; escaneandoRef.current = false; };
  }, []);

  const reportarPeligro = (claseObjetoEsp: string) => {
    const ahora = Date.now();
    if (ahora - tiempoUltimaAlerta.current < 10000) {
      return; 
    }
    tiempoUltimaAlerta.current = ahora;

    const mensajeAlerta = `Riesgo de colisión con: ${claseObjetoEsp.toUpperCase()}`;
    sendEmergencyAlert(codigoBaston, 'IA_Vision', mensajeAlerta);
    setEstadoEntorno('🚨 Alerta enviada a familiares');
  };

  // Votación temporal: una clase solo se confirma si aparece en suficientes
  // frames recientes. Así podemos bajar el umbral sin disparar falsas alarmas.
  const confirmarPeligro = (peligros: Peligro[]): Peligro | null => {
    const porClase = new Map<string, Peligro>();
    peligros.forEach((p) => {
      const actual = porClase.get(p.clase);
      if (!actual || p.score > actual.score) porClase.set(p.clase, p);
    });

    historialPeligros.current.push(porClase);
    if (historialPeligros.current.length > HISTORIAL_FRAMES) {
      historialPeligros.current.shift();
    }

    let mejor: { votos: number; scoreMedio: number; peligro: Peligro } | null = null;

    for (const [clase, peligro] of Array.from(porClase.entries())) {
      let votos = 0;
      let sumaScores = 0;

      historialPeligros.current.forEach((frame) => {
        const detectado = frame.get(clase);
        if (detectado) {
          votos++;
          sumaScores += detectado.score;
        }
      });

      const scoreMedio = sumaScores / votos;
      // Debe estar presente en el frame actual: evita alertar con detecciones
      // que ya desaparecieron hace uno o dos frames.
      if (porClase.has(clase) && votos >= VOTOS_NECESARIOS && scoreMedio >= UMBRAL_SCORE) {
        if (!mejor || votos > mejor.votos || (votos === mejor.votos && scoreMedio > mejor.scoreMedio)) {
          mejor = { votos, scoreMedio, peligro };
        }
      }
    }

    return mejor ? mejor.peligro : null;
  };

  const cicloAnalisis = async () => {
    if (!escaneandoRef.current || !cameraRef.current || !modelo) return;

    let imageTensor: tf.Tensor3D | null = null;

    const inicioFrame = Date.now();

    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.6, skipProcessing: true });

      if (photo && photo.uri) {
        setObjetosDetectados('Comprimiendo imagen...');

        const resizedPhoto = await ImageManipulator.manipulateAsync(
          photo.uri,
          [{ resize: { width: 320 } }],
          { compress: 1, format: ImageManipulator.SaveFormat.JPEG }
        );

        setObjetosDetectados('Analizando entorno...');

        const respuesta = await fetch(resizedPhoto.uri);
        const buffer = await respuesta.arrayBuffer();
        imageTensor = decodeJpeg(new Uint8Array(buffer));

        const predicciones = await modelo.detect(imageTensor, 20, MIN_SCORE_MODELO);
        const prediccionesConfiables = predicciones.filter(p => p.score > UMBRAL_SCORE);

        if (prediccionesConfiables.length > 0) {
          const objetosVistos = prediccionesConfiables.map(p => {
            const nombreEsp = TRADUCCIONES[p.class] || p.class;
            return `${nombreEsp} (${Math.round(p.score * 100)}%)`;
          }).join(', ');

          setObjetosDetectados(`Viendo: ${objetosVistos}`);
        } else {
          setObjetosDetectados('Camino libre...');
        }

        const peligros: Peligro[] = prediccionesConfiables
          .filter(p => CLASES_PELIGROSAS.includes(p.class))
          .map(p => ({ clase: p.class, score: p.score, bbox: p.bbox }))
          .sort((a, b) => (b.bbox[2] * b.bbox[3]) - (a.bbox[2] * a.bbox[3]));

        const peligroConfirmado = confirmarPeligro(peligros);

        if (peligroConfirmado) {
          const nombrePeligro = TRADUCCIONES[peligroConfirmado.clase] || peligroConfirmado.clase;
          const [, y, w, h] = peligroConfirmado.bbox;
          const anchoFrame = imageTensor.shape[2]!;
          const altoFrame = imageTensor.shape[1]!;
          const areaRelativa = (w * h) / (anchoFrame * altoFrame);
          const bordeInferior = (y + h) / altoFrame;

          if (areaRelativa > AREA_MINIMA_CERCA || bordeInferior > ALTURA_CERCA) {
            setUltimoPeligro(`¡${nombrePeligro.toUpperCase()} MUY CERCA!`);
            reportarPeligro(nombrePeligro);

            Speech.speak(`¡Peligro! ${nombrePeligro} muy cerca.`, {
              language: 'es-MX',
              rate: 1.1,
              pitch: 1.2
            });
          } else {
            setUltimoPeligro(`${nombrePeligro} detectado a lo lejos.`);
          }
        } else if (peligros.length > 0) {
          const nombrePeligro = TRADUCCIONES[peligros[0].clase] || peligros[0].clase;
          setUltimoPeligro(`${nombrePeligro} detectado, confirmando...`);
        } else {
          setUltimoPeligro('Camino despejado');
        }

        console.log(`⏱️ Frame analizado en ${Date.now() - inicioFrame} ms`);
      }
    } catch (error) {
      console.log('⚠️ Error procesando frame:', error);
      setObjetosDetectados('Reintentando...');
    } finally {
      if (imageTensor) tf.dispose(imageTensor);
    }

    if (escaneandoRef.current) {
      const conAlertaReciente = Date.now() - tiempoUltimaAlerta.current < 3000;
      setTimeout(cicloAnalisis, conAlertaReciente ? INTERVALO_ALERTA : INTERVALO_NORMAL);
    }
  };

  useEffect(() => {
    if (iaLista && modelo && !escaneandoRef.current) {
      setTimeout(() => {
        if (!escaneandoRef.current) {
          escaneandoRef.current = true;
          setEscaneando(true);
          setEstadoEntorno('Analizando entorno...');
          setObjetosDetectados('Iniciando captura automática...');
          Speech.speak('Sistema listo. Escáner automático activado.', { language: 'es-MX', rate: 1.0 });
          cicloAnalisis();
        }
      }, 500);
    }
  }, [iaLista, modelo]);

  const toggleEscaneo = () => {
    escaneandoRef.current = !escaneandoRef.current;
    setEscaneando(escaneandoRef.current);
    
    if (escaneandoRef.current) {
      historialPeligros.current = [];
      setEstadoEntorno('Analizando entorno...');
      setObjetosDetectados('Iniciando captura...');
      Speech.speak('Escáner reanudado.', { language: 'es-MX', rate: 1.0 });
      cicloAnalisis();
    } else {
      setEstadoEntorno('Escaneo en pausa.');
      historialPeligros.current = [];
      setUltimoPeligro('');
      setObjetosDetectados('Esperando...');
      Speech.speak('Escáner pausado.', { language: 'es-MX', rate: 1.0 });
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
        <TouchableOpacity 
          style={styles.backButton} 
          onPress={() => { escaneandoRef.current = false; router.replace('/'); }}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel="Salir de la cámara"
        >
          <Ionicons name="arrow-back-circle" size={48} color="#FFFFFF" />
          <Text style={styles.backText}>Salir</Text>
        </TouchableOpacity>
        
        <View style={styles.indicatorContainer} accessible={true}>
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

        <TouchableOpacity 
          style={[styles.simulateButton, { backgroundColor: escaneando ? '#F59E0B' : '#2563EB', opacity: iaLista ? 1 : 0.5 }]} 
          onPress={toggleEscaneo} 
          disabled={!iaLista}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel={!iaLista ? 'Cargando Motor' : (escaneando ? 'Pausar Escáner' : 'Reanudar Escáner')}
        >
          <Ionicons name={escaneando ? "pause-circle" : "play-circle"} size={32} color="#FFFFFF" />
          <Text style={styles.simulateButtonText}>{!iaLista ? 'Cargando IA...' : (escaneando ? 'Pausar Escáner' : 'Reanudar Escáner')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  camera: { ...StyleSheet.absoluteFillObject },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.2)', justifyContent: 'space-between', padding: 20, paddingTop: 50 },
  backButton: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minWidth: 48, minHeight: 48 },
  backText: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold', marginLeft: 8 },
  indicatorContainer: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.7)', padding: 20, borderRadius: 20 },
  scanText: { fontSize: 24, fontWeight: '900', marginTop: 10, letterSpacing: 2 },
  scanSubText: { color: '#FFFFFF', fontSize: 16, marginTop: 5, textAlign: 'center', fontWeight: '600' },
  debugBox: { marginTop: 15, padding: 10, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 8, width: '100%' },
  debugText: { color: '#FCD34D', fontSize: 14, textAlign: 'center', fontWeight: 'bold' },
  simulateButton: { flexDirection: 'row', paddingVertical: 18, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginBottom: 30, minHeight: 56 },
  simulateButtonText: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold', marginLeft: 10 },
  permissionContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F3F4F6', padding: 20 },
  permissionText: { fontSize: 16, color: '#4B5563', textAlign: 'center', marginVertical: 20 },
  permissionButton: { backgroundColor: '#2563EB', paddingVertical: 14, paddingHorizontal: 30, borderRadius: 12 },
  permissionButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' }
});