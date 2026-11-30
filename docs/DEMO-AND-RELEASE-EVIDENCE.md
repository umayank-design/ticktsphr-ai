# Ticktsphr demo and release evidence

Target presentation: 2 December 2026

This guide is a presentation aid, not a certification of production readiness. Only show workflows that have been exercised successfully in the environment being presented.

## Suggested 8–10 minute demo

1. **Context (1 min)** — Ticktsphr AI: *Predict. Route. Resolve.* Explain that it helps support teams classify, route, and learn from incidents.
2. **Login and tenant context (1 min)** — Sign in with a prepared demo account. Show the active organization clearly; do not use a real customer's data.
3. **Raise an incident (2 min)** — Create a realistic, non-sensitive ticket. Show required fields and the ticket reference.
4. **Intelligence and routing (2 min)** — Show the classification and suggested/assigned support group. Distinguish rule-based or configured behavior from any live generative AI feature.
5. **Collaboration and resolution (2 min)** — Add a comment, assign the ticket, resolve it, and show its timeline/status.
6. **Visibility and export (1 min)** — Show a relevant dashboard metric and export a small sanitized CSV, if this path has been verified.
7. **Close (1 min)** — Summarize operational value and state the pilot scope and known limitations plainly.

## Presenter safety checks

- Use a dedicated demo tenant and synthetic records.
- Keep secrets, customer identifiers, and personal data off screen.
- Confirm the demo account works before presenting; have a sanitized screenshot/video fallback.
- Do not claim autonomous AI, integrations, SLA accuracy, or tenant isolation unless tested and evidenced.
- If a step fails, skip it cleanly and disclose it as a pilot limitation rather than improvising a success.

## Release evidence to capture

Record each item with date, tester, environment, deployed commit SHA, result, and a link or sanitized screenshot.

| Gate | Evidence / result |
|---|---|
| Staging deployment | URL, deployed SHA, deployment status |
| Supabase configuration | Staging project confirmed; secrets not recorded |
| Schema and RLS | Migration/schema review plus authenticated policy tests |
| Login and session | Sign-in, sign-out, reset, expired session |
| Ticket lifecycle | Create → classify → assign → comment → resolve |
| Tenant isolation | Org A attempts access to Org B ticket/API/export; denied |
| Export | Correct tenant rows only; spreadsheet formulas neutralized |
| CI | Run URL, build result, lint result |
| Known issues | Severity, owner, workaround, release decision |
| Rollback | Prior deployment and rollback owner confirmed |

## Release decision

- **Demo-ready:** The exact demo path has been rehearsed successfully on the target environment.
- **Pilot-ready:** Core workflow, tenant isolation, and export have passed in staging with evidence.
- **Production-ready:** Operational monitoring, backup/restore, access controls, incident response, and rollback are also verified and approved.

A successful compile/build alone is not a staging or production sign-off.
