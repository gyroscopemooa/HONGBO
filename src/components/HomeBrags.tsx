import { BragTicker } from "@/components/BragTicker";
import { listBrags } from "@/lib/brags";
import { edgePublicCache } from "@/lib/edge-public-cache";
import { timedPublicCache } from "@/lib/queries";
import { optionalRead, readWithin } from "@/lib/public-read";

async function loadHomeBrags() {
  const items = await listBrags("approved", 20);
  return items.map(({ id, name, subject, message, link }) => ({ id, name, subject, message, link }));
}
const loadBounded = () => readWithin("brags.list", loadHomeBrags, 2000);
const homeBrags = timedPublicCache(45_000, loadBounded);

/** 첫 화면 상단의 성과 자랑. "/"는 A/B 테스트로 홈과 전체 홍보글 화면이 나뉘므로 두 곳에서 함께 씁니다. */
export async function HomeBrags() {
  // 테이블이 아직 없거나 조회에 실패해도 첫 화면은 정상 표시합니다.
  const items = await optionalRead("brags.section", () => edgePublicCache("home-brags-v1", 60, loadBounded, homeBrags.get), [], 2500);
  return <BragTicker items={items} />;
}
