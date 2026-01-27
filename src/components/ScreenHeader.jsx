import { View, Text, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { impactAsync, ImpactFeedbackStyle } from "expo-haptics";

export default function ScreenHeader({
  title,
  showBackButton = true,
  showBorder = false,
  onBackPress,
  rightElement = null,
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const handleBack = () => {
    impactAsync(ImpactFeedbackStyle.Light);
    if (onBackPress) {
      onBackPress();
    } else {
      router.back();
    }
  };

  return (
    <View
      style={[
        styles.header,
        {
          paddingTop: insets.top + 20,
          borderBottomWidth: showBorder ? 1 : 0,
        },
      ]}
    >
      {showBackButton ? (
        <Pressable style={styles.backButton} onPress={handleBack}>
          <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
        </Pressable>
      ) : (
        <View style={styles.headerSpacer} />
      )}

      <Text style={styles.title}>{title}</Text>

      {rightElement || <View style={styles.headerSpacer} />}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
    backgroundColor: "rgba(0, 0, 0, 0.9)",
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomColor: "#2A2A2A",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  backButton: {
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    fontFamily: "NanumGothic_700Bold",
    fontSize: 18,
    color: "#FFFFFF",
    flex: 1,
    textAlign: "center",
  },
  headerSpacer: {
    width: 44,
    height: 44,
  },
});
