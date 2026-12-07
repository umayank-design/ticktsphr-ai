"use client";

import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { getCurrentOrganization } from "@/lib/getCurrentOrganization";
import { searchSimilarKnowledgeArticles } from "@/lib/knowledgeBase";

type SearchResult = {
  id: string; article_id?: string; record_type: string; title: string;
  description: string; category: string; priority?: string; root_cause?: string;
  resolution: string; suggested_team?: string; source_ticket_number?: string;
  source_ticket_id?: string; match_score: number;
};

export default function KnowledgeSearchPage() {
  const [searchText, setSearchText] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState("Enter an issue description and search.");
  const [loading, setLoading] = useState(false);

  async function handleSearch() {
    if (!searchText.trim()) {
      setResults([]); setErrors([]); setMessage("Enter an issue description before searching."); return;
    }
    setLoading(true); setErrors([]); setMessage("");
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        setResults([]); setMessage("Your session has expired. Please sign in again."); return;
      }
      const organization = await getCurrentOrganization(user.id);
      if (!organization?.organization_id) {
        setResults([]); setMessage("We couldn't identify one organization for your account. Please contact your administrator."); return;
      }
      const response = await searchSimilarKnowledgeArticles(searchText, organization.organization_id);
      setResults(response.results as SearchResult[]);
      setErrors(response.errors);
      setMessage(response.results.length ? "" : "No matching historical incidents or knowledge articles were found.");
    } catch (error) {
      console.error("Knowledge search failed:", error);
      setResults([]); setMessage("Search couldn't be completed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white p-8">
      <div className="mb-8">
        <Link href="/knowledge" className="text-cyan-400 hover:underline">← Back to Knowledge Base</Link>
        <h1 className="text-4xl font-bold mt-4">AI Semantic Knowledge Search</h1>
        <p className="text-slate-400 mt-2">Search past incidents, root causes, and reusable resolutions.</p>
      </div>
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 mb-8">
        <textarea value={searchText} onChange={(event) => setSearchText(event.target.value)}
          placeholder="Example: Oracle Fusion purchase order approval stuck"
          className="w-full h-32 bg-slate-950 border border-slate-700 rounded-lg p-4 text-white" />
        <button onClick={handleSearch} disabled={loading}
          className="mt-4 bg-cyan-600 hover:bg-cyan-700 px-6 py-3 rounded-lg font-semibold disabled:opacity-50">
          {loading ? "Searching..." : "Find Similar Resolutions"}
        </button>
      </div>
      {errors.length > 0 && <div role="alert" className="bg-amber-950 border border-amber-700 rounded-xl p-4 mb-6 text-amber-200">
        Some sources could not be searched: {errors.join(" | ")}
      </div>}
      {message && <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 text-slate-300 mb-4">{message}</div>}
      <div className="space-y-4">
        {results.map((item) => (
          <article key={item.id} className="bg-slate-900 border border-slate-800 rounded-xl p-6">
            <div className="flex flex-wrap justify-between gap-4">
              <div>
                <span className="text-xs uppercase tracking-wide text-cyan-400">{item.record_type}</span>
                <h2 className="text-xl font-bold text-white mt-1">{item.title}</h2>
                <p className="text-slate-400 mt-1">Category: {item.category || "General"}{item.priority ? " · Priority: " + item.priority : ""}</p>
              </div>
              <div className="text-right"><p className="text-sm text-slate-400">Keyword match</p><p className="text-2xl font-bold text-green-400">{item.match_score}%</p></div>
            </div>
            {item.description && <div className="mt-4"><p className="text-slate-500 text-sm">Problem</p><p className="text-slate-300">{item.description}</p></div>}
            <div className="mt-4"><p className="text-slate-500 text-sm">Root Cause</p><p className="text-slate-300">{item.root_cause || "Not recorded"}</p></div>
            <div className="mt-4"><p className="text-slate-500 text-sm">Recommended Resolution / Action</p><p className="text-slate-300 whitespace-pre-line">{item.resolution}</p></div>
            {item.suggested_team && <p className="mt-3 text-sm text-slate-400">Suggested team: {item.suggested_team}</p>}
            {item.source_ticket_number && <p className="mt-2 text-sm text-slate-400">Historical ticket: {item.source_ticket_number}</p>}
            {item.record_type === "Knowledge Article" && item.article_id && <Link href={"/knowledge/" + item.article_id} className="inline-block mt-5 bg-purple-600 hover:bg-purple-700 px-4 py-2 rounded-lg">Open Article</Link>}
            {item.record_type === "Knowledge Article" && item.source_ticket_id && <Link href={"/tickets/" + item.source_ticket_id} className="inline-block mt-5 ml-3 bg-slate-700 hover:bg-slate-600 px-4 py-2 rounded-lg">Source Ticket</Link>}
          </article>
        ))}
      </div>
      <p className="text-xs text-slate-500 mt-8">This version uses tenant-scoped keyword matching across historical incidents and knowledge articles. Vector-based semantic search is a separate enhancement.</p>
    </main>
  );
}
