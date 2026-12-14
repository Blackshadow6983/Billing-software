export type NavSection =
  | "dashboard"
  | "billing"
  | "inventory"
  | "purchases"
  | "customers"
  | "suppliers"
  | "reports"
  | "settings";

export interface HealthStatus {
  status: string;
  app_name: string;
  version: string;
  environment: string;
  database: "connected" | "unavailable" | string;
  database_detail: string;
  timestamp: string;
}

export interface UserProfile {
  id: number;
  username: string;
  full_name: string;
  email: string | null;
  is_active: boolean;
  preferred_language: "en" | "mr" | string;
  role: string;
  permissions: string[];
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user: UserProfile;
}
