# Ticktsphr staging validation checklist

Use this checklist before inviting a customer or running a live demo. This is a manual release gate; a green CI build alone does not establish production readiness.

## 1. Staging environment

- [ ] Create a dedicated staging deployment (not the production project).
- [ ] Configure staging-only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- [ ] Configure the server-side Supabase service-role secret only where server operations require it; never expose it with a `NEXT_PUBLIC_` prefix.
- [ ] Confirm auth redirect URLs, email settings, and allowed origins point to staging.
- [ ] Record deployment URL, commit SHA, and environment owner in the release notes (do not record secrets).

## 2. Tenant isolation (two independent organizations)

Create two test organizations, Org A and Org B, with separate users and memberships.

- [ ] User A can create, list, view, assign, comment on, and resolve Org A tickets.
- [ ] User A cannot read, modify, resolve, or export Org B tickets by changing an ID or request payload.
- [ ] Classification and knowledge suggestions are scoped to the authenticated user's organization.
- [ ] A user with no membership, ambiguous membership, or a disabled account is denied safely.
- [ ] CSV export contains only the caller's organization and neutralizes spreadsheet formula cells.

## 3. Core ticket journey

- [ ] Sign up / sign in / sign out / password reset and expired-session redirect.
- [ ] Create ticket with valid data; reject empty and oversized descriptions.
- [ ] Verify timeline and comments persist after refresh.
- [ ] Assign and reassign ticket; verify unauthorized roles cannot perform restricted actions.
- [ ] Resolve ticket and confirm SLA/metrics reflect the server-side result.
- [ ] Import a small representative CSV; verify invalid rows are reported and not silently accepted.
- [ ] Search knowledge base and verify tenant filtering.

## 4. Reliability and security

- [ ] Check browser console and server logs for uncaught errors and accidental personal/tenant data.
- [ ] Confirm security headers and no-store behavior on sensitive exports.
- [ ] Verify API errors do not reveal secrets, SQL details, or another tenant's records.
- [ ] Exercise rate/size limits and retry behavior for external AI calls.
- [ ] Verify backup/restore procedure, monitoring, and rollback target before production.

## 5. Release evidence

Attach the following to the release decision:

- Staging URL and deployed commit SHA
- CI run URL and result
- Org A / Org B isolation results
- Ticket lifecycle and export results
- Known defects, owner, and disposition
- Rollback plan and approver

## Current CI caveat

The repository's CI workflow uses placeholder Supabase values to compile the Next.js app. Lint is configured as advisory (`continue-on-error: true`). A successful build is a compile check, not a live Supabase, RLS, browser, or tenant-isolation test. Keep those checks as explicit release gates until automated integration tests cover them.
