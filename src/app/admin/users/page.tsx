import Link from "next/link";
import { adminSetUserStatus } from "../actions";
import { Pagination } from "@/components/Pagination";
import { requireAdmin } from "@/lib/auth";
import { buildHref } from "@/lib/listing";
import { store } from "@/lib/store";
import { supabaseConfigured } from "@/lib/env";
import { getAdminClient } from "@/lib/supabase/admin";
import { listHeroAds } from "@/lib/hero-ad-store";
import { AD_KIND_LABEL, isAdLive, isAdScheduled } from "@/lib/ads";
import type { Ad } from "@/lib/types";
import { cleanQuery, formatDate, parsePositiveInt } from "@/lib/utils";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

type PostMetric = { id: number; author_id: string | null; view_count: number; click_count: number };
type ReportMetric = { authorId: string | null; status: string };
type AdMetric = {
  id: number;
  requested_by: string | null;
  kind?: Ad["kind"];
  plan: Ad["plan"];
  status: Ad["status"];
  created_at: string;
  starts_at: string | null;
  ends_at: string | null;
  title?: string | null;
};

async function readRows<T>(read: (after: number) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const result: T[] = [];
  let after = 0;
  // Keyset pagination also works with a lower PostgREST row limit.
  for (;;) {
    const { data, error } = await read(after);
    if (error) throw error;
    const rows = (data ?? []) as (T & { id: number })[];
    if (!rows.length) return result;
    result.push(...rows);
    const next = Number(rows[rows.length - 1].id);
    if (!Number.isSafeInteger(next) || next <= after) throw new Error("Invalid member metrics cursor");
    after = next;
  }
}

async function available<T>(read: () => Promise<T>): Promise<T | null> {
  try {
    return await read();
  } catch {
    // Missing/unavailable data must not appear as zero activity.
    return null;
  }
}

async function loadMetrics(ids: string[]) {
  if (!ids.length) return { posts: [], reports: [], ads: [], hero: [] };
  if (supabaseConfigured()) {
    const db = getAdminClient();
    const [posts, reports, ads, hero] = await Promise.all([
      available(() => readRows<PostMetric>((after) => db.from("posts").select("id,author_id,view_count,click_count").in("author_id", ids).gt("id", after).order("id").limit(500))),
      available(async () => {
        const rows = await readRows<{ id: number; status: string; posts: { author_id: string | null } | null }>((after) =>
          db.from("reports").select("id,status,posts!inner(author_id)").in("posts.author_id", ids).gt("id", after).order("id").limit(500));
        return rows.map((r) => ({ authorId: r.posts?.author_id ?? null, status: r.status }));
      }),
      available(() => readRows<AdMetric>((after) => db.from("ads").select("id,requested_by,kind,plan,status,created_at,starts_at,ends_at").in("requested_by", ids).gt("id", after).order("id").limit(500))),
      available(() => readRows<AdMetric>((after) => db.from("hero_ads").select("id,requested_by,plan,status,created_at,starts_at,ends_at,title").in("requested_by", ids).gt("id", after).order("id").limit(500))),
    ]);
    return { posts, reports, ads, hero };
  }

  const posts = await available(async () => {
    const result: PostMetric[] = [];
    for (const authorId of ids) {
      for (let page = 1; ; page++) {
        const { items, total } = await store.listPosts({ authorId, page, pageSize: 100, sort: "latest" });
        result.push(...items.map((p) => ({ id: p.id, author_id: p.authorId, view_count: p.viewCount, click_count: p.clickCount })));
        if (!items.length || page * 100 >= total) break;
      }
    }
    return result;
  });
  const authors = new Map(posts?.map((p) => [p.id, p.author_id] as const));
  const selected = new Set(ids);
  const [reports, ads, hero] = await Promise.all([
    posts === null ? Promise.resolve(null) : available(async () => (await store.listReports()).filter((r) => authors.has(r.postId)).map((r) => ({ authorId: authors.get(r.postId) ?? null, status: r.status }))),
    available(async () => (await store.listAds()).filter((a) => a.requestedBy && selected.has(a.requestedBy)).map((a) => ({ id: a.id, requested_by: a.requestedBy, kind: a.kind, plan: a.plan, status: a.status, created_at: a.createdAt, starts_at: a.startsAt, ends_at: a.endsAt }))),
    available(async () => (await listHeroAds()).filter((a) => a.requestedBy && selected.has(a.requestedBy)).map((a) => ({ id: a.id, requested_by: a.requestedBy, plan: a.plan, status: a.status, created_at: a.createdAt, starts_at: a.startsAt, ends_at: a.endsAt, title: a.title }))),
  ]);
  return { posts, reports, ads, hero };
}

