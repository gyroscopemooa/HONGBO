"use server";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { getAdminClient } from "@/lib/supabase/admin";
import { store } from "@/lib/store";
import { invalidateHomeData, isPostPublic } from "@/lib/queries";
import { findBannedKeyword } from "@/lib/policy";
import { rateLimit } from "@/lib/ratelimit";
import { SHOW_POST_SOCIAL } from "@/lib/features";
import { changeLocalMeetupComment, getMeetup } from "@/lib/meetup-store";
import { supabaseConfigured } from "@/lib/env";
export type CommentResult={ok:boolean;message:string};
export async function savePostComment(_previous: CommentResult, form: FormData): Promise<CommentResult> {
 return saveComment(form, false);
}

export async function saveMeetupComment(_previous: CommentResult, form: FormData): Promise<CommentResult> {
 return saveComment(form, true);
}

async function saveComment(form: FormData, meetup: boolean): Promise<CommentResult> {
 const user=await getCurrentUser();
 if(!user) return {ok:false,message:"로그인이 필요해요."};
 if(user.status==="blocked") return {ok:false,message:"이용이 제한된 계정이에요."};
 const postId=Number(form.get("postId")),id=Number(form.get("commentId")),mode=String(form.get("mode")??"create"),body=String(form.get("body")??"").trim();
 if(!Number.isSafeInteger(postId)||postId<=0||!["create","edit","delete"].includes(mode)||(mode!=="create"&&(!Number.isSafeInteger(id)||id<=0))) return {ok:false,message:"잘못된 요청이에요."};
 if(mode!=="delete"&&(body.length<1||body.length>3000||findBannedKeyword(body))) return {ok:false,message:"댓글은 금지된 내용 없이 1~3,000자로 입력해주세요."};
 if(!rateLimit("post-comment:"+user.id,15,60000)) return {ok:false,message:"잠시 후 다시 시도해주세요."};
 try{
 if (meetup) {
   if (!(await getMeetup(postId))) return {ok:false,message:"현재 공개 중인 글에만 댓글을 남길 수 있어요."};
 } else {
   const post = await store.getPost(postId);
   if (!post || !isPostPublic(post)) return {ok:false,message:"현재 공개 중인 글에만 댓글을 남길 수 있어요."};
   if (!SHOW_POST_SOCIAL && !user.isAdmin && post.authorId !== user.id) return {ok:false,message:"현재는 관리자와 해당 글 작성자만 댓글을 이용할 수 있어요."};
 }
 if (meetup && !supabaseConfigured()) {
   if (!changeLocalMeetupComment(postId, id, mode, body, user)) {
     return {ok:false,message:"댓글이 없거나 변경할 권한이 없어요."};
   }
 } else {
   const db = getAdminClient();
   const table = meetup ? "meetup_comments" : "post_comments";
   if (mode === "create") {
     const { error } = await db.from(table).insert({
       post_id: postId,
       author_id: user.id,
       nickname: user.nickname.slice(0, 100) || "회원",
       body,
     });
     if (error) throw error;
   } else {
     const now = new Date().toISOString();
     const update = mode === "delete"
       ? { body: "삭제된 댓글입니다.", deleted_at: now, updated_at: now }
       : { body, updated_at: now };
     let query = db.from(table).update(update).eq("id", id).eq("post_id", postId).is("deleted_at", null);
     if (mode === "edit" || !user.isAdmin) query = query.eq("author_id", user.id);
     const { data, error } = await query.select("id");
     if (error) throw error;
     if (!data?.length) return {ok:false,message:"댓글이 없거나 변경할 권한이 없어요."};
   }
 }
 if (meetup) {
   revalidatePath("/meetup/" + postId);
 } else {
   invalidateHomeData();
   revalidatePath("/", "layout");
 }
 return {ok:true,message:mode==="delete"?"댓글을 삭제했어요.":mode==="edit"?"댓글을 수정했어요.":"댓글을 등록했어요."};
 }catch{return {ok:false,message:"댓글을 처리하지 못했어요. 잠시 후 다시 시도해주세요."};}
}
