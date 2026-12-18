import type { PeriodFilter } from "../promotion-fields";
import type { PlayConditionFilters } from "../play-conditions";
import type { CategorySlug, ServiceField, ServicePriceFilter } from "../constants";
import type { Ad, AdCreative, Banner, EventType, Notice, Post, PostInput, PostStatus, Profile, Report } from "../types";

import type { DailyRankEntry } from "../daily-ranking";

export type ListSort = "latest" | "published" | "popular" | "weekly";

export interface ListQuery {
  category?: CategorySlug;
  service?: ServiceField;
  promotionField?: string;
  saleKind?: string;
  period?: PeriodFilter;
  priceFilter?: ServicePriceFilter;
  /** 제목/한 줄 소개/상세 설명/태그 검색 */
  q?: string;
  region?: string;
  /** Exact tag match for opt-in topic hubs. */
  tag?: string;
  play?: PlayConditionFilters;
  sort?: ListSort;
  page?: number;
  pageSize?: number;
  /** false면 목록의 전체 건수 조회를 생략합니다. items만 사용하는 호출 전용입니다. */
  includeTotal?: boolean;
  /** true 면 공개 조건(상태 active + 만료 전)인 글만 */
  publicOnly?: boolean;
  /** 관리자 필터: 상태 (expired 는 "active 이지만 기간이 지난 글") */
  status?: PostStatus | "expired";
  isSeed?: boolean;
  authorId?: string;
  pinnedOnly?: boolean;
  /** 혜택 배지: 값(event 등)이면 해당 혜택, "any"면 혜택이 하나라도 있는 글 */
  benefit?: string;
  /** 지역 정보가 있는 글만 */
  hasRegion?: boolean;
  excludeIds?: number[];
  /** 인기순 기본값: score=실제 조회/클릭, curated=명시적인 운영자 큐레이션 */
  popularMode?: "curated" | "score";
}

export interface ListResult {
  items: Post[];
  total: number;
}

export interface NewReport {
  postId: number;
  reporterId: string | null;
  reporterAnon: string | null;
  reason: string;
  detail: string | null;
}

export interface EventInput {
  type: EventType;
  postId?: number | null;
  anonId?: string | null;
  userId?: string | null;
}

export interface Stats {
  posts: number;
  active: number;
  hidden: number;
  seed: number;
  openReports: number;
  users: number;
}

export interface Store {
  // ── posts ──
  listPosts(q: ListQuery): Promise<ListResult>;
  getPost(id: number): Promise<Post | null>;
  getPosts(ids: number[]): Promise<Array<Post | null>>;
  createPost(authorId: string, input: PostInput, expiresAt: string | null): Promise<Post>;
  updatePost(id: number, input: PostInput): Promise<Post | null>;
  setPostStatus(id: number, status: PostStatus): Promise<void>;
  deletePost(id: number): Promise<void>;
  setOfficial(id: number, value: "official" | "verified" | null): Promise<void>;
  setPinned(id: number, pinned: boolean, curatedRank: number | null): Promise<void>;
  renewPost(id: number, userId: string, expiresAt: string | null, useTicket: boolean): Promise<string>;
  /** 시드 글 일괄 처리. 변경된 개수 반환 */
  bulkSeed(action: "hide" | "show" | "delete"): Promise<number>;
  countAuthorPostsSince(authorId: string, sinceIso: string): Promise<number>;
  /** 지금 공개 중인 글 수 (동시 공개 한도 확인용) */
  countAuthorPublicPosts(authorId: string): Promise<number>;
  findActiveDuplicate(authorId: string, input: PostInput, excludeId?: number): Promise<Post | null>;

  // ── analytics ──
  recordPostEngagement(type: "post_view" | "external_click", postId: number, anonId: string, userId: string | null): Promise<void>;
  recordEvent(e: EventInput): Promise<void>;
  countRecentEvents(hours: number): Promise<number>;
  dailyRanking(start: string, end: string, category: CategorySlug, service?: ServiceField): Promise<DailyRankEntry[]>;
  popularScores(hours: number, limit: number): Promise<Array<{ postId: number; score: number }>>;

  // ── profiles ──
  getProfile(id: string): Promise<Profile | null>;
  upsertProfile(p: { id: string; nickname: string; avatarUrl?: string | null; email?: string | null }): Promise<Profile>;
  updateNickname(id: string, nickname: string): Promise<void>;
  setProfileStatus(id: string, status: "active" | "blocked"): Promise<void>;
  listProfiles(opts: { q?: string; page?: number; pageSize?: number }): Promise<{ items: Profile[]; total: number }>;

  // ── reports ──
  createReport(r: NewReport): Promise<void>;
  listReports(status?: Report["status"]): Promise<Report[]>;
  setReportStatus(id: number, status: Report["status"]): Promise<void>;
  countRecentReports(opts: { userId?: string | null; anonId?: string | null }, sinceIso: string): Promise<number>;
  hasOpenReport(postId: number, opts: { userId?: string | null; anonId?: string | null }): Promise<boolean>;

  // ── banners / notices ──
  listBanners(opts?: { activeOnly?: boolean; placement?: Banner["placement"] }): Promise<Banner[]>;
  saveBanner(b: Omit<Banner, "id"> & { id?: number }): Promise<void>;
  deleteBanner(id: number): Promise<void>;
  listNotices(limit?: number): Promise<Notice[]>;
  saveNotice(n: { id?: number; title: string; body: string; isPinned: boolean }): Promise<void>;
  deleteNotice(id: number): Promise<void>;

  // ── ads ──
  listAds(opts?: { kind?: Ad["kind"]; status?: Ad["status"]; liveOnly?: boolean; requestedBy?: string }): Promise<Ad[]>;
  requestAd(a: { freeTrial?: boolean; postId: number; kind: Ad["kind"]; plan: Ad["plan"]; requestedBy: string | null; creative?: AdCreative | null }): Promise<Ad>;
  /** 승인 전(requested) 신청의 상품·기간을 바꿉니다. 상품이 바뀌면 제작 정보(이미지·문구)는 지웁니다. */
  reviseAd(id: number, v: { kind: Ad["kind"]; plan: Ad["plan"] }): Promise<void>;
  /** 승인: 지금부터 기간만큼 노출. 프리미엄은 빈 칸을 자동 배정. 자리가 없으면 error */
  activateAd(id: number): Promise<{ ok: true } | { ok: false; error: string }>;
  deleteAd(id: number): Promise<void>;
  /** 운영자가 기간(시작·종료)을 직접 정해 정사각 프리미엄 광고를 바로 등록합니다. 신청·승인 절차 없음. */
  assignPremiumAd(a: { postId: number; startsAt: string; endsAt: string; freeBadge?: boolean }): Promise<{ ok: true } | { ok: false; error: string }>;

  stats(): Promise<Stats>;
}
