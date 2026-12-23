import assert from "node:assert/strict";
import test from "node:test";
import { findReferral } from "./referral";
import type { PostInput } from "./types";

const post = (description: string, more: object = {}) => ({ title: "제목", description, ...more }) as unknown as PostInput;

test("추천인·초대 코드 글은 걸린다", () => {
  for (const text of [
    "추천인 코드 ABC123",
    "추천인: hong",
    "추 천 인 입력",
    "초대코드 입력하면 적립",
    "가입 코드 1234",
    "추천 코드 넣어주세요",
    "친구초대 링크",
    "지금은 초대 링크로 번호를 등록해요",
    "https://keyringapp.ai/invite?i=UQBK7AXG&share_channel=copy",
    "※ 이 링크로 참여가 이뤄지면 저도 혜택을 받습니다.",
    "Use my referral code",
    "https://example.com/join?referral=abc",
    "https://example.com/?invite_code=abc",
    "<p>추천<b>인</b> 코드</p>",
  ]) assert.ok(findReferral(post(text)), text);
});

test("일반 홍보 글은 통과한다", () => {
  for (const text of [
    "할인코드 SALE10",
    "QR코드로 주문",
    "코딩 코드 리뷰 서비스",
    "강력 추천 인기 메뉴",
    "추천 인테리어",
    "추천인기상품",
    "https://example.com/?ref=producthunt",
    "https://discord.com/invite/abc",
    "지인 소개 우대 (추천인 성함)",
    "가족 초대 — 초대 링크나 QR 코드를 보냅니다.",
    "초대 링크로 함께 편집",
    "https://play.google.com/store/apps/details?id=a&referrer=utm_source%3Dthehongbo",
  ]) assert.equal(findReferral(post(text)), null, text);
});

test("본문 블록도 검사하고 전용 할인코드 값은 제외한다", () => {
  assert.ok(findReferral(post("소개", { extra: { bodyBlocks: [{ value: "초대 코드" }] } })));
  assert.equal(findReferral(post("소개", { extra: { exclusive: { code: "추천인코드" } } })), null);
});

test("더홍보 전용 코드 글은 안내 문구를 허용하되 개인 추천 링크는 막는다", () => {
  const extra = { exclusive: { method: "code", code: "THEHONGBO", how: "추천인 코드를 넣어주세요" } };
  assert.equal(findReferral(post("모집합니다", { extra })), null);
  assert.ok(findReferral(post("https://example.com/invite?i=abc", { extra })));
  assert.ok(findReferral(post("추천인 코드 입력", { extra: { exclusive: { method: "code", code: "ABC123" } } })));
});
