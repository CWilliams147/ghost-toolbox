import { View, Text, ScrollView, Pressable, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  impactAsync,
  notificationAsync,
  ImpactFeedbackStyle,
  NotificationFeedbackType,
} from "expo-haptics";
import { useState, useEffect, useRef, useCallback } from "react";
import { useFocusEffect } from "@react-navigation/native";
import {
  requestForegroundPermissionsAsync,
  getCurrentPositionAsync,
  watchPositionAsync,
  Accuracy,
} from "expo-location";
import {
  useAudioRecorder,
  useAudioRecorderState,
  requestRecordingPermissionsAsync,
  RecordingPresets,
  setAudioModeAsync,
} from "expo-audio";

// EVP preset: higher bit rate for better level capture; on Android use voice_communication for AGC (louder input)
const EVP_RECORDING_PRESET = {
  ...RecordingPresets.HIGH_QUALITY,
  bitRate: 256000,
  android: {
    ...RecordingPresets.HIGH_QUALITY.android,
    audioSource: "voice_communication",
  },
  web: {
    ...RecordingPresets.HIGH_QUALITY.web,
    bitsPerSecond: 256000,
  },
};
import * as ImagePicker from "expo-image-picker";
import { Magnetometer, Gyroscope } from "expo-sensors";
import Screen from "../../../components/Screen";
import {
  getLocalSettings,
  getLocalEquipment,
  makeLocalId,
  upsertLocalSession,
} from "../../../utils/localStore";

