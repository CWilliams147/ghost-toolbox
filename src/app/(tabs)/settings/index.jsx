import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { impactAsync, ImpactFeedbackStyle } from "expo-haptics";
import { useEffect, useState } from "react";
import * as Clipboard from "expo-clipboard";
import Screen from "../../../components/Screen";
import {
  getLocalSettings,
  setLocalSettings,
  getLocalSessions,
  clearAllLocalSessions,
} from "../../../utils/localStore";

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const [hapticEnabled, setHapticEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [autoSave, setAutoSave] = useState(true);
  const [highSensitivity, setHighSensitivity] = useState(false);

  const [captureGpsTrack, setCaptureGpsTrack] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const settings = await getLocalSettings();
      if (!mounted) {
        return;
      }
      setCaptureGpsTrack(settings.captureGpsTrack);
      setHapticEnabled(settings.hapticEnabled ?? true);
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const persistCaptureSettings = async (next) => {
    const result = await setLocalSettings(next);
    if (!result.ok) {
      console.error("Failed to save capture settings");
    }
  };

  const handleToggle = (setting) => {
    if (hapticEnabled) {
      impactAsync(ImpactFeedbackStyle.Light);
    }

    switch (setting) {
      case "haptic": {
        const next = !hapticEnabled;
        setHapticEnabled(next);
        persistCaptureSettings({
          captureGpsTrack,
          hapticEnabled: next,
        });
        break;
      }
      case "sound":
        setSoundEnabled(!soundEnabled);
        break;
      case "autoSave":
        setAutoSave(!autoSave);
        break;
      case "sensitivity":
        setHighSensitivity(!highSensitivity);
        break;
      case "captureGpsTrack": {
        const next = !captureGpsTrack;
        setCaptureGpsTrack(next);
        persistCaptureSettings({
          captureGpsTrack: next,
          hapticEnabled,
        });
        break;
      }
    }
  };

  const handlePress = async (action) => {
    if (hapticEnabled) {
      impactAsync(ImpactFeedbackStyle.Light);
    }

    switch (action) {
      case "clear":
        Alert.alert(
          "Clear All History",
          "This will permanently delete all investigation sessions from your iPhone. This cannot be undone.",
          [
            {
              text: "Cancel",
              style: "cancel",
            },
            {
              text: "Delete All",
              style: "destructive",
              onPress: async () => {
                const result = await clearAllLocalSessions();
                if (result.ok) {
                  if (hapticEnabled) {
                    impactAsync(ImpactFeedbackStyle.Heavy);
                  }
                  Alert.alert("Success", "All sessions have been cleared");
                } else {
                  Alert.alert("Error", "Failed to clear sessions");
                }
              },
            },
          ],
        );
        break;

      case "export":
        try {
          const sessions = await getLocalSessions();
          const exportData = {
            exported_at: new Date().toISOString(),
            app_version: "1.0.0",
            total_sessions: sessions.length,
            sessions: sessions,
          };
          const jsonString = JSON.stringify(exportData, null, 2);
          await Clipboard.setStringAsync(jsonString);
          Alert.alert(
            "Export Complete",
            `${sessions.length} sessions copied to clipboard as JSON. You can paste this into a file or share it.`,
          );
        } catch (error) {
          console.error("Export error:", error);
          Alert.alert("Error", "Failed to export data");
        }
        break;

      default:
        console.log("Settings action:", action);
        break;
    }
  };

  const settingsGroups = [
    {
      title: "Capture & Storage",
      items: [
        {
          icon: "navigate-outline",
          label: "Collect GPS Track",
          action: "captureGpsTrack",
          isToggle: true,
          value: captureGpsTrack,
        },
      ],
    },
    {
      title: "Detection",
      items: [
        {
          icon: "speedometer-outline",
          label: "High Sensitivity Mode",
          action: "sensitivity",
          isToggle: true,
          value: highSensitivity,
        },
        {
          icon: "settings-outline",
          label: "Calibrate Sensors",
          action: "calibrate",
          hasArrow: true,
        },
        {
          icon: "refresh-outline",
          label: "Reset Baselines",
          action: "reset",
          hasArrow: true,
        },
      ],
    },
    {
      title: "Notifications",
      items: [
        {
          icon: "notifications-outline",
          label: "Sound Alerts",
          action: "sound",
          isToggle: true,
          value: soundEnabled,
        },
        {
          icon: "phone-portrait-outline",
          label: "Haptic Feedback",
          action: "haptic",
          isToggle: true,
          value: hapticEnabled,
        },
      ],
    },
    {
      title: "Data",
      items: [
        {
          icon: "save-outline",
          label: "Auto-Save Sessions",
          action: "autoSave",
          isToggle: true,
          value: autoSave,
        },
        {
          icon: "download-outline",
          label: "Export Data",
          action: "export",
          hasArrow: true,
        },
        {
          icon: "trash-outline",
          label: "Clear All History",
          action: "clear",
          hasArrow: true,
        },
      ],
    },
    {
      title: "About",
      items: [
        {
          icon: "information-circle-outline",
          label: "App Version",
          action: "version",
          rightText: "1.0.0",
        },
        {
          icon: "document-text-outline",
          label: "Documentation",
          action: "docs",
          hasArrow: true,
        },
        {
          icon: "help-circle-outline",
          label: "Support",
          action: "support",
          hasArrow: true,
        },
      ],
    },
  ];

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
          <Text style={styles.title}>Settings</Text>
          <Text style={styles.subtitle}>
            Customize your investigation experience
          </Text>
        </View>

        {/* Settings Groups */}
        {settingsGroups.map((group, groupIndex) => (
          <View key={groupIndex} style={styles.settingsGroup}>
            <Text style={styles.groupTitle}>{group.title}</Text>
            <View style={styles.groupContainer}>
              {group.items.map((item, itemIndex) => (
                <Pressable
                  key={itemIndex}
                  style={[
                    styles.settingsItem,
                    itemIndex === group.items.length - 1 &&
                      styles.settingsItemLast,
                  ]}
                  onPress={() =>
                    item.isToggle
                      ? handleToggle(item.action)
                      : handlePress(item.action)
                  }
                >
                  <View style={styles.settingsItemContent}>
                    <View style={styles.settingsItemLeft}>
                      <View style={styles.settingsIcon}>
                        <Ionicons name={item.icon} size={20} color="#798B71" />
                      </View>
                      <Text style={styles.settingsLabel}>{item.label}</Text>
                    </View>
                    <View style={styles.settingsItemRight}>
                      {item.isToggle ? (
                        <View style={styles.toggleContainer}>
                          <View
                            style={[
                              styles.toggleTrack,
                              item.value && styles.toggleTrackActive,
                            ]}
                          >
                            <View
                              style={[
                                styles.toggleThumb,
                                item.value && styles.toggleThumbActive,
                              ]}
                            />
                          </View>
                        </View>
                      ) : item.hasArrow ? (
                        <Ionicons
                          name="chevron-forward"
                          size={20}
                          color="#A0A0A0"
                        />
                      ) : item.rightText ? (
                        <Text style={styles.rightText}>{item.rightText}</Text>
                      ) : null}
                    </View>
                  </View>
                </Pressable>
              ))}
            </View>
          </View>
        ))}

        {/* Warning Card */}
        <View style={styles.warningCard}>
          <View style={styles.warningHeader}>
            <Ionicons name="alert-circle" size={20} color="#E6C97A" />
            <Text style={styles.warningTitle}>Disclaimer</Text>
          </View>
          <Text style={styles.warningText}>
            This app stores sessions locally on your iPhone. EMF/Motion/Temp are
            simulated unless you use external hardware.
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
  settingsGroup: {
    marginBottom: 24,
  },
  groupTitle: {
    fontFamily: "NanumGothic_700Bold",
    fontSize: 16,
    color: "#FFFFFF",
    marginBottom: 12,
  },
  groupContainer: {
    backgroundColor: "#1B1B1B",
    borderRadius: 16,
    overflow: "hidden",
  },
  settingsItem: {
    borderBottomWidth: 1,
    borderBottomColor: "#2A2A2A",
  },
  settingsItemLast: {
    borderBottomWidth: 0,
  },
  settingsItemContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
  },
  settingsItemLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  settingsIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#0A0A0A",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  settingsLabel: {
    fontFamily: "NanumGothic_400Regular",
    fontSize: 16,
    color: "#FFFFFF",
    flex: 1,
  },
  settingsItemRight: {
    marginLeft: 12,
  },
  toggleContainer: {
    padding: 4,
  },
  toggleTrack: {
    width: 48,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#2A2A2A",
    justifyContent: "center",
    position: "relative",
  },
  toggleTrackActive: {
    backgroundColor: "#798B71",
  },
  toggleThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    position: "absolute",
    left: 4,
  },
  toggleThumbActive: {
    left: 24,
  },
  rightText: {
    fontFamily: "NanumGothic_400Regular",
    fontSize: 14,
    color: "#A0A0A0",
  },
  warningCard: {
    backgroundColor: "#1B1B1B",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E6C97A",
  },
  warningHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  warningTitle: {
    fontFamily: "NanumGothic_700Bold",
    fontSize: 14,
    color: "#E6C97A",
  },
  warningText: {
    fontFamily: "NanumGothic_400Regular",
    fontSize: 12,
    lineHeight: 18,
    color: "#C0C0C0",
  },
});
