import { Eye, EyeOff, ShieldBan } from "lucide-react";
import { adminSetPostStatus } from "@/app/admin/actions";
import { DEFAULT_MODERATION_REASON } from "@/lib/post-appeals";
import type { PostStatus } from "@/lib/types";

/** 상세 페이지에서 바로 숨김·차단·복구 (관리자 전용, 권한은 액션에서 다시 확인) */
export function PostModeration({ postId, status }: { postId: number; status: PostStatus }) {
  const restricted = status === "hidden" || status === "blocked";

  return (
    <form action={adminSetPostStatus} className="mt-2 space-y-2 rounded-lg border border-line bg-white p-2.5">
      <input type="hidden" name="id" value={postId} />
      <label className="block text-xs font-semibold text-muted">
        숨김·차단 사유 (작성자에게 표시)
        <input
          key={status}
          name="reason"
          required
          maxLength={2000}
          defaultValue={DEFAULT_MODERATION_REASON}
          className="mt-1 h-9 w-full rounded-md border border-line bg-white px-2 text-[13px] font-normal text-ink"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        {restricted && (
          <button name="status" value="active" formNoValidate className="btn btn-outline btn-sm">
            <Eye size={14} aria-hidden /> 복구
          </button>
        )}
        {status !== "hidden" && (
          <button name="status" value="hidden" className="btn btn-outline btn-sm">
            <EyeOff size={14} aria-hidden /> 숨김
          </button>
        )}
        {status !== "blocked" && (
          <button name="status" value="blocked" className="btn btn-danger btn-sm">
            <ShieldBan size={14} aria-hidden /> 차단
          </button>
        )}
      </div>
    </form>
  );
}
