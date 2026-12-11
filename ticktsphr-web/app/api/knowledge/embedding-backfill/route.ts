import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import OpenAI from "openai";
import { createHash, timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";
export const maxDuration = 60;

type SourceType = "historical_ticket" | "knowledge_article";
type SourceRecord = Record<string, unknown> & { id: string | number };

function authorized(request: Request): boolean {
  const expected = process.env.KNOWLEDGE_INGESTION_SECRET;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!expected || !supplied) return false;
  const expectedBuffer = Buffer.from(expected);
  const suppliedBuffer = Buffer.from(supplied);
  return expectedBuffer.length === suppliedBuffer.length && timingSafeEqual(expectedBuffer, suppliedBuffer);
}

function textValue(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
}

function buildContent(record: SourceRecord, sourceType: SourceType): string {
  if (sourceType === "historical_ticket") {
    return [
      "Historical support incident",
      "Ticket: " + textValue(record.ticket_number),
      "Title: " + textValue(record.title),
      "Description: " + textValue(record.description),
      "Module: " + textValue(record.module),
      "Priority: " + textValue(record.priority),
      "Root cause: " + textValue(record.probable_rca),
      "Recommended action: " + textValue(record.recommended_action),
      "Suggested team: " + textValue(record.suggested_team),
      "Assigned group: " + textValue(record.assigned_group),
      "Resolver team: " + textValue(record.resolver_team),
    ].filter((line) => line.split(": ").slice(1).join(": ").length > 0).join("\n");
  }

  return [
    "Knowledge article",
    "Title: " + textValue(record.title),
    "Problem: " + textValue(record.problem_summary),
    "Root cause: " + textValue(record.root_cause),
    "Resolution: " + textValue(record.resolution),
    "Category: " + textValue(record.category),
  ].filter((line) => line.split(": ").slice(1).join(": ").length > 0).join("\n");
}

function hashContent(content: string): string {
  return createHash("sha256").update(content).digest("hex");
}

export async function POST(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const openAiKey = process.env.OPENAI_API_KEY;
  if (!supabaseUrl || !serviceRoleKey || !openAiKey) {
    return NextResponse.json({
      error: "Embedding backfill is not configured. Server-side Supabase service role and OpenAI keys are required.",
    }, { status: 503 });
  }

  let body: { organizationId?: unknown; sourceType?: unknown; offset?: unknown; limit?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const organizationId = textValue(body.organizationId);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(organizationId)) {
    return NextResponse.json({ error: "A valid organizationId UUID is required" }, { status: 400 });
  }

  const sourceTypes: SourceType[] = body.sourceType === "historical_ticket" || body.sourceType === "knowledge_article"
    ? [body.sourceType]
    : body.sourceType === undefined || body.sourceType === "all"
      ? ["historical_ticket", "knowledge_article"]
      : [];

  if (!sourceTypes.length) {
    return NextResponse.json({ error: "sourceType must be historical_ticket, knowledge_article, or all" }, { status: 400 });
  }

  const offset = typeof body.offset === "number" && Number.isSafeInteger(body.offset) && body.offset >= 0 ? body.offset : 0;
  const requestedLimit = typeof body.limit === "number" && Number.isSafeInteger(body.limit) ? body.limit : 50;
  const limit = Math.max(1, Math.min(requestedLimit, 100));

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const openai = new OpenAI({ apiKey: openAiKey });

  const summary: Record<string, { processed: number; hasMore: boolean; nextOffset: number }> = {};

  for (const sourceType of sourceTypes) {
    const table = sourceType === "historical_ticket" ? "historical_tickets" : "knowledge_articles";
    const columns = sourceType === "historical_ticket"
      ? "id,ticket_number,title,description,priority,module,probable_rca,recommended_action,suggested_team,assigned_group,resolver_team"
      : "id,title,problem_summary,resolution,root_cause,category";

    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .eq("organization_id", organizationId)
      .order("id", { ascending: true })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error("Knowledge embedding source read failed:", { sourceType, message: error.message });
      return NextResponse.json({ error: "Unable to read " + sourceType + " source records" }, { status: 500 });
    }

    // Supabase's generated select parser cannot infer the dynamic column list;
    // the selected fields above are deliberately controlled by this route.
    const records = (data || []) as unknown as SourceRecord[];
    const prepared = records
      .map((record) => ({ record, content: buildContent(record, sourceType) }))
      .filter((item) => item.content.length > 0);

    if (prepared.length) {
      const embeddingResponse = await openai.embeddings.create({
        model: "text-embedding-3-small",
        dimensions: 1536,
        input: prepared.map((item) => item.content),
      });

      const rows = prepared.map((item, index) => ({
        organization_id: organizationId,
        source_type: sourceType,
        source_id: String(item.record.id),
        content: item.content,
        embedding: embeddingResponse.data[index].embedding,
        embedding_model: "text-embedding-3-small",
        content_hash: hashContent(item.content),
        updated_at: new Date().toISOString(),
      }));

      const { error: upsertError } = await supabase
        .from("knowledge_embeddings")
        .upsert(rows, { onConflict: "organization_id,source_type,source_id" });

      if (upsertError) {
        console.error("Knowledge embedding upsert failed:", { sourceType, message: upsertError.message });
        return NextResponse.json({ error: "Unable to save " + sourceType + " embeddings. Confirm migrations are applied." }, { status: 503 });
      }
    }

    summary[sourceType] = {
      processed: prepared.length,
      hasMore: records.length === limit,
      nextOffset: offset + records.length,
    };
  }

  return NextResponse.json({
    organizationId,
    offset,
    limit,
    sources: summary,
    message: "Embedding batch completed. Repeat with each source's nextOffset while hasMore is true.",
  });
}
