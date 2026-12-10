import { requireAdmin } from "@/lib/auth";
import { SupportMailForm } from "./form";

export default async function AdminMailPage() {
  await requireAdmin();

  return (
    <section className="max-w-2xl space-y-4">
      <h2 className="text-xl font-bold">지원 메일 보내기</h2>
      <SupportMailForm />
    </section>
  );
}
