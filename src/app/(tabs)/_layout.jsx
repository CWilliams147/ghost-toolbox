import { Tabs } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: "#0A0A0A",
          borderTopWidth: 1,
          borderColor: "#2A2A2A",
          paddingTop: 4,
        },
        tabBarActiveTintColor: "#798B71",
        tabBarInactiveTintColor: "#6B6B6B",
        tabBarLabelStyle: {
          fontSize: 12,
        },
      }}
    >
      <Tabs.Screen
        name="investigation/index"
        options={{
          title: "Investigation",
          tabBarIcon: ({ color }) => (
            <Ionicons name="radio" size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="equipment/index"
        options={{
          title: "Equipment",
          tabBarIcon: ({ color }) => (
            <Ionicons name="construct" size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="history/index"
        options={{
          title: "History",
          tabBarIcon: ({ color }) => (
            <Ionicons name="time" size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings/index"
        options={{
          title: "Settings",
          tabBarIcon: ({ color }) => (
            <Ionicons name="settings" size={24} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
