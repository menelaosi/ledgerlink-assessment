import { and, eq } from "drizzle-orm";
import { db, migrate, sqlite } from ".";
import { documentRequests, messages, tenants, threads, users } from "./schema";

process.env.ALLOW_SIGNUP = "true";
const { auth } = await import("../auth");

const firms = [
  {
    id: "firm-northstar",
    name: "Northstar Accounting Group",
    staff: [
      ["Amelia Grant", "amelia@northstar.test"],
      ["Theo Brooks", "theo@northstar.test"],
    ],
    clients: ["Maya Chen", "Jon Bell", "Elena Ortiz", "Sam Wilson", "Priya Shah"],
  },
  {
    id: "firm-harbor",
    name: "Harbor Ledger Partners",
    staff: [
      ["Nora Bennett", "nora@harbor.test"],
      ["Marcus Reed", "marcus@harbor.test"],
    ],
    clients: ["Owen Price", "Ada Romero", "Lucas Kim", "Ivy Foster", "Noah Clarke"],
  },
] as const;

const clientEmail = (name: string, firm: string) =>
  `${name.toLowerCase().replaceAll(" ", ".")}@${firm === "firm-northstar" ? "client-north.test" : "client-harbor.test"}`;

async function createAccount(name: string, email: string, tenantId: string, role: "staff" | "client") {
  await auth.api.signUpEmail({
    body: { name, email, password: "Welcome123!", tenantId, role },
  });
  const [user] = await db.select().from(users).where(and(eq(users.email, email), eq(users.tenantId, tenantId))).limit(1);
  if (!user) throw new Error(`Could not create ${email}`);
  return user;
}

async function seed() {
  migrate();
  sqlite.exec(`
    DELETE FROM audit_logs;
    DELETE FROM messages;
    DELETE FROM document_requests;
    DELETE FROM threads;
    DELETE FROM sessions;
    DELETE FROM accounts;
    DELETE FROM verifications;
    DELETE FROM users;
    DELETE FROM tenants;
  `);

  await db.insert(tenants).values(firms.map(({ id, name }) => ({ id, name })));
  const people = new Map<string, Awaited<ReturnType<typeof createAccount>>>();

  for (const firm of firms) {
    for (const [name, email] of firm.staff) {
      people.set(email, await createAccount(name, email, firm.id, "staff"));
    }
    for (const name of firm.clients) {
      const email = clientEmail(name, firm.id);
      people.set(email, await createAccount(name, email, firm.id, "client"));
    }
  }

  const threadRows: (typeof threads.$inferInsert)[] = [];
  for (const firm of firms) {
    for (const [index, name] of firm.clients.entries()) {
      const client = people.get(clientEmail(name, firm.id))!;
      threadRows.push({
        id: `thread-${firm.id}-${index + 1}`,
        tenantId: firm.id,
        clientId: client.id,
        title: index % 2 === 0 ? `${name} · 2025 tax return` : `${name} · Quarterly bookkeeping`,
        unreadCount: index % 3,
        createdAt: new Date(Date.now() - (20 - index) * 86_400_000),
        updatedAt: new Date(Date.now() - index * 3_600_000),
      });
    }
  }
  await db.insert(threads).values(threadRows);

  const sampleMessages = [
    "I uploaded the statements you requested.",
    "Thank you. We are reviewing those now.",
    "Is there anything else you need before Friday?",
    "Please include the year-end payroll report.",
    "That is now in the shared folder.",
    "Everything looks complete from our side.",
  ];
  const messageRows: (typeof messages.$inferInsert)[] = [];
  for (const [threadIndex, thread] of threadRows.entries()) {
    const firm = firms.find((candidate) => candidate.id === thread.tenantId)!;
    const staff = people.get(firm.staff[threadIndex % 2][1])!;
    for (let index = 0; index < 5; index++) {
      messageRows.push({
        id: `message-${threadIndex + 1}-${index + 1}`,
        tenantId: thread.tenantId,
        threadId: thread.id,
        senderId: index % 2 === 0 ? thread.clientId : staff.id,
        content: sampleMessages[(threadIndex + index) % sampleMessages.length],
        status: index < 4 ? "read" : "sent",
        createdAt: new Date(Date.now() - (50 - threadIndex * 5 - index) * 60_000),
      });
    }
  }
  await db.insert(messages).values(messageRows);

  const documentRows: (typeof documentRequests.$inferInsert)[] = threadRows.map((thread, index) => ({
    id: `document-${index + 1}`,
    tenantId: thread.tenantId,
    clientId: thread.clientId,
    title: index % 2 === 0 ? "2025 Individual Tax Return" : "Quarterly Filing Authorization",
    description: "Review the prepared document and confirm that the information is complete and accurate.",
    status: index === 2 || index === 7 ? "approved" : index === 4 ? "rejected" : "pending",
    dueAt: new Date(Date.now() + (index + 2) * 86_400_000),
    respondedAt: index === 2 || index === 4 || index === 7 ? new Date(Date.now() - 86_400_000) : null,
    createdAt: new Date(Date.now() - (12 - index) * 86_400_000),
    updatedAt: new Date(),
  }));
  await db.insert(documentRequests).values(documentRows);

  console.log("Seed complete: 2 firms, 14 users, 10 threads, 50 messages, 10 document requests");
  console.log("Password for every account: Welcome123!");
}

await seed();
