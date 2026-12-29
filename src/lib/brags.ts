import "server-only";
import fs from "node:fs";
import path from "node:path";
import { supabaseConfigured } from "./env";
import { getAdminClient } from "./supabase/admin";

export type BragStatus = "pending" | "approved" | "hidden";

export type Brag = {
  id: string;
  name: string;
  subject: string;
  message: string;
  link: string | null;
  status: BragStatus;
  createdAt: string;
  approvedAt: string | null;
};

type NewBrag = Pick<Brag, "name" | "subject" | "message" | "link"> & { reporterId: string | null; reporterAnon: string };

const file = path.join(process.cwd(), ".data", "brags.json");
function readLocal(): Brag[] {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}
function writeLocal(items: Brag[]) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(items, null, 2), "utf8");
}

export async function createBrag(input: NewBrag) {
  if (supabaseConfigured()) {
    const { error } = await getAdminClient().from("brag_stories").insert({
      name: input.name,
      subject: input.subject,
      message: input.message,
      link: input.link,
      reporter_id: input.reporterId,
      reporter_anon: input.reporterAnon,
    });
    if (error) throw error;
    return;
  }
  const item: Brag = { id: crypto.randomUUID(), name: input.name, subject: input.subject, message: input.message, link: input.link, status: "pending", createdAt: new Date().toISOString(), approvedAt: null };
  writeLocal([item, ...readLocal()]);
}

export async function listBrags(status: BragStatus, limit = 100): Promise<Brag[]> {
  if (supabaseConfigured()) {
    const { data, error } = await getAdminClient()
      .from("brag_stories")
      .select("id, name, subject, message, link, status, created_at, approved_at")
      .eq("status", status)
      .order(status === "approved" ? "approved_at" : "created_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []).map((r) => ({ id: r.id, name: r.name, subject: r.subject, message: r.message, link: r.link, status: r.status, createdAt: r.created_at, approvedAt: r.approved_at }));
  }
  const key = status === "approved" ? "approvedAt" : "createdAt";
  return readLocal()
    .filter((b) => b.status === status)
    .sort((a, b) => (b[key] ?? "").localeCompare(a[key] ?? ""))
    .slice(0, limit);
}

export async function setBragStatus(id: string, status: "approved" | "hidden") {
  const approvedAt = status === "approved" ? new Date().toISOString() : null;
  if (supabaseConfigured()) {
    const { error } = await getAdminClient().from("brag_stories").update({ status, approved_at: approvedAt }).eq("id", id);
    if (error) throw error;
    return;
  }
  writeLocal(readLocal().map((b) => (b.id === id ? { ...b, status, approvedAt } : b)));
}
