import { requireAdmin } from "@/lib/auth";
import { listBrags, type Brag } from "@/lib/brags";
import { formatDate, relativeTime } from "@/lib/utils";
import { adminSetBragStatus } from "./actions";

function Item({ brag, actions }: { brag: Brag; actions: Array<["approved" | "hidden", string]> }) {
  return (
    <li className="rounded-2xl border border-line bg-white p-4 shadow-card">
      <p className="break-all text-[14.5px] text-ink">
        <b>{brag.name} 님</b> · {brag.subject} — {brag.message}
      </p>
      {brag.link && (
        <a href={brag.link} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 block break-all text-xs text-brand">{brag.link}</a>
      )}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-faint">{formatDate(brag.createdAt)} · {relativeTime(brag.createdAt)}</span>
        <div className="flex gap-1.5">
          {actions.map(([status, label]) => (
            <form key={status} action={adminSetBragStatus}>
              <input type="hidden" name="id" value={brag.id} />
              <input type="hidden" name="status" value={status} />
              <button type="submit" className={`btn btn-sm ${status === "approved" ? "btn-primary" : "btn-outline"}`}>{label}</button>
            </form>
          ))}
        </div>
      </div>
    </li>
  );
}

export default async function AdminBrags() {
  await requireAdmin();
  let pending: Brag[], approved: Brag[], hidden: Brag[];
  try {
    [pending, approved, hidden] = await Promise.all([listBrags("pending"), listBrags("approved"), listBrags("hidden", 20)]);
  } catch (error) {
    console.error("brag list failed", error);
    return <p className="rounded-xl bg-soft p-4 text-sm text-ink-2">목록을 불러오지 못했어요. supabase/migrations/20261230090000_brag_stories.sql 을 적용했는지 확인해주세요.</p>;
  }
  const groups: Array<[string, Brag[], Array<["approved" | "hidden", string]>, string]> = [
    ["승인 대기", pending, [["approved", "승인"], ["hidden", "거절"]], "새로 접수된 자랑이 없어요."],
    ["홈에 표시 중", approved, [["hidden", "내리기"]], "표시 중인 자랑이 없어요."],
    ["거절·내린 글", hidden, [["approved", "다시 올리기"]], "없어요."],
  ];
  return (
    <div className="space-y-7">
      <p className="text-sm text-muted">홈 상단에는 가장 최근에 승인한 20건이 돌아가며 나와요. 승인·내리기는 홈에 반영되기까지 1~2분 걸릴 수 있어요.</p>
      {groups.map(([title, items, actions, empty]) => (
        <section key={title}>
          <h2 className="mb-2.5 text-lg font-extrabold">{title} <span className="text-brand">{items.length}</span></h2>
          {items.length === 0 ? (
            <p className="rounded-xl bg-soft p-4 text-sm text-ink-2">{empty}</p>
          ) : (
            <ul className="space-y-2.5">{items.map((b) => <Item key={b.id} brag={b} actions={actions} />)}</ul>
          )}
        </section>
      ))}
    </div>
  );
}
