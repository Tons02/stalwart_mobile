export interface CashAdvanceData {
  id: number;
  specific_purpose: string;
  total_amount: number;
  disburse_amount: number | null;
  total_liquidation: number;
  ca_approvers_id: number;
  ca_approvers_histories_id: number;
  particulars: Particular[];
  set_of_approvers: Approver[];
  pcf_branch: PcfBranch;
  request_by: User;
  disburse_by: User | null;
  date_of_actual_use: string;
  disburse_date: string | null;
  liquidation_deadline: string | null;
  lapse_deadline: string | null;
  due_date_deadline: string | null;
  is_lapsed: boolean | null;
  is_overdue: boolean;
  status: string;
  remarks: string | null;
  created_at: string;
  deleted_at: string | null;
  activity_logs: ActivityLog[];
}

export interface Particular {
  id: number;
  cash_advance_id: number;
  particular: string;
  explanation: string | null;
  estimated_amount: number;
  approved_amount: number | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface Approver {
  id: number;
  user_id: number;
  full_name: string;
  layer: number;
  approved_at: string | null;
  rejected_at: string | null;
  remarks: string | null;
}

export interface PcfBranch {
  id: number;
  name: string;
  budget: number;
  is_running_balance: boolean;
  lapse: number | null;
  due_date: string | null;
  ca_max_allowed: number | null;
  is_cash_advance: boolean | null;
  is_reimbursement: boolean | null;
}

export interface User {
  id: number;
  prefix_id: string;
  id_no: string;
  first_name: string;
  middle_name: string;
  last_name: string;
  suffix: string | null;
  full_name: string;
}

export interface ActivityLog {
  id: number;
  log_name: string;
  description: string;
  causer: User;
  created_at: string;
}

export interface CancelCashAdvancePayload {
  id: number;
  remarks: string;
}

export interface CashAdvancePaginatedResponse {
  data: CashAdvanceData[];
  current_page: number;
  last_page: number;
  first_page_url: string | null;
  next_page_url: string | null;
  prev_page_url: string | null;
  last_page_url: string | null;
  per_page: number;
  total: number;
}

export interface CashAdvanceApiResponse {
  message: string;
  data: CashAdvancePaginatedResponse;
}

export interface CashAdvanceSingleApiResponse {
  message: string;
  data: CashAdvanceData;
}

export interface CreateCashAdvancePayload {
  date_of_actual_use: string;
  specific_purpose: string;
  ca_approvers_id: number;
  total_amount: number;
  particulars: {
    particular: string;
    explanation: string;
    estimated_amount: number;
  }[];
}

export type CashAdvanceStatus =
  | "for_approval"
  | "approved"
  | "disbursed"
  | "liquidated"
  | "rejected"
  | "cancelled"
  | "draft"
  | "all";

export const STATUS_CONFIG: Record<
  string,
  { label: string; color: string; bg: string; dot: string }
> = {
  for_approval: {
    label: "For Approval",
    color: "#D97706",
    bg: "#FEF3C7",
    dot: "#F59E0B",
  },
  approved: {
    label: "Approved",
    color: "#1D4ED8",
    bg: "#DBEAFE",
    dot: "#3B82F6",
  },
  disbursed: {
    label: "Disbursed",
    color: "#7C3AED",
    bg: "#EDE9FE",
    dot: "#8B5CF6",
  },
  liquidated: {
    label: "Liquidated",
    color: "#065F46",
    bg: "#D1FAE5",
    dot: "#10B981",
  },
  rejected: {
    label: "Rejected",
    color: "#DC2626",
    bg: "#FEE2E2",
    dot: "#EF4444",
  },
  cancelled: {
    label: "Cancelled",
    color: "#6B7280",
    bg: "#F3F4F6",
    dot: "#9CA3AF",
  },
  draft: { label: "Draft", color: "#64748B", bg: "#F1F5F9", dot: "#94A3B8" },
  pending: {
    label: "Pending",
    color: "#D97706",
    bg: "#FEF3C7",
    dot: "#F59E0B",
  },
};

export const getStatusConfig = (status: string) =>
  STATUS_CONFIG[status?.toLowerCase()] ?? {
    label: status,
    color: "#6B7280",
    bg: "#F3F4F6",
    dot: "#9CA3AF",
  };

export const formatCurrency = (amount: number | null | undefined) => {
  if (amount == null) return "—";
  return `₱${amount.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

export const formatDate = (dateStr: string | null | undefined) => {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export const formatDateTime = (dateStr: string | null | undefined) => {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};
