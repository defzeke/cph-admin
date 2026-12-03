"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { adminDb } from "@/lib/neon";
import { MEMBER_CATEGORIES } from "@/lib/statuses";

const MAX = 200;

function text(formData: FormData, key: string, label: string) {
  const value = String(formData.get(key) ?? "").trim();
  if (!value || value.length > MAX) throw new Error(`${label} must be 1 to ${MAX} characters.`);
  return value;
}

export async function addMember(formData: FormData) {
  await requireAdmin();
  const category = String(formData.get("category") ?? "");
  if (!(MEMBER_CATEGORIES as readonly string[]).includes(category)) throw new Error("Invalid category.");
  // College is optional: blank is stored as NULL.
  const college = String(formData.get("college") ?? "").trim().slice(0, MAX) || null;
  await adminDb.query(
    "INSERT INTO members (name, department, college, position, category) VALUES ($1, $2, $3, $4, $5)",
    [text(formData, "name", "Name"), text(formData, "department", "Department"), college,
      text(formData, "position", "Position"), category],
  );
  revalidatePath("/admin/members");
}

export async function deleteMembers(formData: FormData) {
  await requireAdmin();
  const ids = formData.getAll("id").map(String);
  if (ids.length === 0 || !ids.every((id) => /^\d+$/.test(id))) throw new Error("Invalid id.");
  await adminDb.query("DELETE FROM members WHERE id = ANY($1::bigint[])", [ids]);
  revalidatePath("/admin/members");
  revalidatePath("/admin");
}

// rewrites sort_order for every id given, in the order given.
export async function reorderMembers(ids: string[]) {
  await requireAdmin();
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 1000 || !ids.every((id) => /^\d+$/.test(String(id)))) {
    throw new Error("Invalid id.");
  }
  await adminDb.query(
    "UPDATE members m SET sort_order = o.ord FROM unnest($1::bigint[]) WITH ORDINALITY AS o(id, ord) WHERE m.id = o.id",
    [ids],
  );
  revalidatePath("/admin/members");
}
