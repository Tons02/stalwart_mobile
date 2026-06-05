/**
 * components/cashAdvance/CreateFormModal.tsx
 *
 * Refactored with:
 *  • React Hook Form (useForm, useFieldArray, Controller)
 *  • Yup validation via @hookform/resolvers/yup
 *  • Submit-from-draft: createCashAdvance → deleteCashAdvanceDraft
 */

import {
  useCreateCashAdvanceDraftMutation,
  useCreateCashAdvanceMutation,
  useDeleteCashAdvanceDraftMutation,
  useGetCashAdvanceApproverQuery,
  useUpdateCashAdvanceDraftMutation,
} from "@/redux/slices/cashAdvance";
import { CreateCashAdvancePayload } from "@/types/cashadvance";
import {
  CashAdvanceFormValues,
  cashAdvanceDraftSchema,
  cashAdvanceSchema,
} from "@/validations/cashAdvance";
import { yupResolver } from "@hookform/resolvers/yup";
import React, { useEffect, useState } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import {
  ActivityIndicator,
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
import Toast from "react-native-toast-message";

// ─── Types ────────────────────────────────────────────────────────────────────
interface ApproverOption {
  id: number;
  label: string;
  approvers: { full_name: string; layer: number; price_range?: number }[];
}

interface CreateFormModalProps {
  visible: boolean;
  onClose: () => void;
  onCreated?: () => void;
  /** Pass when editing / submitting from an existing draft */
  draftId?: number;
  initialValues?: {
    date_of_actual_use: string;
    specific_purpose: string;
    ca_approvers_id: number;
    particulars: {
      particular: string;
      explanation: string;
      estimated_amount: number;
    }[];
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const makeRow = () => ({
  id: Date.now().toString() + Math.random().toString(36).slice(2),
  particular: "",
  explanation: "",
  estimated_amount: "",
});

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const DAYS_OF_WEEK = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}
function getFirstDayOfMonth(year: number, month: number) {
  return new Date(year, month, 1).getDay();
}

// ─── Field Label ──────────────────────────────────────────────────────────────
function FieldLabel({
  label,
  required,
}: {
  label: string;
  required?: boolean;
}) {
  return (
    <Text style={styles.fieldLabel}>
      {label}
      {required && <Text style={{ color: "#EF4444" }}> *</Text>}
    </Text>
  );
}

// ─── Styled Input ─────────────────────────────────────────────────────────────
function StyledInput({
  value,
  onChangeText,
  placeholder,
  keyboardType,
  multiline,
  hasError,
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: any;
  multiline?: boolean;
  hasError?: boolean;
}) {
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor="#CBD5E1"
      keyboardType={keyboardType ?? "default"}
      multiline={multiline}
      style={[
        styles.input,
        multiline && styles.inputMultiline,
        hasError && styles.inputError,
      ]}
    />
  );
}

// ─── Date Picker ──────────────────────────────────────────────────────────────
function DatePickerField({
  value,
  onChange,
  hasError,
}: {
  value: string;
  onChange: (v: string) => void;
  hasError?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const today = new Date();
  // Normalize "today" to midnight so we can compare by date only
  const todayMidnight = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );

  const parsed = value ? new Date(value + "T00:00:00") : null;
  const [viewYear, setViewYear] = useState(
    parsed?.getFullYear() ?? today.getFullYear(),
  );
  const [viewMonth, setViewMonth] = useState(
    parsed?.getMonth() ?? today.getMonth(),
  );

  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const firstDay = getFirstDayOfMonth(viewYear, viewMonth);
  const selectedDay =
    parsed?.getFullYear() === viewYear && parsed?.getMonth() === viewMonth
      ? parsed.getDate()
      : null;

  const isPastDay = (day: number) => {
    const cellDate = new Date(viewYear, viewMonth, day);
    return cellDate < todayMidnight; // strictly before today → disabled
  };

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const cells: (number | null)[] = (() => {
    const result: (number | null)[] = Array(firstDay).fill(null);
    for (let d = 1; d <= daysInMonth; d++) result.push(d);
    return result;
  })();

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const selectDate = (day: number) => {
    if (isPastDay(day)) return; // guard (shouldn't be needed, but safe)
    const mm = String(viewMonth + 1).padStart(2, "0");
    const dd = String(day).padStart(2, "0");
    onChange(`${viewYear}-${mm}-${dd}`);
    setOpen(false);
  };

  return (
    <View>
      <TouchableOpacity
        onPress={() => setOpen((o) => !o)}
        style={[styles.dateButton, hasError && styles.inputError]}
        activeOpacity={0.7}
      >
        <Text style={styles.dateButtonIcon}>📅</Text>
        <Text
          style={[
            styles.dateButtonText,
            !value && styles.dateButtonPlaceholder,
          ]}
        >
          {value || "Select date"}
        </Text>
        <Text style={styles.dateButtonChevron}>{open ? "▲" : "▼"}</Text>
      </TouchableOpacity>

      {open && (
        <View style={styles.calendar}>
          <View style={styles.calendarHeader}>
            <TouchableOpacity onPress={prevMonth} style={styles.calNavBtn}>
              <Text style={styles.calNavText}>‹</Text>
            </TouchableOpacity>
            <Text style={styles.calMonthLabel}>
              {MONTHS[viewMonth]} {viewYear}
            </Text>
            <TouchableOpacity onPress={nextMonth} style={styles.calNavBtn}>
              <Text style={styles.calNavText}>›</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.calDaysRow}>
            {DAYS_OF_WEEK.map((d) => (
              <Text key={d} style={styles.calDayHeader}>
                {d}
              </Text>
            ))}
          </View>
          <View style={styles.calGrid}>
            {cells.map((day, idx) => {
              if (!day)
                return <View key={`empty-${idx}`} style={styles.calCell} />;
              const isSelected = day === selectedDay;
              const isToday =
                day === today.getDate() &&
                viewMonth === today.getMonth() &&
                viewYear === today.getFullYear();
              return (
                <TouchableOpacity
                  key={day}
                  style={[
                    styles.calCell,
                    styles.calDayCell,
                    isSelected && styles.calDayCellSelected,
                    isToday && !isSelected && styles.calDayCellToday,
                  ]}
                  onPress={() => selectDate(day)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.calDayText,
                      isSelected && styles.calDayTextSelected,
                      isToday && !isSelected && styles.calDayTextToday,
                    ]}
                  >
                    {day}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <TouchableOpacity
            onPress={() => {
              const mm = String(today.getMonth() + 1).padStart(2, "0");
              const dd = String(today.getDate()).padStart(2, "0");
              onChange(`${today.getFullYear()}-${mm}-${dd}`);
              setOpen(false);
            }}
            style={styles.calTodayBtn}
          >
            <Text style={styles.calTodayBtnText}>Today</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

// ─── Approver Dropdown ────────────────────────────────────────────────────────
function ApproverDropdown({
  options,
  isLoading,
  value,
  onChange,
  hasError,
}: {
  options: ApproverOption[];
  isLoading: boolean;
  value: number | null;
  onChange: (id: number) => void;
  hasError?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.id === value);

  if (isLoading) {
    return (
      <View style={[styles.dateButton, { justifyContent: "center" }]}>
        <ActivityIndicator size="small" color="#2563EB" />
        <Text style={[styles.dateButtonText, { marginLeft: 8 }]}>
          Loading approvers...
        </Text>
      </View>
    );
  }

  return (
    <View>
      <TouchableOpacity
        onPress={() => setOpen((o) => !o)}
        style={[styles.dateButton, hasError && styles.inputError]}
        activeOpacity={0.7}
      >
        <Text style={styles.dateButtonIcon}>👤</Text>
        <Text
          style={[
            styles.dateButtonText,
            !selected && styles.dateButtonPlaceholder,
          ]}
          numberOfLines={1}
        >
          {selected ? selected.label : "Select approver set"}
        </Text>
        <Text style={styles.dateButtonChevron}>{open ? "▲" : "▼"}</Text>
      </TouchableOpacity>

      {open && (
        <View style={styles.dropdownList}>
          <ScrollView nestedScrollEnabled>
            {options.length === 0 ? (
              <Text style={styles.dropdownEmpty}>
                No approver sets available
              </Text>
            ) : (
              options.map((opt) => {
                const isSelected = opt.id === value;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    style={[
                      styles.dropdownItem,
                      isSelected && styles.dropdownItemSelected,
                    ]}
                    onPress={() => {
                      onChange(opt.id);
                      setOpen(false);
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.dropdownItemLabel,
                          isSelected && styles.dropdownItemLabelSelected,
                        ]}
                        numberOfLines={2}
                      >
                        {opt.label}
                      </Text>
                      <Text style={styles.dropdownItemSub} numberOfLines={1}>
                        {opt.approvers
                          .map((a) => a.full_name.split(" ")[0])
                          .join(" → ")}
                      </Text>
                    </View>
                    {isSelected && (
                      <Text style={styles.dropdownCheckmark}>✓</Text>
                    )}
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

// ─── Confirmation Modal ───────────────────────────────────────────────────────
function ConfirmationModal({
  visible,
  onConfirm,
  onCancel,
  isLoading,
  isDraftSubmit,
  data,
}: {
  visible: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  isLoading: boolean;
  isDraftSubmit?: boolean;
  data: {
    dateOfActualUse: string;
    specificPurpose: string;
    approverLabel: string;
    approvers: { full_name: string; layer: number }[];
    particulars: {
      particular: string;
      explanation: string;
      estimated_amount: string;
    }[];
    totalAmount: number;
  };
}) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.confirmOverlay}>
        <View style={styles.confirmSheet}>
          <View style={styles.confirmHeader}>
            <Text style={styles.confirmIcon}>
              {isDraftSubmit ? "📤" : "📋"}
            </Text>
            <Text style={styles.confirmTitle}>
              {isDraftSubmit ? "Submit Draft" : "Review Your Request"}
            </Text>
            <Text style={styles.confirmSubtitle}>
              {isDraftSubmit
                ? "This draft will be submitted and permanently removed from drafts."
                : "Please review all details before submitting."}
            </Text>
          </View>

          <ScrollView
            style={styles.confirmScroll}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.confirmSection}>
              <View style={styles.confirmRow}>
                <Text style={styles.confirmRowLabel}>Date of Use</Text>
                <Text style={styles.confirmRowValue}>
                  {data.dateOfActualUse}
                </Text>
              </View>
              <View style={styles.confirmDivider} />
              <View style={styles.confirmRow}>
                <Text style={styles.confirmRowLabel}>Purpose</Text>
                <Text
                  style={[
                    styles.confirmRowValue,
                    { flex: 1, textAlign: "right" },
                  ]}
                  numberOfLines={3}
                >
                  {data.specificPurpose}
                </Text>
              </View>
            </View>

            <View style={styles.confirmSection}>
              <Text style={styles.confirmSectionTitle}>APPROVER SET</Text>
              <Text style={styles.confirmApproverLabel}>
                {data.approverLabel}
              </Text>
              {data.approvers.map((a, i) => (
                <View key={i} style={styles.approverChainRow}>
                  <View style={styles.approverLayerBadge}>
                    <Text style={styles.approverLayerText}>L{a.layer}</Text>
                  </View>
                  <Text style={styles.approverChainName}>{a.full_name}</Text>
                </View>
              ))}
            </View>

            <View style={styles.confirmSection}>
              <Text style={styles.confirmSectionTitle}>PARTICULARS</Text>
              {data.particulars.map((p, i) => (
                <View key={i} style={styles.confirmParticular}>
                  <View style={styles.confirmParticularHeader}>
                    <View style={styles.particularBadge}>
                      <Text style={styles.particularBadgeText}>#{i + 1}</Text>
                    </View>
                    <Text style={styles.confirmParticularName}>
                      {p.particular}
                    </Text>
                    <Text style={styles.confirmParticularAmount}>
                      ₱
                      {parseFloat(p.estimated_amount).toLocaleString("en-PH", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </Text>
                  </View>
                  {!!p.explanation && (
                    <Text style={styles.confirmParticularExplanation}>
                      {p.explanation}
                    </Text>
                  )}
                </View>
              ))}
            </View>

            <View style={styles.confirmTotalBox}>
              <Text style={styles.confirmTotalLabel}>Total Amount</Text>
              <Text style={styles.confirmTotalValue}>
                ₱
                {data.totalAmount.toLocaleString("en-PH", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </Text>
            </View>

            {isDraftSubmit && (
              <View style={styles.draftWarningBox}>
                <Text style={styles.draftWarningText}>
                  ⚠️ Submitting will delete this draft permanently.
                </Text>
              </View>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity
              onPress={onCancel}
              style={[styles.footerBtn, styles.cancelBtn]}
              disabled={isLoading}
            >
              <Text style={styles.cancelBtnText}>Go Back</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onConfirm}
              disabled={isLoading}
              style={[
                styles.footerBtn,
                isDraftSubmit ? styles.draftSubmitBtn : styles.submitBtn,
                isLoading && styles.disabledBtn,
              ]}
            >
              {isLoading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.submitBtnText}>
                  {isDraftSubmit ? "Submit & Delete Draft" : "Confirm & Submit"}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─── Main Modal ───────────────────────────────────────────────────────────────
export function CreateFormModal({
  visible,
  onClose,
  onCreated,
  draftId,
  initialValues,
}: CreateFormModalProps) {
  const [createCA, { isLoading }] = useCreateCashAdvanceMutation();
  const [createDraft, { isLoading: isSavingDraft }] =
    useCreateCashAdvanceDraftMutation();
  const [updateDraft, { isLoading: isUpdatingDraft }] =
    useUpdateCashAdvanceDraftMutation();
  const [deleteDraft, { isLoading: isDeletingDraft }] =
    useDeleteCashAdvanceDraftMutation();

  const { data: approverData, isLoading: approversLoading } =
    useGetCashAdvanceApproverQuery();

  const approverOptions: ApproverOption[] = (approverData?.data ?? []).map(
    (item: any) => ({
      id: item.id,
      label: `${item.id} – ${item.one_charging?.sub_unit_name ?? item.one_charging?.unit_name ?? "Unknown"}`,
      approvers: item.set_of_approvers ?? [],
    }),
  );

  const isEditingDraft = !!draftId;
  const isDraftBusy = isSavingDraft || isUpdatingDraft;
  const [showConfirm, setShowConfirm] = useState(false);

  // ─── React Hook Form ────────────────────────────────────────────
  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<CashAdvanceFormValues>({
    // We cast resolver — on submit we validate against full schema,
    // on draft we manually validate against draft schema (see handleSaveDraft).
    resolver: yupResolver(cashAdvanceSchema) as any,
    defaultValues: {
      date_of_actual_use: initialValues?.date_of_actual_use ?? "",
      specific_purpose: initialValues?.specific_purpose ?? "",
      ca_approvers_id: initialValues?.ca_approvers_id ?? null,
      particulars: initialValues?.particulars?.map((p) => ({
        id: Date.now().toString() + Math.random().toString(36).slice(2),
        particular: p.particular,
        explanation: p.explanation,
        estimated_amount: String(p.estimated_amount),
      })) ?? [makeRow()],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "particulars",
  });

  // ─── Sync when re-opened with a new draft ───────────────────────
  useEffect(() => {
    if (visible && initialValues) {
      reset({
        date_of_actual_use: initialValues.date_of_actual_use ?? "",
        specific_purpose: initialValues.specific_purpose ?? "",
        ca_approvers_id: initialValues.ca_approvers_id ?? null,
        particulars: initialValues.particulars.map((p) => ({
          id: Date.now().toString() + Math.random().toString(36).slice(2),
          particular: p.particular,
          explanation: p.explanation,
          estimated_amount: String(p.estimated_amount),
        })),
      });
    }
  }, [visible, draftId]);

  // ─── Reset when closed (no draft) ──────────────────────────────
  useEffect(() => {
    if (!visible && !initialValues) {
      reset({
        date_of_actual_use: "",
        specific_purpose: "",
        ca_approvers_id: null,
        particulars: [makeRow()],
      });
      setShowConfirm(false);
    }
  }, [visible]);

  // ─── Derived values ─────────────────────────────────────────────
  const watchedParticulars = watch("particulars");
  const watchedApproverId = watch("ca_approvers_id");

  const totalAmount = (watchedParticulars ?? []).reduce((sum, row) => {
    const val = parseFloat(row.estimated_amount ?? "");
    return sum + (isNaN(val) ? 0 : val);
  }, 0);

  const selectedApproverOpt = approverOptions.find(
    (o) => o.id === watchedApproverId,
  );

  // ─── Build API payload ──────────────────────────────────────────
  const buildPayload = (
    values: CashAdvanceFormValues,
  ): CreateCashAdvancePayload => ({
    date_of_actual_use: values.date_of_actual_use,
    specific_purpose: values.specific_purpose,
    ca_approvers_id: values.ca_approvers_id!,
    total_amount: totalAmount,
    particulars: values.particulars.map((r) => ({
      particular: r.particular,
      explanation: r.explanation,
      estimated_amount: parseFloat(r.estimated_amount) || 0,
    })),
  });

  // ─── Save / update draft (uses draft schema manually) ───────────
  const handleSaveDraft = async () => {
    const values = watch(); // get current raw values
    try {
      await cashAdvanceDraftSchema.validate(values, { abortEarly: false });
    } catch (validationError: any) {
      const firstMessage =
        validationError?.inner?.[0]?.message ??
        validationError?.message ??
        "Validation failed";
      Toast.show({
        position: "bottom",
        type: "error",
        text1: "Draft save failed",
        text2: firstMessage,
      });
      return;
    }

    const payload = buildPayload(values as CashAdvanceFormValues);

    try {
      if (isEditingDraft) {
        await updateDraft({ id: draftId!, formData: payload }).unwrap();
        Toast.show({
          position: "bottom",
          type: "success",
          text1: "Draft updated successfully.",
        });
      } else {
        await createDraft(payload).unwrap();
        Toast.show({
          position: "bottom",
          type: "success",
          text1: "Draft saved successfully.",
          text2: "You can submit it later.",
        });
      }

      onClose();
    } catch (err: any) {
      Toast.show({
        position: "bottom",
        type: "error",
        text1: "Draft save failed",
        text2: err?.data?.message ?? "Failed to save draft.",
      });
    }
  };

  // ─── Step 1: validate (full schema) → show confirmation ────────
  const handleReview = handleSubmit(() => {
    setShowConfirm(true);
  });

  // ─── Step 2: confirmed → submit
  //     If editing a draft, delete the draft after successful submit ──
  const handleSubmitConfirmed = async () => {
    const values = watch();
    const payload = buildPayload(values as CashAdvanceFormValues);
    try {
      await createCA(payload).unwrap();

      // If this was a draft, delete it now that it's submitted
      if (isEditingDraft && draftId) {
        try {
          await deleteDraft(draftId).unwrap();
        } catch {
          // Non-fatal: draft cleanup failed but CA was created
        }
      }

      setShowConfirm(false);
      Toast.show({
        position: "bottom",
        type: "success",
        text1: isEditingDraft
          ? "Draft submitted successfully! The draft has been removed."
          : "Cash advance request submitted!",
      });

      onCreated?.();
      onClose();
    } catch (err: any) {
      setShowConfirm(false);
      Toast.show({
        position: "bottom",
        type: "error",
        text1: "Submission failed",
        text2:
          err?.data?.message ?? "Failed to submit request. Please try again.",
      });
    }
  };

  return (
    <>
      <Modal
        visible={visible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={onClose}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.container}>
            <View style={styles.dragHandle} />

            <View style={styles.header}>
              <View>
                <Text style={styles.headerSub}>
                  {isEditingDraft ? "Edit Draft" : "New Request"}
                </Text>
                <Text style={styles.headerTitle}>Cash Advance</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
            >
              {/* ── Date of Actual Use ─────────────────────────────── */}
              <View style={styles.fieldGroup}>
                <FieldLabel label="Date of Actual Use" required />
                <Controller
                  control={control}
                  name="date_of_actual_use"
                  render={({ field: { value, onChange } }) => (
                    <DatePickerField
                      value={value}
                      onChange={onChange}
                      hasError={!!errors.date_of_actual_use}
                    />
                  )}
                />
                {errors.date_of_actual_use && (
                  <Text style={styles.errorText}>
                    {errors.date_of_actual_use.message}
                  </Text>
                )}
              </View>

              {/* ── Specific Purpose ───────────────────────────────── */}
              <View style={styles.fieldGroup}>
                <FieldLabel label="Specific Purpose" required />
                <Controller
                  control={control}
                  name="specific_purpose"
                  render={({ field: { value, onChange } }) => (
                    <StyledInput
                      value={value}
                      onChangeText={onChange}
                      placeholder="Describe the purpose..."
                      multiline
                      hasError={!!errors.specific_purpose}
                    />
                  )}
                />
                {errors.specific_purpose && (
                  <Text style={styles.errorText}>
                    {errors.specific_purpose.message}
                  </Text>
                )}
              </View>

              {/* ── Approver Set ───────────────────────────────────── */}
              <View style={styles.fieldGroup}>
                <FieldLabel label="Approver Set" required />
                <Controller
                  control={control}
                  name="ca_approvers_id"
                  render={({ field: { value, onChange } }) => (
                    <ApproverDropdown
                      options={approverOptions}
                      isLoading={approversLoading}
                      value={value}
                      onChange={onChange}
                      hasError={!!errors.ca_approvers_id}
                    />
                  )}
                />
                {errors.ca_approvers_id && (
                  <Text style={styles.errorText}>
                    {errors.ca_approvers_id.message}
                  </Text>
                )}
                {selectedApproverOpt && (
                  <View style={styles.approverChain}>
                    {selectedApproverOpt.approvers.map((a, i) => (
                      <View key={i} style={styles.approverChainRow}>
                        <View style={styles.approverLayerBadge}>
                          <Text style={styles.approverLayerText}>
                            L{a.layer}
                          </Text>
                        </View>
                        <Text style={styles.approverChainName}>
                          {`${a.full_name}${
                            a.price_range && a.price_range > 0
                              ? ` - approves ≥ ₱${a.price_range.toLocaleString()}`
                              : ""
                          }`}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>

              {/* ── Particulars ────────────────────────────────────── */}
              <View style={styles.particularsSection}>
                <View style={styles.particularsTitleRow}>
                  <Text style={styles.particularsTitle}>Particulars</Text>
                  <TouchableOpacity
                    onPress={() => append(makeRow())}
                    style={styles.addRowBtn}
                  >
                    <Text style={styles.addRowBtnText}>+ Add Row</Text>
                  </TouchableOpacity>
                </View>

                {fields.map((field, idx) => (
                  <View key={field.id} style={styles.particularCard}>
                    <View style={styles.particularHeader}>
                      <View style={styles.particularBadge}>
                        <Text style={styles.particularBadgeText}>
                          #{idx + 1}
                        </Text>
                      </View>
                      {fields.length > 1 && (
                        <TouchableOpacity
                          onPress={() => remove(idx)}
                          style={styles.removeRowBtn}
                        >
                          <Text style={styles.removeRowBtnText}>Remove</Text>
                        </TouchableOpacity>
                      )}
                    </View>

                    {/* Particular name */}
                    <View style={styles.fieldGroup}>
                      <FieldLabel label="Particular" required />
                      <Controller
                        control={control}
                        name={`particulars.${idx}.particular`}
                        render={({ field: { value, onChange } }) => (
                          <StyledInput
                            value={value}
                            onChangeText={onChange}
                            placeholder="e.g. Food"
                            hasError={!!errors.particulars?.[idx]?.particular}
                          />
                        )}
                      />
                      {errors.particulars?.[idx]?.particular && (
                        <Text style={styles.errorText}>
                          {errors.particulars[idx]?.particular?.message}
                        </Text>
                      )}
                    </View>

                    {/* Explanation */}
                    <View style={styles.fieldGroup}>
                      <FieldLabel label="Explanation" />
                      <Controller
                        control={control}
                        name={`particulars.${idx}.explanation`}
                        render={({ field: { value, onChange } }) => (
                          <StyledInput
                            value={value}
                            onChangeText={onChange}
                            placeholder="Optional explanation..."
                            multiline
                          />
                        )}
                      />
                    </View>

                    {/* Amount */}
                    <View style={styles.fieldGroup}>
                      <FieldLabel label="Estimated Amount" required />
                      <Controller
                        control={control}
                        name={`particulars.${idx}.estimated_amount`}
                        render={({ field: { value, onChange } }) => (
                          <StyledInput
                            value={value}
                            onChangeText={onChange}
                            placeholder="0.00"
                            keyboardType="decimal-pad"
                            hasError={
                              !!errors.particulars?.[idx]?.estimated_amount
                            }
                          />
                        )}
                      />
                      {errors.particulars?.[idx]?.estimated_amount && (
                        <Text style={styles.errorText}>
                          {errors.particulars[idx]?.estimated_amount?.message}
                        </Text>
                      )}
                    </View>
                  </View>
                ))}
              </View>

              {/* ── Total ──────────────────────────────────────────── */}
              <View style={styles.totalBox}>
                <Text style={styles.totalLabel}>Total Amount</Text>
                <Text style={styles.totalValue}>
                  ₱
                  {totalAmount.toLocaleString("en-PH", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </Text>
              </View>

              <View style={{ height: 32 }} />
            </ScrollView>

            {/* ── Footer ─────────────────────────────────────────── */}
            <View style={styles.footer}>
              <TouchableOpacity
                onPress={handleSaveDraft}
                disabled={isDraftBusy}
                style={[
                  styles.footerBtn,
                  styles.draftBtn,
                  isDraftBusy && styles.disabledBtn,
                ]}
              >
                {isDraftBusy ? (
                  <ActivityIndicator color="#1D4ED8" size="small" />
                ) : (
                  <Text style={styles.draftBtnText}>
                    {isEditingDraft ? "Update Draft" : "Save Draft"}
                  </Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleReview}
                style={[styles.footerBtn, styles.submitBtn]}
              >
                <Text style={styles.submitBtnText}>Review</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Confirmation Modal ─────────────────────────────────────── */}
      {showConfirm && selectedApproverOpt && (
        <ConfirmationModal
          visible={showConfirm}
          onConfirm={handleSubmitConfirmed}
          onCancel={() => setShowConfirm(false)}
          isLoading={isLoading || isDeletingDraft}
          isDraftSubmit={isEditingDraft}
          data={{
            dateOfActualUse: watch("date_of_actual_use"),
            specificPurpose: watch("specific_purpose"),
            approverLabel: selectedApproverOpt.label,
            approvers: selectedApproverOpt.approvers,
            particulars: watch("particulars"),
            totalAmount,
          }}
        />
      )}
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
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
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  headerSub: {
    fontSize: 11,
    color: "#94A3B8",
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  headerTitle: {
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
  scroll: { flex: 1 },
  scrollContent: { padding: 16, gap: 4 },
  fieldGroup: { gap: 6, marginBottom: 12 },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#475569",
    letterSpacing: 0.1,
  },
  input: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: "#0F172A",
  },
  inputMultiline: { minHeight: 80, textAlignVertical: "top" },
  inputError: { borderColor: "#EF4444" },
  errorText: {
    fontSize: 11,
    color: "#EF4444",
    fontWeight: "600",
    marginTop: 2,
  },
  dateButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 8,
  },
  dateButtonIcon: { fontSize: 16 },
  dateButtonText: { flex: 1, fontSize: 14, color: "#0F172A" },
  dateButtonPlaceholder: { color: "#CBD5E1" },
  dateButtonChevron: { fontSize: 10, color: "#94A3B8" },
  calendar: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    marginTop: 4,
    padding: 12,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  calendarHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  calNavBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  calNavText: {
    fontSize: 18,
    color: "#1E3A5F",
    fontWeight: "700",
    lineHeight: 22,
  },
  calMonthLabel: { fontSize: 14, fontWeight: "800", color: "#1E293B" },
  calDaysRow: { flexDirection: "row", marginBottom: 6 },
  calDayHeader: {
    flex: 1,
    textAlign: "center",
    fontSize: 11,
    fontWeight: "700",
    color: "#94A3B8",
  },
  calGrid: { flexDirection: "row", flexWrap: "wrap" },
  calCell: {
    width: `${100 / 7}%` as any,
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  calDayCell: { borderRadius: 8 },
  calDayCellSelected: { backgroundColor: "#1E3A5F" },
  calDayCellToday: { borderWidth: 1.5, borderColor: "#2563EB" },
  calDayText: { fontSize: 13, fontWeight: "600", color: "#1E293B" },
  calDayTextSelected: { color: "#FFFFFF", fontWeight: "800" },
  calDayTextToday: { color: "#2563EB", fontWeight: "800" },
  calTodayBtn: {
    marginTop: 10,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingVertical: 7,
    backgroundColor: "#EFF6FF",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  calTodayBtnText: { fontSize: 12, fontWeight: "700", color: "#2563EB" },
  dropdownList: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    marginTop: 4,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    maxHeight: 240,
    overflow: "hidden",
  },
  dropdownItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
    gap: 8,
  },
  dropdownItemSelected: { backgroundColor: "#EFF6FF" },
  dropdownItemLabel: { fontSize: 13, fontWeight: "700", color: "#1E293B" },
  dropdownItemLabelSelected: { color: "#1D4ED8" },
  dropdownItemSub: { fontSize: 11, color: "#94A3B8", marginTop: 2 },
  dropdownCheckmark: { fontSize: 16, color: "#2563EB", fontWeight: "800" },
  dropdownEmpty: {
    padding: 16,
    textAlign: "center",
    fontSize: 13,
    color: "#94A3B8",
  },
  approverChain: {
    backgroundColor: "#F8FAFC",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 10,
    gap: 6,
    marginTop: 4,
  },
  approverChainRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  approverLayerBadge: {
    backgroundColor: "#DBEAFE",
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  approverLayerText: { fontSize: 10, fontWeight: "800", color: "#1D4ED8" },
  approverChainName: {
    fontSize: 12,
    color: "#334155",
    fontWeight: "600",
    flex: 1,
  },
  particularsSection: { gap: 10 },
  particularsTitleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  particularsTitle: { fontSize: 14, fontWeight: "800", color: "#1E293B" },
  addRowBtn: {
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  addRowBtnText: { fontSize: 12, fontWeight: "700", color: "#2563EB" },
  particularCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 8,
    gap: 2,
  },
  particularHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  particularBadge: {
    backgroundColor: "#EFF6FF",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  particularBadgeText: { fontSize: 11, fontWeight: "800", color: "#2563EB" },
  removeRowBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  removeRowBtnText: { fontSize: 11, fontWeight: "700", color: "#DC2626" },
  totalBox: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#1E3A5F",
    borderRadius: 14,
    padding: 16,
    marginTop: 8,
  },
  totalLabel: { fontSize: 13, fontWeight: "700", color: "#93C5FD" },
  totalValue: { fontSize: 22, fontWeight: "900", color: "#FFFFFF" },
  footer: {
    flexDirection: "row",
    gap: 8,
    padding: 16,
    backgroundColor: "#FFFFFF",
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
  cancelBtn: {
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  cancelBtnText: { fontSize: 13, fontWeight: "700", color: "#64748B" },
  draftBtn: {
    backgroundColor: "#EFF6FF",
    borderWidth: 1.5,
    borderColor: "#BFDBFE",
  },
  draftBtnText: { fontSize: 13, fontWeight: "700", color: "#1D4ED8" },
  submitBtn: { backgroundColor: "#1E3A5F" },
  draftSubmitBtn: { backgroundColor: "#7C3AED" },
  submitBtnText: { fontSize: 13, fontWeight: "700", color: "#FFFFFF" },
  disabledBtn: { opacity: 0.6 },
  // ── Confirmation ──
  confirmOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  confirmSheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "85%",
    paddingBottom: Platform.OS === "ios" ? 34 : 16,
  },
  confirmHeader: {
    alignItems: "center",
    paddingTop: 24,
    paddingBottom: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  confirmIcon: { fontSize: 32, marginBottom: 8 },
  confirmTitle: { fontSize: 18, fontWeight: "800", color: "#0F172A" },
  confirmSubtitle: {
    fontSize: 12,
    color: "#94A3B8",
    marginTop: 4,
    textAlign: "center",
  },
  confirmScroll: { paddingHorizontal: 20 },
  confirmSection: {
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    padding: 14,
    marginTop: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    gap: 6,
  },
  confirmSectionTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: "#94A3B8",
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  confirmRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  confirmRowLabel: { fontSize: 12, fontWeight: "700", color: "#64748B" },
  confirmRowValue: { fontSize: 13, fontWeight: "600", color: "#1E293B" },
  confirmDivider: { height: 1, backgroundColor: "#E2E8F0", marginVertical: 4 },
  confirmApproverLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1E293B",
    marginBottom: 6,
  },
  confirmParticular: {
    backgroundColor: "#FFFFFF",
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 6,
    gap: 4,
  },
  confirmParticularHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  confirmParticularName: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    color: "#1E293B",
  },
  confirmParticularAmount: {
    fontSize: 13,
    fontWeight: "800",
    color: "#1D4ED8",
  },
  confirmParticularExplanation: {
    fontSize: 11,
    color: "#94A3B8",
    marginLeft: 4,
  },
  confirmTotalBox: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#1E3A5F",
    borderRadius: 14,
    padding: 16,
    marginTop: 12,
    marginBottom: 4,
  },
  confirmTotalLabel: { fontSize: 13, fontWeight: "700", color: "#93C5FD" },
  confirmTotalValue: { fontSize: 22, fontWeight: "900", color: "#FFFFFF" },
  draftWarningBox: {
    backgroundColor: "#FEF3C7",
    borderRadius: 10,
    padding: 12,
    marginTop: 8,
    borderWidth: 1,
    borderColor: "#FDE68A",
  },
  draftWarningText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#92400E",
    textAlign: "center",
  },
});
