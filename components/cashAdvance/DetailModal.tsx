import { useCancelCashAdvanceMutation } from "@/redux/slices/cashAdvance";
import {
  CashAdvanceData,
  formatCurrency,
  formatDate,
  formatDateTime,
} from "@/types/cashadvance";
import React from "react";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Toast from "react-native-toast-message";
import { StatusBadge } from "./StatusBadge";

interface DetailModalProps {
  visible: boolean;
  item: CashAdvanceData | null;
  isLoading?: boolean;
  onClose: () => void;
  onCancelled?: () => void;
  /** Called when the user taps "Edit Request" — only shown for for_approval */
  onEdit?: (item: CashAdvanceData) => void;
}

function SectionTitle({ title }: { title: string }) {
  return (
    <View style={styles.sectionTitleRow}>
      <View style={styles.sectionTitleBar} />
      <Text style={styles.sectionTitleText}>{title}</Text>
    </View>
  );
}

function InfoRow({
  label,
  value,
  valueColor,
}: {
  label: string;
  value: string | number | null | undefined;
  valueColor?: string;
}) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={[styles.infoValue, valueColor ? { color: valueColor } : {}]}>
        {value ?? "—"}
      </Text>
    </View>
  );
}

const TIMELINE_ICONS: Record<string, string> = {
  "Cash Advance Request": "📤",
  Approved: "✅",
  "Cancelled Cash Advance": "🚫",
  Disbursed: "💸",
  Liquidated: "✔️",
  Rejected: "❌",
};

const getTimelineIcon = (logName: string) => TIMELINE_ICONS[logName] ?? "📌";

