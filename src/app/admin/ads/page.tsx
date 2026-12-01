import Link from "next/link";
import { adminApproveAd, adminAssignAd, adminAssignPremiumAdDates, adminDeleteAd } from "../actions";
import { AdBanner } from "@/components/AdBanner";
import { ConfirmButton } from "@/components/ConfirmButton";
import { AD_KIND_LABEL, AD_PLANS, AD_PREMIUM_SLOTS, AD_PRICES, bannerAvailability, won, isAdLive, isAdScheduled } from "@/lib/ads";
import { store } from "@/lib/store";
import type { Ad, Post } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

async function withPost(ads: Ad[]) {
  return Promise.all(ads.map(async (a) => ({ ad: a, post: await store.getPost(a.postId) })));
}

function Row({ ad, title, post, children }: { ad: Ad; title: string; post?: Post | null; children: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-white p-3.5">
      <div className="min-w-0 flex-1">
        <Link href={`/post/${ad.postId}`} className="line-clamp-1 font-bold hover:text-brand">
          #{ad.postId} {title}
        </Link>
        <p className="mt-0.5 text-[13px] text-muted">
          {AD_KIND_LABEL[ad.kind]} · {AD_PLANS[ad.plan].label} ({ad.freeTrial ? "무료 체험 7일" : won(AD_PRICES[ad.kind][ad.plan])})
          {ad.status === "requested" && <> · {ad.freeTrial ? "입금 불필요 · 연장 불가" : "입금 확인 필요"}</>}
          {ad.slotNo != null && <> · {ad.slotNo}번 칸</>}
          {ad.endsAt && <> · {formatDate(ad.endsAt)}까지</>}
        </p>
      </div>
      <div className="flex items-center gap-2">{children}</div>
      {ad.kind === "banner" && post && (
        <div className="basis-full">
          <p className="mb-1 text-[12.5px] font-semibold text-muted">
            배너 모양 · {ad.creative?.mode === "upload" ? "고객이 올린 완성 이미지 (내용 확인 후 승인하세요)" : ad.creative?.mode === "custom" ? "직접 만들기 (사진·문구 확인 후 승인하세요)" : "자동 제작"}
          </p>
          <div className="max-w-[640px]"><AdBanner post={post} creative={ad.creative} preview /></div>
        </div>
      )}
      {ad.kind === "premium" && ad.creative?.mode === "custom" && (ad.creative.imageUrl || ad.creative.title || ad.creative.subtitle) && (
        <div className="basis-full">
          <p className="mb-1 text-[12.5px] font-semibold text-muted">고정 광고 · 새 이미지·문구 (내용 확인 후 승인하세요)</p>
          <div className="flex items-start gap-3">
            {ad.creative.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={ad.creative.imageUrl} alt="" className="aspect-video w-40 rounded-lg object-cover" />
            )}
            <div className="text-[13.5px]">
              <p className="font-bold">{ad.creative.title || title}</p>
              {ad.creative.subtitle && <p className="text-muted">{ad.creative.subtitle}</p>}
            </div>
          </div>
        </div>
      )}
    </li>
  );
}

