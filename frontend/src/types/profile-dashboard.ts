export interface ProfileBusinessItem {
  id: number;
  name: string;
  role?: string;
  is_owner?: boolean;
  business_type?: string;
  business_field?: string;
}

export interface ProfileAnnouncementItem {
  id: number;
  title: string;
  body?: string;
  summary?: string;
  is_read?: boolean;
  created_at?: string;
  type?: string;
  link?: string;
}

export interface ProfileSupportTicketItem {
  id: number;
  subject: string;
  status?: string;
  updated_at?: string;
  last_message_at?: string;
}

export interface DashboardLayoutItem {
  key: string;
  order: number;
  colSpan: number;
  rowSpan: number;
  hidden: boolean;
}

export interface DashboardLayoutProfile {
  breakpoint: string;
  columns: number;
  items: DashboardLayoutItem[];
  version: number;
  updatedAt: string;
}

export interface ProfileDashboardData {
  profile_recent_businesses?: { items: ProfileBusinessItem[] };
  profile_announcements?: { items: ProfileAnnouncementItem[] };
  profile_support_tickets?: { items: ProfileSupportTicketItem[] };
  [key: string]: unknown;
}
