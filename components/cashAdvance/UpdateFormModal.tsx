/**
 * components/cashAdvance/UpdateFormModal.tsx
 *
 * Handles two actions on an existing Cash Advance:
 *   1. Update  – edits date, purpose, approver, and particulars
 *      • Existing particulars carry their `id` so the API can diff them
 *      • New rows added inside the modal have no `id` (server assigns one)
 *   2. Cancel  – opens an inline panel for a remarks-required cancellation
 *
 * Only shown when status === "for_approval" (guard that in the parent).
 */

import {
  useCancelCashAdvanceMutation,
  useGetCashAdvanceApproverQuery,
  useUpdateCashAdvanceMutation,
} from "@/redux/slices/cashAdvance";
import { CashAdvanceData, Particular } from "@/types/cashadvance";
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
import * as Yup from "yup";

// ─── Types ────────────────────────────────────────────────────────────────────

interface ApproverOption {
  id: number;
  label: string;
  approvers: { full_name: string; layer: number; price_range?: number }[];
}

/** A particular row inside the form – `serverId` is undefined for new rows. */
interface ParticularRow {
  /** react-hook-form field id (always present) */
  _fieldId: string;
  /** id from the server – undefined for brand-new rows */
  serverId?: number;
  particular: string;
  explanation: string;
  estimated_amount: string;
}

interface UpdateFormValues {
  date_of_actual_use: string;
  specific_purpose: string;
  ca_approvers_id: number | null;
  particulars: ParticularRow[];
}

interface UpdateFormModalProps {
  visible: boolean;
  onClose: () => void;
  onUpdated?: () => void;
  item: CashAdvanceData;
}

// ─── Validation ───────────────────────────────────────────────────────────────

