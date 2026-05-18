import { SplashScreen, Stack, useRouter, useSegments } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import SafeScreen from "../components/SafeScreen";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { Platform } from "react-native";
import { View, ActivityIndicator } from "react-native";

import { useAuthStore } from "../store/authStore";
import { useNotificationStore } from "../store/notificationStore";
import { useEffect, useState } from "react";

SplashScreen.preventAutoHideAsync();

function LoadingScreen() {
  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#e8f5e9" }}>
      <ActivityIndicator size="large" color="#4CAF50" />
    </View>
  );
}

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const [fontsReady, setFontsReady] = useState(false);

  const { checkAuth, user, token, isCheckingAuth } = useAuthStore();

  const [fontsLoaded, fontError] = useFonts({
    "JetBrainsMono-Medium": require("../assets/fonts/JetBrainsMono-Medium.ttf"),
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      setFontsReady(true);
      if (fontsLoaded) SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  useEffect(() => {
    checkAuth();
  }, []);

  useEffect(() => {
    if (token) {
      useNotificationStore.getState().fetchUnreadCount(token);
    }
  }, [token]);

  // handle navigation based on the auth state
  useEffect(() => {
    // Don't navigate while checking auth or fonts not ready
    if (isCheckingAuth || !fontsReady) return;

    const inAuthScreen = segments[0] === "(auth)";
    const isSignedIn = user && token;

    if (!isSignedIn && !inAuthScreen) router.replace("/(auth)");
    else if (isSignedIn && inAuthScreen) router.replace("/(tabs)");
  }, [user, token, segments, isCheckingAuth, fontsReady]);

  // Show loading screen while fonts or auth is checking
  if (!fontsReady || isCheckingAuth) {
    return (
      <SafeAreaProvider>
        <LoadingScreen />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeScreen safeArea={Platform.OS !== "web"}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="(auth)" />
        </Stack>
      </SafeScreen>
      <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}
