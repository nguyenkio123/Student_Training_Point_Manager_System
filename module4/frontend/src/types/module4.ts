export interface NotificationItem {
  id: string;
  type: string;
  data: Record<string, string | number | null>;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface ReportMeta {
  semesters: string[];
  faculties: string[];
  classNames: string[];
  events: Array<{ id: string; title: string; semester: string }>;
}

export interface BackupLogItem {
  id: string;
  action: 'backup' | 'restore';
  actorEmail: string;
  recordCount: number;
  checksum: string;
  createdAt: string;
}
