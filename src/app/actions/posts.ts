"use server";

import { revalidatePath } from "next/cache";
import { ensureAnonId } from "@/lib/anon";
import { getCurrentUser } from "@/lib/auth";
import { REPORT_REASON_LABELS, LIMITS } from "@/lib/constants";
import { effectiveStatus, postExpiryFromNow } from "@/lib/queries";
import { rateLimit } from "@/lib/ratelimit";
import { store } from "@/lib/store";
import { hasSurveyResponses, surveyStorageReady } from "@/lib/survey-store";
import { parsePostInput, type FieldErrors } from "@/lib/validation";
import { setThreadsConsent, screenThreadsPost } from "@/lib/threads-consent";
import { availableDuplicateTicket, hasDuplicateTicketPost } from "@/lib/duplicate-tickets";
import { isDuplicatePost } from "@/lib/post-duplicates";
import { createDuplicatePost } from "@/lib/store/supabase";
import { supabaseConfigured } from "@/lib/env";
import { getPostLimit, POST_LIMIT_FREE } from "@/lib/membership";
import { findReferral } from "@/lib/referral";
import { availableReferralTicket, claimReferralTicket, finishReferralTicket, hasReferralTicketPost } from "@/lib/referral-tickets";

export type ActionResult =
  | { ok: true; id?: number; message?: string }
  | { ok: false; message: string; errors?: FieldErrors; code?: "auth" | "duplicate" | "post_limit" | "referral" | "renewal_ticket" | "confirm_renewal"; ticketId?: number | null };

const NEED_LOGIN: ActionResult = { ok: false, message: "로그인이 필요해요.", code: "auth" };

async function needReferralTicket(userId: string, hit: string): Promise<ActionResult> {
  return {
    ok: false,
    code: "referral",
    ticketId: await availableReferralTicket(userId),
    message: `추천인·초대 코드 홍보는 바로 등록할 수 없어요. (감지된 표현: "${hit}") 해당 내용을 지우거나, 추천인 코드 글 허용권 1장을 사용해주세요.`,
  };
}

/** 홍보글 등록 */
export async function createPostAction(raw: unknown, ticketId?: number, referralTicketId?: number): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return NEED_LOGIN;
  if (user.status === "blocked") return { ok: false, message: "작성이 제한된 계정이에요. 문의하기로 연락해주세요." };

  const parsed = parsePostInput(raw);
  if (!parsed.ok) return { ok: false, message: parsed.message, errors: parsed.errors };
  if (parsed.data.extra.exclusive?.method === "survey" && !(await surveyStorageReady())) {
    return { ok: false, message: "더홍보 자체 설문 저장소가 아직 준비되지 않았어요. 관리자에게 문의해주세요." };
  }

  // 도배 방지: 짧은 시간 연속 등록 제한
  const tenMin = new Date(Date.now() - 10 * 60_000).toISOString();
  const oneDay = new Date(Date.now() - 24 * 3_600_000).toISOString();
  if ((await store.countAuthorPostsSince(user.id, tenMin)) >= LIMITS.postsPer10Min) {
    return { ok: false, message: "짧은 시간에 너무 많이 등록했어요. 10분 뒤에 다시 시도해주세요." };
  }
  if ((await store.countAuthorPostsSince(user.id, oneDay)) >= LIMITS.postsPerDay) {
    return { ok: false, message: `하루에 등록할 수 있는 홍보글(${LIMITS.postsPerDay}개)을 모두 사용했어요.` };
  }
  const referral = user.isAdmin ? null : findReferral(parsed.data);
  if (referral && typeof referralTicketId !== "number") return needReferralTicket(user.id, referral);
  const duplicate = await store.findActiveDuplicate(user.id, parsed.data);
  // 동시 공개 한도: 새 글 등록에만 적용한다. 기존 글은 숨기거나 지우지 않는다. 중복 등록권으로 올리는 글은 무료 계정에서 1개를 더 허용한다.
  if (!user.isAdmin) {
    const usingTicket = !!duplicate && typeof ticketId === "number";
    const limit = await getPostLimit(user.id);
    const allowed = usingTicket && limit === POST_LIMIT_FREE ? limit + 1 : limit;
    if (!(duplicate && !usingTicket) && (await store.countAuthorPublicPosts(user.id)) >= allowed) {
      return {
        ok: false,
        code: "post_limit",
        message: `동시에 공개할 수 있는 홍보글(${allowed}개)을 모두 사용했어요. 월간 이용권으로 최대 10개까지 공개할 수 있어요. 유료 아이템 메뉴에서 확인해주세요.`,
      };
    }
  }
  const useDuplicateTicket = !!duplicate && supabaseConfigured() && typeof ticketId === "number" && Number.isSafeInteger(ticketId) && ticketId > 0;
  // 허용권은 실제로 글이 만들어지는 경우에만 사용합니다.
  const claimed = referral && (!duplicate || useDuplicateTicket) ? referralTicketId! : null;
  if (claimed !== null && !(await claimReferralTicket(user.id, claimed))) return needReferralTicket(user.id, referral!);
  let postId: number | null = null;
  try {
    if (useDuplicateTicket) {
      postId = await createDuplicatePost(user.id, parsed.data, postExpiryFromNow(), ticketId!);
    } else if (!duplicate) {
      postId = (await store.createPost(user.id, parsed.data, postExpiryFromNow())).id;
    }
  } finally {
    if (claimed !== null) {
      try { await finishReferralTicket(claimed, postId); }
      catch (error) { console.error("referral ticket update failed", claimed, postId, error); }
    }
  }
  if (postId === null) {
    return {
      ok: false,
      code: supabaseConfigured() ? "duplicate" : undefined,
      ticketId: await availableDuplicateTicket(user.id),
      message: "같은 홍보 대상 또는 내용의 공개 글이 이미 있어요. 새 글을 추가하려면 중복 등록권 1장을 사용해주세요.",
    };
  }

  let message: string | undefined;
  if (raw && typeof raw === "object" && "threadsConsent" in raw && raw.threadsConsent === true) {
    try { await setThreadsConsent(postId, user.id, true); }
    catch { message = "글은 등록됐지만 SNS 홍보 동의 처리에 실패했습니다. 글 수정 화면에서 SNS 홍보 동의 상태를 다시 확인해주세요."; }
  }
  try { await store.recordEvent({ type: "write_complete", postId, userId: user.id }); }
  catch { /* Analytics failure must not turn a registered post into a failed submission. */ }
  revalidatePath("/", "layout");
  return { ok: true, id: postId, message };
}

