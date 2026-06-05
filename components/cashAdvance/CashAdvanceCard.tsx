import {
  CashAdvanceData,
  formatCurrency,
  formatDate,
} from "@/types/cashadvance";
import React, { useRef } from "react";
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { StatusBadge } from "./StatusBadge";

interface CashAdvanceCardProps {
  item: CashAdvanceData;
  onPress: (item: CashAdvanceData) => void;
}

export function CashAdvanceCard({ item, onPress }: CashAdvanceCardProps) {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = () =>
    Animated.spring(scaleAnim, {
      toValue: 0.975,
      useNativeDriver: true,
      tension: 100,
      friction: 8,
    }).start();

  const handlePressOut = () =>
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      tension: 100,
      friction: 8,
    }).start();

  const approvedCount =
    item.set_of_approvers?.filter((a) => a.approved_at).length ?? 0;
  const totalApprovers = item.set_of_approvers?.length ?? 0;
  const progressPct =
    totalApprovers > 0 ? (approvedCount / totalApprovers) * 100 : 0;

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <Pressable
        onPress={() => onPress(item)}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={styles.card}
      >
        {/* ── Header ─────────────────────────────── */}
        <View style={styles.cardHeader}>
          <View style={styles.idRow}>
            <Text style={styles.refId}>CA-{item.id}</Text>
            <Text style={styles.branchName} numberOfLines={1}>
              {item.pcf_branch?.name}
            </Text>
          </View>
          <StatusBadge status={item.status} />
        </View>

        {/* ── Purpose ────────────────────────────── */}
        <Text style={styles.purpose} numberOfLines={2}>
          {item.specific_purpose}
        </Text>

        {/* ── Amounts ────────────────────────────── */}
        <View style={styles.amountRow}>
          <View style={styles.amountBlock}>
            <Text style={styles.amountLabel}>Requested</Text>
            <Text style={styles.amountValue}>
              {formatCurrency(item.total_amount)}
            </Text>
          </View>
          {item.disburse_amount != null && (
            <>
              <View style={styles.amountDivider} />
              <View style={styles.amountBlock}>
                <Text style={styles.amountLabel}>Disbursed</Text>
                <Text style={[styles.amountValue, { color: "#7C3AED" }]}>
                  {formatCurrency(item.disburse_amount)}
                </Text>
              </View>
            </>
          )}
          {item.total_liquidation > 0 && (
            <>
              <View style={styles.amountDivider} />
              <View style={styles.amountBlock}>
                <Text style={styles.amountLabel}>Liquidated</Text>
                <Text style={[styles.amountValue, { color: "#059669" }]}>
                  {formatCurrency(item.total_liquidation)}
                </Text>
              </View>
            </>
          )}
        </View>

        {/* ── Approval Progress ───────────────────── */}
        {totalApprovers > 0 && (
          <View style={styles.approvalSection}>
            <View style={styles.approvalHeader}>
              <Text style={styles.approvalLabel}>Approvals</Text>
              <Text style={styles.approvalCount}>
                {approvedCount}/{totalApprovers}
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${progressPct}%` as any },
                ]}
              />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.approverRow}>
                {item.set_of_approvers.map((a) => (
                  <View key={a.id} style={styles.approverChip}>
                    <View
                      style={[
                        styles.approverDot,
                        {
                          backgroundColor: a.approved_at
                            ? "#10B981"
                            : a.rejected_at
                              ? "#EF4444"
                              : "#CBD5E1",
                        },
                      ]}
                    />
                    <Text style={styles.approverName} numberOfLines={1}>
                      {a.full_name.split(" ")[0]}
                    </Text>
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        )}

        {/* ── Footer ─────────────────────────────── */}
        <View style={styles.footer}>
          <View>
            <Text style={styles.footerLabel}>Requested by</Text>
            <Text style={styles.footerValue} numberOfLines={1}>
              {item.request_by?.full_name}
            </Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.footerLabel}>Date Filed</Text>
            <Text style={styles.footerValue}>
              {formatDate(item.created_at)}
            </Text>
          </View>
        </View>

        {/* ── Overdue strip ───────────────────────── */}
        {item.is_overdue && (
          <View style={styles.overdueStrip}>
            <Text style={styles.overdueText}>⚠️ Overdue liquidation</Text>
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    gap: 12,
    elevation: 2,
    shadowColor: "#1E3A5F",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    borderWidth: 1,
    borderColor: "#F1F5F9",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  idRow: { flex: 1, marginRight: 8, gap: 2 },
  refId: {
    fontSize: 11,
    fontWeight: "700",
    color: "#94A3B8",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  branchName: { fontSize: 12, fontWeight: "600", color: "#475569" },
  purpose: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
    lineHeight: 22,
  },

  amountRow: {
    flexDirection: "row",
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    padding: 12,
  },
  amountBlock: { flex: 1 },
  amountLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: "#94A3B8",
    textTransform: "uppercase",
    letterSpacing: 0.3,
    marginBottom: 3,
  },
  amountValue: { fontSize: 15, fontWeight: "800", color: "#0F172A" },
  amountDivider: { width: 1, backgroundColor: "#E2E8F0", marginHorizontal: 8 },

  approvalSection: { gap: 6 },
  approvalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  approvalLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "#64748B",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  approvalCount: { fontSize: 11, fontWeight: "700", color: "#2563EB" },
  progressTrack: {
    height: 4,
    backgroundColor: "#E2E8F0",
    borderRadius: 2,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#2563EB",
    borderRadius: 2,
  },
  approverRow: { flexDirection: "row", gap: 6, paddingVertical: 2 },
  approverChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F1F5F9",
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 5,
  },
  approverDot: { width: 7, height: 7, borderRadius: 4 },
  approverName: {
    fontSize: 11,
    fontWeight: "600",
    color: "#475569",
    maxWidth: 80,
  },

  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  footerLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: "#CBD5E1",
    textTransform: "uppercase",
    letterSpacing: 0.3,
    marginBottom: 2,
  },
  footerValue: { fontSize: 12, fontWeight: "600", color: "#475569" },

  overdueStrip: {
    backgroundColor: "#FEF2F2",
    borderRadius: 8,
    padding: 8,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  overdueText: { fontSize: 12, fontWeight: "700", color: "#DC2626" },
});
