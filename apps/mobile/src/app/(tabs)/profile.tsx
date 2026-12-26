import { useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import {
  getApiBaseUrl,
  getStoredSessionMeta,
  logoutMobile,
  type MobileSessionMeta,
} from "@/lib/api";
import { flushSyncQueue, getPendingSyncCount } from "@/lib/offline-db";
import { colors } from "@/theme";

export default function ProfileScreen() {
  const router = useRouter();
  const [session, setSession] = useState<MobileSessionMeta | null>(null);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    getStoredSessionMeta().then(setSession);
    getPendingSyncCount().then(setPendingCount);
  }, []);

  async function handleSyncNow() {
    const result = await flushSyncQueue();
    setPendingCount(result.remaining);
    Alert.alert(
      "Offline sync",
      `Synced ${result.synced} queued action(s). ${result.remaining} remaining.`
    );
  }

  async function handleSignOut() {
    await logoutMobile();
    router.replace("/login");
  }

  return (
    <View style={styles.container}>
      <View style={[styles.card, { backgroundColor: colors.pastelMint, borderColor: "#B6ECCF" }]}>
        <Text style={styles.org}>
          {session?.organisation.brandName || session?.organisation.name || "EnCare"}
        </Text>
        <Text style={styles.name}>{session?.user.name || "Care Worker"}</Text>
        <Text style={styles.meta}>{session?.user.email}</Text>
        <Text style={styles.role}>{session?.role?.replace("_", " ")}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Offline Sync</Text>
        <Text style={styles.meta}>
          Pending actions waiting to upload: {pendingCount}
        </Text>
        <Text style={styles.meta}>Server: {getApiBaseUrl()}</Text>
        <Pressable onPress={handleSyncNow} style={styles.syncBtn}>
          <Text style={styles.syncBtnText}>Sync now</Text>
        </Pressable>
      </View>

      <Pressable onPress={handleSignOut} style={styles.logoutBtn}>
        <Text style={styles.logoutText}>Sign out</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.ivory, padding: 16, gap: 14 },
  card: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  org: { fontSize: 12, fontWeight: "700", color: colors.teal, textTransform: "uppercase" },
  name: { marginTop: 6, fontSize: 20, fontWeight: "700", color: colors.text },
  meta: { marginTop: 4, fontSize: 13, color: colors.textMuted },
  role: {
    marginTop: 10,
    alignSelf: "flex-start",
    backgroundColor: colors.tealSoft,
    color: colors.teal,
    fontSize: 12,
    fontWeight: "700",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: colors.text },
  syncBtn: {
    marginTop: 12,
    height: 42,
    borderRadius: 10,
    backgroundColor: colors.teal,
    alignItems: "center",
    justifyContent: "center",
  },
  syncBtnText: { color: colors.white, fontSize: 14, fontWeight: "700" },
  logoutBtn: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#FECACA",
    backgroundColor: "#FEF2F2",
    alignItems: "center",
    justifyContent: "center",
  },
  logoutText: { color: colors.rose, fontSize: 15, fontWeight: "700" },
});