const updateSchema = Yup.object({
  date_of_actual_use: Yup.string().required("Date of actual use is required"),
  specific_purpose: Yup.string()
    .trim()
    .min(3, "Purpose must be at least 3 characters")
    .required("Specific purpose is required"),
  ca_approvers_id: Yup.number()
    .nullable()
    .required("Approver set is required")
    .typeError("Approver set is required"),
  particulars: Yup.array()
    .of(
      Yup.object({
        particular: Yup.string().trim().required("Particular name is required"),
        explanation: Yup.string().optional().default(""),
        estimated_amount: Yup.string()
          .required("Amount is required")
          .test("is-positive", "Amount must be greater than 0", (v) => {
            const n = parseFloat(v ?? "");
            return !isNaN(n) && n > 0;
          }),
      }),
    )
    .min(1, "At least one particular is required"),
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

const makeNewRow = (): ParticularRow => ({
  _fieldId: Date.now().toString() + Math.random().toString(36).slice(2),
  serverId: undefined,
  particular: "",
  explanation: "",
  estimated_amount: "",
});

const mapServerParticular = (p: Particular): ParticularRow => ({
  _fieldId: `server-${p.id}`,
  serverId: p.id,
  particular: p.particular,
  explanation: p.explanation ?? "",
  estimated_amount: String(p.estimated_amount),
});

// ─── Calendar helpers ─────────────────────────────────────────────────────────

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
function buildCalendarCells(year: number, month: number): (number | null)[] {
  const first = getFirstDayOfMonth(year, month);
  const total = getDaysInMonth(year, month);
  const cells: (number | null)[] = Array(first).fill(null);
  for (let d = 1; d <= total; d++) cells.push(d);
  return cells;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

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

function StyledInput({
  value,
  onChangeText,
  placeholder,
  keyboardType,
  multiline,
  hasError,
  editable = true,
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: any;
  multiline?: boolean;
  hasError?: boolean;
  editable?: boolean;
}) {
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor="#CBD5E1"
      keyboardType={keyboardType ?? "default"}
      multiline={multiline}
      editable={editable}
      style={[
        styles.input,
        multiline && styles.inputMultiline,
        hasError && styles.inputError,
        !editable && styles.inputDisabled,
      ]}
    />
  );
}

// ─── Date Picker (fixed: prevMonth / nextMonth / cells fully self-contained) ──

function DatePickerField({
  value,
  onChange,
  hasError,
}: {
  value: string;
  onChange: (v: string) => void;
  hasError?: boolean;
}) {
  const today = new Date();
  const todayMidnight = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );

  const parsed = value ? new Date(value + "T00:00:00") : null;

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(
    parsed?.getFullYear() ?? today.getFullYear(),
  );
  const [viewMonth, setViewMonth] = useState(
    parsed?.getMonth() ?? today.getMonth(),
  );

  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const firstDay = getFirstDayOfMonth(viewYear, viewMonth);
  const cells = buildCalendarCells(viewYear, viewMonth);

  const selectedDay =
    parsed?.getFullYear() === viewYear && parsed?.getMonth() === viewMonth
      ? parsed.getDate()
      : null;

  const isPastDay = (day: number) => {
    const cellDate = new Date(viewYear, viewMonth, day);
    return cellDate < todayMidnight;
  };

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const selectDate = (day: number) => {
    if (isPastDay(day)) return;
    const mm = String(viewMonth + 1).padStart(2, "0");
    const dd = String(day).padStart(2, "0");
    onChange(`${viewYear}-${mm}-${dd}`);
    setOpen(false);
  };

  const selectToday = () => {
    const mm = String(today.getMonth() + 1).padStart(2, "0");
    const dd = String(today.getDate()).padStart(2, "0");
    onChange(`${today.getFullYear()}-${mm}-${dd}`);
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
          {/* Month navigation */}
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

          {/* Day-of-week headers */}
          <View style={styles.calDaysRow}>
            {DAYS_OF_WEEK.map((d) => (
              <Text key={d} style={styles.calDayHeader}>
                {d}
              </Text>
            ))}
          </View>

          {/* Calendar grid */}
          <View style={styles.calGrid}>
            {cells.map((day, idx) => {
              if (!day)
                return <View key={`empty-${idx}`} style={styles.calCell} />;

              const past = isPastDay(day);
              const isSelected = day === selectedDay;
              const isToday =
                day === today.getDate() &&
                viewMonth === today.getMonth() &&
                viewYear === today.getFullYear();

              return (
                <TouchableOpacity
                  key={`day-${day}`}
                  style={[
                    styles.calCell,
                    styles.calDayCell,
                    isSelected && styles.calDayCellSelected,
                    isToday && !isSelected && styles.calDayCellToday,
                    past && styles.calDayCellDisabled,
                  ]}
                  onPress={() => !past && selectDate(day)}
                  activeOpacity={past ? 1 : 0.7}
                  disabled={past}
                >
                  <Text
                    style={[
                      styles.calDayText,
                      isSelected && styles.calDayTextSelected,
                      isToday && !isSelected && styles.calDayTextToday,
                      past && styles.calDayTextDisabled,
                    ]}
                  >
                    {day}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity onPress={selectToday} style={styles.calTodayBtn}>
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
          {options.length === 0 ? (
            <Text style={styles.dropdownEmpty}>No approver sets available</Text>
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
        </View>
      )}
    </View>
  );
}

// ─── Cancel Panel ─────────────────────────────────────────────────────────────

function CancelPanel({
  onConfirm,
  onBack,
  isLoading,
}: {
  onConfirm: (remarks: string) => void;
  onBack: () => void;
  isLoading: boolean;
}) {
  const [remarks, setRemarks] = useState("");
  const hasRemarks = remarks.trim().length > 0;

  return (
    <View style={styles.cancelPanel}>
      <View style={styles.cancelPanelHeader}>
        <Text style={styles.cancelPanelIcon}>⚠️</Text>
        <Text style={styles.cancelPanelTitle}>Cancel Request</Text>
        <Text style={styles.cancelPanelSub}>
          This will permanently cancel the cash advance request. Please provide
          a reason.
        </Text>
      </View>

      <View style={styles.cancelRemarksGroup}>
        <FieldLabel label="Reason for Cancellation" required />
        <TextInput
          value={remarks}
          onChangeText={setRemarks}
          placeholder="Describe why this request is being cancelled..."
          placeholderTextColor="#CBD5E1"
          multiline
          style={styles.cancelRemarksInput}
        />
        {!hasRemarks && (
          <Text style={styles.errorText}>Reason is required to cancel.</Text>
        )}
      </View>

      <View style={styles.cancelPanelActions}>
        <TouchableOpacity
          onPress={onBack}
          style={[styles.footerBtn, styles.cancelPanelBackBtn]}
        >
          <Text style={styles.cancelPanelBackText}>← Go Back</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => hasRemarks && onConfirm(remarks)}
          disabled={!hasRemarks || isLoading}
          style={[
            styles.footerBtn,
            styles.cancelConfirmBtn,
            (!hasRemarks || isLoading) && styles.disabledBtn,
          ]}
        >
          {isLoading ? (
            <ActivityIndicator color="#FFF" size="small" />
          ) : (
            <Text style={styles.cancelConfirmText}>Confirm Cancel</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Review Modal ─────────────────────────────────────────────────────────────

function ReviewModal({
  visible,
  onConfirm,
  onCancel,
  isLoading,
  data,
}: {
  visible: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  isLoading: boolean;
  data: {
    dateOfActualUse: string;
    specificPurpose: string;
    approverLabel: string;
    approvers: { full_name: string; layer: number }[];
    particulars: ParticularRow[];
    totalAmount: number;
  };
}) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.confirmOverlay}>
        <View style={styles.confirmSheet}>
          <View style={styles.confirmHeader}>
            <Text style={styles.confirmIcon}>✏️</Text>
            <Text style={styles.confirmTitle}>Review Changes</Text>
            <Text style={styles.confirmSubtitle}>
              Please confirm the updated details before saving.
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
                    {p.serverId === undefined && (
                      <View style={styles.newBadge}>
                        <Text style={styles.newBadgeText}>NEW</Text>
                      </View>
                    )}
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
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity
              onPress={onCancel}
              style={[styles.footerBtn, styles.goBackBtn]}
              disabled={isLoading}
            >
              <Text style={styles.goBackBtnText}>Go Back</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onConfirm}
              disabled={isLoading}
              style={[
                styles.footerBtn,
                styles.saveBtn,
                isLoading && styles.disabledBtn,
              ]}
            >
              {isLoading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.saveBtnText}>Save Changes</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─── Main Modal ───────────────────────────────────────────────────────────────

export function UpdateFormModal({
  visible,
  onClose,
  onUpdated,
  item,
}: UpdateFormModalProps) {
  const [updateCA, { isLoading: isUpdating }] = useUpdateCashAdvanceMutation();
  const [cancelCA, { isLoading: isCancelling }] =
    useCancelCashAdvanceMutation();
  const { data: approverData, isLoading: approversLoading } =
    useGetCashAdvanceApproverQuery();

  const [showCancelPanel, setShowCancelPanel] = useState(false);
  const [showReview, setShowReview] = useState(false);

  const approverOptions: ApproverOption[] = (approverData?.data ?? []).map(
    (a: any) => ({
      id: a.id,
      label: `${a.id} – ${a.one_charging?.sub_unit_name ?? a.one_charging?.unit_name ?? "Unknown"}`,
      approvers: a.set_of_approvers ?? [],
    }),
  );

  // ─── Form setup ─────────────────────────────────────────────────
  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<UpdateFormValues>({
    resolver: yupResolver(updateSchema) as any,
    defaultValues: buildDefaultValues(item),
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "particulars",
    // react-hook-form needs a unique `id` field – we use `_fieldId`
    keyName: "_fieldId" as any,
  });

  // Reset whenever the item changes or modal reopens
  useEffect(() => {
    if (visible) {
      reset(buildDefaultValues(item));
      setShowCancelPanel(false);
      setShowReview(false);
    }
  }, [visible, item.id]);

  // ─── Derived values ──────────────────────────────────────────────
  const watchedParticulars = watch("particulars");
  const watchedApproverId = watch("ca_approvers_id");

  const totalAmount = (watchedParticulars ?? []).reduce((sum, row) => {
    const n = parseFloat(row.estimated_amount ?? "");
    return sum + (isNaN(n) ? 0 : n);
  }, 0);

  const selectedApproverOpt = approverOptions.find(
    (o) => o.id === watchedApproverId,
  );

  // ─── Build update payload ────────────────────────────────────────
  const buildPayload = (values: UpdateFormValues) => ({
    date_of_actual_use: values.date_of_actual_use,
    specific_purpose: values.specific_purpose,
    ca_approvers_id: values.ca_approvers_id!,
    total_amount: totalAmount,
    particulars: values.particulars.map((r) => {
      const base = {
        particular: r.particular,
        explanation: r.explanation,
        estimated_amount: parseFloat(r.estimated_amount) || 0,
      };
      // Only include `id` for existing server rows
      return r.serverId !== undefined ? { id: r.serverId, ...base } : base;
    }),
  });

  // ─── Step 1: validate → show review ─────────────────────────────
  const handleReview = handleSubmit(() => {
    setShowReview(true);
  });

  // ─── Step 2: confirmed → update ─────────────────────────────────
  const handleUpdateConfirmed = async () => {
    const values = watch();
    const payload = buildPayload(values);
    console.log("UPDATE PAYLOAD", JSON.stringify(payload, null, 2));

    try {
      await updateCA({ id: item.id, formData: payload }).unwrap();
      setShowReview(false);
      Toast.show({
        position: "bottom",
        type: "success",
        text1: "Request Updated",
        text2: `CA-${item.id} has been updated successfully.`,
      });
      onUpdated?.();
      onClose();
    } catch (err: any) {
      setShowReview(false);
      Toast.show({
        position: "bottom",
        type: "error",
        text1: "Update Failed",
        text2: err?.data?.message ?? "Failed to update request.",
      });
      console.log(JSON.stringify(err));
    }
  };

  // ─── Cancel confirmed ────────────────────────────────────────────
  const handleCancelConfirmed = async (remarks: string) => {
    try {
      await cancelCA({ id: item.id, remarks }).unwrap();
      Toast.show({
        position: "bottom",
        type: "success",
        text1: "Request Cancelled",
        text2: `CA-${item.id} has been cancelled.`,
      });
      onUpdated?.();
      onClose();
    } catch (err: any) {
      Toast.show({
        position: "bottom",
        type: "error",
        text1: "Cancel Failed",
        text2: err?.data?.message ?? "Failed to cancel request.",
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

            {/* ── Header ──────────────────────────────────────────── */}
            <View style={styles.header}>
              <View>
                <Text style={styles.headerSub}>Edit Request</Text>
                <Text style={styles.headerTitle}>CA-{item.id}</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* ── Status notice ────────────────────────────────────── */}
            <View style={styles.statusNotice}>
              <Text style={styles.statusNoticeText}>
                ⏳ This request is{" "}
                <Text style={{ fontWeight: "800", color: "#D97706" }}>
                  For Approval
                </Text>{" "}
                — you can still edit or cancel it.
              </Text>
            </View>

            {showCancelPanel ? (
              /* ── Cancel sub-view ────────────────────────────────── */
              <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
              >
                <CancelPanel
                  onConfirm={handleCancelConfirmed}
                  onBack={() => setShowCancelPanel(false)}
                  isLoading={isCancelling}
                />
              </ScrollView>
            ) : (
              /* ── Edit form ──────────────────────────────────────── */
              <>
                <ScrollView
                  style={styles.scroll}
                  contentContainerStyle={styles.scrollContent}
                  keyboardShouldPersistTaps="handled"
                >
                  {/* Date */}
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

                  {/* Purpose */}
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

                  {/* Approver */}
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
                        {(errors.ca_approvers_id as any).message}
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

                  {/* Particulars */}
                  <View style={styles.particularsSection}>
                    <View style={styles.particularsTitleRow}>
                      <Text style={styles.particularsTitle}>Particulars</Text>
                      <TouchableOpacity
                        onPress={() => append(makeNewRow())}
                        style={styles.addRowBtn}
                      >
                        <Text style={styles.addRowBtnText}>+ Add Row</Text>
                      </TouchableOpacity>
                    </View>

                    {fields.map((field, idx) => {
                      const row = field as unknown as ParticularRow;
                      const isExisting = row.serverId !== undefined;

                      return (
                        <View key={field.id} style={styles.particularCard}>
                          <View style={styles.particularHeader}>
                            <View
                              style={{
                                flexDirection: "row",
                                gap: 6,
                                alignItems: "center",
                              }}
                            >
                              <View style={styles.particularBadge}>
                                <Text style={styles.particularBadgeText}>
                                  #{idx + 1}
                                </Text>
                              </View>
                              {/* NEW badge for rows without a server id */}
                              {!isExisting && (
                                <View style={styles.newBadge}>
                                  <Text style={styles.newBadgeText}>NEW</Text>
                                </View>
                              )}
                            </View>
                            {/* Can only remove newly-added rows (or allow removal of all — up to your business rules) */}
                            {fields.length > 1 && (
                              <TouchableOpacity
                                onPress={() => remove(idx)}
                                style={styles.removeRowBtn}
                              >
                                <Text style={styles.removeRowBtnText}>
                                  Remove
                                </Text>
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
                                  hasError={
                                    !!errors.particulars?.[idx]?.particular
                                  }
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
                                    !!errors.particulars?.[idx]
                                      ?.estimated_amount
                                  }
                                />
                              )}
                            />
                            {errors.particulars?.[idx]?.estimated_amount && (
                              <Text style={styles.errorText}>
                                {
                                  errors.particulars[idx]?.estimated_amount
                                    ?.message
                                }
                              </Text>
                            )}
                          </View>
                        </View>
                      );
                    })}
                  </View>

                  {/* Total */}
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

                {/* ── Footer ──────────────────────────────────────── */}
                <View style={styles.footer}>
                  <TouchableOpacity
                    onPress={() => setShowCancelPanel(true)}
                    style={[styles.footerBtn, styles.cancelRequestBtn]}
                  >
                    <Text style={styles.cancelRequestBtnText}>
                      🚫 Cancel Request
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={handleReview}
                    style={[styles.footerBtn, styles.saveBtn]}
                  >
                    <Text style={styles.saveBtnText}>Review Changes</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Review confirmation sheet */}
      {showReview && selectedApproverOpt && (
        <ReviewModal
          visible={showReview}
          onConfirm={handleUpdateConfirmed}
          onCancel={() => setShowReview(false)}
          isLoading={isUpdating}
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

// ─── Build default values from server item ────────────────────────────────────

function buildDefaultValues(item: CashAdvanceData): UpdateFormValues {
  return {
    date_of_actual_use: item.date_of_actual_use ?? "",
    specific_purpose: item.specific_purpose ?? "",
    ca_approvers_id: item.ca_approvers_id ?? null,
    particulars:
      item.particulars?.length > 0
        ? item.particulars.map(mapServerParticular)
        : [makeNewRow()],
  };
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

  statusNotice: {
    backgroundColor: "#FEF3C7",
    borderBottomWidth: 1,
    borderBottomColor: "#FDE68A",
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  statusNoticeText: { fontSize: 12, color: "#92400E", fontWeight: "500" },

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
  inputDisabled: { backgroundColor: "#F8FAFC", color: "#94A3B8" },
  errorText: {
    fontSize: 11,
    color: "#EF4444",
    fontWeight: "600",
    marginTop: 2,
  },

  // Date picker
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
  calDayCellDisabled: { opacity: 0.3 },
  calDayText: { fontSize: 13, fontWeight: "600", color: "#1E293B" },
  calDayTextSelected: { color: "#FFFFFF", fontWeight: "800" },
  calDayTextToday: { color: "#2563EB", fontWeight: "800" },
  calDayTextDisabled: { color: "#CBD5E1" },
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

  // Dropdown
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

  // Approver chain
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

  // Particulars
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
  newBadge: {
    backgroundColor: "#D1FAE5",
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  newBadgeText: {
    fontSize: 9,
    fontWeight: "800",
    color: "#065F46",
    letterSpacing: 0.3,
  },
  removeRowBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  removeRowBtnText: { fontSize: 11, fontWeight: "700", color: "#DC2626" },

  // Total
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

  // Footer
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
  cancelRequestBtn: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1.5,
    borderColor: "#FECACA",
  },
  cancelRequestBtnText: { fontSize: 13, fontWeight: "700", color: "#DC2626" },
  saveBtn: { backgroundColor: "#1E3A5F" },
  saveBtnText: { fontSize: 13, fontWeight: "700", color: "#FFFFFF" },
  goBackBtn: {
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  goBackBtnText: { fontSize: 13, fontWeight: "700", color: "#64748B" },
  disabledBtn: { opacity: 0.6 },

  // Cancel panel
  cancelPanel: { gap: 16 },
  cancelPanelHeader: {
    backgroundColor: "#FEF2F2",
    borderRadius: 14,
    padding: 20,
    alignItems: "center",
    gap: 6,
  },
  cancelPanelIcon: { fontSize: 36, marginBottom: 4 },
  cancelPanelTitle: { fontSize: 18, fontWeight: "800", color: "#7F1D1D" },
  cancelPanelSub: {
    fontSize: 13,
    color: "#991B1B",
    textAlign: "center",
    lineHeight: 19,
  },
  cancelRemarksGroup: { gap: 6 },
  cancelRemarksInput: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: "#0F172A",
    minHeight: 100,
    textAlignVertical: "top",
  },
  cancelPanelActions: { flexDirection: "row", gap: 8, marginTop: 4 },
  cancelPanelBackBtn: {
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  cancelPanelBackText: { fontSize: 13, fontWeight: "700", color: "#64748B" },
  cancelConfirmBtn: { backgroundColor: "#DC2626" },
  cancelConfirmText: { fontSize: 13, fontWeight: "700", color: "#FFFFFF" },

  // Review modal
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
});
