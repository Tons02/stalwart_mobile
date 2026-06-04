// types/systemnotification.ts

export interface SystemNotification {
  id: number;
  user_id: number;
  message: string;
  module: string;
  params: {
    id: number;
    status: string;
    remarks: string | null;
    is_running_balance?: boolean;
    total_amount?: number;
    [key: string]: any;
  };
  is_read: boolean;
  type: string;
  read_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface NotificationPaginatedResponse {
  current_page: number;
  data: SystemNotification[];
  last_page: number;
  next_page_url: string | null;
  prev_page_url: string | null;
  per_page: number;
  total: number;
  total_unread: number;
}

export interface NotificationApiResponse {
  message: string;
  data: NotificationPaginatedResponse;
}
