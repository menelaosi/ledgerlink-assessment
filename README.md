# LedgerLink Assessment

LedgerLink is a self-contained, multi-tenant accounting CRM. It provides secure client messaging, tax document approvals, Better Auth email/password sessions, and an append-only audit trail.

## Requirements

- [Bun](https://bun.sh/) 1.3.13
- No external database or service accounts

## Start locally

```bash
bun install
bun run seed
bun run dev
```

The client runs at `http://localhost:5173` and the API at `http://localhost:3001`. The SQLite database is created at `backend/data/ledgerlink.db`.

## Seeded access

Every account uses the password `Welcome123!`.

| Firm | Role | Email |
| --- | --- | --- |
| Northstar Accounting Group | Staff | `amelia@northstar.test` |
| Northstar Accounting Group | Staff | `theo@northstar.test` |
| Harbor Ledger Partners | Staff | `nora@harbor.test` |
| Harbor Ledger Partners | Staff | `marcus@harbor.test` |
| Northstar Accounting Group | Client | `maya.chen@client-north.test` |
| Harbor Ledger Partners | Client | `owen.price@client-harbor.test` |

The seed includes five clients per firm, one thread and one document request per client, and 50 messages in total.

## Commands

```bash
bun run dev       # API and Vite client in watch mode
bun run seed      # reset and repopulate local data
bun run test      # basic API tests
bun run build     # production builds for both packages
```

## Structure

```text
backend/
  src/db/          Drizzle schema, connection, migration, seed
  src/routes/      Tenant-aware HTTP handlers
  src/services/    Audit, workflow, and notification services
frontend/
  src/components/  Portal screens and interaction flows
  src/lib/         Typed API client
```

Configuration defaults are suitable for local development. Copy values from `.env.example` when custom ports or secrets are needed.
