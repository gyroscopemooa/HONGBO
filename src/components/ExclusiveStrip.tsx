import { shuffle } from "@/lib/ads";
import { store } from "@/lib/store";
import { optionalRead } from "@/lib/public-read";
import type { Post } from "@/lib/types";
import { PostCard } from "./PostCard";
import { ExclusiveSlider } from "./ExclusiveSlider";

/** 공개 전용 이벤트를 요청마다 무작위 순서로 보여줍니다. */
export async function ExclusiveStrip({ wrap = false, data }: { wrap?: boolean; data?: { items: Post[]; total: number } }) {
  const { items, total } = data ?? await optionalRead("posts.exclusive", () => store.listPosts({ publicOnly: true, benefit: "exclusive", sort: "latest", page: 1, pageSize: 50 }), { items: [], total: 0 });
  if (!items.length) return null;
  return <ExclusiveSlider key={items.map(p => `${p.id}:${p.updatedAt}`).sort().join(",")} wrap={wrap} initialCards={shuffle(items).map(post => ({ id: post.id, node: <PostCard post={post} /> }))} initialTotal={total} />;
}