export default function InvestigationScreen() {
  const insets = useSafeAreaInsets();
  const [isRecording, setIsRecording] = useState(false);
  const [emfReading, setEmfReading] = useState(0);
  const [baseField, setBaseField] = useState(0);
  const [motionReading, setMotionReading] = useState(0);
  const [temperature, setTemperature] = useState(72); // Fahrenheit
  const [anomalyCount, setAnomalyCount] = useState(0);
  const [sessionDuration, setSessionDuration] = useState(0);
  const [location, setLocation] = useState(null);
  const [captureGpsTrack, setCaptureGpsTrack] = useState(true);
  const [gpsSamplesCount, setGpsSamplesCount] = useState(0);
  const [hapticEnabled, setHapticEnabled] = useState(true);

  const [evpEnabled, setEvpEnabled] = useState(false);
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [photoCount, setPhotoCount] = useState(0);
  const [audioSaved, setAudioSaved] = useState(false);
  const [audioError, setAudioError] = useState(null);

  // Equipment flags from Equipment screen – only these tools are shown/used/saved
  const [equipmentUsed, setEquipmentUsed] = useState({
    emfDetector: true,
    evpRecorder: false,
    motionDetector: true,
    thermalScanner: true,
    gyroCompass: false,
  });
  const [gyroReading, setGyroReading] = useState({ x: 0, y: 0, z: 0 });

  const recorder = useAudioRecorder(EVP_RECORDING_PRESET);
  const recorderState = useAudioRecorderState(recorder);

  const sessionStartTime = useRef(null);
  const timerInterval = useRef(null);
  const sensorInterval = useRef(null);
  const maxEmfRef = useRef(0);
  const sessionIdRef = useRef(null);
  const gpsSamplesRef = useRef([]);
  const locationWatcherRef = useRef(null);

  const lastSpeedRef = useRef(null);
  const photoUrisRef = useRef([]);
  const rawMagnitudeRef = useRef(0);
  const lastEmfDisplayRef = useRef(0);
  const lastEmfDisplayTimeRef = useRef(0);
  const lastAnomalyTimeRef = useRef(0);
  const magnetometerSubRef = useRef(null);
  const gyroSubRef = useRef(null);
  const lastGyroRef = useRef({ x: 0, y: 0, z: 0 });

  const loadSettingsAndEquipment = useCallback(async () => {
    const settings = await getLocalSettings();
    const equipment = await getLocalEquipment();
setCaptureGpsTrack(settings.captureGpsTrack);
    setHapticEnabled(settings.hapticEnabled ?? true);
    setEquipmentUsed({
      emfDetector: equipment.emfDetector !== false,
      evpRecorder: Boolean(equipment.evpRecorder),
      motionDetector: equipment.motionDetector !== false,
thermalScanner: equipment.thermalScanner !== false,
        gyroCompass: Boolean(equipment.gyroCompass),
      });
    setEvpEnabled(Boolean(equipment.evpRecorder));
    setCameraEnabled(false);
  }, []);

  useEffect(() => {
    let mounted = true;
    loadSettingsAndEquipment().then(() => {
      if (!mounted) return;
    });
    return () => {
      mounted = false;
    };
  }, [loadSettingsAndEquipment]);

  // Reload equipment when returning to this tab so toggles on Equipment screen are applied
  useFocusEffect(
    useCallback(() => {
      if (!isRecording) {
        loadSettingsAndEquipment();
      }
    }, [isRecording, loadSettingsAndEquipment])
  );

  // EMF: real magnetometer on native when EMF Detector is enabled
  useEffect(() => {
    if (!isRecording || Platform.OS === "web" || !equipmentUsed.emfDetector) {
      if (magnetometerSubRef.current) {
        magnetometerSubRef.current.remove();
        magnetometerSubRef.current = null;
      }
      if (!isRecording) {
        setEmfReading(0);
      }
      return;
    }

    Magnetometer.setUpdateInterval(100);
    const sub = Magnetometer.addListener((data) => {
      const { x, y, z } = data;
      const magnitude = Math.sqrt(x * x + y * y + z * z);
      rawMagnitudeRef.current = magnitude;
      const ghostReading = Math.max(0, magnitude - baseField);
      setEmfReading(ghostReading);

      if (ghostReading > maxEmfRef.current) {
        maxEmfRef.current = ghostReading;
      }

      const now = Date.now();
      const delta = ghostReading - lastEmfDisplayRef.current;
      if (delta > 10 && now - lastEmfDisplayTimeRef.current < 1000 && hapticEnabled) {
        notificationAsync(NotificationFeedbackType.Success);
      }
      lastEmfDisplayRef.current = ghostReading;
      lastEmfDisplayTimeRef.current = now;

      // Anomaly: only count on a spike (reading jumped up) above threshold, with cooldown
      const ANOMALY_THRESHOLD = 70;
      const SPIKE_DELTA = 10;
      const ANOMALY_COOLDOWN_MS = 5000;
      const isSpike = delta >= SPIKE_DELTA;
      const aboveThreshold = ghostReading > ANOMALY_THRESHOLD;
      const cooldownElapsed = now - lastAnomalyTimeRef.current >= ANOMALY_COOLDOWN_MS;
      if (aboveThreshold && isSpike && cooldownElapsed) {
        lastAnomalyTimeRef.current = now;
        setAnomalyCount((prev) => prev + 1);
      }
    });
    magnetometerSubRef.current = sub;

    return () => {
      if (magnetometerSubRef.current) {
        magnetometerSubRef.current.remove();
        magnetometerSubRef.current = null;
      }
    };
  }, [isRecording, baseField, hapticEnabled, equipmentUsed.emfDetector]);

  // Temperature + fallback motion when no GPS (only when those tools are enabled)
  useEffect(() => {
    if (!isRecording) return;
    const needsLoop = equipmentUsed.thermalScanner || equipmentUsed.motionDetector;
    if (!needsLoop) return;
    sensorInterval.current = setInterval(() => {
      if (equipmentUsed.motionDetector) {
        const hasGpsSpeed = typeof lastSpeedRef.current === "number";
        if (!hasGpsSpeed) {
          setMotionReading(0.8 + Math.random() * 0.4);
        }
      }
      if (equipmentUsed.thermalScanner) {
        setTemperature((prev) => prev + (Math.random() - 0.5) * 0.9); // °F variance
      }
    }, 200);
    return () => {
      if (sensorInterval.current) {
        clearInterval(sensorInterval.current);
      }
    };
  }, [isRecording, equipmentUsed.thermalScanner, equipmentUsed.motionDetector]);

  // Gyroscope when Gyro Compass is enabled
  useEffect(() => {
    if (!isRecording || Platform.OS === "web" || !equipmentUsed.gyroCompass) {
      if (gyroSubRef.current) {
        gyroSubRef.current.remove();
        gyroSubRef.current = null;
      }
      setGyroReading({ x: 0, y: 0, z: 0 });
      return;
    }
    Gyroscope.setUpdateInterval(100);
    const sub = Gyroscope.addListener((data) => {
      lastGyroRef.current = { x: data.x, y: data.y, z: data.z };
      setGyroReading({ x: data.x, y: data.y, z: data.z });
    });
    gyroSubRef.current = sub;
    return () => {
      if (gyroSubRef.current) {
        gyroSubRef.current.remove();
        gyroSubRef.current = null;
      }
    };
  }, [isRecording, equipmentUsed.gyroCompass]);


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

  useEffect(() => {
    (async () => {
      if (Platform.OS === "web") {
        return;
      }
      const { status } = await requestForegroundPermissionsAsync();
      if (status === "granted") {
        const loc = await getCurrentPositionAsync({});
        setLocation(loc);
      }
    })();
  }, []);

  const startGpsTracking = useCallback(async () => {
    if (Platform.OS === "web") {
      return;
    }
    if (!captureGpsTrack) {
      return;
    }

    try {
      const { status } = await requestForegroundPermissionsAsync();
      if (status !== "granted") {
        return;
      }

      gpsSamplesRef.current = [];
      setGpsSamplesCount(0);
      lastSpeedRef.current = null;

      const sub = await watchPositionAsync(
        {
          accuracy: Accuracy.Balanced,
          timeInterval: 2000,
          distanceInterval: 1,
        },
        (loc) => {
          setLocation(loc);

          // iOS/Android often use -1 for "speed unknown"; only use non-negative values
          const raw = loc.coords.speed;
          const speed =
            typeof raw === "number" && raw >= 0 ? raw : null;
          lastSpeedRef.current = speed;
          if (speed !== null) {
            setMotionReading(speed);
          }

          gpsSamplesRef.current = [
            ...gpsSamplesRef.current,
            {
              timestamp: new Date().toISOString(),
              latitude: loc.coords.latitude,
              longitude: loc.coords.longitude,
              accuracy: loc.coords.accuracy ?? null,
              altitude: loc.coords.altitude ?? null,
              speed: loc.coords.speed ?? null,
              heading: loc.coords.heading ?? null,
            },
          ];
          setGpsSamplesCount(gpsSamplesRef.current.length);
        },
      );

      locationWatcherRef.current = sub;
    } catch (error) {
      console.error("Failed to start GPS tracking", error);
    }
  }, [captureGpsTrack]);

  const stopGpsTracking = useCallback(() => {
    try {
      if (locationWatcherRef.current) {
        locationWatcherRef.current.remove();
        locationWatcherRef.current = null;
      }
    } catch (error) {
      console.error("Failed to stop GPS tracking", error);
    }
  }, []);

  const startAudioRecording = useCallback(async () => {
    if (Platform.OS === "web") {
      return;
    }
    if (!evpEnabled) {
      return;
    }

    setAudioError(null);
    setAudioSaved(false);

    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        setAudioError("Mic permission not granted");
        return;
      }

      // iOS requires playsInSilentMode true when allowsRecording is true
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (error) {
      console.error("Failed to start audio recording", error);
      setAudioError("Could not start audio recording");
    }
  }, [evpEnabled, recorder]);

  const stopAudioRecording = useCallback(async () => {
    if (Platform.OS === "web") {
      return { uri: null, durationSec: null };
    }
    if (!evpEnabled) {
      return { uri: null, durationSec: null };
    }

    try {
      if (!recorderState.isRecording) {
        return { uri: recorder.uri ?? null, durationSec: null };
      }

      await recorder.stop();
      const durationSec =
        typeof recorder.currentTime === "number"
          ? Math.floor(recorder.currentTime)
          : null;
      const uri = recorder.uri ?? null;
      if (uri) {
        setAudioSaved(true);
      }
      return { uri, durationSec };
    } catch (error) {
      console.error("Failed to stop audio recording", error);
      setAudioError("Could not stop audio recording");
      return { uri: null, durationSec: null };
    }
  }, [evpEnabled, recorder, recorderState.isRecording]);

  const capturePhoto = useCallback(async () => {
    if (Platform.OS === "web") {
      return;
    }
    if (!cameraEnabled) {
      return;
    }

    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        quality: 1,
      });

      if (result.canceled) {
        return;
      }

      const uri = result.assets?.[0]?.uri;
      if (!uri) {
        return;
      }

      photoUrisRef.current = [...photoUrisRef.current, uri];
      setPhotoCount(photoUrisRef.current.length);

      if (hapticEnabled) {
        impactAsync(ImpactFeedbackStyle.Medium);
      }
    } catch (error) {
      console.error("Failed to capture photo", error);
    }
  }, [cameraEnabled, hapticEnabled]);

  const handleToggleRecording = async () => {
    if (hapticEnabled) {
      impactAsync(ImpactFeedbackStyle.Heavy);
    }

    if (!isRecording) {
      sessionIdRef.current = makeLocalId("session");
      maxEmfRef.current = 0;
      gpsSamplesRef.current = [];
      setGpsSamplesCount(0);
      lastSpeedRef.current = null;
      photoUrisRef.current = [];
      setPhotoCount(0);
      setAudioSaved(false);
      setAudioError(null);

      setAnomalyCount(0);
      setIsRecording(true);

      await startGpsTracking();
      await startAudioRecording();
      return;
    }

    setIsRecording(false);
    stopGpsTracking();

    const audio = await stopAudioRecording();

    const sessionId = sessionIdRef.current || makeLocalId("session");
    const timestamp = new Date().toISOString();

    const lastLoc = location;
    const lastLocString = lastLoc
      ? `${lastLoc.coords.latitude.toFixed(4)}, ${lastLoc.coords.longitude.toFixed(4)}`
      : null;

    const motionSource =
      typeof lastSpeedRef.current === "number" && lastSpeedRef.current >= 0
        ? "gps_speed"
        : "simulated";

    const session = {
      id: sessionId,
      duration: sessionDuration,
      anomaly_count: anomalyCount,
      equipment_used: { ...equipmentUsed },
      sensors: {
        max_emf: equipmentUsed.emfDetector ? (maxEmfRef.current || emfReading) : null,
        temperature: equipmentUsed.thermalScanner ? temperature : null,
        motion: equipmentUsed.motionDetector ? motionReading : null,
        motion_source: motionSource,
        gyro: equipmentUsed.gyroCompass ? lastGyroRef.current : null,
      },
      max_emf: maxEmfRef.current || emfReading,
      location: lastLocString,
      timestamp,
      created_at: timestamp,
      gps_samples: gpsSamplesRef.current,
      media: {
        audio_uri: audio.uri,
        audio_duration_sec: audio.durationSec,
        photo_uris: photoUrisRef.current,
      },
      notes: {
        emf_source: equipmentUsed.emfDetector ? (Platform.OS === "web" ? "simulated" : "magnetometer") : "off",
        motion_source: equipmentUsed.motionDetector ? motionSource : "off",
        temperature_source: equipmentUsed.thermalScanner ? "simulated" : "off",
        location_source: Platform.OS === "web" ? "unavailable" : "device_gps",
        evp_source: evpEnabled ? "device_microphone" : "off",
        camera_source: cameraEnabled ? "device_camera" : "off",
        gyro_source: equipmentUsed.gyroCompass ? "device_gyroscope" : "off",
        storage_note:
          "Media URIs are stored locally in app storage. For long-term storage, export your sessions.",
      },
    };

    await upsertLocalSession(session);
  };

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

  const dataSourceText = captureGpsTrack
    ? `GPS samples: ${gpsSamplesCount}`
    : "GPS track: off";

  const audioStatusText = evpEnabled
    ? recorderState.isRecording
      ? "Audio: REC"
      : audioSaved
        ? "Audio: saved"
        : "Audio: on"
    : "Audio: off";

  const photoStatusText = cameraEnabled
    ? `Photos: ${photoCount}`
    : "Photos: off";

  const motionUnitText =
    typeof lastSpeedRef.current === "number" && lastSpeedRef.current >= 0
      ? "m/s (GPS)"
      : "m/s (sim)";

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
        {/* Status Banner */}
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
            <Text
              style={{
                fontSize: 14,
                fontWeight: "700",
                color: "#FFFFFF",
                letterSpacing: 1,
              }}
            >
              {isRecording ? "RECORDING" : "STANDBY"}
            </Text>
          </View>
          {isRecording ? (
            <View style={{ alignItems: "flex-end" }}>
              <Text
                style={{
                  fontSize: 18,
                  fontWeight: "700",
                  color: "#FFFFFF",
                }}
              >
                {formatDuration(sessionDuration)}
              </Text>
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "400",
                  color: "#A0A0A0",
                  marginTop: 2,
                }}
              >
                {dataSourceText}
              </Text>
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "400",
                  color: "#A0A0A0",
                  marginTop: 2,
                }}
              >
                {audioStatusText} • {photoStatusText}
              </Text>
            </View>
          ) : (
            <Text
              style={{
                fontSize: 12,
                fontWeight: "400",
                color: "#A0A0A0",
              }}
            >
              Ready
            </Text>
          )}
        </View>

        {audioError ? (
          <View
            style={{
              backgroundColor: "#2A2A2A",
              borderRadius: 12,
              padding: 12,
              marginBottom: 16,
              borderWidth: 1,
              borderColor: "#E67A7A",
            }}
          >
            <Text
              style={{
                fontSize: 12,
                color: "#E67A7A",
                fontWeight: "700",
                marginBottom: 4,
              }}
            >
              Audio issue
            </Text>
            <Text style={{ fontSize: 12, color: "#C0C0C0" }}>{audioError}</Text>
          </View>
        ) : null}

        {/* Main EMF Gauge – only when EMF Detector is enabled */}
        {equipmentUsed.emfDetector ? (
          <View
            style={{ marginBottom: 12, borderRadius: 24, overflow: "hidden" }}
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
                EMF FIELD
              </Text>
              <Text
                style={{
                  fontSize: 64,
                  fontWeight: "800",
                  color: "#FFFFFF",
                  lineHeight: 64,
                }}
              >
                {emfReading.toFixed(1)}
              </Text>
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: "400",
                  color: "#C0C0C0",
                  marginTop: 8,
                  marginBottom: 16,
                }}
              >
                mG
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  marginTop: 8,
                }}
              >
                <View
                  style={{
                    paddingHorizontal: 16,
                    paddingVertical: 6,
                    borderRadius: 12,
                    backgroundColor: emfStatus.color,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "700",
                      color: "#FFFFFF",
                    }}
                  >
                    {emfStatus.text}
                  </Text>
                </View>
                {Platform.OS !== "web" && (
                  <Pressable
                    onPress={() => setBaseField(rawMagnitudeRef.current)}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                      borderRadius: 12,
                      backgroundColor: "rgba(255,255,255,0.15)",
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: "700",
                        color: "#FFFFFF",
                      }}
                    >
                      Calibrate
                    </Text>
                  </Pressable>
                )}
              </View>
            </LinearGradient>
          </View>
        ) : null}

        {/* Data Source Note */}
        <View
          style={{
            backgroundColor: "#101010",
            borderRadius: 12,
            padding: 12,
            marginBottom: 24,
            borderWidth: 1,
            borderColor: "#2A2A2A",
          }}
        >
          <Text
            style={{
              fontSize: 12,
              fontWeight: "400",
              color: "#A0A0A0",
              lineHeight: 18,
            }}
          >
            EMF uses the device magnetometer (magnitude, calibrated). Temperature
            is simulated. Motion uses GPS speed when available.
          </Text>
        </View>

        {/* Sensor Grid */}
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 12,
            marginBottom: 24,
          }}
        >
          {/* Motion Sensor – only when Motion Detector enabled */}
          {equipmentUsed.motionDetector ? (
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
                  style={{
                    fontSize: 12,
                    fontWeight: "700",
                    color: "#FFFFFF",
                  }}
                >
                  Motion
                </Text>
              </View>
              <Text
                style={{
                  fontSize: 32,
                  fontWeight: "800",
                  color: "#FFFFFF",
                  marginBottom: 4,
                }}
              >
                {motionReading.toFixed(2)}
              </Text>
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "400",
                  color: "#A0A0A0",
                }}
              >
                {motionUnitText}
              </Text>
            </View>
          ) : null}

          {/* Temperature Sensor – only when Thermal Scanner enabled */}
          {equipmentUsed.thermalScanner ? (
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
                  style={{
                    fontSize: 12,
                    fontWeight: "700",
                    color: "#FFFFFF",
                  }}
                >
                  Temp
                </Text>
              </View>
              <Text
                style={{
                  fontSize: 32,
                  fontWeight: "800",
                  color: "#FFFFFF",
                  marginBottom: 4,
                }}
              >
{temperature.toFixed(1)}
            </Text>
            <Text
              style={{
                fontSize: 12,
                fontWeight: "400",
                color: "#A0A0A0",
              }}
            >
              °F
            </Text>
          </View>
          ) : null}

          {/* Gyro Compass – only when enabled */}
          {equipmentUsed.gyroCompass ? (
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
                <Ionicons name="compass" size={20} color="#798B71" />
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "700",
                    color: "#FFFFFF",
                  }}
                >
                  Gyro
                </Text>
              </View>
              <Text
                style={{
                  fontSize: 18,
                  fontWeight: "800",
                  color: "#FFFFFF",
                  marginBottom: 4,
                }}
              >
                x:{gyroReading.x.toFixed(2)} y:{gyroReading.y.toFixed(2)} z:{gyroReading.z.toFixed(2)}
              </Text>
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "400",
                  color: "#A0A0A0",
                }}
              >
                rad/s
              </Text>
            </View>
          ) : null}

          {/* Anomaly Counter */}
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
                style={{
                  fontSize: 12,
                  fontWeight: "700",
                  color: "#FFFFFF",
                }}
              >
                Anomalies
              </Text>
            </View>
            <Text
              style={{
                fontSize: 32,
                fontWeight: "800",
                color: "#FFFFFF",
                marginBottom: 4,
              }}
            >
              {anomalyCount}
            </Text>
            <Text
              style={{
                fontSize: 12,
                fontWeight: "400",
                color: "#A0A0A0",
              }}
            >
              detected
            </Text>
          </View>

          {/* Location */}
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
              <Ionicons name="location" size={20} color="#798B71" />
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "700",
                  color: "#FFFFFF",
                }}
              >
                Location
              </Text>
            </View>
            <Text
              style={{
                fontSize: 32,
                fontWeight: "800",
                color: "#FFFFFF",
                marginBottom: 4,
              }}
            >
              {location ? "✓" : "—"}
            </Text>
            <Text
              style={{
                fontSize: 12,
                fontWeight: "400",
                color: "#A0A0A0",
              }}
            >
              {location ? "locked" : "searching"}
            </Text>
          </View>
        </View>

        {isRecording && cameraEnabled ? (
          <Pressable
            style={({ pressed }) => ({
              borderRadius: 16,
              backgroundColor: "#1B1B1B",
              padding: 16,
              marginBottom: 16,
              opacity: pressed ? 0.8 : 1,
              borderWidth: 1,
              borderColor: "#2A2A2A",
            })}
            onPress={capturePhoto}
          >
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
            >
              <Ionicons name="camera" size={20} color="#E6C97A" />
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: "700",
                    color: "#FFFFFF",
                  }}
                >
                  Take Photo
                </Text>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "400",
                    color: "#A0A0A0",
                    marginTop: 2,
                  }}
                >
                  Saved to this session
                </Text>
              </View>
              <Text style={{ fontSize: 12, color: "#A0A0A0" }}>
                {photoCount}
              </Text>
            </View>
          </Pressable>
        ) : null}

        {/* EMF Waveform – only when EMF Detector enabled */}
        {equipmentUsed.emfDetector ? (
        <View
          style={{
            backgroundColor: "#1B1B1B",
            borderRadius: 16,
            padding: 16,
            marginBottom: 24,
          }}
        >
          <Text
            style={{
              fontSize: 14,
              fontWeight: "700",
              color: "#FFFFFF",
              marginBottom: 16,
            }}
          >
            EMF Waveform
          </Text>
          <View
            style={{
              height: 100,
              backgroundColor: "#0A0A0A",
              borderRadius: 12,
              justifyContent: "center",
              alignItems: "center",
              overflow: "hidden",
            }}
          >
            {isRecording ? (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-around",
                  height: "100%",
                  width: "100%",
                  paddingHorizontal: 8,
                }}
              >
                {[...Array(20)].map((_, i) => (
                  <View
                    key={i}
                    style={{
                      width: 4,
                      backgroundColor: "#798B71",
                      borderRadius: 2,
                      height: `${20 + Math.random() * 80}%`,
                    }}
                  />
                ))}
              </View>
            ) : (
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "400",
                  color: "#6B6B6B",
                }}
              >
                Start recording to view waveform
              </Text>
            )}
          </View>
        </View>
        ) : null}

        {/* Control Button */}
        <Pressable
          style={({ pressed }) => ({
            borderRadius: 24,
            overflow: "hidden",
            opacity: pressed ? 0.8 : 1,
          })}
          onPress={handleToggleRecording}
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
            <Text
              style={{
                fontSize: 18,
                fontWeight: "700",
                color: "#FFFFFF",
              }}
            >
              {isRecording ? "Stop Investigation" : "Start Investigation"}
            </Text>
          </LinearGradient>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}
