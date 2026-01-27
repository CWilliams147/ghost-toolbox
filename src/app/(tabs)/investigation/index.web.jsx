import { View, Text, ScrollView, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useState, useEffect, useRef } from "react";
import Screen from "../../../components/Screen";

// Web-only version: avoids native-only recording/camera APIs.
// Run the iPhone build to collect real GPS / mic / camera data.
export default function InvestigationScreenWeb() {
  const insets = useSafeAreaInsets();
  const [isRecording, setIsRecording] = useState(false);
  const [emfReading, setEmfReading] = useState(0);
  const [motionReading, setMotionReading] = useState(0);
  const [temperature, setTemperature] = useState(22);
  const [anomalyCount, setAnomalyCount] = useState(0);
  const [sessionDuration, setSessionDuration] = useState(0);

  const sessionStartTime = useRef(null);
  const timerInterval = useRef(null);
  const sensorInterval = useRef(null);

  useEffect(() => {
    if (isRecording) {
      sensorInterval.current = setInterval(() => {
        const baseEMF = 25 + Math.random() * 30;
        const spike = Math.random() > 0.9 ? Math.random() * 40 : 0;
        const newEMF = baseEMF + spike;
        setEmfReading(newEMF);

        if (newEMF > 70) {
          setAnomalyCount((prev) => prev + 1);
        }

        setMotionReading(0.8 + Math.random() * 0.4);
        setTemperature((prev) => prev + (Math.random() - 0.5) * 0.5);
      }, 200);
    }

    return () => {
      if (sensorInterval.current) {
        clearInterval(sensorInterval.current);
      }
    };
  }, [isRecording]);

  useEffect(() => {
    if (isRecording) {
      sessionStartTime.current = Date.now();
      timerInterval.current = setInterval(() => {
        const elapsed = Math.floor(
          (Date.now() - sessionStartTime.current) / 1000,
        );
        setSessionDuration(elapsed);
      }, 1000);
    } else {
      if (timerInterval.current) {
        clearInterval(timerInterval.current);
        timerInterval.current = null;
      }
      setSessionDuration(0);
    }

    return () => {
      if (timerInterval.current) {
        clearInterval(timerInterval.current);
      }
    };
  }, [isRecording]);

  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const getEmfStatus = () => {
    if (emfReading < 30) return { text: "Normal", color: "#798B71" };
    if (emfReading < 60) return { text: "Elevated", color: "#E6C97A" };
    return { text: "Anomaly", color: "#E67A7A" };
  };

  const emfStatus = getEmfStatus();

  return (
    <Screen backgroundColor="#000000">
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: insets.top + 20,
          paddingBottom: insets.bottom + 100,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={{
            backgroundColor: "#101010",
            borderRadius: 12,
            padding: 12,
            marginBottom: 16,
            borderWidth: 1,
            borderColor: "#2A2A2A",
          }}
        >
          <Text style={{ fontSize: 12, color: "#A0A0A0", lineHeight: 18 }}>
            You’re viewing the web build. For real iPhone hardware capture
            (GPS/mic/camera), run this app on an iPhone.
          </Text>
        </View>

        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            backgroundColor: "#1B1B1B",
            borderRadius: 12,
            padding: 16,
            marginBottom: 24,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: isRecording ? "#E67A7A" : "#6B6B6B",
              }}
            />
            <Text style={{ fontSize: 14, fontWeight: "700", color: "#FFFFFF" }}>
              {isRecording ? "RECORDING" : "STANDBY"}
            </Text>
          </View>

          {isRecording ? (
            <Text style={{ fontSize: 18, fontWeight: "700", color: "#FFFFFF" }}>
              {formatDuration(sessionDuration)}
            </Text>
          ) : null}
        </View>

        <View
          style={{ marginBottom: 24, borderRadius: 24, overflow: "hidden" }}
        >
          <LinearGradient
            colors={
              isRecording ? ["#798B71", "#6B7D63"] : ["#2A2A2A", "#1B1B1B"]
            }
            style={{ padding: 32, alignItems: "center" }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: "700",
                color: "#FFFFFF",
                letterSpacing: 2,
                marginBottom: 16,
              }}
            >
              EMF FIELD (SIM)
            </Text>
            <Text style={{ fontSize: 64, fontWeight: "800", color: "#FFFFFF" }}>
              {emfReading.toFixed(1)}
            </Text>
            <Text style={{ fontSize: 16, color: "#C0C0C0", marginTop: 8 }}>
              mG
            </Text>
            <View
              style={{
                marginTop: 16,
                paddingHorizontal: 16,
                paddingVertical: 6,
                borderRadius: 12,
                backgroundColor: emfStatus.color,
              }}
            >
              <Text
                style={{ fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}
              >
                {emfStatus.text}
              </Text>
            </View>
          </LinearGradient>
        </View>

        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 12,
            marginBottom: 24,
          }}
        >
          <View
            style={{
              width: "48%",
              backgroundColor: "#1B1B1B",
              borderRadius: 16,
              padding: 16,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                marginBottom: 12,
              }}
            >
              <Ionicons name="analytics" size={20} color="#798B71" />
              <Text
                style={{ fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}
              >
                Motion
              </Text>
            </View>
            <Text style={{ fontSize: 32, fontWeight: "800", color: "#FFFFFF" }}>
              {motionReading.toFixed(2)}
            </Text>
            <Text style={{ fontSize: 12, color: "#A0A0A0" }}>sim</Text>
          </View>

          <View
            style={{
              width: "48%",
              backgroundColor: "#1B1B1B",
              borderRadius: 16,
              padding: 16,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                marginBottom: 12,
              }}
            >
              <Ionicons name="thermometer" size={20} color="#798B71" />
              <Text
                style={{ fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}
              >
                Temp
              </Text>
            </View>
            <Text style={{ fontSize: 32, fontWeight: "800", color: "#FFFFFF" }}>
              {temperature.toFixed(1)}
            </Text>
            <Text style={{ fontSize: 12, color: "#A0A0A0" }}>sim</Text>
          </View>

          <View
            style={{
              width: "48%",
              backgroundColor: "#1B1B1B",
              borderRadius: 16,
              padding: 16,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                marginBottom: 12,
              }}
            >
              <Ionicons name="warning" size={20} color="#798B71" />
              <Text
                style={{ fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}
              >
                Anomalies
              </Text>
            </View>
            <Text style={{ fontSize: 32, fontWeight: "800", color: "#FFFFFF" }}>
              {anomalyCount}
            </Text>
            <Text style={{ fontSize: 12, color: "#A0A0A0" }}>sim</Text>
          </View>
        </View>

        <Pressable
          style={({ pressed }) => ({
            borderRadius: 24,
            overflow: "hidden",
            opacity: pressed ? 0.8 : 1,
          })}
          onPress={() => setIsRecording((v) => !v)}
        >
          <LinearGradient
            colors={
              isRecording ? ["#E67A7A", "#D66A6A"] : ["#798B71", "#6B7D63"]
            }
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              padding: 20,
              gap: 12,
            }}
          >
            <Ionicons
              name={isRecording ? "stop" : "play"}
              size={32}
              color="#FFFFFF"
            />
            <Text style={{ fontSize: 18, fontWeight: "700", color: "#FFFFFF" }}>
              {isRecording ? "Stop" : "Start"}
            </Text>
          </LinearGradient>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}
