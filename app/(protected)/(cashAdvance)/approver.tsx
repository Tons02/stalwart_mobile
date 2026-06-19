// app/(protected)/(cash_advance)/approver.tsx

import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  FlatList,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Toast from "react-native-toast-message";

import {
  useApproveRequestMutation,
  useGetApproverHistoryQuery,
  useGetForApprovalQuery,
  useLazyGetSingleForApproverQuery,
  useRejectRequestMutation,
} from "@/redux/slices/cashAdvanceApprover";
import { ApproverCashAdvanceItem } from "@/types/cashAdvanceApprover";

// ── Separated modal components ────────────────────────────────────────────────
import { useLocalSearchParams } from "expo-router";
import {
  ApprovalChain,
  ApproveModal,
  RejectModal,
} from "./../../../components/cashAdvanceApprover";

const { width } = Dimensions.get("window");
const PER_PAGE = 10;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatCurrency(val: number | null | undefined) {
  if (val == null) return "₱0.00";
  return `₱${Number(val).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(val: string | null | undefined) {
  if (!val) return "—";
  return new Date(val).toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatDateTime(val: string | null | undefined) {
  if (!val) return "—";
  return new Date(val).toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ─── Status config ─────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<
  string,
  { label: string; bg: string; text: string; dot: string }
> = {
  for_approval: {
    label: "For Approval",
    bg: "#FEF9C3",
    text: "#854D0E",
    dot: "#EAB308",
  },
  approved: {
    label: "Approved",
    bg: "#DCFCE7",
    text: "#166534",
    dot: "#22C55E",
  },
  disbursed: {
    label: "Disbursed",
    bg: "#DBEAFE",
    text: "#1E40AF",
    dot: "#3B82F6",
  },
  rejected: {
    label: "Rejected",
    bg: "#FEE2E2",
    text: "#991B1B",
    dot: "#EF4444",
  },
  liquidated: {
    label: "Liquidated",
    bg: "#F3E8FF",
    text: "#6B21A8",
    dot: "#A855F7",
  },
  cancelled: {
    label: "Cancelled",
    bg: "#F1F5F9",
    text: "#475569",
    dot: "#94A3B8",
  },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? {
    label: status,
    bg: "#F1F5F9",
    text: "#475569",
    dot: "#94A3B8",
  };
  return (
    <View style={[badge.wrap, { backgroundColor: cfg.bg }]}>
      <View style={[badge.dot, { backgroundColor: cfg.dot }]} />
      <Text style={[badge.label, { color: cfg.text }]}>{cfg.label}</Text>
    </View>
  );
}

const badge = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 5,
    alignSelf: "flex-start",
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  label: { fontSize: 11, fontWeight: "700" },
});

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function SkeletonCard() {
  const shimmer = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(shimmer, {
          toValue: 0,
          duration: 900,
          useNativeDriver: true,
        }),
      ]),
    ).start();
  }, []);
  const opacity = shimmer.interpolate({
    inputRange: [0, 1],
    outputRange: [0.4, 0.9],
  });
  return (
    <Animated.View style={[sk.card, { opacity }]}>
      <View style={sk.row}>
        <View style={sk.pill} />
        <View style={sk.pillSm} />
      </View>
      <View style={sk.line} />
      <View style={sk.lineShort} />
      <View style={sk.metaRow}>
        <View style={sk.metaBox} />
        <View style={sk.metaBox} />
        <View style={sk.metaBox} />
      </View>
      <View style={sk.btnRow}>
        <View style={[sk.btn, { backgroundColor: "#FEE2E2" }]} />
        <View style={[sk.btn, { backgroundColor: "#DCFCE7" }]} />
      </View>
    </Animated.View>
  );
}

function SkeletonList({ count = 4 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </>
  );
}

const sk = StyleSheet.create({
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  row: { flexDirection: "row", gap: 8 },
  pill: { height: 20, width: 90, borderRadius: 10, backgroundColor: "#E2E8F0" },
  pillSm: {
    height: 20,
    width: 50,
    borderRadius: 10,
    backgroundColor: "#E2E8F0",
  },
  line: {
    height: 14,
    borderRadius: 6,
    backgroundColor: "#E2E8F0",
    width: "80%",
  },
  lineShort: {
    height: 12,
    borderRadius: 6,
    backgroundColor: "#E2E8F0",
    width: "55%",
  },
  metaRow: { flexDirection: "row", gap: 8 },
  metaBox: {
    flex: 1,
    height: 48,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
  },
  btnRow: { flexDirection: "row", gap: 8, marginTop: 2 },
  btn: { flex: 1, height: 40, borderRadius: 10 },
});

// ─── Empty State ───────────────────────────────────────────────────────────

function EmptyState({ tab }: { tab: "pending" | "history" }) {
  return (
    <View style={es.wrap}>
      <Text style={es.icon}>{tab === "pending" ? "🎉" : "📂"}</Text>
      <Text style={es.title}>
        {tab === "pending" ? "All caught up!" : "No history yet"}
      </Text>
      <Text style={es.sub}>
        {tab === "pending"
          ? "No pending requests need your approval."
          : "Requests you approve or reject will appear here."}
      </Text>
    </View>
  );
}

const es = StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 40,
    gap: 8,
    minHeight: 300,
  },
  icon: { fontSize: 48 },
  title: { fontSize: 16, fontWeight: "800", color: "#1E293B" },
  sub: { fontSize: 13, color: "#94A3B8", textAlign: "center", lineHeight: 18 },
});

// ─── Search Bar ───────────────────────────────────────────────────────────────

function SearchBar({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <View style={sb.wrap}>
      <Text style={sb.icon}>🔍</Text>
      <TextInput
        style={sb.input}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder ?? "Search..."}
        placeholderTextColor="#94A3B8"
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
      />
      {value.length > 0 && (
        <TouchableOpacity onPress={() => onChange("")} style={sb.clear}>
          <Text style={sb.clearText}>✕</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const sb = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    gap: 8,
  },
  icon: { fontSize: 14 },
  input: { flex: 1, fontSize: 14, color: "#0F172A" },
  clear: { padding: 2 },
  clearText: { fontSize: 12, color: "#94A3B8" },
});

// ─── Section helpers for detail modal ────────────────────────────────────────

function SectionTitle({ title }: { title: string }) {
  return (
    <View style={detail.sectionTitleRow}>
      <View style={detail.sectionTitleBar} />
      <Text style={detail.sectionTitleText}>{title}</Text>
    </View>
  );
}

function InfoRow({
  label,
  value,
  valueColor,
}: {
  label: string;
  value?: string | number | null;
  valueColor?: string;
}) {
  return (
    <View style={detail.infoRow}>
      <Text style={detail.infoLabel}>{label}</Text>
      <Text style={[detail.infoValue, valueColor ? { color: valueColor } : {}]}>
        {value ?? "—"}
      </Text>
    </View>
  );
}

// ─── Full Detail Modal (pageSheet, mirrors requestor DetailModal) ──────────

function ApproverDetailModal({
  visible,
  item,
  isLoading,
  onClose,
  onApprove,
  onReject,
  showActions,
}: {
  visible: boolean;
  item: ApproverCashAdvanceItem | null;
  isLoading: boolean;
  onClose: () => void;
  onApprove?: (item: ApproverCashAdvanceItem) => void;
  onReject?: (item: ApproverCashAdvanceItem) => void;
  showActions: boolean;
}) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={detail.container}>
        {/* Drag handle */}
        <View style={detail.dragHandle} />

        {/* Header */}
        <View style={detail.modalHeader}>
          <View style={{ flex: 1 }}>
            {item && <Text style={detail.modalRefId}>CA-{item.id}</Text>}
            <Text style={detail.modalTitle}>Request Details</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={detail.closeBtn}>
            <Text style={detail.closeBtnText}>✕</Text>
          </TouchableOpacity>
        </View>

        {/* Body */}
        {isLoading || !item ? (
          <View style={detail.loadingBox}>
            <ActivityIndicator size="large" color="#1E3A5F" />
            <Text style={detail.loadingText}>Loading details...</Text>
          </View>
        ) : (
          <ScrollView
            style={detail.scroll}
            contentContainerStyle={detail.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Status row */}
            <View style={detail.statusRow}>
              <StatusBadge status={item.status} />
              <Text style={detail.createdAt}>
                Filed: {formatDate(item.created_at)}
              </Text>
            </View>

            {/* Request Info */}
            <View style={detail.section}>
              <SectionTitle title="Request Information" />
              <InfoRow label="Specific Purpose" value={item.specific_purpose} />
              <InfoRow
                label="Total Amount"
                value={formatCurrency(item.total_amount)}
                valueColor="#0F172A"
              />
              <InfoRow
                label="Disbursed Amount"
                value={formatCurrency(item.disburse_amount)}
                valueColor="#7C3AED"
              />
              <InfoRow
                label="Total Liquidation"
                value={formatCurrency(item.total_liquidation)}
                valueColor="#059669"
              />
              <InfoRow
                label="Date of Actual Use"
                value={formatDate(item.date_of_actual_use)}
              />
              {item.remarks && <InfoRow label="Remarks" value={item.remarks} />}
            </View>

            {/* Requestor */}
            <View style={detail.section}>
              <SectionTitle title="Requestor Information" />
              <View style={detail.requestorCard}>
                <View style={detail.avatar}>
                  <Text style={detail.avatarText}>
                    {item.request_by?.first_name?.[0] ?? "?"}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={detail.requestorName}>
                    {item.request_by?.full_name ?? "—"}
                  </Text>
                  <Text style={detail.requestorId}>
                    {item.request_by?.prefix_id}-{item.request_by?.id_no}
                  </Text>
                </View>
              </View>
              {item.pcf_branch && (
                <InfoRow label="Branch" value={item.pcf_branch.name} />
              )}
            </View>

            {/* Particulars */}
            {item.particulars?.length > 0 && (
              <View style={detail.section}>
                <SectionTitle
                  title={`Particulars (${item.particulars.length})`}
                />
                <View style={detail.tableHeader}>
                  <Text style={[detail.tableHeaderCell, { flex: 2 }]}>
                    Particular
                  </Text>
                  <Text
                    style={[
                      detail.tableHeaderCell,
                      { flex: 1, textAlign: "right" },
                    ]}
                  >
                    Est.
                  </Text>
                  <Text
                    style={[
                      detail.tableHeaderCell,
                      { flex: 1, textAlign: "right" },
                    ]}
                  >
                    Appr.
                  </Text>
                </View>
                {item.particulars.map((p, idx) => (
                  <View
                    key={p.id}
                    style={[
                      detail.tableRow,
                      idx % 2 === 0 && detail.tableRowAlt,
                    ]}
                  >
                    <View style={{ flex: 2 }}>
                      <Text style={detail.tableCell}>{p.particular}</Text>
                      {p.explanation ? (
                        <Text style={detail.tableSubCell}>{p.explanation}</Text>
                      ) : null}
                    </View>
                    <Text
                      style={[
                        detail.tableCell,
                        { flex: 1, textAlign: "right", fontWeight: "700" },
                      ]}
                    >
                      {formatCurrency(p.estimated_amount)}
                    </Text>
                    <Text
                      style={[
                        detail.tableCell,
                        {
                          flex: 1,
                          textAlign: "right",
                          fontWeight: "700",
                          color: p.approved_amount ? "#059669" : "#CBD5E1",
                        },
                      ]}
                    >
                      {p.approved_amount
                        ? formatCurrency(p.approved_amount)
                        : "—"}
                    </Text>
                  </View>
                ))}
                {/* Total row */}
                <View style={detail.totalRow}>
                  <Text style={detail.totalLabel}>Total</Text>
                  <Text style={detail.totalValue}>
                    {formatCurrency(item.total_amount)}
                  </Text>
                </View>
              </View>
            )}

            {/* Approval chain — uses the shared ApprovalChain component */}
            {item.set_of_approvers?.length > 0 && (
              <View style={detail.section}>
                <SectionTitle title="Approval Chain" />
                <ApprovalChain
                  approvers={item.set_of_approvers}
                  currentApprover={item.set_of_approvers.find(
                    (a) => !a.approved_at && !a.rejected_at,
                  )}
                />
              </View>
            )}

            {/* Activity log */}
            {item.activity_logs?.length > 0 && (
              <View style={detail.section}>
                <SectionTitle title="Activity Timeline" />
                {[...item.activity_logs]
                  .sort(
                    (a, b) =>
                      new Date(a.created_at).getTime() -
                      new Date(b.created_at).getTime(),
                  )
                  .map((log, idx, arr) => (
                    <View key={log.id} style={detail.timelineItem}>
                      <View style={detail.timelineLeft}>
                        <View style={detail.timelineDot} />
                        {idx < arr.length - 1 && (
                          <View style={detail.timelineLine} />
                        )}
                      </View>
                      <View style={detail.timelineContent}>
                        <Text style={detail.timelineLogName}>
                          {log.log_name}
                        </Text>
                        <Text style={detail.timelineDesc}>
                          {log.description}
                        </Text>
                        <View style={detail.timelineFooter}>
                          <Text style={detail.timelineCauser}>
                            {log.causer?.full_name}
                          </Text>
                          <Text style={detail.timelineDate}>
                            {formatDateTime(log.created_at)}
                          </Text>
                        </View>
                      </View>
                    </View>
                  ))}
              </View>
            )}

            <View style={{ height: showActions ? 100 : 24 }} />
          </ScrollView>
        )}

        {/* Footer actions — only for pending tab */}
        {showActions && item && onApprove && onReject && !isLoading && (
          <View style={detail.footerActions}>
            <TouchableOpacity
              style={[detail.footerBtn, detail.footerReject]}
              onPress={() => onReject(item)}
              activeOpacity={0.8}
            >
              <Text style={detail.footerRejectText}>✕ Reject</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[detail.footerBtn, detail.footerApprove]}
              onPress={() => onApprove(item)}
              activeOpacity={0.8}
            >
              <Text style={detail.footerApproveText}>✓ Approve</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </Modal>
  );
}

const detail = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  dragHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#CBD5E1",
    alignSelf: "center",
    marginTop: 12,
    marginBottom: 4,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  modalRefId: {
    fontSize: 11,
    color: "#94A3B8",
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.3,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  closeBtnText: { fontSize: 14, color: "#64748B", fontWeight: "700" },
  loadingBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  loadingText: { fontSize: 14, color: "#64748B" },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, gap: 4 },
  statusRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  createdAt: { fontSize: 12, color: "#94A3B8", fontWeight: "500" },
  section: {
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: "#F1F5F9",
    elevation: 1,
    shadowColor: "#1E3A5F",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  sectionTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionTitleBar: {
    width: 3,
    height: 16,
    backgroundColor: "#1E3A5F",
    borderRadius: 2,
  },
  sectionTitleText: {
    fontSize: 13,
    fontWeight: "800",
    color: "#1E293B",
    letterSpacing: 0.2,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  infoLabel: { fontSize: 12, color: "#94A3B8", fontWeight: "500", flex: 1 },
  infoValue: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
    flex: 1.5,
    textAlign: "right",
  },
  requestorCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    padding: 12,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#1E3A5F",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#fff", fontSize: 15, fontWeight: "700" },
  requestorName: { fontSize: 14, fontWeight: "700", color: "#0F172A" },
  requestorId: { fontSize: 12, color: "#94A3B8", marginTop: 2 },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#F1F5F9",
    borderRadius: 8,
    padding: 8,
    gap: 4,
  },
  tableHeaderCell: {
    fontSize: 10,
    fontWeight: "700",
    color: "#64748B",
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  tableRow: {
    flexDirection: "row",
    padding: 8,
    borderRadius: 6,
    gap: 4,
    alignItems: "flex-start",
  },
  tableRowAlt: { backgroundColor: "#FAFAFA" },
  tableCell: { fontSize: 12, color: "#334155", flexWrap: "wrap" },
  tableSubCell: { fontSize: 11, color: "#94A3B8", marginTop: 2 },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    marginTop: 4,
  },
  totalLabel: { fontSize: 13, fontWeight: "700", color: "#64748B" },
  totalValue: { fontSize: 14, fontWeight: "900", color: "#1E3A5F" },
  timelineItem: { flexDirection: "row", gap: 12 },
  timelineLeft: { alignItems: "center", width: 20 },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#CBD5E1",
    marginTop: 2,
  },
  timelineLine: {
    width: 2,
    flex: 1,
    backgroundColor: "#E2E8F0",
    marginTop: 4,
    minHeight: 16,
  },
  timelineContent: { flex: 1, paddingBottom: 16, gap: 3 },
  timelineLogName: { fontSize: 13, fontWeight: "700", color: "#1E293B" },
  timelineDesc: { fontSize: 12, color: "#64748B" },
  timelineFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 4,
    marginTop: 2,
  },
  timelineCauser: { fontSize: 11, fontWeight: "600", color: "#1E3A5F" },
  timelineDate: { fontSize: 11, color: "#94A3B8" },
  footerActions: {
    flexDirection: "row",
    gap: 10,
    padding: 16,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  footerBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  footerReject: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1.5,
    borderColor: "#FECACA",
  },
  footerRejectText: { fontSize: 14, fontWeight: "700", color: "#DC2626" },
  footerApprove: { backgroundColor: "#15803d" },
  footerApproveText: { fontSize: 14, fontWeight: "700", color: "#fff" },
});

// ─── Pending Card ─────────────────────────────────────────────────────────────

function PendingCard({
  item,
  onPress,
}: {
  item: ApproverCashAdvanceItem;
  onPress: (item: ApproverCashAdvanceItem) => void;
}) {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const myLayer = item.set_of_approvers.find(
    (a) => !a.approved_at && !a.rejected_at,
  );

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

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <TouchableOpacity
        style={pc.card}
        onPress={() => onPress(item)}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={1}
      >
        <View style={pc.header}>
          <View style={pc.idRow}>
            <View style={pc.idBadge}>
              <Text style={pc.idText}>CA-{item.id}</Text>
            </View>
            {myLayer && (
              <View style={pc.layerBadge}>
                <Text style={pc.layerText}>Layer {myLayer.layer}</Text>
              </View>
            )}
          </View>
          <Text style={pc.date}>{formatDate(item.created_at)}</Text>
        </View>
        <View style={pc.requestorRow}>
          <View style={pc.avatar}>
            <Text style={pc.avatarText}>
              {item.request_by?.first_name?.[0] ?? "?"}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={pc.requestorName} numberOfLines={1}>
              {item.request_by?.full_name ?? "Unknown"}
            </Text>
            <Text style={pc.requestorSub}>
              {item.request_by?.prefix_id}-{item.request_by?.id_no}
            </Text>
          </View>
          <Text style={pc.amount}>{formatCurrency(item.total_amount)}</Text>
        </View>
        <Text style={pc.purpose} numberOfLines={2}>
          {item.specific_purpose}
        </Text>
        <View style={pc.metaStrip}>
          <View style={pc.metaItem}>
            <Text style={pc.metaLabel}>Use Date</Text>
            <Text style={pc.metaValue}>
              {formatDate(item.date_of_actual_use)}
            </Text>
          </View>
          <View style={pc.metaDivider} />
          <View style={pc.metaItem}>
            <Text style={pc.metaLabel}>Branch</Text>
            <Text style={pc.metaValue} numberOfLines={1}>
              {item.pcf_branch?.name?.replace("PCF - ", "") ?? "—"}
            </Text>
          </View>
          <View style={pc.metaDivider} />
          <View style={pc.metaItem}>
            <Text style={pc.metaLabel}>Items</Text>
            <Text style={pc.metaValue}>
              {item.particulars?.length ?? 0} item
              {item.particulars?.length !== 1 ? "s" : ""}
            </Text>
          </View>
        </View>
        <View style={pc.reviewHint}>
          <Text style={pc.reviewHintText}>Tap to review and take action</Text>
          <Text style={pc.reviewHintChevron}>›</Text>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

const pc = StyleSheet.create({
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    elevation: 3,
    shadowColor: "#1E3A5F",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    gap: 10,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  idRow: { flexDirection: "row", gap: 6 },
  idBadge: {
    backgroundColor: "#EFF6FF",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  idText: { fontSize: 11, fontWeight: "800", color: "#1D4ED8" },
  layerBadge: {
    backgroundColor: "#FEF9C3",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: "#FDE68A",
  },
  layerText: { fontSize: 11, fontWeight: "700", color: "#854D0E" },
  date: { fontSize: 11, color: "#CBD5E1", fontWeight: "600" },
  requestorRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#1E3A5F",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#fff", fontSize: 14, fontWeight: "700" },
  requestorName: { fontSize: 13, fontWeight: "700", color: "#0F172A" },
  requestorSub: { fontSize: 11, color: "#94A3B8", marginTop: 1 },
  amount: { fontSize: 14, fontWeight: "800", color: "#1E3A5F" },
  purpose: {
    fontSize: 14,
    color: "#334155",
    fontWeight: "500",
    lineHeight: 20,
  },
  metaStrip: {
    flexDirection: "row",
    backgroundColor: "#F8FAFC",
    borderRadius: 10,
    padding: 12,
  },
  metaItem: { flex: 1 },
  metaLabel: {
    fontSize: 9,
    fontWeight: "700",
    color: "#94A3B8",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 3,
  },
  metaValue: { fontSize: 12, fontWeight: "800", color: "#1E293B" },
  metaDivider: { width: 1, backgroundColor: "#E2E8F0", marginHorizontal: 8 },
  reviewHint: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    gap: 4,
  },
  reviewHintText: { fontSize: 12, color: "#94A3B8", fontWeight: "500" },
  reviewHintChevron: { fontSize: 16, color: "#CBD5E1", fontWeight: "300" },
});

// ─── History Card ─────────────────────────────────────────────────────────────

function HistoryCard({
  item,
  onPress,
}: {
  item: ApproverCashAdvanceItem;
  onPress: (item: ApproverCashAdvanceItem) => void;
}) {
  return (
    <TouchableOpacity
      style={hc.card}
      onPress={() => onPress(item)}
      activeOpacity={0.85}
    >
      <View style={hc.header}>
        <View style={hc.idBadge}>
          <Text style={hc.idText}>CA-{item.id}</Text>
        </View>
        <StatusBadge status={item.status} />
        <Text style={hc.date}>{formatDate(item.created_at)}</Text>
      </View>
      <View style={hc.requestorRow}>
        <View style={hc.avatar}>
          <Text style={hc.avatarText}>
            {item.request_by?.first_name?.[0] ?? "?"}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={hc.requestorName} numberOfLines={1}>
            {item.request_by?.full_name ?? "Unknown"}
          </Text>
          <Text style={hc.requestorId}>
            {item.request_by?.prefix_id}-{item.request_by?.id_no}
          </Text>
        </View>
        <Text style={hc.amount}>{formatCurrency(item.total_amount)}</Text>
      </View>
      <Text style={hc.purpose} numberOfLines={2}>
        {item.specific_purpose}
      </Text>
      {item.remarks && (
        <View style={hc.remarksBox}>
          <Text style={hc.remarksLabel}>Remarks</Text>
          <Text style={hc.remarksText}>{item.remarks}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const hc = StyleSheet.create({
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    elevation: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    gap: 8,
  },
  header: { flexDirection: "row", alignItems: "center", gap: 8 },
  idBadge: {
    backgroundColor: "#F1F5F9",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  idText: { fontSize: 11, fontWeight: "800", color: "#64748B" },
  date: {
    fontSize: 11,
    color: "#CBD5E1",
    fontWeight: "600",
    marginLeft: "auto",
  },
  requestorRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#64748B", fontSize: 13, fontWeight: "700" },
  requestorName: { fontSize: 13, fontWeight: "700", color: "#0F172A" },
  requestorId: { fontSize: 11, color: "#94A3B8" },
  amount: { fontSize: 13, fontWeight: "800", color: "#1E3A5F" },
  purpose: { fontSize: 13, color: "#475569", lineHeight: 18 },
  remarksBox: {
    backgroundColor: "#FFF7ED",
    borderRadius: 8,
    padding: 10,
    borderLeftWidth: 3,
    borderLeftColor: "#F97316",
  },
  remarksLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "#C2410C",
    marginBottom: 2,
  },
  remarksText: { fontSize: 12, color: "#7C2D12" },
});

// ─── Tab Bar ──────────────────────────────────────────────────────────────────

const TABS = [
  { key: "pending", label: "For Approval", icon: "⏳" },
  { key: "history", label: "My History", icon: "📋" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

function TabBar({
  active,
  onPress,
  counts,
  countsLoading,
}: {
  active: TabKey;
  onPress: (key: TabKey) => void;
  counts: Record<string, number>;
  countsLoading: boolean;
}) {
  const tabWidth = width / TABS.length;
  const indicatorAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const idx = TABS.findIndex((t) => t.key === active);
    indicatorAnim.setValue(idx * tabWidth);
  }, []);

  const handlePress = (key: TabKey, idx: number) => {
    Animated.spring(indicatorAnim, {
      toValue: idx * tabWidth,
      useNativeDriver: true,
      tension: 60,
      friction: 9,
    }).start();
    onPress(key);
  };

  return (
    <View style={tb.wrapper}>
      <View style={tb.row}>
        {TABS.map((tab, idx) => {
          const isActive = active === tab.key;
          const count = counts[tab.key] ?? 0;
          return (
            <TouchableOpacity
              key={tab.key}
              style={tb.tab}
              onPress={() => handlePress(tab.key, idx)}
              activeOpacity={0.7}
            >
              <Text style={[tb.icon, isActive && tb.iconActive]}>
                {tab.icon}
              </Text>
              <Text style={[tb.label, isActive && tb.labelActive]}>
                {tab.label}
              </Text>
              {countsLoading ? (
                <View style={tb.skeleton} />
              ) : count > 0 ? (
                <View style={[tb.badge, isActive && tb.badgeActive]}>
                  <Text style={[tb.badgeText, isActive && tb.badgeTextActive]}>
                    {count > 99 ? "99+" : count}
                  </Text>
                </View>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>
      <Animated.View
        style={[
          tb.indicator,
          { width: tabWidth, transform: [{ translateX: indicatorAnim }] },
        ]}
      />
    </View>
  );
}

const tb = StyleSheet.create({
  wrapper: {
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
  },
  row: { flexDirection: "row" },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    gap: 5,
  },
  icon: { fontSize: 14, opacity: 0.45 },
  iconActive: { opacity: 1 },
  label: { fontSize: 13, fontWeight: "700", color: "#94A3B8" },
  labelActive: { color: "#1E3A5F" },
  skeleton: {
    width: 24,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#E2E8F0",
    opacity: 0.6,
  },
  badge: {
    backgroundColor: "#E2E8F0",
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
    minWidth: 22,
    alignItems: "center",
  },
  badgeActive: { backgroundColor: "#FEF9C3" },
  badgeText: { fontSize: 10, fontWeight: "800", color: "#64748B" },
  badgeTextActive: { color: "#854D0E" },
  indicator: { height: 3, backgroundColor: "#1E3A5F", borderRadius: 2 },
});

// ─── Pending List ─────────────────────────────────────────────────────────────

function PendingList({
  onCardPress,
  onApprove,
  onReject,
  onCount,
  actingId,
}: {
  onCardPress: (item: ApproverCashAdvanceItem) => void;
  onApprove: (item: ApproverCashAdvanceItem) => void;
  onReject: (item: ApproverCashAdvanceItem) => void;
  onCount: (count: number) => void;
  actingId: number | null;
}) {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [allItems, setAllItems] = useState<ApproverCashAdvanceItem[]>([]);
  const [hasMore, setHasMore] = useState(true);

  const debounceRef = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => {
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
      setHasMore(true);
    }, 400);
    return () => clearTimeout(debounceRef.current);
  }, [search]);

  const { data, isLoading, isFetching, refetch } = useGetForApprovalQuery({
    page,
    per_page: PER_PAGE,
    search: debouncedSearch || undefined,
  });

  useEffect(() => {
    if (!data?.data?.data) return;
    const incoming = data.data.data;
    setAllItems((prev) => (page === 1 ? incoming : [...prev, ...incoming]));
    setHasMore(!!data.data.next_page_url);
    onCount(data.data.total ?? 0);
  }, [data]);

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
      const dist =
        contentSize.height - layoutMeasurement.height - contentOffset.y;
      if (dist < 200 && hasMore && !isFetching) setPage((p) => p + 1);
    },
    [hasMore, isFetching],
  );

  const handleRefresh = () => {
    setPage(1);
    setHasMore(true);
    refetch();
  };

  if (isLoading && page === 1 && allItems.length === 0) {
    return (
      <ScrollView contentContainerStyle={s.listContent}>
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search ID, purpose, requestor..."
        />
        <SkeletonList count={4} />
      </ScrollView>
    );
  }

  return (
    <FlatList
      data={allItems}
      keyExtractor={(item) => item.id.toString()}
      contentContainerStyle={s.listContent}
      showsVerticalScrollIndicator={false}
      onScroll={handleScroll}
      scrollEventThrottle={200}
      refreshControl={
        <RefreshControl
          refreshing={isFetching && page === 1}
          onRefresh={handleRefresh}
          tintColor="#1E3A5F"
        />
      }
      ListHeaderComponent={
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search ID, purpose, requestor..."
        />
      }
      ListEmptyComponent={!isFetching ? <EmptyState tab="pending" /> : null}
      ListFooterComponent={
        isFetching && page > 1 ? (
          <View style={s.loadMore}>
            <ActivityIndicator color="#1E3A5F" size="small" />
            <Text style={s.loadMoreText}>Loading more...</Text>
          </View>
        ) : !hasMore && allItems.length > 0 ? (
          <Text style={s.endText}>All records loaded</Text>
        ) : null
      }
      renderItem={({ item }) => (
        <PendingCard item={item} onPress={onCardPress} />
      )}
    />
  );
}

// ─── History List ─────────────────────────────────────────────────────────────

function HistoryList({
  onCardPress,
  onCount,
}: {
  onCardPress: (item: ApproverCashAdvanceItem) => void;
  onCount: (count: number) => void;
}) {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [allItems, setAllItems] = useState<ApproverCashAdvanceItem[]>([]);
  const [hasMore, setHasMore] = useState(true);

  const debounceRef = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => {
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
      setHasMore(true);
    }, 400);
    return () => clearTimeout(debounceRef.current);
  }, [search]);

  const { data, isLoading, isFetching, refetch } = useGetApproverHistoryQuery({
    page,
    per_page: PER_PAGE,
    search: debouncedSearch || undefined,
  });

  useEffect(() => {
    if (!data?.data?.data) return;
    const incoming = data.data.data;
    setAllItems((prev) => (page === 1 ? incoming : [...prev, ...incoming]));
    setHasMore(!!data.data.next_page_url);
    onCount(data.data.total ?? 0);
  }, [data]);

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
      const dist =
        contentSize.height - layoutMeasurement.height - contentOffset.y;
      if (dist < 200 && hasMore && !isFetching) setPage((p) => p + 1);
    },
    [hasMore, isFetching],
  );

  const handleRefresh = () => {
    setPage(1);
    setHasMore(true);
    refetch();
  };

  if (isLoading && page === 1 && allItems.length === 0) {
    return (
      <ScrollView contentContainerStyle={s.listContent}>
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search ID, purpose, requestor..."
        />
        <SkeletonList count={4} />
      </ScrollView>
    );
  }

  return (
    <FlatList
      data={allItems}
      keyExtractor={(item) => item.id.toString()}
      contentContainerStyle={s.listContent}
      showsVerticalScrollIndicator={false}
      onScroll={handleScroll}
      scrollEventThrottle={200}
      refreshControl={
        <RefreshControl
          refreshing={isFetching && page === 1}
          onRefresh={handleRefresh}
          tintColor="#1E3A5F"
        />
      }
      ListHeaderComponent={
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search ID, purpose, requestor..."
        />
      }
      ListEmptyComponent={!isFetching ? <EmptyState tab="history" /> : null}
      ListFooterComponent={
        isFetching && page > 1 ? (
          <View style={s.loadMore}>
            <ActivityIndicator color="#1E3A5F" size="small" />
            <Text style={s.loadMoreText}>Loading more...</Text>
          </View>
        ) : !hasMore && allItems.length > 0 ? (
          <Text style={s.endText}>All records loaded</Text>
        ) : null
      }
      renderItem={({ item }) => (
        <HistoryCard item={item} onPress={onCardPress} />
      )}
    />
  );
}

// ─── Background count preloaders ──────────────────────────────────────────────

function HistoryCountPreloader({ onCount }: { onCount: (n: number) => void }) {
  const { data } = useGetApproverHistoryQuery({ page: 1, per_page: 1 });
  useEffect(() => {
    if (data?.data?.total !== undefined) onCount(data.data.total);
  }, [data]);
  return null;
}

function PendingCountPreloader({ onCount }: { onCount: (n: number) => void }) {
  const { data } = useGetForApprovalQuery({ page: 1, per_page: 1 });
  useEffect(() => {
    if (data?.data?.total !== undefined) onCount(data.data.total);
  }, [data]);
  return null;
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function ApproverScreen() {
  const [user, setUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<TabKey>("pending");
  const [tabCounts, setTabCounts] = useState<Record<string, number>>({});

  const [actingItem, setActingItem] = useState<ApproverCashAdvanceItem | null>(
    null,
  );
  const [approveModalVisible, setApproveModalVisible] = useState(false);
  const [rejectModalVisible, setRejectModalVisible] = useState(false);
  const [actingId, setActingId] = useState<number | null>(null);

  const [detailVisible, setDetailVisible] = useState(false);
  const [fetchSingle, { data: singleData, isFetching: singleLoading }] =
    useLazyGetSingleForApproverQuery();

  const [approveRequest, { isLoading: approving }] =
    useApproveRequestMutation();
  const [rejectRequest, { isLoading: rejecting }] = useRejectRequestMutation();

  const handleTabCount = useCallback((key: string, count: number) => {
    setTabCounts((prev) =>
      prev[key] === count ? prev : { ...prev, [key]: count },
    );
  }, []);

  useEffect(() => {
    AsyncStorage.getItem("user").then((s) => {
      if (s) setUser(JSON.parse(s));
    });
  }, []);

  const handleCardPress = useCallback((item: ApproverCashAdvanceItem) => {
    setDetailVisible(true);
    fetchSingle(item.id);
  }, []);

  const handleApprove = useCallback((item: ApproverCashAdvanceItem) => {
    setActingItem(item);
    setDetailVisible(true);
    setApproveModalVisible(true);
  }, []);

  const confirmApprove = async () => {
    if (!actingItem) return;
    setActingId(actingItem.ca_approvers_histories_id);
    try {
      await approveRequest(actingItem.ca_approvers_histories_id).unwrap();
      setApproveModalVisible(false);
      setDetailVisible(false);
      setActingItem(null);
      Toast.show({
        type: "success",
        position: "bottom",
        text1: "Approved ✓",
        text2: `CA-${actingItem.id} has been approved.`,
      });
    } catch (err: any) {
      setApproveModalVisible(false);
      setDetailVisible(false);
      Toast.show({
        type: "error",
        position: "bottom",
        text1: "Failed",
        text2: err?.data?.errors?.[0]?.detail ?? "Could not approve request.",
      });
      console.log("errossssr", JSON.stringify(err?.data?.errors?.[0]?.detail));
    } finally {
      setActingId(null);
    }
  };

  const handleReject = useCallback((item: ApproverCashAdvanceItem) => {
    setActingItem(item);
    setDetailVisible(true);
    setRejectModalVisible(true);
  }, []);

  const confirmReject = async (remarks: string) => {
    if (!actingItem) return;
    setActingId(actingItem.ca_approvers_histories_id);
    try {
      await rejectRequest({
        caApproversHistoriesId: actingItem.ca_approvers_histories_id,
        remarks,
      }).unwrap();
      setRejectModalVisible(false);
      setDetailVisible(false);
      setActingItem(null);
      Toast.show({
        type: "success",
        position: "bottom",
        text1: "Rejected",
        text2: `CA-${actingItem.id} has been rejected.`,
      });
    } catch (err: any) {
      setRejectModalVisible(false);
      setDetailVisible(false);
      Toast.show({
        type: "error",
        position: "bottom",
        text1: "Failed",
        text2: err?.data?.errors?.[0]?.detail ?? "Could not approve request.",
      });
    } finally {
      setActingId(null);
    }
  };

  //notification
  const { id: notifId } = useLocalSearchParams<{ id?: string }>();

  // Add this useEffect after your existing useEffects:
  useEffect(() => {
    if (!notifId) return;
    setDetailVisible(true);
    fetchSingle(Number(notifId));
  }, [notifId]);

  const currentItem = singleData?.data ?? null;

  const showActions = useMemo(() => {
    if (!currentItem || !user) return false;
    if (currentItem.status !== "for_approval") return false;

    const myApprover = currentItem.set_of_approvers?.find(
      (a) => a.user_id === user.id,
    );
    if (!myApprover) return false;
    if (myApprover.approved_at || myApprover.rejected_at) return false;

    const myLayer = myApprover.layer;
    if (myLayer > 1) {
      const prevLayer = currentItem.set_of_approvers?.find(
        (a) => a.layer === myLayer - 1,
      );
      if (!prevLayer?.approved_at) return false;
    }

    return true;
  }, [currentItem, user]);

  if (!user) {
    return (
      <View style={s.bootLoader}>
        <ActivityIndicator size="large" color="#1E3A5F" />
      </View>
    );
  }

  return (
    <View style={s.screen}>
      {/* Header */}
      {/* <View style={s.header}>
        <View>
          <Text style={s.greeting}>Hello, {user.first_name} 👋</Text>
          <Text style={s.title}>CA Approver</Text>
        </View>
      </View> */}

      {/* Tab bar */}
      <TabBar
        active={activeTab}
        onPress={setActiveTab}
        counts={tabCounts}
        countsLoading={Object.keys(tabCounts).length < 2}
      />

      {/* Background count preloaders */}
      {activeTab !== "pending" && (
        <PendingCountPreloader onCount={(n) => handleTabCount("pending", n)} />
      )}
      {activeTab !== "history" && (
        <HistoryCountPreloader onCount={(n) => handleTabCount("history", n)} />
      )}

      {/* Content */}
      <View style={{ flex: 1 }}>
        {activeTab === "pending" ? (
          <PendingList
            key="pending"
            onCardPress={handleCardPress}
            onApprove={handleApprove}
            onReject={handleReject}
            onCount={(n) => handleTabCount("pending", n)}
            actingId={actingId}
          />
        ) : (
          <HistoryList
            key="history"
            onCardPress={handleCardPress}
            onCount={(n) => handleTabCount("history", n)}
          />
        )}
      </View>

      {/* Detail modal */}
      <ApproverDetailModal
        visible={detailVisible}
        item={singleData?.data ?? null}
        isLoading={singleLoading}
        onClose={() => setDetailVisible(false)}
        onApprove={handleApprove}
        onReject={handleReject}
        showActions={!singleLoading && showActions}
      />

      {/* Approve confirm — separated component */}
      <ApproveModal
        visible={approveModalVisible}
        item={actingItem}
        onCancel={() => {
          setApproveModalVisible(false);
          setActingItem(null);
        }}
        onConfirm={confirmApprove}
        isLoading={approving}
      />

      {/* Reject confirm — separated component */}
      <RejectModal
        visible={rejectModalVisible}
        item={actingItem}
        onCancel={() => {
          setRejectModalVisible(false);
          setActingItem(null);
        }}
        onConfirm={confirmReject}
        isLoading={rejecting}
      />
    </View>
  );
}

// ─── Base styles ───────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F8FAFC" },
  bootLoader: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    paddingHorizontal: 20,
    paddingTop: 56,
    paddingBottom: 16,
    backgroundColor: "#1E3A5F",
  },
  greeting: {
    fontSize: 13,
    color: "#93C5FD",
    fontWeight: "500",
    marginBottom: 2,
  },
  title: {
    fontSize: 26,
    fontWeight: "900",
    color: "#fff",
    letterSpacing: -0.5,
  },
  listContent: { padding: 16, paddingBottom: 40 },
  loadMore: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    gap: 8,
  },
  loadMoreText: { fontSize: 13, color: "#64748B" },
  endText: {
    textAlign: "center",
    paddingVertical: 16,
    fontSize: 12,
    color: "#CBD5E1",
    fontWeight: "600",
  },
});
