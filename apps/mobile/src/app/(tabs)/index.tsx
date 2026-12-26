import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import { apiRequest } from "@/lib/api";
import { captureEcmCoordinates } from "@/lib/location";
import {
  enqueueOfflineAction,
  flushSyncQueue,
  getCachedRunSheet,
  getPendingSyncCount,
  saveCachedRunSheet,
} from "@/lib/offline-db";
import { colors } from "@/theme";

type RunVisit = {
  id: string;
  scheduledStart: string;
  scheduledEnd: string;
  status: string;
  visitType: string | null;
  client: {
    id: string;
    firstName: string;
    lastName: string;
    preferredName: string | null;
    phone: string | null;
    addressLine1: string | null;
    postcode: string | null;
    keySafeHint: string | null;
    allergies: string | null;
    carePlans: Array<{
      id: string;
      title: string;
      tasks: Array<{ id: string; title: string; isRequired: boolean }>;
    }>;
  };
};

type MyDayPayload = {
  date: string;
  visits: RunVisit[];
};

export default function TodaysRunScreen() {
  const [visits, setVisits] = useState<RunVisit[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);
  const [pendingSync, setPendingSync] = useState(0);
  const [busyVisitId, setBusyVisitId] = useState<string | null>(null);

  const todayStr = new Date().toISOString().split("T")[0];

  const loadRunSheet = useCallback(async () => {
    try {
      await flushSyncQueue();
      const response = await apiRequest<{ data: MyDayPayload }>(`/api/v1/visits/my-day?date=${todayStr}`);
      setVisits(response.data.visits);
      setOfflineMode(false);
      await saveCachedRunSheet(todayStr, response.data);
    } catch {
      const cached = await getCachedRunSheet<MyDayPayload>(todayStr);
      if (cached) {
        setVisits(cached.visits);
        setOfflineMode(true);
      }
    } finally {
      setPendingSync(await getPendingSyncCount());
      setLoading(false);
      setRefreshing(false);
    }
  }, [todayStr]);

  useEffect(() => {
    loadRunSheet();
  }, [loadRunSheet]);

  async function handleCheckInOut(visit: RunVisit, action: "start" | "complete") {
    setBusyVisitId(visit.id);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const coords = await captureEcmCoordinates();
    const endpoint = `/api/v1/visits/${visit.id}/${action}`;
    const payload: Record<string, unknown> = {
      ...(action === "start"
        ? { actualStart: new Date().toISOString() }
        : { actualEnd: new Date().toISOString() }),
      ...coords,
    };

    try {
      await apiRequest(endpoint, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await loadRunSheet();
    } catch {
      await enqueueOfflineAction(endpoint, "POST", payload);
      setVisits((prev) =>
        prev.map((v) =>
          v.id === visit.id
            ? { ...v, status: action === "start" ? "IN_PROGRESS" : "COMPLETED" }
            : v
        )
      );
      setPendingSync(await getPendingSyncCount());
      Alert.alert(
        "Saved offline",
        "No network connection detected. This GPS check-in/out will sync automatically when you reconnect."
      );
    } finally {
      setBusyVisitId(null);
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.teal} />
      </View>
    );
  }

  const completedCount = visits.filter((v) => v.status === "COMPLETED").length;
  const inProgressCount = visits.filter((v) => v.status === "IN_PROGRESS").length;
  const remainingCount = visits.filter((v) => v.status === "SCHEDULED").length;

  function getStatusPillStyle(status: string) {
    if (status === "COMPLETED") return { bg: colors.pastelMint, text: colors.pastelMintText };
    if (status === "IN_PROGRESS") return { bg: colors.pastelAmber, text: "#854D0E" };
    if (status === "MISSED") return { bg: colors.pastelRose, text: colors.rose };
    return { bg: colors.pastelSky, text: colors.pastelSkyText };
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadRunSheet();
          }}
          tintColor={colors.teal}
        />
      }
    >
      {/* Pastel KPI Strip */}
      <View style={styles.kpiRow}>
        <View style={[styles.kpiCard, { backgroundColor: colors.pastelSky }]}>
          <Text style={[styles.kpiValue, { color: colors.pastelSkyText }]}>{remainingCount}</Text>
          <Text style={[styles.kpiLabel, { color: colors.pastelSkyText }]}>To visit</Text>
        </View>
        <View style={[styles.kpiCard, { backgroundColor: colors.pastelAmber }]}>
          <Text style={[styles.kpiValue, { color: "#854D0E" }]}>{inProgressCount}</Text>
          <Text style={[styles.kpiLabel, { color: "#854D0E" }]}>Active</Text>
        </View>
        <View style={[styles.kpiCard, { backgroundColor: colors.pastelMint }]}>
          <Text style={[styles.kpiValue, { color: colors.pastelMintText }]}>{completedCount}</Text>
          <Text style={[styles.kpiLabel, { color: colors.pastelMintText }]}>Done</Text>
        </View>
      </View>
      {(offlineMode || pendingSync > 0) && (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>
            {offlineMode ? "Offline mode — showing cached run sheet." : "Online"}
            {pendingSync > 0 ? ` · ${pendingSync} action(s) queued to sync` : ""}
          </Text>
        </View>
      )}

      {visits.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No visits scheduled today</Text>
          <Text style={styles.emptySub}>Pull down to refresh your rota.</Text>
        </View>
      ) : (
        visits.map((visit) => {
          const clientName = `${visit.client.preferredName || visit.client.firstName} ${visit.client.lastName}`;
          const taskCount = visit.client.carePlans.reduce((sum, cp) => sum + cp.tasks.length, 0);
          const pill = getStatusPillStyle(visit.status);

          return (
            <View key={visit.id} style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.time}>
                  {visit.scheduledStart} – {visit.scheduledEnd}
                </Text>
                <View style={[styles.statusPill, { backgroundColor: pill.bg }]}>
                  <Text style={[styles.statusText, { color: pill.text }]}>
                    {visit.status.replace("_", " ")}
                  </Text>
                </View>
              </View>

              <Text style={styles.clientName}>{clientName}</Text>
              {(visit.client.addressLine1 || visit.client.postcode) && (
                <Text style={styles.meta}>
                  {[visit.client.addressLine1, visit.client.postcode].filter(Boolean).join(", ")}
                </Text>
              )}

              {visit.client.keySafeHint ? (
                <Text style={styles.keySafe}>Key safe: {visit.client.keySafeHint}</Text>
              ) : null}

              {visit.client.allergies ? (
                <View style={styles.allergyBox}>
                  <Text style={styles.allergyText}>Allergies: {visit.client.allergies}</Text>
                </View>
              ) : null}

              <Text style={styles.meta}>
                {visit.visitType || "Care visit"} · {taskCount} care task(s)
              </Text>

              <View style={styles.actions}>
                {visit.client.phone ? (
                  <Pressable
                    onPress={() => Linking.openURL(`tel:${visit.client.phone}`)}
                    style={styles.secondaryBtn}
                  >
                    <Text style={styles.secondaryBtnText}>Call</Text>
                  </Pressable>
                ) : null}

                {visit.status === "SCHEDULED" && (
                  <Pressable
                    disabled={busyVisitId === visit.id}
                    onPress={() => handleCheckInOut(visit, "start")}
                    style={styles.primaryBtn}
                  >
                    <Text style={styles.primaryBtnText}>
                      {busyVisitId === visit.id ? "Checking in..." : "GPS Check-In"}
                    </Text>
                  </Pressable>
                )}

                {visit.status === "IN_PROGRESS" && (
                  <Pressable
                    disabled={busyVisitId === visit.id}
                    onPress={() => handleCheckInOut(visit, "complete")}
                    style={[styles.primaryBtn, { backgroundColor: colors.emerald }]}
                  >
                    <Text style={styles.primaryBtnText}>
                      {busyVisitId === visit.id ? "Completing..." : "GPS Check-Out"}
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.ivory },
  content: { padding: 16, gap: 14 },
  kpiRow: { flexDirection: "row", gap: 10 },
  kpiCard: { flex: 1, borderRadius: 16, padding: 12 },
  kpiValue: { fontSize: 22, fontWeight: "800" },
  kpiLabel: { marginTop: 2, fontSize: 11, fontWeight: "600" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.ivory },
  banner: {
    backgroundColor: "#FEF3C7",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#FDE68A",
  },
  bannerText: { fontSize: 12, fontWeight: "600", color: "#92400E" },
  emptyCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 28,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyTitle: { fontSize: 16, fontWeight: "700", color: colors.text },
  emptySub: { marginTop: 4, fontSize: 13, color: colors.textMuted },
  card: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  time: { fontSize: 14, fontWeight: "700", color: colors.teal },
  statusPill: {
    backgroundColor: colors.tealSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusText: { fontSize: 11, fontWeight: "700", color: colors.teal },
  clientName: { marginTop: 8, fontSize: 18, fontWeight: "700", color: colors.text },
  meta: { marginTop: 4, fontSize: 13, color: colors.textMuted },
  keySafe: { marginTop: 6, fontSize: 12, fontWeight: "600", color: colors.midnight },
  allergyBox: {
    marginTop: 8,
    backgroundColor: "#FEF2F2",
    borderRadius: 8,
    padding: 8,
  },
  allergyText: { fontSize: 12, fontWeight: "600", color: colors.rose },
  actions: { flexDirection: "row", gap: 10, marginTop: 14 },
  primaryBtn: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    backgroundColor: colors.teal,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: { color: colors.white, fontSize: 14, fontWeight: "700" },
  secondaryBtn: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtnText: { color: colors.text, fontSize: 14, fontWeight: "600" },
});
