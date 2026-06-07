import { StyleSheet, Text, View } from "react-native";

export function SummaryStrip({
  total,
  count,
}: {
  total: number;
  count: number;
}) {
  return (
    <View style={styles.summaryStrip}>
      <View style={styles.summaryCard}>
        <Text style={styles.summaryLabel}>Showing</Text>
        <Text style={styles.summaryValue}>{count} requests</Text>
      </View>
      <View style={[styles.summaryCard, styles.summaryCardRight]}>
        <Text style={styles.summaryLabel}>Total Loaded</Text>
        <Text style={styles.summaryValue}>{total} records</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  summaryStrip: { flexDirection: "row", gap: 10, marginBottom: 14 },
  summaryCard: {
    flex: 1,
    backgroundColor: "#EFF6FF",
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  summaryCardRight: { backgroundColor: "#F0FDF4", borderColor: "#BBF7D0" },
  summaryLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: "#64748B",
    marginBottom: 2,
  },
  summaryValue: { fontSize: 14, fontWeight: "800", color: "#1E293B" },
});
