// components/cashAdvance/approver/ApproveModal.tsx
//
// Compact centered confirmation dialog for approving a cash advance request.
// Shows a summary card, approval chain, and an "cannot be undone" warning.
// Mirrors the same visual weight as RejectModal — no pageSheet needed for approval.

import React from "react";
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { ApproverCashAdvanceItem } from "@/types/cashAdvanceApprover";
import { ApprovalChain } from "./ApprovalChain";

function formatCurrency(val: number | null | undefined) {
  if (val == null) return "₱0.00";
  return `₱${Number(val).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

interface ApproveModalProps {
  visible: boolean;
  item: ApproverCashAdvanceItem | null;
  onCancel: () => void;
  onConfirm: () => void;
  isLoading: boolean;
}

export function ApproveModal({
  visible,
  item,
  onCancel,
  onConfirm,
  isLoading,
}: ApproveModalProps) {
  const currentApprover = item?.set_of_approvers.find(
    (a) => !a.approved_at && !a.rejected_at,
  );

  // True when no pending approver exists after the current one —
  // meaning this approval will fully authorize the request for disbursement.
  const isFinalApprover =
    !!currentApprover &&
    !item?.set_of_approvers.some(
      (a) =>
        a.layer > currentApprover.layer && !a.approved_at && !a.rejected_at,
    );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={s.overlay}>
        <View style={s.card}>
          {/* Icon + title */}
          <View style={s.topSection}>
            <View style={s.iconWrap}>
              <Text style={s.iconText}>✓</Text>
            </View>
            <Text style={s.title}>Approve this request?</Text>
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
                <Text style={[s.summaryValue, { color: "#15803d" }]}>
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

          {/* Warning — context-aware based on position in chain */}
          {isFinalApprover ? (
            <View style={[s.warningBanner, s.finalBanner]}>
              <Text style={s.warningIcon}>🎉</Text>
              <View style={{ flex: 1 }}>
                <Text style={[s.warningTitle, s.finalTitle]}>
                  Final approval — ready for disbursement
                </Text>
                <Text style={[s.warningText, s.finalText]}>
                  You are the last approver. Once confirmed, this request will
                  be fully approved and the custodian will be notified to
                  disburse the funds.
                </Text>
              </View>
            </View>
          ) : (
            <View style={s.warningBanner}>
              <Text style={s.warningIcon}>⚠️</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.warningTitle}>This action cannot be undone</Text>
                <Text style={s.warningText}>
                  The requestor will be notified and the request will move to
                  the next approval layer.
                </Text>
              </View>
            </View>
          )}

          {/* Actions */}
          <View style={s.actions}>
            <TouchableOpacity
              style={s.cancelBtn}
              onPress={onCancel}
              disabled={isLoading}
              activeOpacity={0.8}
            >
              <Text style={s.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.confirmBtn, isLoading && s.confirmBtnDisabled]}
              onPress={onConfirm}
              disabled={isLoading}
              activeOpacity={0.8}
            >
              {isLoading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={s.confirmText}>✓ Confirm Approval</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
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
    backgroundColor: "#DCFCE7",
    alignItems: "center",
    justifyContent: "center",
  },
  iconText: {
    fontSize: 26,
    color: "#15803d",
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
    gap: 8,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: "#94A3B8",
    textTransform: "uppercase",
    letterSpacing: 1,
  },

  // ── Warning banner — amber tone (positive action) ──
  warningBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#FEF9C3",
    borderRadius: 10,
    padding: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: "#FDE68A",
  },
  warningIcon: { fontSize: 15 },
  warningTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: "#854D0E",
    marginBottom: 2,
  },
  warningText: {
    fontSize: 12,
    color: "#92400E",
    lineHeight: 17,
  },
  // ── Final approver variant — blue/info tone ─────────
  finalBanner: {
    backgroundColor: "#EFF6FF",
    borderColor: "#BFDBFE",
  },
  finalTitle: {
    color: "#1E40AF",
  },
  finalText: {
    color: "#1D4ED8",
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
  confirmBtn: {
    flex: 2,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: "#15803d",
    alignItems: "center",
    justifyContent: "center",
  },
  confirmBtnDisabled: {
    opacity: 0.6,
  },
  confirmText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#fff",
  },
});
