-- Ticktsphr: repair duplicate organization membership records safely.
-- Run once in Supabase SQL Editor after deploying the application fix.
-- This keeps one membership per user/organization, preferring elevated roles,
-- then the earliest record. It does NOT delete organization or ticket records.

begin;

with ranked_memberships as (
  select
    id,
    row_number() over (
      partition by user_id, organization_id
      order by
        case lower(coalesce(role, ''))
          when 'owner' then 0
          when 'admin' then 1
          else 2
        end,
        created_at asc nulls last,
        id asc
    ) as row_rank
  from public.organization_members
  where user_id is not null
    and organization_id is not null
)
delete from public.organization_members as members
using ranked_memberships as ranked
where members.id = ranked.id
  and ranked.row_rank > 1;

-- Normalize role casing (the observed duplicate rows contain Admin/admin).
update public.organization_members
set role = lower(role)
where role is not null
  and role <> lower(role);

create unique index if not exists organization_members_user_org_unique
  on public.organization_members (user_id, organization_id);

commit;

-- Verification: this query should return zero rows.
select user_id, organization_id, count(*) as membership_count
from public.organization_members
group by user_id, organization_id
having count(*) > 1;
