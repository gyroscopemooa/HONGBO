import Link from "next/link";
import type { Post } from "@/lib/types";
import { PROMOTION_WRITING_GUIDE_ID } from "@/lib/promotion-writing-guide";
import { isWithinWeek, relativeTime } from "@/lib/utils";
import { CategoryBadge } from "./CategoryBadge";
import { promotionPeriodLabel } from "@/lib/promotion-fields";
import { NewBadge } from "./NewBadge";
import { PostImage } from "./PostImage";

/** 최신 홍보글 리스트용 카드 */
export function PostRow({ post }: { post: Post }) {
  const period = promotionPeriodLabel(post.extra);

  return (
    <Link
      href={`/post/${post.id}`}
      className="group flex items-center gap-3 rounded-xl px-2.5 py-2.5 transition hover:bg-soft sm:gap-4 sm:px-3"
    >
      <div className="w-[76px] shrink-0 overflow-hidden rounded-lg sm:w-[88px]">
        <PostImage src={post.primaryImageUrl} alt="" category={post.category} sizes="88px" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 sm:gap-x-2">
          <CategoryBadge slug={post.category} />
          {period && (
            <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-md bg-soft px-1.5 py-0.5 text-[11.5px] font-semibold leading-tight text-muted">
              {period}
            </span>
          )}
          <NewBadge publishedAt={post.publishedAt} />
        </div>
        <h3 className="mt-0.5 truncate text-[14.5px] font-bold tracking-[-0.02em] text-ink group-hover:text-brand-dark sm:text-[15px]">
          {post.title}
        </h3>
        <p className="truncate text-[13px] text-muted">{post.shortDescription}</p>
      </div>
      {post.id !== PROMOTION_WRITING_GUIDE_ID && isWithinWeek(post.publishedAt) && (
        <time dateTime={post.publishedAt} className="shrink-0 whitespace-nowrap text-xs text-faint sm:text-[12.5px]">
          {relativeTime(post.publishedAt)}
        </time>
      )}
    </Link>
  );
}