/** 홍보글 수정 (작성자 본인 또는 관리자) */
export async function updatePostAction(id: number, raw: unknown, referralTicketId?: number): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return NEED_LOGIN;
  const post = await store.getPost(id);
  if (!post || post.status === "deleted") return { ok: false, message: "글을 찾을 수 없어요." };
  if (post.authorId !== user.id && !user.isAdmin) return { ok: false, message: "수정 권한이 없어요." };
  if (user.status === "blocked" && !user.isAdmin) return { ok: false, message: "작성이 제한된 계정이에요." };

  const parsed = parsePostInput(raw);
  if (!parsed.ok) return { ok: false, message: parsed.message, errors: parsed.errors };

  if (post.extra.exclusive?.method === "survey" && await hasSurveyResponses(id)) {
    if (parsed.data.extra.exclusive?.method !== "survey" ||
      JSON.stringify(post.extra.exclusive.survey ?? []) !== JSON.stringify(parsed.data.extra.exclusive.survey ?? []) ||
      (post.extra.exclusive.payout && post.extra.exclusive.payout !== parsed.data.extra.exclusive.payout)) {
      return { ok: false, message: "이미 응답이 제출된 설문의 질문·선택지·지급 방식은 변경할 수 없어요. 새로운 설문은 별도 홍보글로 등록해주세요." };
    }
  }

  const duplicate = post.authorId ? await store.findActiveDuplicate(post.authorId, parsed.data, post.id) : null;
  if (duplicate && !(isDuplicatePost(post, duplicate) && await hasDuplicateTicketPost([post.id, duplicate.id]))) {
    return {
      ok: false,
      message: "같은 홍보 대상 또는 내용의 다른 공개 글이 있어요. 내 홍보에서 기존 글을 확인해주세요.",
    };
  }

  // 수정으로 추천인 코드를 새로 넣는 것도 막습니다. 이미 허용권을 쓴 글과 기존에 있던 글은 그대로 수정할 수 있어요.
  const referral = user.isAdmin || findReferral(post) ? null : findReferral(parsed.data);
  if (referral && !(await hasReferralTicketPost(id))) {
    if (typeof referralTicketId !== "number" || !(await claimReferralTicket(user.id, referralTicketId))) {
      return needReferralTicket(user.id, referral);
    }
    await finishReferralTicket(referralTicketId, id);
  }

  await store.updatePost(id, parsed.data);
  let message: string | undefined;
  const requestedConsent = raw && typeof raw === "object" && "threadsConsent" in raw ? raw.threadsConsent : undefined;
  if (typeof requestedConsent === "boolean" && post.authorId === user.id && !post.isSeed) {
    try { await setThreadsConsent(id, user.id, requestedConsent); }
    catch { message = "글 수정은 저장됐지만 SNS 홍보 동의 변경에 실패했습니다. 수정 화면에서 동의 상태를 다시 확인해주세요."; }
  } else {
    // Editing without an explicit owner consent change must not grant consent.
    try { await screenThreadsPost(id); } catch { /* Changed source hashes remain ineligible. */ }
  }
  revalidatePath("/", "layout");
  return { ok: true, id, message };
}

/** 홍보글 삭제 (작성자 본인) — 화면에서 숨기는 소프트 삭제 */
export async function deletePostAction(id: number): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return NEED_LOGIN;
  const post = await store.getPost(id);
  if (!post) return { ok: false, message: "글을 찾을 수 없어요." };
  if (post.authorId !== user.id && !user.isAdmin) return { ok: false, message: "삭제 권한이 없어요." };
  await store.setPostStatus(id, "deleted");
  revalidatePath("/", "layout");
  return { ok: true };
}

