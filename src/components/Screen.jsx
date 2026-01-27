import { View, StyleSheet } from "react-native";
import { StatusBar } from "expo-status-bar";

export default function Screen({ children, backgroundColor = "#0A0A0A" }) {
  return (
    <View style={[styles.container, { backgroundColor }]}>
      <StatusBar style="light" />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
