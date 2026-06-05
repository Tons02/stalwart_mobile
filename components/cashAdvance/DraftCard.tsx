import {
  useCreateCashAdvanceMutation,
  useDeleteCashAdvanceDraftMutation,
} from "@/redux/slices/cashAdvance";
import {
  CashAdvanceData,
  formatCurrency,
  formatDate,
} from "@/types/cashadvance";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Toast from "react-native-toast-message";
import { CreateFormModal } from "./CreateFormModal";

interface DraftCardProps {
  draft: CashAdvanceData;
  onRefresh: () => void;
}

export function DraftCard({ draft, onRefresh }: DraftCardProps) {
  const [submitCA, { isLoading: isSubmitting }] =
    useCreateCashAdvanceMutation();
  const [deleteDraft, { isLoading: isDeleting }] =
    useDeleteCashAdvanceDraftMutation();
  const [editVisible, setEditVisible] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);

  const isBusy = isSubmitting || isDeleting;

  // Submit draft → POST /cash-advance → DELETE /cash-advance-delete-draft/:id
  const handleSubmit = () => {
    Alert.alert(
      "Submit Request",
      "This will submit the draft as a cash advance request. Continue?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Submit",
          onPress: async () => {
            try {
              await submitCA({
                date_of_actual_use: draft.date_of_actual_use,
                specific_purpose: draft.specific_purpose,
                ca_approvers_id: draft.ca_approvers_id,
                total_amount: draft.total_amount,
                particulars: draft.particulars.map((p) => ({
                  particular: p.particular,
                  explanation: p.explanation ?? "",
                  estimated_amount: p.estimated_amount,
                })),
              }).unwrap();
              // Clean up the draft after successful submit
              await deleteDraft(draft.id).unwrap();
              Alert.alert("Success", "Cash advance request submitted!");
              onRefresh();
            } catch (err: any) {
              Alert.alert("Error", err?.data?.message ?? "Failed to submit.");
            }
          },
        },
      ],
    );
  };

  const handleDelete = () => {
    setDeleteModalVisible(true);
  };

  const confirmDelete = async () => {
    try {
      await deleteDraft(draft.id).unwrap();

      setDeleteModalVisible(false);

      Toast.show({
        position: "bottom",
        type: "success",
        text1: "Draft Deleted",
        text2: "The draft has been successfully deleted.",
      });

      onRefresh();
    } catch (err: any) {
      Toast.show({
        position: "bottom",
        type: "error",
        text1: "Deletion failed",
        text2:
          err?.data?.message ?? "Failed to delete draft. Please try again.",
      });
    }
  };

  return (
    <>
      <TouchableOpacity
        style={styles.card}
        onPress={() => setEditVisible(true)}
        activeOpacity={0.75}
        disabled={isBusy}
      >
        {/* Card body */}
        <View style={styles.cardBody}>
          <View style={styles.draftBadge}>
            <Text style={styles.draftBadgeText}>DRAFT</Text>
          </View>
          <Text style={styles.purpose} numberOfLines={2}>
            {draft.specific_purpose}
          </Text>
          <Text style={styles.amount}>
            {formatCurrency(draft.total_amount)}
          </Text>
          <Text style={styles.date}>
            Date of use: {formatDate(draft.date_of_actual_use)}
          </Text>
          <Text style={styles.particularsCount}>
            {draft.particulars.length} particular
            {draft.particulars.length !== 1 ? "s" : ""}
          </Text>
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          <TouchableOpacity
            onPress={handleSubmit}
            disabled={isBusy}
            style={[
              styles.actionBtn,
              styles.submitActionBtn,
              isBusy && styles.disabledBtn,
            ]}
          >
            {isSubmitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.submitActionBtnText}>Submit Request</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleDelete}
            disabled={isBusy}
            style={[
              styles.actionBtn,
              styles.deleteActionBtn,
              isBusy && styles.disabledBtn,
            ]}
          >
            {isDeleting ? (
              <ActivityIndicator size="small" color="#DC2626" />
            ) : (
              <Text style={styles.deleteActionBtnText}>Delete</Text>
            )}
          </TouchableOpacity>
        </View>
      </TouchableOpacity>

      {/* Edit draft modal */}
      <CreateFormModal
        visible={editVisible}
        onClose={() => setEditVisible(false)}
        onCreated={onRefresh}
        draftId={draft.id}
        initialValues={{
          date_of_actual_use: draft.date_of_actual_use,
          specific_purpose: draft.specific_purpose,
          ca_approvers_id: draft.ca_approvers_id,
          particulars: draft.particulars.map((p) => ({
            particular: p.particular,
            explanation: p.explanation ?? "",
            estimated_amount: p.estimated_amount,
          })),
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
    overflow: "hidden",
  },
  cardBody: { padding: 16, gap: 4 },
  draftBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#F1F5F9",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginBottom: 6,
  },
  draftBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#64748B",
    letterSpacing: 0.5,
  },
  purpose: { fontSize: 15, fontWeight: "700", color: "#0F172A" },
  amount: { fontSize: 20, fontWeight: "900", color: "#1E3A5F", marginTop: 2 },
  date: { fontSize: 12, color: "#94A3B8", marginTop: 4 },
  particularsCount: { fontSize: 11, color: "#94A3B8" },
  actions: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  submitActionBtn: { backgroundColor: "#1E3A5F" },
  submitActionBtnText: { fontSize: 13, fontWeight: "700", color: "#FFFFFF" },
  deleteActionBtn: {
    backgroundColor: "#FEF2F2",
    borderLeftWidth: 1,
    borderLeftColor: "#F1F5F9",
  },
  deleteActionBtnText: { fontSize: 13, fontWeight: "700", color: "#DC2626" },
  disabledBtn: { opacity: 0.5 },
});
