export interface User {
  id: number;
  prefix_id: string;
  id_no: string;
  first_name: string;
  middle_name: string;
  last_name: string;
  suffix: string | null;
  mobile_number: string;
  gender: string;
  username: string;
  role_id: number;
  pcf_branch_id: number;
  should_change_password: boolean;

  role: {
    id: number;
    name: string;
    access_permission: string[];
  };

  pcf_branch: {
    id: number;
    name: string;
    budget: number;
    is_running_balance: boolean;
  };

  one_charging: {
    id: number;
    sync_id: string;
    code: string;
    name: string;
  };
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  message: string;
  token: string;
  data: User;
}
