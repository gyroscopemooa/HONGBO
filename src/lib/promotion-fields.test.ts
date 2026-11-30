import test from "node:test";
import assert from "node:assert/strict";
import { validDate, matchesPromotionPeriod, promotionPeriodLabel, promotionFieldLabel } from "./promotion-fields";
import { parsePostInput } from "./validation";
const base = { category:"events",title:"설문 참여 모집",shortDescription:"설문 참여 안내",description:"설문 참여 방법을 자세히 안내드립니다.",externalUrl:"https://example.com" };
test("structured promotion validation and backwards compatibility",()=>{
 const r=parsePostInput({...base,extra:{promotionField:"survey",promotionMode:"limited",promotionStart:"2026-11-30",promotionEnd:"2026-12-02"}});
 assert.ok(r.ok); assert.equal(r.data.extra.promotionField,"survey"); assert.equal(r.data.extra.promotionEnd,"2026-12-02");
 assert.equal(parsePostInput({...base,extra:{promotionField:"digital"}}).ok,false);
 assert.equal(parsePostInput({...base,extra:{promotionMode:"limited",promotionStart:"2026-12-02",promotionEnd:"2026-11-30"}}).ok,false);
 assert.equal(parsePostInput({...base,extra:{promotionMode:"limited"}}).ok,false);
 assert.ok(parsePostInput({...base,extra:{period:"상시 모집"}}).ok);
 assert.equal(promotionFieldLabel("apps","social"),"소셜·데이팅");
 assert.equal(validDate("2026-02-30"),false);
});
test("Korea calendar date filters are inclusive and never infer legacy periods",()=>{
 const p={promotionMode:"limited" as const,promotionEnd:"2026-12-07"};
 assert.ok(matchesPromotionPeriod(p,"soon","2026-11-30"));
 assert.equal(promotionPeriodLabel(p,"2026-11-30"),"D-7");
 assert.equal(promotionPeriodLabel(p,"2026-12-07"),"오늘 마감");
 assert.ok(matchesPromotionPeriod(p,"ended","2026-12-08"));
 assert.equal(matchesPromotionPeriod({},"ongoing","2026-11-30"),false);
});
