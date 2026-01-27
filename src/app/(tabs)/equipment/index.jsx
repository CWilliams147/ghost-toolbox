import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { impactAsync, ImpactFeedbackStyle } from "expo-haptics";
import { useState, useEffect, useCallback } from "react";
import Screen from "../../../components/Screen";
import {
  getLocalSettings,
  getLocalEquipment,
  setLocalEquipment,
} from "../../../utils/localStore";

export default function EquipmentScreen() {
  const insets = useSafeAreaInsets();
  const [hapticEnabled, setHapticEnabled] = useState(true);
  const [equipment, setEquipment] = useState([
    {
      id: 1,
      name: "EMF Detector",
      icon: "radio",
      description: "Detect electromagnetic fields",
      isActive: true,
      sensor: "Magnetometer",
    },
    {
      id: 2,
      name: "EVP Recorder",
      icon: "mic",
      description: "Record electronic voice phenomena",
      isActive: false,
      sensor: "Microphone",
    },
    {
      id: 3,
      name: "Motion Detector",
      icon: "analytics",
      description: "Detect movement and vibrations",
      isActive: true,
      sensor: "Accelerometer",
    },
    {
      id: 4,
      name: "Thermal Scanner",
      icon: "thermometer",
      description: "Monitor temperature changes",
      isActive: true,
      sensor: "Temperature",
    },
    {
      id: 5,
      name: "Gyro Compass",
      icon: "compass",
      description: "Track orientation changes",
      isActive: false,
      sensor: "Gyroscope",
    },
  ]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const settings = await getLocalSettings();
      const eq = await getLocalEquipment();
      if (!mounted) {
        return;
      }
      setHapticEnabled(settings.hapticEnabled ?? true);

      // Apply all persisted equipment toggles.
      setEquipment((prev) =>
        prev.map((item) => {
          const key = idToKey[item.id];
          if (key && eq[key] !== undefined) {
            return { ...item, isActive: eq[key] };
          }
          return item;
        }),
      );
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const idToKey = {
    1: "emfDetector",
    2: "evpRecorder",
    3: "motionDetector",
    4: "thermalScanner",
    5: "gyroCompass",
  };

  const persistEquipmentToggle = useCallback(async (itemId, nextIsActive) => {
    const key = idToKey[itemId];
    if (key) {
      await setLocalEquipment({ [key]: nextIsActive });
    }
  }, []);

  const handleToggleEquipment = (id) => {
    if (hapticEnabled) {
      impactAsync(ImpactFeedbackStyle.Light);
    }

    setEquipment((prev) => {
      let nextIsActive = false;
      const next = prev.map((item) => {
        if (item.id !== id) {
          return item;
        }
        nextIsActive = !item.isActive;
        return { ...item, isActive: nextIsActive };
      });

      // only persist toggles we actually use elsewhere
      persistEquipmentToggle(id, nextIsActive);
      return next;
    });
  };

  const activeCount = equipment.filter((e) => e.isActive).length;

  return (
    <Screen backgroundColor="#000000">
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.contentContainer,
          { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 100 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header Info */}
        <View style={styles.headerInfo}>
          <Text style={styles.title}>Detection Equipment</Text>
          <Text style={styles.subtitle}>
            {activeCount} of {equipment.length} tools active
          </Text>
        </View>

        {/* Equipment Grid */}
        <View style={styles.equipmentGrid}>
          {equipment.map((item) => (
            <Pressable
              key={item.id}
              style={styles.equipmentCard}
              onPress={() => handleToggleEquipment(item.id)}
            >
              {item.isActive ? (
                <LinearGradient
                  colors={["#798B71", "#6B7D63"]}
                  style={styles.equipmentCardGradient}
                >
                  <View style={styles.equipmentCardContent}>
                    <View style={styles.equipmentHeader}>
                      <Ionicons name={item.icon} size={32} color="#FFFFFF" />
                      <View style={styles.activeBadge}>
                        <Text style={styles.activeBadgeText}>ON</Text>
                      </View>
                    </View>
                    <View style={styles.equipmentInfo}>
                      <Text style={styles.equipmentName}>{item.name}</Text>
                      <Text style={styles.equipmentDescription}>
                        {item.description}
                      </Text>
                      <View style={styles.sensorPill}>
                        <Ionicons
                          name="hardware-chip"
                          size={12}
                          color="#FFFFFF"
                        />
                        <Text style={styles.sensorText}>{item.sensor}</Text>
                      </View>
                    </View>
                  </View>
                </LinearGradient>
              ) : (
                <View style={styles.equipmentCardInactive}>
                  <View style={styles.equipmentCardContent}>
                    <View style={styles.equipmentHeader}>
                      <Ionicons name={item.icon} size={32} color="#6B6B6B" />
                      <View style={styles.inactiveBadge}>
                        <Text style={styles.inactiveBadgeText}>OFF</Text>
                      </View>
                    </View>
                    <View style={styles.equipmentInfo}>
                      <Text style={styles.equipmentName}>{item.name}</Text>
                      <Text style={styles.equipmentDescription}>
                        {item.description}
                      </Text>
                      <View style={styles.sensorPill}>
                        <Ionicons
                          name="hardware-chip"
                          size={12}
                          color="#6B6B6B"
                        />
                        <Text style={[styles.sensorText, { color: "#6B6B6B" }]}>
                          {item.sensor}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              )}
            </Pressable>
          ))}
        </View>

        {/* Info Card */}
        <View style={styles.infoCard}>
          <View style={styles.infoHeader}>
            <Ionicons name="information-circle" size={24} color="#798B71" />
            <Text style={styles.infoTitle}>Equipment Guide</Text>
          </View>
          <Text style={styles.infoText}>
            Activate the tools you want to use during your investigation. Active
            equipment will provide real-time readings on the Investigation
            screen.
          </Text>
          <View style={styles.infoTip}>
            <Ionicons name="bulb" size={16} color="#E6C97A" />
            <Text style={styles.infoTipText}>
              Tip: Using multiple sensors simultaneously increases detection
              accuracy
            </Text>
          </View>
        </View>

        {/* NOTE */}
        <View style={styles.noteCard}>
          <View style={styles.noteHeader}>
            <Ionicons name="information-circle" size={20} color="#E6C97A" />
            <Text style={styles.noteTitle}>Hardware note</Text>
          </View>
          <Text style={styles.noteText}>
            On iPhone, this build can reliably collect GPS (Location), mic audio
            (EVP), and optional photos. EMF is not a phone sensor and needs an
            external meter.
          </Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 20,
  },
  headerInfo: {
    marginBottom: 24,
  },
  title: {
    fontFamily: "NanumGothic_700Bold",
    fontSize: 28,
    color: "#FFFFFF",
    marginBottom: 4,
  },
  subtitle: {
    fontFamily: "NanumGothic_400Regular",
    fontSize: 14,
    color: "#A0A0A0",
  },
  equipmentGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 24,
  },
  equipmentCard: {
    width: "48%",
    borderRadius: 16,
    overflow: "hidden",
  },
  equipmentCardGradient: {
    padding: 16,
    minHeight: 180,
  },
  equipmentCardInactive: {
    backgroundColor: "#1B1B1B",
    padding: 16,
    minHeight: 180,
  },
  equipmentCardContent: {
    flex: 1,
    justifyContent: "space-between",
  },
  equipmentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  activeBadge: {
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  activeBadgeText: {
    fontFamily: "NanumGothic_700Bold",
    fontSize: 10,
    color: "#FFFFFF",
  },
  inactiveBadge: {
    backgroundColor: "#2A2A2A",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  inactiveBadgeText: {
    fontFamily: "NanumGothic_700Bold",
    fontSize: 10,
    color: "#6B6B6B",
  },
  equipmentInfo: {
    flex: 1,
    justifyContent: "flex-end",
  },
  equipmentName: {
    fontFamily: "NanumGothic_700Bold",
    fontSize: 16,
    color: "#FFFFFF",
    marginBottom: 4,
  },
  equipmentDescription: {
    fontFamily: "NanumGothic_400Regular",
    fontSize: 12,
    color: "#C0C0C0",
    marginBottom: 8,
  },
  sensorPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  sensorText: {
    fontFamily: "NanumGothic_400Regular",
    fontSize: 10,
    color: "#FFFFFF",
  },
  infoCard: {
    backgroundColor: "#1B1B1B",
    borderRadius: 16,
    padding: 16,
  },
  infoHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  infoTitle: {
    fontFamily: "NanumGothic_700Bold",
    fontSize: 16,
    color: "#FFFFFF",
  },
  infoText: {
    fontFamily: "NanumGothic_400Regular",
    fontSize: 14,
    lineHeight: 20,
    color: "#C0C0C0",
    marginBottom: 12,
  },
  infoTip: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#2A2A2A",
    padding: 12,
    borderRadius: 12,
  },
  infoTipText: {
    fontFamily: "NanumGothic_400Regular",
    fontSize: 12,
    color: "#E6C97A",
    flex: 1,
  },
  noteCard: {
    marginTop: 16,
    backgroundColor: "#1B1B1B",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#2A2A2A",
  },
  noteHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  noteTitle: {
    fontFamily: "NanumGothic_700Bold",
    fontSize: 14,
    color: "#E6C97A",
  },
  noteText: {
    fontFamily: "NanumGothic_400Regular",
    fontSize: 12,
    lineHeight: 18,
    color: "#C0C0C0",
  },
});