function groupByMember<T>(rows: T[] | null, key: (row: T) => string | null) {
  if (rows === null) return null;
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const id = key(row);
    if (!id) continue;
    const group = groups.get(id);
    if (group) group.push(row);
    else groups.set(id, [row]);
  }
  return groups;
}

function adHistory(rows: AdMetric[], hero: boolean, now: number) {
  return rows.map((a) => {
    const timing = { status: a.status, startsAt: a.starts_at, endsAt: a.ends_at };
    const state = a.status === "requested" ? "승인 대기" : isAdLive(timing, now) ? "노출 중" : isAdScheduled(timing, now) ? "예약" : "종료";
    const kind = hero ? "슬라이드 광고" : a.kind ? AD_KIND_LABEL[a.kind] : "일반 광고";
    return { key: (hero ? "H" : "") + a.id, label: kind + (a.title ? " · " + a.title : "") + " · " + (a.plan === "week" ? "1주일" : "1개월"), date: a.created_at, state, pending: a.status === "requested" };
  });
}

const metricText = (n: number | null) => n === null ? "조회 불가" : n.toLocaleString("ko-KR");

function MemberMetrics({ id, posts, reports, ads, hero, now }: {
  id: string;
  posts: PostMetric[] | null;
  reports: ReportMetric[] | null;
  ads: AdMetric[] | null;
  hero: AdMetric[] | null;
  now: number;
}) {
  const history = [...adHistory(ads ?? [], false, now), ...adHistory(hero ?? [], true, now)].sort((a, b) => b.date.localeCompare(a.date));
  const completeAds = ads !== null && hero !== null;
  const metrics: Array<[string, number | null]> = [
    ["작성글", posts?.length ?? null],
    ["누적 조회", posts?.reduce((n, p) => n + Number(p.view_count), 0) ?? null],
    ["누적 클릭", posts?.reduce((n, p) => n + Number(p.click_count), 0) ?? null],
    ["받은 신고", reports?.length ?? null],
    ["미처리 신고", reports?.filter((r) => r.status === "open").length ?? null],
    ["광고 신청", completeAds ? history.length : null],
  ];
  return (
    <div className="w-full min-w-0">
      <dl className="grid grid-cols-2 gap-2 rounded-xl bg-soft p-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {metrics.map(([label, value]) => (
          <div key={label} className="min-w-0 px-1">
            <dt className="text-[11px] font-medium text-muted">{label}</dt>
            <dd className="break-words text-sm font-bold tabular-nums text-ink">
              {label === "작성글" ? <Link href={buildHref("/admin/posts", { author: id })} prefetch={false} className="underline underline-offset-2">{metricText(value)}</Link> : metricText(value)}
            </dd>
          </div>
        ))}
      </dl>
      <details className="mt-2 rounded-lg border border-line px-3 py-2 text-xs">
        <summary className="cursor-pointer font-semibold text-ink-2">
          광고 신청 내역 {completeAds ? history.length.toLocaleString() + "건 · 대기 " + history.filter((a) => a.pending).length.toLocaleString() + "건" : "(일부 조회 불가)"}
        </summary>
        {!completeAds && <p className="mt-2 text-muted">일부 광고 데이터를 불러오지 못했어요. 조회된 내역만 표시됩니다.</p>}
        {history.length ? (
          <ul className="mt-2 divide-y divide-line">
            {history.map((a) => (
              <li key={a.key} className="flex flex-wrap items-start justify-between gap-1 py-2">
                <span className="min-w-0 break-words font-medium">#{a.key} · {a.label}</span>
                <span className="text-muted">{formatDate(a.date)} · {a.state}</span>
              </li>
            ))}
          </ul>
        ) : completeAds ? <p className="mt-2 text-muted">신청 내역이 없어요.</p> : null}
        <div className="mt-2 flex flex-wrap gap-3 text-brand-dark">
          <Link href="/admin/ads" prefetch={false} className="underline underline-offset-2">일반 광고 관리</Link>
          <Link href="/admin/hero-ads" prefetch={false} className="underline underline-offset-2">슬라이드 광고 관리</Link>
        </div>
      </details>
    </div>
  );
}