export default async function AdminAds({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const all = await store.listAds();
  const requested = await withPost(all.filter((a) => a.status === "requested"));
  const live = await withPost(all.filter((a) => isAdLive(a)));
  const scheduled = await withPost(all.filter((a) => isAdScheduled(a)));
  const ended = await withPost(all.filter((a) => a.status === "active" && !isAdLive(a) && !isAdScheduled(a)));
  const premiumLive = live.filter((x) => x.ad.kind === "premium").length;
  const liveAds = live.map(({ ad }) => ad);
  const freeBanner = bannerAvailability(liveAds, true);
  const paidBanner = bannerAvailability(liveAds, false);

  return (
    <div className="space-y-6">
      {error && (
        <p role="alert" className="rounded-xl bg-brand-soft px-4 py-3 text-[14px] font-medium text-brand-dark">
          {error}
        </p>
      )}
      <p className="text-[14px] text-muted">
        프리미엄 <b className="text-ink-2">{premiumLive}/{AD_PREMIUM_SLOTS}</b>칸 · 와이드 배너 무료 체험 <b className="text-ink-2">{freeBanner.used}/{freeBanner.capacity}</b>자리 · 유료 광고 <b className="text-ink-2">{paidBanner.used}/{paidBanner.capacity}</b>자리 사용 중. 무료 여부와 신청 내용을 검토한 뒤 <b className="text-ink-2">승인</b>하면 그 시점부터 기간이 시작돼요.
      </p>

      <section aria-label="승인 대기">
        <h2 className="mb-2 font-extrabold">신청·승인 대기 ({requested.length})</h2>
        {requested.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-faint">대기 중인 신청이 없어요.</p>
        ) : (
          <ul className="space-y-2">
            {requested.map(({ ad, post }) => (
              <Row key={ad.id} ad={ad} post={post} title={post?.title ?? "(삭제된 글)"}>
                <form action={adminApproveAd} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={ad.id} />
                  <select name="kind" defaultValue={ad.kind} aria-label="상품" className="field !w-auto !py-1.5 text-[13px]">
                    <option value="premium">{AD_KIND_LABEL.premium}</option>
                    <option value="banner">{AD_KIND_LABEL.banner}</option>
                  </select>
                  <select name="plan" disabled={ad.freeTrial} defaultValue={ad.freeTrial ? "week" : ad.plan} aria-label="기간" className="field !w-auto !py-1.5 text-[13px]">
                    <option value="week">{AD_PLANS.week.label}</option>
                    <option value="month">{AD_PLANS.month.label}</option>
                  </select>
                  {ad.freeTrial && <input type="hidden" name="plan" value="week" />}
                  <button className="btn btn-primary btn-sm">승인</button>
                </form>
                <form action={adminDeleteAd}>
                  <input type="hidden" name="id" value={ad.id} />
                  <ConfirmButton message="이 신청을 거절할까요? 무료 체험 이력은 재신청 방지를 위해 보관됩니다.">거절</ConfirmButton>
                </form>
              </Row>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="노출 중">
        <h2 className="mb-2 font-extrabold">노출 중 ({live.length})</h2>
        {live.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-faint">노출 중인 광고가 없어요.</p>
        ) : (
          <ul className="space-y-2">
            {live.map(({ ad, post }) => (
              <Row key={ad.id} ad={ad} post={post} title={post?.title ?? "(삭제된 글)"}>
                <form action={adminDeleteAd}>
                  <input type="hidden" name="id" value={ad.id} />
                  <ConfirmButton message="노출을 중단할까요? 무료 체험 이력은 보관됩니다.">중단</ConfirmButton>
                </form>
              </Row>
            ))}
          </ul>
        )}
      </section>

      {scheduled.length > 0 && (
        <section aria-label="노출 예약">
          <h2 className="mb-2 font-extrabold">노출 예약 ({scheduled.length})</h2>
          <ul className="space-y-2">
            {scheduled.map(({ ad, post }) => (
              <Row key={ad.id} ad={ad} post={post} title={post?.title ?? "(삭제된 글)"}>
                <form action={adminDeleteAd}>
                  <input type="hidden" name="id" value={ad.id} />
                  <ConfirmButton message="예약을 취소할까요?">취소</ConfirmButton>
                </form>
              </Row>
            ))}
          </ul>
        </section>
      )}

      {ended.length > 0 && (
        <section aria-label="종료">
          <h2 className="mb-2 font-extrabold">기간 종료 ({ended.length})</h2>
          <ul className="space-y-2">
            {ended.map(({ ad, post }) => (
              <Row key={ad.id} ad={ad} post={post} title={post?.title ?? "(삭제된 글)"}>
                <form action={adminDeleteAd}>
                  <input type="hidden" name="id" value={ad.id} />
                  <ConfirmButton message="기록을 삭제할까요?">삭제</ConfirmButton>
                </form>
              </Row>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="정사각 광고 직접 등록" className="rounded-2xl border border-line bg-white p-4">
        <h2 className="font-extrabold">정사각 광고 직접 등록 (기간 지정)</h2>
        <p className="mb-3 mt-1 text-[13px] text-muted">신청·승인 없이 글 번호와 노출 기간을 정해 바로 올려요. 시작일 0시부터 종료일 끝(한국 시간)까지 노출되고, 같은 기간에 {AD_PREMIUM_SLOTS}칸을 넘기면 등록되지 않아요.</p>
        <form action={adminAssignPremiumAdDates} className="grid gap-3 sm:grid-cols-4">
          <label className="text-xs font-semibold text-muted">
            글 번호
            <input name="postId" type="number" min={1} required className="field mt-1 !py-2" />
          </label>
          <label className="text-xs font-semibold text-muted">
            시작일
            <input name="startDate" type="date" required className="field mt-1 !py-2" />
          </label>
          <label className="text-xs font-semibold text-muted">
            종료일 (포함)
            <input name="endDate" type="date" required className="field mt-1 !py-2" />
          </label>
          <label className="text-xs font-semibold text-muted sm:col-span-3">
            카드 표시 문구
            <select name="badge" defaultValue="recommend" className="field mt-1 !py-2">
              <option value="recommend">추천 (유료 광고와 같은 형식)</option>
              <option value="free">더홍보 지정 무료홍보</option>
            </select>
          </label>
          <div className="flex items-end">
            <button className="btn btn-primary btn-sm w-full">바로 올리기</button>
          </div>
        </form>
      </section>

      <details className="rounded-2xl border border-dashed border-[#c9ced9] bg-soft/50 p-4" aria-label="직접 지정">
        <summary className="cursor-pointer font-extrabold">글 번호로 바로 지정 (제휴·협의 광고용)</summary>
        <p className="mb-3 mt-2 text-[13px] text-muted">제휴·테스트용입니다. 신청 없이 바로 승인되어 지금부터 노출돼요.</p>
        <form action={adminAssignAd} className="grid gap-3 sm:grid-cols-4">
          <label className="text-xs font-semibold text-muted">
            글 번호
            <input name="postId" type="number" min={1} required className="field mt-1 !py-2" />
          </label>
          <label className="text-xs font-semibold text-muted">
            상품
            <select name="kind" className="field mt-1 !py-2">
              <option value="premium">{AD_KIND_LABEL.premium}</option>
              <option value="banner">{AD_KIND_LABEL.banner}</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-muted">
            기간
            <select name="plan" className="field mt-1 !py-2">
              <option value="week">{AD_PLANS.week.label}</option>
              <option value="month">{AD_PLANS.month.label}</option>
            </select>
          </label>
          <div className="flex items-end">
            <button className="btn btn-primary btn-sm w-full">지정하기</button>
          </div>
        </form>
      </details>
    </div>
  );
}