/** 다시 홍보하기 — 최신글 정렬 기준을 갱신 */
export async function renewPostAction(id: number, useTicket = false): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return NEED_LOGIN;
  const post = await store.getPost(id);
  if (!post || post.status === "deleted") return { ok: false, message: "글을 찾을 수 없어요." };
  if (post.authorId !== user.id) return { ok: false, message: "권한이 없어요." };
  if (post.status === "hidden" || post.status === "blocked") {
    return { ok: false, message: "숨김 처리된 글은 다시 홍보할 수 없어요." };
  }
  if (effectiveStatus(post) === "expired") {
    return { ok: false, message: "공개 기간이 끝난 글은 다시 홍보할 수 없어요." };
  }
  if (Date.now() - new Date(post.bumpedAt).getTime() < 24 * 3_600_000) {
    return { ok: false, message: "다시 홍보하기는 하루에 한 번만 할 수 있어요." };
  }
  if (user.status === "blocked") return { ok: false, message: "이용이 제한된 계정은 다시 홍보할 수 없어요." };
  const duplicate = await store.findActiveDuplicate(user.id, post, post.id);
  if (duplicate && !(await hasDuplicateTicketPost([post.id, duplicate.id]))) {
    return { ok: false, message: "같은 홍보 대상 또는 내용의 공개 글이 있어요. 내 홍보에서 기존 글을 확인해주세요." };
  }
  const result = await store.renewPost(id, user.id, post.expiresAt, useTicket === true);
  if (result === "expired") return { ok: false, message: "공개 기간이 끝난 글은 다시 홍보할 수 없어요." };
  if (result === "cooldown") return { ok: false, message: "다시 홍보하기는 하루에 한 번만 할 수 있어요." };
  if (result === "unavailable") return { ok: false, message: "다시 홍보할 수 없는 글이에요." };
  if (result.startsWith("account_limit:")) {
    return { ok: false, message: `다시 홍보하기는 계정당 24시간에 ${result.slice(14)}회까지 가능해요. 올인원 패키지는 하루 한도가 더 넉넉해요.` };
  }
  if (result === "ticket_required") return { ok: false, code: "renewal_ticket", message: "이 게시물의 무료 10회를 모두 사용했어요." };
  if (result === "confirm_ticket") return { ok: false, code: "confirm_renewal", message: "무료 10회를 모두 사용했어요. 이용권 1회를 사용할까요?" };
  revalidatePath("/", "layout");
  return {
    ok: true,
    message: result.startsWith("plan:")
      ? `다시 홍보했어요. 올인원 포함 횟수 1회를 사용했어요. 남은 포함 횟수는 ${result.slice(5)}회예요.`
      : result === "paid"
      ? "다시 홍보했어요. 이용권 1회를 사용했어요."
      : `다시 홍보했어요. 이 게시물의 남은 무료 횟수는 ${result}회예요.`,
  };
}

/** 신고 — 로그인하지 않아도 가능 (익명 식별자로 남용 제한) */
export async function reportPostAction(postId: number, reason: string, detail: string): Promise<ActionResult> {
  if (!(reason in REPORT_REASON_LABELS)) return { ok: false, message: "신고 사유를 선택해주세요." };
  const post = await store.getPost(postId);
  if (!post) return { ok: false, message: "글을 찾을 수 없어요." };

  const user = await getCurrentUser();
  const anonId = await ensureAnonId();
  const who = { userId: user?.id ?? null, anonId };
  if (!rateLimit(`report:${anonId}`, 8, 3_600_000)) return { ok: false, message: "신고가 너무 많아요. 잠시 후 다시 시도해주세요." };
  if (await store.hasOpenReport(postId, who)) return { ok: true, message: "이미 접수된 신고예요. 확인 후 조치할게요." };
  if ((await store.countRecentReports(who, new Date(Date.now() - 3_600_000).toISOString())) >= 8) {
    return { ok: false, message: "신고가 너무 많아요. 잠시 후 다시 시도해주세요." };
  }

  await store.createReport({
    postId,
    reporterId: user?.id ?? null,
    reporterAnon: anonId,
    reason,
    detail: detail.trim().slice(0, 500) || null,
  });
  return { ok: true, message: "신고가 접수됐어요. 운영자가 확인 후 조치할게요." };
}

/** 닉네임 변경 */
export async function updateNicknameAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return NEED_LOGIN;
  const nickname = String(formData.get("nickname") ?? "").replace(/\s+/g, " ").trim();
  if (nickname.length < 2 || nickname.length > 16) return { ok: false, message: "닉네임은 2~16자로 입력해주세요." };
  if (!/^[0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ_\- ]+$/.test(nickname)) return { ok: false, message: "한글, 영문, 숫자, _ - 만 사용할 수 있어요." };
  await store.updateNickname(user.id, nickname);
  revalidatePath("/mypage");
  return { ok: true, message: "닉네임이 변경됐어요." };
}
