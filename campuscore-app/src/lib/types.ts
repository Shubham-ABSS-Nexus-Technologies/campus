export interface SchoolInfo {
  id: string;
  slug: string;
  name: string;
  logoUrl: string | null;
  board: string;
  city: string | null;
  primaryColor: string;
  portalUrl?: string;
}

export interface RoleInfo {
  code: string;
  displayName: string;
  branchId: string | null;
}

export interface MobileUser {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: string;
}

export interface KpiCard {
  label: string;
  value: string;
  sublabel: string;
}

export interface NoticeItem {
  id: string;
  title: string;
  content: string;
  isPinned: boolean;
  publishedAt: string;
}

export interface QuickModule {
  label: string;
  webPath: string;
  nativeScreen: string;
  icon: string;
  group?: string;
}

export interface MobileDashboardData {
  school: SchoolInfo | null;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    activeRole: string;
  };
  digitalIdCard: Record<string, unknown>;
  kpis: KpiCard[];
  notices: NoticeItem[];
  quickModules: QuickModule[];
}
