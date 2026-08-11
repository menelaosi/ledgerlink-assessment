export type User = {
  id: string;
  tenantId: string;
  role: "staff" | "client";
  name: string;
  email: string;
};

export type Thread = {
  id: string;
  title: string;
  clientId: string;
  clientName: string;
  unreadCount: number;
  updatedAt: string;
};

export type Message = {
  id: string;
  content: string;
  status: "sent" | "read";
  createdAt: string;
  senderId: string;
  senderName: string;
  optimistic?: boolean;
};

export type DocumentRequest = {
  id: string;
  title: string;
  description: string;
  status: "pending" | "approved" | "rejected";
  dueAt: string | null;
  respondedAt: string | null;
  createdAt: string;
  clientId: string;
  clientName: string;
};

export type AuditLog = {
  id: string;
  eventType: string;
  payload: Record<string, unknown>;
  userId: string;
  timestamp: string;
};

export type DashboardStats = {
  threads: number;
  messages: number;
  pendingDocuments: number;
  clients: number;
};
