import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { getStoredToken } from "@/lib/api";
import { promptBiometricUnlock } from "@/lib/biometrics";
import { colors } from "@/theme";

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const [ready, setReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const token = await getStoredToken();
      if (token) {
        const unlocked = await promptBiometricUnlock();
        if (active) setAuthenticated(unlocked);
      } else if (active) {
        setAuthenticated(false);
      }
      if (active) setReady(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const inLogin = segments[0] === "login";
    if (!authenticated && !inLogin) {
      router.replace("/login");
    } else if (authenticated && inLogin) {
      router.replace("/(tabs)");
    }
  }, [ready, authenticated, segments, router]);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.midnight }}>
        <ActivityIndicator size="large" color={colors.gold} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="login" />
        <Stack.Screen name="(tabs)" />
      </Stack>
    </>
  );
}
