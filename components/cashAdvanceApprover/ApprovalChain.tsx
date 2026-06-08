// components/cashAdvance/approver/ApprovalChain.tsx
//
// Shared approval-chain timeline used by both ApproveModal and RejectModal.
// Highlights the current actor with a "YOU" badge, marks past approvers green,
// and draws a connector line between steps.

import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { ApproverCashAdvanceItem } from "@/types/cashAdvanceApprover";

function formatDate(val: string | null | undefined) {
  if (!val) return "—";
  return new Date(val).toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

type Approver = ApproverCashAdvanceItem["set_of_approvers"][number];

interface ApprovalChainProps {
  approvers: Approver[];
  /** The approver who is currently acting (pending action). */
  currentApprover?: Approver | null;
}

export function ApprovalChain({
  approvers,
  currentApprover,
}: ApprovalChainProps) {
  if (!approvers?.length) return null;

  return (
    <View style={s.chain}>
      {approvers.map((a, idx) => {
        const isMe = currentApprover ? a.id === currentApprover.id : false;
        const approved = !!a.approved_at;
        const rejected = !!a.rejected_at;
        const isLast = idx === approvers.length - 1;

        const dotBg = approved ? "#10B981" : isMe ? "#F59E0B" : "#CBD5E1";

        return (
          <View key={a.id} style={s.row}>
            {/* Timeline column */}
            <View style={s.timelineCol}>
              <View style={[s.dot, { backgroundColor: dotBg }]}>
                {approved && <Text style={s.dotIcon}>✓</Text>}
                {isMe && !approved && !rejected && (
                  <Text style={s.dotIcon}>★</Text>
                )}
              </View>
              {!isLast && (
                <View
                  style={[
                    s.connector,
                    approved && { backgroundColor: "#10B981" },
                  ]}
                />
              )}
            </View>

            {/* Content column */}
            <View style={[s.content, isLast && s.contentLast]}>
              <View style={[s.infoWrap, isMe && s.infoWrapMe]}>
                <View style={s.nameRow}>
                  <Text style={[s.name, isMe && s.nameMe]} numberOfLines={1}>
                    {a.full_name}
                  </Text>
                  {isMe && (
                    <View style={s.youBadge}>
                      <Text style={s.youBadgeText}>YOU</Text>
                    </View>
                  )}
                </View>
                <Text style={s.layerText}>
                  Layer {a.layer} ·{" "}
                  {approved
                    ? `Approved ${formatDate(a.approved_at)}`
                    : rejected
                      ? `Rejected ${formatDate(a.rejected_at)}`
                      : isMe
                        ? "Pending your action"
                        : "Awaiting"}
                </Text>
                {a.remarks && <Text style={s.remarks}>"{a.remarks}"</Text>}
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  chain: {
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 14,
    gap: 0,
  },
  row: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
  },
  timelineCol: {
    alignItems: "center",
    width: 22,
  },
  dot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  dotIcon: {
    fontSize: 10,
    fontWeight: "800",
    color: "#fff",
  },
  connector: {
    width: 2,
    height: 20,
    backgroundColor: "#E2E8F0",
    marginVertical: 3,
  },
  content: {
    flex: 1,
    paddingBottom: 14,
  },
  contentLast: {
    paddingBottom: 0,
  },
  infoWrap: {
    gap: 2,
  },
  infoWrapMe: {
    backgroundColor: "#FFFBEB",
    borderRadius: 8,
    padding: 8,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  name: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1E293B",
    flex: 1,
  },
  nameMe: {
    color: "#92400E",
  },
  youBadge: {
    backgroundColor: "#FDE68A",
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  youBadgeText: {
    fontSize: 9,
    fontWeight: "800",
    color: "#92400E",
  },
  layerText: {
    fontSize: 11,
    color: "#94A3B8",
    marginTop: 1,
  },
  remarks: {
    fontSize: 11,
    color: "#64748B",
    fontStyle: "italic",
    marginTop: 2,
  },
});
