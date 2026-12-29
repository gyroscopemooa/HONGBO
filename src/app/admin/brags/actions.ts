"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { setBragStatus } from "@/lib/brags";

export async function adminSetBragStatus(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status"));
  if (!id || (status !== "approved" && status !== "hidden")) return;
  await setBragStatus(id, status);
  revalidatePath("/admin", "layout");
  revalidatePath("/");
}
