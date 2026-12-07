-- Ticktsphr AI: tenant-scoped semantic search storage.
-- This migration deliberately keeps source IDs as text so it can index both
-- historical_tickets and knowledge_articles without assuming their PK types.
create extension if not exists vector with schema extensions;

create table if not exists public.knowledge_embeddings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  source_type text not null check (source_type in ('historical_ticket', 'knowledge_article')),
  source_id text not null,
  content text not null,
  embedding extensions.vector(1536) not null,
  embedding_model text not null default 'text-embedding-3-small',
  content_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, source_type, source_id)
);

create index if not exists knowledge_embeddings_org_source_idx
  on public.knowledge_embeddings (organization_id, source_type);

create index if not exists knowledge_embeddings_embedding_hnsw_idx
  on public.knowledge_embeddings
  using hnsw (embedding extensions.vector_cosine_ops);

alter table public.knowledge_embeddings enable row level security;

drop policy if exists "Members can read tenant knowledge embeddings"
  on public.knowledge_embeddings;
create policy "Members can read tenant knowledge embeddings"
  on public.knowledge_embeddings
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.organization_members om
      where om.organization_id = knowledge_embeddings.organization_id
        and om.user_id = auth.uid()
    )
  );

drop policy if exists "Members can insert tenant knowledge embeddings"
  on public.knowledge_embeddings;
create policy "Members can insert tenant knowledge embeddings"
  on public.knowledge_embeddings
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.organization_members om
      where om.organization_id = knowledge_embeddings.organization_id
        and om.user_id = auth.uid()
    )
  );

drop policy if exists "Members can update tenant knowledge embeddings"
  on public.knowledge_embeddings;
create policy "Members can update tenant knowledge embeddings"
  on public.knowledge_embeddings
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.organization_members om
      where om.organization_id = knowledge_embeddings.organization_id
        and om.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.organization_members om
      where om.organization_id = knowledge_embeddings.organization_id
        and om.user_id = auth.uid()
    )
  );

drop policy if exists "Members can delete tenant knowledge embeddings"
  on public.knowledge_embeddings;
create policy "Members can delete tenant knowledge embeddings"
  on public.knowledge_embeddings
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.organization_members om
      where om.organization_id = knowledge_embeddings.organization_id
        and om.user_id = auth.uid()
    )
  );

comment on table public.knowledge_embeddings is
  'Tenant-scoped embeddings for historical incidents and knowledge articles; source records remain in their original tables.';
