import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import MapView, { Marker } from "react-native-maps";
import { SafeAreaView } from "react-native-safe-area-context";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export default function DashboardScreen() {
  const [alertas, setAlertas] = useState([]);
  const [codigoBaston, setCodigoBaston] = useState(null);
  const [cargando, setCargando] = useState(true);

  const { emailUsuario } = useLocalSearchParams();
  const API_URL = "https://visiguide-backend.onrender.com";

  useEffect(() => {
    if (emailUsuario) {
      registrarNotificacionesYGuardarToken();
    }
  }, [emailUsuario]);

  useFocusEffect(
    useCallback(() => {
      if (emailUsuario) cargarDatosDelUsuario();
    }, [emailUsuario]),
  );

  const registrarNotificacionesYGuardarToken = async () => {
    if (Constants.appOwnership === "expo") {
      console.log(
        "✅ Ejecutando en Expo Go: Saltando notificaciones Push para evitar el error del SDK 53.",
      );
      return;
    }

    let token;
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "default",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#FF231F7C",
      });
    }

    if (Device.isDevice) {
      try {
        const { status: existingStatus } =
          await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;
        if (existingStatus !== "granted") {
          const { status } = await Notifications.requestPermissionsAsync();
          finalStatus = status;
        }
        if (finalStatus !== "granted") {
          Alert.alert(
            "Aviso",
            "No diste permisos para recibir alertas de emergencia.",
          );
          return;
        }

        const projectId = Constants.expoConfig?.extra?.eas?.projectId;
        if (!projectId) {
          console.log("Falta el projectId en app.json. Ejecuta 'eas init'.");
          return;
        }

        token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;

        await fetch(`${API_URL}/api/guardar-token`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email_usuario: emailUsuario,
            push_token: token,
          }),
        });
      } catch (error) {
        console.log("Error obteniendo Push Token:", error);
      }
    }
  };

  const cargarDatosDelUsuario = async () => {
    setCargando(true);
    try {
      const resBastones = await fetch(
        `${API_URL}/api/mis-bastones/${emailUsuario}`,
      );
      const contentType = resBastones.headers.get("content-type");
      if (contentType && contentType.indexOf("application/json") !== -1) {
        const bastones = await resBastones.json();
        if (resBastones.ok && bastones.length > 0) {
          const miCodigo = bastones[0].codigo_serie;
          setCodigoBaston(miCodigo);
          const resAlertas = await fetch(`${API_URL}/api/alertas/${miCodigo}`);
          if (resAlertas.ok) {
            const datosAlertas = await resAlertas.json();
            setAlertas(datosAlertas);
          }
        } else {
          setCodigoBaston(null);
          setAlertas([]);
        }
      }
    } catch (error) {
      console.log("Error de red: ", error);
    } finally {
      setCargando(false);
    }
  };

  const alertasHoy = alertas.filter(
    (a) =>
      new Date(a.fecha_creacion).toDateString() === new Date().toDateString(),
  ).length;
  const nivelRiesgo =
    alertasHoy > 5 ? "Alto" : alertasHoy > 0 ? "Medio" : "Bajo";
  const colorRiesgo =
    alertasHoy > 5 ? "#EF4444" : alertasHoy > 0 ? "#F59E0B" : "#10B981";
  const bgRiesgo =
    alertasHoy > 5 ? "#FEE2E2" : alertasHoy > 0 ? "#FEF3C7" : "#D1FAE5";

  const ultimaAlertaConUbicacion = alertas.find(
    (a) => a.latitud != null && a.longitud != null,
  );

  const renderAlertItem = ({ item }) => {
    const fecha = new Date(item.fecha_creacion).toLocaleString();
    const esPeligro =
      item.tipo_alerta.toLowerCase().includes("peligro") ||
      item.tipo_alerta.toLowerCase().includes("rápida") ||
      item.tipo_alerta.toLowerCase().includes("vision");

    const iconColor = esPeligro ? "#EF4444" : "#F59E0B";
    const bgColor = esPeligro ? "#FEE2E2" : "#FEF3C7";
    const iconName = esPeligro ? "warning" : "alert-circle";

    return (
      <View style={[styles.alertCard, { borderLeftColor: iconColor }]}>
        <View style={[styles.iconContainer, { backgroundColor: bgColor }]}>
          <Ionicons name={iconName} size={24} color={iconColor} />
        </View>
        <View style={styles.alertContent}>
          <View style={styles.alertHeader}>
            <Text style={styles.alertType}>{item.tipo_alerta}</Text>
            <Text style={styles.alertTime}>{fecha}</Text>
          </View>
          <Text style={styles.alertMessage}>{item.mensaje}</Text>

          {item.latitud && (
            <TouchableOpacity
              style={styles.gpsBadge}
              onPress={() =>
                Linking.openURL(
                  `https://www.google.com/maps/search/?api=1&query=${item.latitud},${item.longitud}`,
                )
              }
            >
              <Ionicons name="location" size={14} color="#2563EB" />
              <Text style={styles.gpsText}>Ver ubicación exacta</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* HEADER */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Monitoreo</Text>
            <View style={styles.deviceBadge}>
              <Ionicons name="hardware-chip" size={14} color="#6B7280" />
              <Text style={styles.subtitle}>
                {codigoBaston || "Sin dispositivo vinculado"}
              </Text>
            </View>
          </View>
          {codigoBaston && (
            <TouchableOpacity
              onPress={cargarDatosDelUsuario}
              style={styles.refreshIcon}
            >
              <Ionicons name="sync" size={24} color="#2563EB" />
            </TouchableOpacity>
          )}
        </View>

        {cargando ? (
          <ActivityIndicator
            size="large"
            color="#2563EB"
            style={{ marginTop: 60 }}
          />
        ) : !codigoBaston ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconBg}>
              <Ionicons
                name="hardware-chip-outline"
                size={60}
                color="#9CA3AF"
              />
            </View>
            <Text style={styles.emptyStateTitle}>Aún no hay bastones</Text>
            <Text style={styles.emptyStateDesc}>
              Ve a la sección "Vincular" para conectar tu primer dispositivo
              VisiGuide.
            </Text>
          </View>
        ) : (
          <>
            {/* STATS */}
            <View style={styles.statsContainer}>
              <View style={styles.statBox}>
                <View
                  style={[styles.statIconBg, { backgroundColor: "#DBEAFE" }]}
                >
                  <Ionicons name="pulse" size={22} color="#2563EB" />
                </View>
                <Text style={styles.statValue}>{alertasHoy}</Text>
                <Text style={styles.statLabel}>Alertas Hoy</Text>
              </View>

              <View style={styles.statBox}>
                <View
                  style={[styles.statIconBg, { backgroundColor: "#D1FAE5" }]}
                >
                  <Ionicons name="battery-charging" size={22} color="#10B981" />
                </View>
                <Text style={styles.statValue}>100%</Text>
                <Text style={styles.statLabel}>Batería</Text>
              </View>

              <View style={styles.statBox}>
                <View
                  style={[styles.statIconBg, { backgroundColor: bgRiesgo }]}
                >
                  <Ionicons
                    name="shield-checkmark"
                    size={22}
                    color={colorRiesgo}
                  />
                </View>
                <Text style={[styles.statValue, { color: colorRiesgo }]}>
                  {nivelRiesgo}
                </Text>
                <Text style={styles.statLabel}>Nivel de Riesgo</Text>
              </View>
            </View>

            {/* MAPA NATIVO RESTAURADO */}
            {ultimaAlertaConUbicacion && (
              <View style={styles.mapCard}>
                <View style={styles.sectionHeader}>
                  <Ionicons
                    name="map"
                    size={20}
                    color="#4B5563"
                    style={{ marginRight: 8 }}
                  />
                  <Text style={styles.sectionTitle}>
                    Última Ubicación Conocida
                  </Text>
                </View>
                <MapView
                  style={styles.map}
                  initialRegion={{
                    latitude: parseFloat(ultimaAlertaConUbicacion.latitud),
                    longitude: parseFloat(ultimaAlertaConUbicacion.longitud),
                    latitudeDelta: 0.005,
                    longitudeDelta: 0.005,
                  }}
                >
                  <Marker
                    coordinate={{
                      latitude: parseFloat(ultimaAlertaConUbicacion.latitud),
                      longitude: parseFloat(ultimaAlertaConUbicacion.longitud),
                    }}
                    title="Emergencia Detectada"
                    description={ultimaAlertaConUbicacion.mensaje}
                    pinColor="#EF4444"
                  />
                </MapView>
              </View>
            )}

            {/* HISTORIAL */}
            <View
              style={[
                styles.sectionHeader,
                { paddingHorizontal: 4, marginTop: 5 },
              ]}
            >
              <Ionicons
                name="time"
                size={20}
                color="#4B5563"
                style={{ marginRight: 8 }}
              />
              <Text style={styles.sectionTitle}>Historial Reciente</Text>
            </View>

            <FlatList
              data={alertas}
              keyExtractor={(item) => item.id.toString()}
              renderItem={renderAlertItem}
              contentContainerStyle={styles.listContainer}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={
                <View style={styles.emptyStateList}>
                  <Ionicons
                    name="checkmark-done-circle"
                    size={50}
                    color="#10B981"
                  />
                  <Text style={styles.emptyStateListText}>
                    Todo en orden. No hay alertas recientes.
                  </Text>
                </View>
              }
            />
          </>
        )}

        {/* NAVEGACIÓN INFERIOR */}
        <View style={styles.bottomNav}>
          <TouchableOpacity style={styles.navItem}>
            <Ionicons name="home" size={24} color="#2563EB" />
            <Text
              style={[styles.navText, { color: "#2563EB", fontWeight: "800" }]}
            >
              Inicio
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.navItem}
            onPress={() =>
              router.push({
                pathname: "/red-familiar",
                params: { emailUsuario },
              })
            }
          >
            <Ionicons name="people-outline" size={24} color="#9CA3AF" />
            <Text style={styles.navText}>Familia</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.navItem}
            onPress={() =>
              router.push({
                pathname: "/link-device",
                params: { emailUsuario },
              })
            }
          >
            <Ionicons name="add-circle-outline" size={24} color="#9CA3AF" />
            <Text style={styles.navText}>Vincular</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.navItem}
            onPress={() => router.replace("/")}
          >
            <Ionicons name="log-out-outline" size={24} color="#FCA5A5" />
            <Text style={[styles.navText, { color: "#EF4444" }]}>Salir</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F9FAFB" },
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 15 : 10,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 25,
  },
  title: {
    fontSize: 32,
    fontWeight: "900",
    color: "#111827",
    letterSpacing: -0.5,
  },
  deviceBadge: { flexDirection: "row", alignItems: "center", marginTop: 4 },
  subtitle: {
    fontSize: 14,
    color: "#6B7280",
    fontWeight: "600",
    marginLeft: 4,
  },
  refreshIcon: { backgroundColor: "#DBEAFE", padding: 10, borderRadius: 14 },
  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  statBox: {
    backgroundColor: "#FFFFFF",
    flex: 1,
    alignItems: "center",
    paddingVertical: 18,
    borderRadius: 20,
    marginHorizontal: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2,
    borderWidth: 1,
    borderColor: "#F3F4F6",
  },
  statIconBg: { padding: 8, borderRadius: 12, marginBottom: 8 },
  statValue: { fontSize: 22, fontWeight: "900", color: "#1F2937" },
  statLabel: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 2,
    fontWeight: "600",
  },

  // MAPA ESTILOS ORIGINALES
  mapCard: {
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 24,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2,
    borderWidth: 1,
    borderColor: "#F3F4F6",
  },
  map: {
    width: "100%",
    height: 160,
    borderRadius: 16,
    marginTop: 12,
    overflow: "hidden",
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1F2937",
    letterSpacing: -0.3,
  },
  listContainer: { paddingBottom: 120 },
  alertCard: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 20,
    marginBottom: 14,
    borderLeftWidth: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  iconContainer: {
    justifyContent: "center",
    alignItems: "center",
    width: 46,
    height: 46,
    borderRadius: 23,
    marginRight: 14,
  },
  alertContent: { flex: 1, justifyContent: "center" },
  alertHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  alertType: {
    fontWeight: "800",
    color: "#1F2937",
    fontSize: 15,
    textTransform: "capitalize",
  },
  alertTime: { fontSize: 12, color: "#9CA3AF", fontWeight: "600" },
  alertMessage: {
    fontSize: 14,
    color: "#4B5563",
    lineHeight: 20,
    fontWeight: "500",
  },
  gpsBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EFF6FF",
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 8,
  },
  gpsText: { fontSize: 12, color: "#2563EB", fontWeight: "700", marginLeft: 4 },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    marginTop: -50,
  },
  emptyIconBg: {
    backgroundColor: "#F3F4F6",
    padding: 24,
    borderRadius: 40,
    marginBottom: 16,
  },
  emptyStateTitle: {
    fontSize: 20,
    color: "#1F2937",
    fontWeight: "800",
    marginBottom: 8,
  },
  emptyStateDesc: {
    textAlign: "center",
    color: "#6B7280",
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "500",
  },
  emptyStateList: {
    alignItems: "center",
    marginTop: 40,
    paddingHorizontal: 20,
  },
  emptyStateListText: {
    textAlign: "center",
    color: "#6B7280",
    fontSize: 15,
    marginTop: 12,
    fontWeight: "600",
  },
  bottomNav: {
    position: "absolute",
    bottom: Platform.OS === "ios" ? 30 : 20,
    left: 20,
    right: 20,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    paddingVertical: 18,
    borderRadius: 30,
    shadowColor: "#1F2937",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 15,
    borderWidth: 1,
    borderColor: "#F3F4F6",
  },
  navItem: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  navText: { fontSize: 11, color: "#9CA3AF", marginTop: 4, fontWeight: "600" },
});
