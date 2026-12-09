-- Tenant-scoped cosine similarity search over stored knowledge embeddings.
-- The function runs as the caller (SECURITY INVOKER), so table RLS remains active.
create or replace function public.match_knowledge_embeddings(
  p_organization_id uuid,
  p_query_embedding extensions.vector(1536),
  p_match_count integer default 10
)
returns table (
  id uuid,
  source_type text,
  source_id text,
  content text,
  similarity double precision
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select
    ke.id,
    ke.source_type,
    ke.source_id,
    ke.content,
    1 - (ke.embedding <=> p_query_embedding) as similarity
  from public.knowledge_embeddings ke
  where ke.organization_id = p_organization_id
  order by ke.embedding <=> p_query_embedding
  limit greatest(1, least(coalesce(p_match_count, 10), 50));
$$;

revoke all on function public.match_knowledge_embeddings(uuid, extensions.vector, integer) from public;
grant execute on function public.match_knowledge_embeddings(uuid, extensions.vector, integer) to authenticated;

comment on function public.match_knowledge_embeddings(uuid, extensions.vector, integer) is
  'Returns nearest knowledge embeddings only within the requested organization; caller RLS remains enforced.';
