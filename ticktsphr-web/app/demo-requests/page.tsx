import Navbar from "@/components/Navbar";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export default async function DemoRequestsPage() {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll() {},
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: member } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user.id)
    .single();

  if (!member?.organization_id) redirect("/login");

  const { data: requests, error } = await supabase
    .from("demo_requests")
    .select("id, name, company, email, role, team_size")
    .eq("organization_id", member.organization_id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Demo requests query failed:", error.message);
  }

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-slate-950 text-white p-8">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-4xl font-bold mb-8">Demo Requests</h1>
          <div className="overflow-x-auto bg-slate-900 rounded-xl border border-slate-800">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-800">
                  <th className="p-4 text-left">Name</th>
                  <th className="p-4 text-left">Company</th>
                  <th className="p-4 text-left">Email</th>
                  <th className="p-4 text-left">Role</th>
                  <th className="p-4 text-left">Team Size</th>
                </tr>
              </thead>
              <tbody>
                {!requests?.length ? (
                  <tr>
                    <td className="p-4 text-slate-400" colSpan={5}>
                      {error ? "Unable to load demo requests." : "No demo requests found."}
                    </td>
                  </tr>
                ) : (
                  requests.map((request) => (
                    <tr key={request.id} className="border-b border-slate-800">
                      <td className="p-4">{request.name}</td>
                      <td className="p-4">{request.company || "N/A"}</td>
                      <td className="p-4">{request.email}</td>
                      <td className="p-4">{request.role || "N/A"}</td>
                      <td className="p-4">{request.team_size || "N/A"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </>
  );
}
