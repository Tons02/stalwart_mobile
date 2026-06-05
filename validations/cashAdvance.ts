import * as yup from "yup";

// ─── Particular row schema ────────────────────────────────────────────────────
const particularSchema = yup.object({
  id: yup.string().required(),
  particular: yup.string().trim().required("Particular name is required"),
  explanation: yup.string().trim().optional().default(""),
  estimated_amount: yup
    .string()
    .required("Amount is required")
    .test("is-positive-number", "Amount must be greater than 0", (val) => {
      const n = parseFloat(val ?? "");
      return !isNaN(n) && n > 0;
    }),
});

// ─── Full submit schema (all fields required) ─────────────────────────────────
export const cashAdvanceSchema = yup.object({
  date_of_actual_use: yup
    .string()
    .trim()
    .required("Date of actual use is required"),
  specific_purpose: yup
    .string()
    .trim()
    .min(5, "Purpose must be at least 5 characters")
    .required("Specific purpose is required"),
  ca_approvers_id: yup
    .number()
    .typeError("Please select an approver set")
    .required("Please select an approver set")
    .positive("Please select an approver set"),
  particulars: yup
    .array()
    .of(particularSchema)
    .min(1, "At least one particular is required")
    .required(),
});

// ─── Draft schema (only purpose required, amounts loosely validated) ──────────
export const cashAdvanceDraftSchema = yup.object({
  date_of_actual_use: yup.string().trim().optional().default(""),
  specific_purpose: yup
    .string()
    .trim()
    .min(3, "Purpose must be at least 3 characters")
    .required("Purpose is required to save a draft"),
  ca_approvers_id: yup.number().nullable().optional(),
  particulars: yup
    .array()
    .of(
      yup.object({
        id: yup.string().required(),
        particular: yup.string().trim().optional().default(""),
        explanation: yup.string().trim().optional().default(""),
        estimated_amount: yup
          .string()
          .optional()
          .default("")
          .test("valid-if-present", "Invalid amount", (val) => {
            if (!val || val.trim() === "") return true; // blank is fine for draft
            const n = parseFloat(val);
            return !isNaN(n) && n >= 0;
          }),
      }),
    )
    .optional()
    .default([]),
});

export type CashAdvanceFormData = yup.InferType<typeof cashAdvanceSchema>;
export type CashAdvanceDraftFormData = yup.InferType<
  typeof cashAdvanceDraftSchema
>;

// ─── Shared form value type (union of both — widest shape) ───────────────────
export interface CashAdvanceFormValues {
  date_of_actual_use: string;
  specific_purpose: string;
  ca_approvers_id: number | null;
  particulars: {
    id: string;
    particular: string;
    explanation: string;
    estimated_amount: string;
  }[];
}
