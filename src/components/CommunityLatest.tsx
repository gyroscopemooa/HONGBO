import { store } from "@/lib/store";
import { optionalRead } from "@/lib/public-read";
import { PLAY_TAG } from "@/lib/play";
import { cache } from "react";
import { listMemberPosts } from "@/lib/member-community-store";
import { CommunityLatestView } from "./CommunityLatestView";
const latest = cache(async () => {
  try { return { items: (await listMemberPosts()).items.slice(0, 5).map(({id, title, category, createdAt}) => ({id, title, category, createdAt})), failed: false }; }
  catch { return { items: [], failed: true }; }
});
export async function CommunityLatest({ limit = 2, title = "커뮤니티 새 이야기" }: { limit?: 2 | 5; title?: string }) {
  const [play, initial] = await Promise.all([
    optionalRead("community.play", () => store.listPosts({ publicOnly: true, isSeed: false, tag: PLAY_TAG, sort: "published", pageSize: 3 }), { items: [], total: 0 }),
    optionalRead("community.latest", latest, { items: [], failed: true }),
  ]);
  return <CommunityLatestView limit={limit} title={title} initial={initial} play={play.items.map(({id,title}) => ({id,title}))} />;
}