function currentTime() {
  return Date.now();
}

export default async function AdminUsers({ searchParams }: Props) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const q = cleanQuery(sp.q);
  const page = parsePositiveInt(sp.page, 1);
  const pageSize = 30;
  const { items, total } = await store.listProfiles({ q, page, pageSize });
  const metrics = await loadMetrics(items.map((u) => u.id));
  const posts = groupByMember<PostMetric>(metrics.posts, (p) => p.author_id);
  const reports = groupByMember<ReportMetric>(metrics.reports, (r) => r.authorId);
  const ads = groupByMember<AdMetric>(metrics.ads, (a) => a.requested_by);
  const hero = groupByMember<AdMetric>(metrics.hero, (a) => a.requested_by);
  const now = currentTime();

  return (
    <div>
      <form action="/admin/users" className="mb-4 flex gap-2">
        <input name="q" defaultValue={q} placeholder="닉네임 또는 이메일" className="field max-w-[320px] !py-2" aria-label="사용자 검색" />
        <button className="btn btn-primary">검색</button>
      </form>
      <p className="mb-3 text-sm text-muted">
        총 <b className="text-ink">{total.toLocaleString()}</b>명 · 닉네임을 누르면 작성한 홍보글을 볼 수 있어요.
      </p>
      <p className="mb-3 text-xs text-faint">통계는 현재 보관된 홍보글·신고·광고 신청 기준이며 영구 삭제된 기록은 포함하지 않아요. 신고는 회원 글에 접수된 신고입니다.</p>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        {items.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-1.5 font-bold">
                <Link href={buildHref("/admin/posts", { author: u.id })} prefetch={false} className="min-w-0 break-words text-brand-dark underline decoration-brand-dark/40 underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2" aria-label={`${u.nickname}님의 홍보글 보기`}>
                  {u.nickname}
                </Link>
                {u.status === "blocked" && <span className="ml-2 rounded-md bg-[#ffe9e8] px-1.5 py-0.5 text-[11.5px] font-bold text-[#c93a35]">작성 제한</span>}
              </p>
              <p className="truncate text-xs text-faint">
                {u.email ?? "이메일 없음"} · 가입 {formatDate(u.createdAt)} · {u.id.slice(0, 8)}
              </p>
            </div>
            {u.id !== me?.id && (
              <form action={adminSetUserStatus}>
                <input type="hidden" name="id" value={u.id} />
                <input type="hidden" name="status" value={u.status === "blocked" ? "active" : "blocked"} />
                <button className={u.status === "blocked" ? "btn btn-outline btn-sm" : "btn btn-danger btn-sm"}>
                  {u.status === "blocked" ? "제한 해제" : "작성 제한"}
                </button>
              </form>
            )}
            <MemberMetrics
              id={u.id}
              posts={posts === null ? null : posts.get(u.id) ?? []}
              reports={reports === null ? null : reports.get(u.id) ?? []}
              ads={ads === null ? null : ads.get(u.id) ?? []}
              hero={hero === null ? null : hero.get(u.id) ?? []}
              now={now}
            />
          </li>
        ))}
        {items.length === 0 && <li className="py-12 text-center text-muted">사용자가 없어요.</li>}
      </ul>
      <Pagination page={page} totalPages={Math.max(1, Math.ceil(total / pageSize))} hrefFor={(p) => buildHref("/admin/users", { q, page: p > 1 ? p : undefined })} />
    </div>
  );
}
