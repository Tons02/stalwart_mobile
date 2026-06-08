export interface ApproverSetItem {
  id: number;
  user_id: number;
  full_name: string;
  layer: number;
  approved_at: string | null;
  rejected_at: string | null;
  remarks: string | null;
}

export interface ApproverCashAdvanceItem {
  id: number;
  specific_purpose: string;
  total_amount: number;
  disburse_amount: number | null;
  total_liquidation: number;
  ca_approvers_id: number;
  ca_approvers_histories_id: number; // ← used for approve/reject
  particulars: {
    id: number;
    particular: string;
    explanation: string;
    estimated_amount: number;
    approved_amount: number | null;
  }[];
  set_of_approvers: ApproverSetItem[];
  pcf_branch: {
    id: number;
    name: string;
    budget: number;
  } | null;
  request_by: {
    id: number;
    full_name: string;
    prefix_id: string;
    id_no: string;
    first_name: string;
    last_name: string;
  } | null;
  disburse_by: null | { full_name: string };
  date_of_actual_use: string | null;
  status: string;
  remarks: string | null;
  created_at: string;
  deleted_at: string | null;
  activity_logs: {
    id: number;
    log_name: string;
    description: string;
    causer: { full_name: string };
    created_at: string;
  }[];
}

export interface ApproverListResponse {
  message: string;
  data: {
    current_page: number;
    data: ApproverCashAdvanceItem[];
    total: number;
    last_page: number;
    next_page_url: string | null;
    per_page: number;
  };
}
