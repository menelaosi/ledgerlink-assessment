# Engineering Assessment

You have inherited LedgerLink, a multi-tenant client portal for accounting firms. The application is being considered for production use.

You have 90 minutes to assess the codebase and make the highest-value improvements you believe are necessary. You are responsible for deciding:

- What to investigate
- Which findings represent real problems
- How to prioritize them
- What should be changed
- What evidence is sufficient to support your conclusions

You may use AI agents and any available development tools. You remain responsible for the correctness, security, and quality of the final result.

The application must remain runnable with:

```bash
bun install
bun run seed
bun run dev
```

## Deliverables

1. Your code changes.
2. Focused tests or reproduction scripts supporting your findings and fixes.
3. A short `ASSESSMENT_NOTES.md` containing your findings ordered by severity, changes and reasoning, investigated areas you chose not to change, verification performed, known limitations, and how you validated AI-assisted work.
4. A final working repository that passes `bun run test` and `bun run build`.
