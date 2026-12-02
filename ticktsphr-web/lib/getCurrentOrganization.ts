import { supabase } from "@/lib/supabase";

export async function getCurrentOrganization(userId: string) {
  if (!userId) return null;

  // Duplicate membership rows can exist during legacy/manual provisioning.
  // Resolve the user's distinct organizations, not the raw row count.
  // Still fail closed if the user genuinely belongs to multiple tenants.
  const { data, error } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", userId)
    .limit(50);

  if (error) {
    console.error("Unable to load current organization membership");
    return null;
  }

  const organizationIds = Array.from(
    new Set((data ?? []).map((row) => row.organization_id).filter(Boolean))
  );

  if (organizationIds.length !== 1) return null;
  return { organization_id: organizationIds[0] as string };
}
