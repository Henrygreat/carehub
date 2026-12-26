import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { apiRequest } from "@/lib/api";
import { colors } from "@/theme";

type MobileMedication = {
  id: string;
  name: string;
  dosage: string;
  route: string;
  scheduleTimes: string[];
  isControlledDrug: boolean;
  isPrn: boolean;
  client: { firstName: string; lastName: string; allergies: string | null };
};

export default function EmarScreen() {
  const [medications, setMedications] = useState<MobileMedication[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadMeds = useCallback(async () => {
    try {
      const response = await apiRequest<{ data: MobileMedication[] }>("/api/v1/medications");
      setMedications(response.data ?? []);
    } catch (reason) {
      Alert.alert("Error", reason instanceof Error ? reason.message : "Unable to load eMAR.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadMeds();
  }, [loadMeds]);

  async function recordStatus(med: MobileMedication, status: "GIVEN" | "REFUSED") {
    if (med.isControlledDrug && status === "GIVEN") {
      Alert.alert(
        "Witness required",
        "Controlled Drugs require a second staff witness. Please record Controlled Drug witness verification in the web portal or with a second carer."
      );
      return;
    }

    try {
      await apiRequest("/api/v1/medications/administrations", {
        method: "POST",
        body: JSON.stringify({
          medicationId: med.id,
          status,
          doseGiven: med.dosage,
        }),
      });
      Alert.alert("MAR recorded", `${med.name} marked as ${status}.`);
      await loadMeds();
    } catch (reason) {
      Alert.alert("Error", reason instanceof Error ? reason.message : "Unable to record MAR.");
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.teal} />
      </View>
    );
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
            loadMeds();
          }}
          tintColor={colors.teal}
        />
      }
    >
      {medications.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.title}>No active medications</Text>
          <Text style={styles.sub}>Assigned client MAR charts will appear here.</Text>
        </View>
      ) : (
        medications.map((med) => (
          <View key={med.id} style={styles.card}>
            <Text style={styles.client}>
              {med.client.firstName} {med.client.lastName}
            </Text>
            <Text style={styles.title}>{med.name}</Text>
            <Text style={styles.sub}>
              {med.dosage} · {med.route} · {med.scheduleTimes.join(", ")}
            </Text>
            {med.isControlledDrug ? (
              <Text style={styles.cdBadge}>Controlled Drug — witness required</Text>
            ) : null}
            <View style={styles.row}>
              <Pressable onPress={() => recordStatus(med, "GIVEN")} style={styles.giveBtn}>
                <Text style={styles.giveBtnText}>Mark Given</Text>
              </Pressable>
              <Pressable onPress={() => recordStatus(med, "REFUSED")} style={styles.refuseBtn}>
                <Text style={styles.refuseBtnText}>Refused</Text>
              </Pressable>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.ivory },
  content: { padding: 16, gap: 12 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.ivory },
  card: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  client: { fontSize: 12, fontWeight: "700", color: colors.teal },
  title: { marginTop: 4, fontSize: 17, fontWeight: "700", color: colors.text },
  sub: { marginTop: 4, fontSize: 13, color: colors.textMuted },
  cdBadge: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: "700",
    color: colors.rose,
  },
  row: { flexDirection: "row", gap: 10, marginTop: 14 },
  giveBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    backgroundColor: colors.teal,
    alignItems: "center",
    justifyContent: "center",
  },
  giveBtnText: { color: colors.white, fontWeight: "700", fontSize: 13 },
  refuseBtn: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#FECACA",
    backgroundColor: "#FEF2F2",
    alignItems: "center",
    justifyContent: "center",
  },
  refuseBtnText: { color: colors.rose, fontWeight: "700", fontSize: 13 },
});