export function DetailModal({
  visible,
  item,
  isLoading,
  onClose,
  onCancelled,
  onEdit,
}: DetailModalProps) {
  const [cancelCA, { isLoading: isCancelling }] =
    useCancelCashAdvanceMutation();

  const [cancelModalVisible, setCancelModalVisible] = React.useState(false);
  const [cancelRemarks, setCancelRemarks] = React.useState("");

  const handleCancel = async () => {
    if (!item) return;
    try {
      await cancelCA({ id: item.id, remarks: cancelRemarks }).unwrap();
      setCancelModalVisible(false);
      setCancelRemarks("");
      onCancelled?.();
      onClose();
      Toast.show({
        type: "success",
        position: "bottom",
        text1: "Cash advance cancelled",
        text2: `CA-${item.id} has been cancelled.`,
      });
    } catch (err) {
      Toast.show({
        type: "error",
        position: "bottom",
        text1: "Cash advance cancellation failed",
        text2: `CA-${item.id} could not be cancelled.`,
      });
    }
  };

  const isForApproval = item?.status?.toLowerCase() === "for_approval";
  const canCancel = isForApproval || item?.status?.toLowerCase() === "draft";

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* ── Top drag handle ─────────────────────── */}
        <View style={styles.dragHandle} />

        {/* ── Modal Header ────────────────────────── */}
        <View style={styles.modalHeader}>
          <View style={{ flex: 1 }}>
            {item && <Text style={styles.modalRefId}>CA-{item.id}</Text>}
            <Text style={styles.modalTitle}>Request Details</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeBtnText}>✕</Text>
          </TouchableOpacity>
        </View>

        {/* ── Loading state ───────────────────────── */}
        {isLoading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color="#2563EB" />
            <Text style={styles.loadingText}>Loading details...</Text>
          </View>
        ) : !item ? (
          <View style={styles.loadingBox}>
            <Text style={styles.loadingText}>No data found.</Text>
          </View>
        ) : (
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* ── Status & Date ──────────────────── */}
            <View style={styles.statusRow}>
              <StatusBadge status={item.status} />
              <Text style={styles.createdAt}>
                Filed: {formatDate(item.created_at)}
              </Text>
            </View>

            {/* ── Request Information ────────────── */}
            <View style={styles.section}>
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
              <InfoRow
                label="Liquidation Deadline"
                value={formatDate(item.liquidation_deadline)}
              />
              {item.remarks && <InfoRow label="Remarks" value={item.remarks} />}
            </View>

            {/* ── Requestor ─────────────────────── */}
            <View style={styles.section}>
              <SectionTitle title="Requestor Information" />
              <InfoRow label="Employee ID" value={item.request_by?.id_no} />
              <InfoRow label="Full Name" value={item.request_by?.full_name} />
              {item.disburse_by && (
                <InfoRow
                  label="Disbursed By"
                  value={item.disburse_by.full_name}
                />
              )}
            </View>

            {/* ── Branch ────────────────────────── */}
            <View style={styles.section}>
              <SectionTitle title="Branch Information" />
              <InfoRow label="Branch Name" value={item.pcf_branch?.name} />
              <InfoRow
                label="Budget"
                value={formatCurrency(item.pcf_branch?.budget)}
              />
            </View>

            {/* ── Particulars ───────────────────── */}
            {item.particulars?.length > 0 && (
              <View style={styles.section}>
                <SectionTitle title="Particulars" />
                <View style={styles.tableHeader}>
                  <Text style={[styles.tableHeaderCell, { flex: 1.5 }]}>
                    Particular
                  </Text>
                  <Text style={[styles.tableHeaderCell, { flex: 1.5 }]}>
                    Explanation
                  </Text>
                  <Text
                    style={[
                      styles.tableHeaderCell,
                      { flex: 1, textAlign: "right" },
                    ]}
                  >
                    Est.
                  </Text>
                  <Text
                    style={[
                      styles.tableHeaderCell,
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
                      styles.tableRow,
                      idx % 2 === 0 && styles.tableRowAlt,
                    ]}
                  >
                    <Text style={[styles.tableCell, { flex: 1.5 }]}>
                      {p.particular}
                    </Text>
                    <Text
                      style={[
                        styles.tableCell,
                        { flex: 1.5, color: "#64748B" },
                      ]}
                    >
                      {p.explanation ?? "—"}
                    </Text>
                    <Text
                      style={[
                        styles.tableCell,
                        { flex: 1, textAlign: "right", fontWeight: "700" },
                      ]}
                    >
                      {formatCurrency(p.estimated_amount)}
                    </Text>
                    <Text
                      style={[
                        styles.tableCell,
                        {
                          flex: 1,
                          textAlign: "right",
                          color: p.approved_amount ? "#059669" : "#CBD5E1",
                          fontWeight: "700",
                        },
                      ]}
                    >
                      {p.approved_amount
                        ? formatCurrency(p.approved_amount)
                        : "—"}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {/* ── Approval Workflow ─────────────── */}
            {item.set_of_approvers?.length > 0 && (
              <View style={styles.section}>
                <SectionTitle title="Approval Workflow" />
                {item.set_of_approvers.map((approver) => {
                  const approved = !!approver.approved_at;
                  const rejected = !!approver.rejected_at;

                  const dotColor = approved
                    ? "#10B981"
                    : rejected
                      ? "#EF4444"
                      : "#CBD5E1";
                  const statusLabel = approved
                    ? "Approved"
                    : rejected
                      ? "Rejected"
                      : "Awaiting";

                  return (
                    <View key={approver.id} style={styles.approverItem}>
                      <View style={styles.approverTimeline}>
                        <View
                          style={[
                            styles.approverTimelineDot,
                            { backgroundColor: dotColor },
                          ]}
                        />
                        {approver.layer <
                          (item.set_of_approvers?.length ?? 0) && (
                          <View style={styles.approverTimelineLine} />
                        )}
                      </View>
                      <View style={styles.approverContent}>
                        <View style={styles.approverTopRow}>
                          <Text style={styles.approverFullName}>
                            {approver.full_name}
                          </Text>
                          <View
                            style={[
                              styles.approverStatusBadge,
                              {
                                backgroundColor: approved
                                  ? "#D1FAE5"
                                  : rejected
                                    ? "#FEE2E2"
                                    : "#F1F5F9",
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.approverStatusText,
                                {
                                  color: approved
                                    ? "#059669"
                                    : rejected
                                      ? "#DC2626"
                                      : "#94A3B8",
                                },
                              ]}
                            >
                              {statusLabel}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.approverLayer}>
                          Layer {approver.layer}
                        </Text>
                        {approved && (
                          <Text style={styles.approverDate}>
                            ✓ {formatDateTime(approver.approved_at)}
                          </Text>
                        )}
                        {rejected && (
                          <Text
                            style={[styles.approverDate, { color: "#DC2626" }]}
                          >
                            ✗ {formatDateTime(approver.rejected_at)}
                          </Text>
                        )}
                        {approver.remarks && (
                          <Text style={styles.approverRemarks}>
                            "{approver.remarks}"
                          </Text>
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}

            {/* ── Activity Timeline ─────────────── */}
            {item.activity_logs?.length > 0 && (
              <View style={styles.section}>
                <SectionTitle title="Activity Timeline" />
                {[...item.activity_logs]
                  .sort(
                    (a, b) =>
                      new Date(a.created_at).getTime() -
                      new Date(b.created_at).getTime(),
                  )
                  .map((log, idx, arr) => (
                    <View key={log.id} style={styles.timelineItem}>
                      <View style={styles.timelineLeft}>
                        <Text style={styles.timelineIcon}>
                          {getTimelineIcon(log.log_name)}
                        </Text>
                        {idx < arr.length - 1 && (
                          <View style={styles.timelineLine} />
                        )}
                      </View>
                      <View style={styles.timelineContent}>
                        <Text style={styles.timelineLogName}>
                          {log.log_name}
                        </Text>
                        <Text style={styles.timelineDesc}>
                          {log.description}
                        </Text>
                        <View style={styles.timelineFooter}>
                          <Text style={styles.timelineCauser}>
                            {log.causer?.full_name}
                          </Text>
                          <Text style={styles.timelineDate}>
                            {formatDateTime(log.created_at)}
                          </Text>
                        </View>
                      </View>
                    </View>
                  ))}
              </View>
            )}

            <View style={{ height: 24 }} />
          </ScrollView>
        )}

        {/* ── Footer Actions ───────────────────────────────────────────
            for_approval → [Cancel Request] [Edit Request]
            draft        → [Cancel Request] [Close]
            anything else→ [Close]
        ──────────────────────────────────────────────────────────── */}
        {!isLoading && item && (
          <View style={styles.footerActions}>
            {canCancel && (
              <TouchableOpacity
                style={[
                  styles.actionBtn,
                  styles.cancelBtn,
                  isCancelling && styles.disabledBtn,
                ]}
                onPress={() => setCancelModalVisible(true)}
                disabled={isCancelling}
              >
                {isCancelling ? (
                  <ActivityIndicator size="small" color="#DC2626" />
                ) : (
                  <Text style={styles.cancelBtnText}>Cancel Request</Text>
                )}
              </TouchableOpacity>
            )}

            {/* Edit button — only for for_approval */}
            {isForApproval && onEdit ? (
              <TouchableOpacity
                style={[styles.actionBtn, styles.editBtn]}
                onPress={() => onEdit(item)}
              >
                <Text style={styles.editBtnText}>✏️ Edit Request</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.actionBtn, styles.closeActionBtn]}
                onPress={onClose}
              >
                <Text style={styles.closeActionBtnText}>Close</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      {/* ── Cancel Confirmation Modal ────────────────────────────────── */}
      <Modal
        visible={cancelModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCancelModalVisible(false)}
      >
        <View style={styles.confirmOverlay}>
          <View style={styles.confirmContainer}>
            <Text style={styles.confirmTitle}>Cancel Cash Advance Request</Text>
            <Text style={styles.confirmDescription}>
              This action cannot be undone.{"\n"}Please provide a reason for
              cancellation.
            </Text>
            <TextInput
              style={styles.remarksInput}
              placeholder="Enter cancellation remarks..."
              multiline
              numberOfLines={4}
              value={cancelRemarks}
              onChangeText={setCancelRemarks}
              textAlignVertical="top"
            />
            <View style={styles.confirmActions}>
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => {
                  setCancelModalVisible(false);
                  setCancelRemarks("");
                }}
              >
                <Text style={styles.secondaryBtnText}>Go Back</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.primaryDangerBtn,
                  (!cancelRemarks.trim() || isCancelling) && styles.disabledBtn,
                ]}
                disabled={!cancelRemarks.trim() || isCancelling}
                onPress={handleCancel}
              >
                {isCancelling ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.primaryDangerBtnText}>
                    Confirm Cancel
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
    backgroundColor: "#FFFFFF",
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
    backgroundColor: "#FFFFFF",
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
    backgroundColor: "#2563EB",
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
  tableRow: { flexDirection: "row", padding: 8, borderRadius: 6, gap: 4 },
  tableRowAlt: { backgroundColor: "#FAFAFA" },
  tableCell: { fontSize: 12, color: "#334155", flexWrap: "wrap" },

  approverItem: { flexDirection: "row", gap: 12 },
  approverTimeline: { alignItems: "center", width: 16 },
  approverTimelineDot: { width: 14, height: 14, borderRadius: 7, marginTop: 2 },
  approverTimelineLine: {
    width: 2,
    flex: 1,
    backgroundColor: "#E2E8F0",
    marginTop: 4,
  },
  approverContent: { flex: 1, paddingBottom: 16, gap: 3 },
  approverTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 4,
  },
  approverFullName: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1E293B",
    flex: 1,
  },
  approverStatusBadge: {
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  approverStatusText: { fontSize: 11, fontWeight: "700" },
  approverLayer: { fontSize: 11, color: "#94A3B8", fontWeight: "500" },
  approverDate: { fontSize: 11, color: "#059669", fontWeight: "600" },
  approverRemarks: {
    fontSize: 11,
    color: "#64748B",
    fontStyle: "italic",
    marginTop: 2,
  },

  timelineItem: { flexDirection: "row", gap: 12 },
  timelineLeft: { alignItems: "center", width: 36 },
  timelineIcon: { fontSize: 20 },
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
  timelineCauser: { fontSize: 11, fontWeight: "600", color: "#2563EB" },
  timelineDate: { fontSize: 11, color: "#94A3B8" },

  footerActions: {
    flexDirection: "row",
    gap: 10,
    padding: 16,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelBtn: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  cancelBtnText: { fontSize: 14, fontWeight: "700", color: "#DC2626" },
  editBtn: {
    backgroundColor: "#1E3A5F",
  },
  editBtnText: { fontSize: 14, fontWeight: "700", color: "#FFFFFF" },
  closeActionBtn: { backgroundColor: "#1E3A5F" },
  closeActionBtnText: { fontSize: 14, fontWeight: "700", color: "#FFFFFF" },
  disabledBtn: { opacity: 0.6 },

  confirmOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  confirmContainer: {
    width: "100%",
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 20,
  },
  confirmTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 8,
  },
  confirmDescription: { fontSize: 14, color: "#64748B", marginBottom: 16 },
  remarksInput: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 12,
    padding: 12,
    minHeight: 100,
    fontSize: 14,
    color: "#334155",
    marginBottom: 16,
  },
  confirmActions: { flexDirection: "row", gap: 10 },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
  },
  secondaryBtnText: { fontWeight: "600", color: "#475569" },
  primaryDangerBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "#DC2626",
    alignItems: "center",
  },
  primaryDangerBtnText: { fontWeight: "700", color: "#FFF" },
});
