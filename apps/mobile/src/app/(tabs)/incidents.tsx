import { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { apiRequest } from "@/lib/api";
import { enqueueOfflineAction } from "@/lib/offline-db";
import { colors } from "@/theme";

const CATEGORIES = ["FALL", "MEDICATION_ERROR", "SAFEGUARDING", "HEALTH_CONCERN", "OTHER"] as const;
const SEVERITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;

export default function IncidentsScreen() {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("FALL");
  const [severity, setSeverity] = useState<(typeof SEVERITIES)[number]>("MEDIUM");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [immediateAction, setImmediateAction] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    if (description.trim().length < 10) {
      Alert.alert("More detail needed", "Please enter at least 10 characters describing the incident.");
      return;
    }

    setSubmitting(true);
    const payload = {
      category,
      severity,
      occurredAt: new Date().toISOString(),
      location: location.trim() || null,
      description: description.trim(),
      immediateAction: immediateAction.trim() || null,
      followUpRequired: severity === "HIGH" || severity === "CRITICAL",
    };

    try {
      await apiRequest("/api/v1/incidents", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      Alert.alert("Incident reported", "The care management team has been notified.");
      setLocation("");
      setDescription("");
      setImmediateAction("");
    } catch {
      await enqueueOfflineAction("/api/v1/incidents", "POST", payload);
      Alert.alert("Saved offline", "Incident report queued and will sync automatically when online.");
      setDescription("");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.heading}>Report an incident</Text>
        <Text style={styles.sub}>Log falls, safeguarding concerns, or medication errors immediately.</Text>

        <Text style={styles.label}>Category</Text>
        <View style={styles.chips}>
          {CATEGORIES.map((item) => (
            <Pressable
              key={item}
              onPress={() => setCategory(item)}
              style={[styles.chip, category === item && styles.chipActive]}
            >
              <Text style={[styles.chipText, category === item && styles.chipTextActive]}>
                {item.replace("_", " ")}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Severity</Text>
        <View style={styles.chips}>
          {SEVERITIES.map((item) => (
            <Pressable
              key={item}
              onPress={() => setSeverity(item)}
              style={[styles.chip, severity === item && styles.chipActive]}
            >
              <Text style={[styles.chipText, severity === item && styles.chipTextActive]}>{item}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Location</Text>
        <TextInput
          value={location}
          onChangeText={setLocation}
          placeholder="e.g. Client's living room"
          placeholderTextColor={colors.textMuted}
          style={styles.input}
        />

        <Text style={styles.label}>What happened? *</Text>
        <TextInput
          multiline
          numberOfLines={4}
          value={description}
          onChangeText={setDescription}
          placeholder="Provide clear, factual details..."
          placeholderTextColor={colors.textMuted}
          style={[styles.input, styles.textArea]}
        />

        <Text style={styles.label}>Immediate action taken</Text>
        <TextInput
          multiline
          numberOfLines={3}
          value={immediateAction}
          onChangeText={setImmediateAction}
          placeholder="First aid given, 111/999 called, family informed..."
          placeholderTextColor={colors.textMuted}
          style={[styles.input, styles.textArea]}
        />

        <Pressable
          disabled={submitting}
          onPress={handleSubmit}
          style={[styles.submitBtn, submitting && { opacity: 0.65 }]}
        >
          <Text style={styles.submitText}>
            {submitting ? "Submitting..." : "Submit incident report"}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.ivory },
  content: { padding: 16 },
  card: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  heading: { fontSize: 19, fontWeight: "700", color: colors.text },
  sub: { marginTop: 4, fontSize: 13, color: colors.textMuted, marginBottom: 12 },
  label: { marginTop: 12, marginBottom: 6, fontSize: 12, fontWeight: "700", color: colors.text },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.teal, borderColor: colors.teal },
  chipText: { fontSize: 12, fontWeight: "600", color: colors.textMuted },
  chipTextActive: { color: colors.white },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text,
  },
  textArea: { minHeight: 88, textAlignVertical: "top" },
  submitBtn: {
    marginTop: 20,
    height: 46,
    borderRadius: 12,
    backgroundColor: colors.rose,
    alignItems: "center",
    justifyContent: "center",
  },
  submitText: { color: colors.white, fontSize: 15, fontWeight: "700" },
});
