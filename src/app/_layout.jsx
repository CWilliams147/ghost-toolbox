import { useAuth } from "@/utils/auth/useAuth";
import { Stack } from "expo-router";
import { hideAsync, preventAutoHideAsync } from "expo-splash-screen";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  useFonts,
  NanumGothic_400Regular,
  NanumGothic_700Bold,
} from "@expo-google-fonts/nanum-gothic";

preventAutoHideAsync();

const queryClient = new QueryClient();

export default function RootLayout() {
  const { initiate, isReady } = useAuth();
  const [fontsLoaded, fontError] = useFonts({
    NanumGothic_400Regular,
    NanumGothic_700Bold,
  });

  useEffect(() => {
    initiate();
  }, [initiate]);

  useEffect(() => {
    if (isReady && fontsLoaded) {
      hideAsync();
    }
  }, [isReady, fontsLoaded]);

  if (!isReady || (!fontsLoaded && !fontError)) {
    return null;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(tabs)" />
        </Stack>
      </GestureHandlerRootView>
    </QueryClientProvider>
  );
}
