"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { getCurrentOrganization } from "@/lib/getCurrentOrganization";
import { getKnowledgeArticles } from "@/lib/knowledgeBase";

type Article = {
  id: string;
  title?: string | null;
  category?: string | null;
  problem_summary?: string | null;
};

export default function KnowledgeBasePage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadArticles() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        const organization = await getCurrentOrganization(user.id);
        if (!organization?.organization_id) return;
        const data = await getKnowledgeArticles(undefined, organization.organization_id);
        setArticles(data as Article[]);
      } finally {
        setLoading(false);
      }
    }
    loadArticles();
  }, []);

  return (
    <main className="min-h-screen bg-slate-950 text-white p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-4xl font-bold">Knowledge Base</h1>
            <p className="text-slate-400 mt-2">Reusable resolutions and support knowledge for your organization.</p>
          </div>
          <Link href="/knowledge/search" className="bg-cyan-600 hover:bg-cyan-700 px-5 py-3 rounded-lg font-semibold">
            AI Knowledge Search
          </Link>
        </div>
        {loading ? (
          <p className="text-slate-400">Loading knowledge articles...</p>
        ) : articles.length === 0 ? (
          <section className="bg-slate-900 border border-slate-800 rounded-xl p-8">
            <h2 className="text-xl font-semibold">No knowledge articles yet</h2>
            <p className="text-slate-400 mt-2">Save a resolved ticket as a knowledge article, or search historical incidents for reusable resolutions.</p>
            <Link href="/knowledge/search" className="inline-block mt-5 text-cyan-400 hover:underline">Search past incidents →</Link>
          </section>
        ) : (
          <div className="grid gap-4">
            {articles.map((article) => (
              <article key={article.id} className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <h2 className="text-xl font-semibold">{article.title || "Untitled knowledge article"}</h2>
                <p className="text-cyan-400 text-sm mt-1">{article.category || "General"}</p>
                <p className="text-slate-300 mt-3 whitespace-pre-line">{article.problem_summary || "No problem summary recorded."}</p>
              </article>
            ))}
          </div>
        )}
        <Link href="/dashboard" className="inline-block mt-8 text-slate-400 hover:text-white">← Back to Dashboard</Link>
      </div>
    </main>
  );
}
