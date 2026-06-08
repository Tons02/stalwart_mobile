// components/cashAdvance/approver/RejectModal.tsx
//
// Compact centered confirmation dialog for rejecting a cash advance request.
// Mirrors ApproveModal's layout — summary card, approval chain, warning banner,
// and a remarks input. No redundant pageSheet detail dump (user already saw
// the full details in the ApproverDetailModal).

import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

const SCREEN_HEIGHT = Dimensions.get("window").height;

import { ApproverCashAdvanceItem } from "@/types/cashAdvanceApprover";
import { ApprovalChain } from "./ApprovalChain";

function formatCurrency(val: number | null | undefined) {
  if (val == null) return "₱0.00";
  return `₱${Number(val).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

interface RejectModalProps {
  visible: boolean;
  item: ApproverCashAdvanceItem | null;
  onCancel: () => void;
  onConfirm: (remarks: string) => void;
  isLoading: boolean;
}

export function RejectModal({
  visible,
  item,
  onCancel,
  onConfirm,
  isLoading,
}: RejectModalProps) {
  const [remarks, setRemarks] = useState("");

  useEffect(() => {
    if (!visible) setRemarks("");
  }, [visible]);

  const currentApprover = item?.set_of_approvers.find(
    (a) => !a.approved_at && !a.rejected_at,
  );

  // True when this is the last pending approver in the chain.
  const isFinalApprover =
    !!currentApprover &&
    !item?.set_of_approvers.some(
      (a) =>
        a.layer > currentApprover.layer && !a.approved_at && !a.rejected_at,
    );

  const canSubmit = remarks.trim().length > 0 && !isLoading;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <KeyboardAvoidingView
        style={s.kav}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={s.overlay}>
          <View style={[s.card, { maxHeight: SCREEN_HEIGHT * 0.8 }]}>
            {/* ── Scrollable body ─────────────────────── */}
            <ScrollView
              style={s.scroll}
              contentContainerStyle={s.scrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              bounces={false}
            >
              {/* Icon + title */}
              <View style={s.topSection}>
                <View style={s.iconWrap}>
                  <Text style={s.iconText}>✕</Text>
                </View>
                <Text style={s.title}>Reject this request?</Text>
              </View>

              {/* Summary card */}
              {item && (
                <View style={s.summaryCard}>
                  <View style={s.summaryRow}>
                    <Text style={s.summaryLabel}>Reference</Text>
                    <Text style={s.summaryValue}>CA-{item.id}</Text>
                  </View>
                  <View style={s.divider} />
                  <View style={s.summaryRow}>
                    <Text style={s.summaryLabel}>Requestor</Text>
                    <Text style={s.summaryValue} numberOfLines={1}>
                      {item.request_by?.full_name ?? "—"}
                    </Text>
                  </View>
                  <View style={s.divider} />
                  <View style={s.summaryRow}>
                    <Text style={s.summaryLabel}>Amount</Text>
                    <Text style={[s.summaryValue, { color: "#DC2626" }]}>
                      {formatCurrency(item.total_amount)}
                    </Text>
                  </View>
                  {item.pcf_branch && (
                    <>
                      <View style={s.divider} />
                      <View style={s.summaryRow}>
                        <Text style={s.summaryLabel}>Branch</Text>
                        <Text style={s.summaryValue} numberOfLines={1}>
                          {item.pcf_branch.name}
                        </Text>
                      </View>
                    </>
                  )}
                </View>
              )}

              {/* Approval chain */}
              {item?.set_of_approvers?.length > 0 && (
                <View style={s.section}>
                  <Text style={s.sectionLabel}>Approval chain</Text>
                  <ApprovalChain
                    approvers={item.set_of_approvers}
                    currentApprover={currentApprover}
                  />
                </View>
              )}

              {/* Warning — red always, but text is stronger when final approver */}
              <View style={s.warningBanner}>
                <Text style={s.warningIcon}>⚠️</Text>
                <View style={{ flex: 1 }}>
                  <Text style={s.warningTitle}>
                    This action cannot be undone
                  </Text>
                  <Text style={s.warningText}>
                    {isFinalApprover
                      ? "You are the last approver. Rejecting will permanently stop this request — the custodian will not be notified and funds will not be disbursed."
                      : "The requestor will be notified and the approval process will stop immediately."}
                  </Text>
                </View>
              </View>

              {/* Remarks input */}
              <View style={s.section}>
                <Text style={s.sectionLabel}>
                  Reason for rejection{" "}
                  <Text style={{ color: "#DC2626" }}>*</Text>
                </Text>
                <TextInput
                  style={[
                    s.remarksInput,
                    remarks.trim().length > 0 && s.remarksInputActive,
                  ]}
                  value={remarks}
                  onChangeText={setRemarks}
                  placeholder="Explain why this request is being rejected..."
                  placeholderTextColor="#94A3B8"
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  maxLength={500}
                />
                <View style={s.charRow}>
                  {remarks.trim().length === 0 && (
                    <Text style={s.charHint}>Required before rejecting</Text>
                  )}
                  <Text style={[s.charCount, { marginLeft: "auto" }]}>
                    {remarks.length}/500
                  </Text>
                </View>
              </View>
            </ScrollView>

            {/* ── Sticky footer ────────────────────────── */}
            <View style={s.footer}>
              <TouchableOpacity
                style={s.cancelBtn}
                onPress={onCancel}
                disabled={isLoading}
                activeOpacity={0.8}
              >
                <Text style={s.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.rejectBtn, !canSubmit && s.rejectBtnDisabled]}
                onPress={() => onConfirm(remarks.trim())}
                disabled={!canSubmit}
                activeOpacity={0.8}
              >
                {isLoading ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={s.rejectBtnText}>✕ Confirm Rejection</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  kav: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 24,
    padding: 24,
    width: "100%",
    gap: 14,
  },

  // ── Top section ────────────────────────────────────
  topSection: {
    alignItems: "center",
    gap: 8,
    paddingBottom: 4,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#FEE2E2",
    alignItems: "center",
    justifyContent: "center",
  },
  iconText: {
    fontSize: 22,
    color: "#DC2626",
    fontWeight: "800",
  },
  title: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
    textAlign: "center",
  },

  // ── Summary card ───────────────────────────────────
  summaryCard: {
    backgroundColor: "#F8FAFC",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    overflow: "hidden",
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  summaryLabel: {
    fontSize: 12,
    color: "#94A3B8",
    fontWeight: "500",
  },
  summaryValue: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1E293B",
    maxWidth: "60%",
    textAlign: "right",
  },
  divider: {
    height: 1,
    backgroundColor: "#E2E8F0",
  },

  // ── Section label ──────────────────────────────────
  section: {
    marginTop: 10,
    gap: 8,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: "#94A3B8",
    textTransform: "uppercase",
    letterSpacing: 1,
  },

  // ── Warning banner — red tone (destructive action) ─
  warningBanner: {
    marginTop: 10,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#FEF2F2",
    borderRadius: 10,
    padding: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  warningIcon: { fontSize: 15 },
  warningTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: "#991B1B",
    marginBottom: 2,
  },
  warningText: {
    fontSize: 12,
    color: "#B91C1C",
    lineHeight: 17,
  },

  // ── Remarks input ──────────────────────────────────
  remarksInput: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: "#0F172A",
    minHeight: 90,
    textAlignVertical: "top",
  },
  remarksInputActive: {
    borderColor: "#EF4444",
    backgroundColor: "#fff",
  },
  charRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  charHint: {
    fontSize: 11,
    color: "#EF4444",
  },
  charCount: {
    fontSize: 11,
    color: "#94A3B8",
  },

  // ── Actions ────────────────────────────────────────
  actions: {
    flexDirection: "row",
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#475569",
  },
  rejectBtn: {
    flex: 2,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: "#DC2626",
    alignItems: "center",
    justifyContent: "center",
  },
  rejectBtnDisabled: {
    opacity: 0.45,
  },
  rejectBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#fff",
  },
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
  footer: {
    flexDirection: "row",
    gap: 10,
    padding: 16,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
});
