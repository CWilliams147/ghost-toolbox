import { View, Text, StyleSheet } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";

export default function EmptyState({
  icon,
  title,
  description,
  steps = [],
  iconSize = 80,
  iconColor = "#798B71",
}) {
  return (
    <View style={styles.container}>
      <View style={styles.iconContainer}>
        <Ionicons name={icon} size={iconSize} color={iconColor} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
      {steps.length > 0 && (
        <View style={styles.stepsContainer}>
          {steps.map((step, index) => (
            <View key={index} style={styles.stepRow}>
              <View style={styles.stepDot} />
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
    paddingVertical: 60,
  },
  iconContainer: {
    marginBottom: 32,
  },
  title: {
    fontFamily: "NanumGothic_700Bold",
    fontSize: 24,
    color: "#FFFFFF",
    marginBottom: 12,
    textAlign: "center",
  },
  description: {
    fontFamily: "NanumGothic_400Regular",
    fontSize: 16,
    lineHeight: 24,
    color: "#A0A0A0",
    textAlign: "center",
    marginBottom: 40,
  },
  stepsContainer: {
    gap: 16,
    alignSelf: "stretch",
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  stepDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#798B71",
  },
  stepText: {
    fontFamily: "NanumGothic_400Regular",
    fontSize: 14,
    color: "#C0C0C0",
    flex: 1,
  },
});
