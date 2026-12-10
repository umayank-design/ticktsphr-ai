import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import OpenAI from "openai";

export const runtime = "nodejs";

type SearchRequest = { query?: unknown; limit?: unknown };

export async function POST(req: Request) {
  try {
    let body: SearchRequest;
    try {
      body = (await req.json()) as SearchRequest;
    } catch {
      return NextResponse.json({ error: "Invalid JSON request body" }, { status: 400 });
    }

    const query = typeof body.query === "string" ? body.query.trim() : "";
    if (!query || query.length > 4000) {
      return NextResponse.json({ error: "Query must be between 1 and 4000 characters" }, { status: 400 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json({ error: "Authentication service is not configured" }, { status: 500 });
    }

    const cookieStore = await cookies();
    const supabase = createServerClient(supabaseUrl, supabaseKey, {
      cookies: {
        getAll() { return cookieStore.getAll(); },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Cookie writes may be unavailable in some rendering contexts.
          }
        },
      },
    });

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { data: memberships, error: membershipError } = await supabase
      .from("organization_members")
      .select("organization_id")
      .eq("user_id", user.id)
      .limit(2);

    if (membershipError) {
      return NextResponse.json({ error: "Unable to validate organization access" }, { status: 500 });
    }
    const organizationIds = [...new Set((memberships || []).map((row) => row.organization_id).filter(Boolean))];
    if (organizationIds.length !== 1) {
      return NextResponse.json({ error: "A single organization membership is required for semantic search" }, { status: 403 });
    }

    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json({ error: "Semantic search is not configured: missing server-side embedding provider key" }, { status: 503 });
    }

    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const embeddingResponse = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: query,
      dimensions: 1536,
    });
    const queryEmbedding = embeddingResponse.data[0]?.embedding;
    if (!queryEmbedding) {
      return NextResponse.json({ error: "Could not create a search embedding" }, { status: 502 });
    }

    const requestedLimit = typeof body.limit === "number" && Number.isFinite(body.limit) ? Math.floor(body.limit) : 10;
    const { data, error } = await supabase.rpc("match_knowledge_embeddings", {
      p_organization_id: organizationIds[0],
      p_query_embedding: JSON.stringify(queryEmbedding),
      p_match_count: Math.max(1, Math.min(requestedLimit, 20)),
    });

    if (error) {
      console.error("Semantic search database query failed:", error.message);
      return NextResponse.json({ error: "Semantic search database is not ready. Apply the knowledge embeddings migrations and index source records." }, { status: 503 });
    }

    return NextResponse.json({
      results: (data || []).map((row: { id: string; source_type: string; source_id: string; content: string; similarity: number }) => ({
        id: row.id,
        sourceType: row.source_type,
        sourceId: row.source_id,
        content: row.content,
        similarity: Number(row.similarity),
      })),
      mode: "vector",
    });
  } catch (error) {
    console.error("Semantic search request failed:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "Unable to complete semantic search" }, { status: 500 });
  }
}
