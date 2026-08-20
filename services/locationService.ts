import * as Location from 'expo-location';

const API_URL = 'https://visiguide-backend.onrender.com';

export const sendEmergencyAlert = async (codigoBaston: string, tipoAlerta: string, mensaje: string) => {
  let lat = null;
  let lon = null;

  try {
    const { status } = await Location.getForegroundPermissionsAsync();
    
    if (status === 'granted') {
      console.log('📡 Buscando ubicación rápida...');
      // CAMBIO CLAVE: Usamos getLastKnownPosition primero (es instantáneo)
      let ubicacion = await Location.getLastKnownPositionAsync({});
      
      // Si no tiene una guardada, pedimos una con precisión "Balanced" (ideal para interiores)
      if (!ubicacion) {
        ubicacion = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      }

      if (ubicacion) {
        lat = ubicacion.coords.latitude;
        lon = ubicacion.coords.longitude;
        console.log(`📍 Ubicación obtenida: Lat ${lat}, Lon ${lon}`);
      }
    }
  } catch (error) {
    console.log('⚠️ No se pudo obtener el GPS (quizás estás en un interior muy cerrado):', error);
  }

  // Enviamos la alerta al backend incluso si el GPS falló (mandará null, pero la alerta llegará)
  try {
    console.log(`🚀 Enviando POST a Render: [${tipoAlerta}] - ${mensaje}`);
    const respuesta = await fetch(`${API_URL}/api/alerta`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        codigo_serie: codigoBaston,
        tipo_alerta: tipoAlerta,
        mensaje: mensaje,
        latitud: lat,
        longitud: lon
      }),
    });
    
    if(respuesta.ok) {
      console.log(`✅ Alerta guardada en Base de Datos exitosamente.`);
    } else {
      console.log(`❌ El servidor respondió con error:`, await respuesta.text());
    }
  } catch (error) {
    console.log('❌ Error crítico de red enviando alerta:', error);
  }
};