import type { PostInput } from "./types";

/** 추천인·초대·가입 코드 유도 글 판별. 할인코드·QR코드 같은 일반 "코드"는 막지 않습니다. */
const WORD_PATTERNS: RegExp[] = [
  // "추천 인기", "추천인테리어" 같은 일반 표현은 제외
  /추천인(?!기|테리|원|정|증|생|상|\s*(성함|이름))/,
  /추천\s+인\s*(코드|아이디|입력)/,
  /추\s+천\s+인/,
  /(추\s*천|초\s*대|가\s*입|친\s*구)\s*코\s*드/,
  /친구\s*초대\s*(링크|이벤트)/,
  /(레퍼럴|리퍼럴)\s*(코드|링크)/,
  /\b(referr?al|invite|invitation)[\s_-]*(code|link)/i,
  // 앱의 가족·모임 초대 기능은 두고, 가입·적립으로 이어지는 초대만
  /초\s*대\s*(링\s*크|주소|url)[^.\n]{0,20}(가입|등록|적립|혜택|포인트|리워드)/i,
  /초대장\s*나눔/,
  // "이 링크로 가입하면 저도 혜택을 받아요" 같은 대가 안내
  /(이|위|아래)\s*(링크|코드)[^.\n]{0,30}(저|제|작성자)[^.\n]{0,15}(혜택|적립|보상|포인트|리워드|수익|수수료|커미션)/,
];

/** 개인 추천·초대 링크. 더홍보 전용 코드 글에서도 막습니다. */
const LINK_PATTERNS: RegExp[] = [
  // 초대 주소 (디스코드 모임 초대는 제외)
  /(?<!discord\.com|discordapp\.com)\/invite(?=[\/?#])/i,
  // 주소에 붙은 추천인 값
  /[?&](referr?al(_?code)?|ref_?code|invite_?code|invitation_?code|recommender|recom_?code|rcmd_?code)=/i,
  /\/referr?al\//i,
];

/** 걸린 표현을 돌려주고, 없으면 null */
export function findReferral(input: PostInput): string | null {
  const texts: string[] = [];
  const walk = (value: unknown, key?: string) => {
    // 더홍보 전용 혜택의 할인코드 값 자체는 검사하지 않음 (안내 문구는 검사)
    if (key === "code") return;
    if (typeof value === "string") texts.push(value, value.replace(/<[^>]*>/g, ""));
    else if (value && typeof value === "object") Object.entries(value).forEach(([k, v]) => walk(v, k));
  };
  walk(input);
  // "더홍보 보고 왔어요" 용 전용 코드(예: THEHONGBO)를 받는 글은 코드 안내 문구를 허용
  const exclusive = input.extra?.exclusive;
  const fromHongbo = exclusive?.method === "code" && /hongbo|더\s*홍보/i.test(exclusive.code ?? "");
  const patterns = fromHongbo ? LINK_PATTERNS : [...WORD_PATTERNS, ...LINK_PATTERNS];
  for (const text of texts) {
    const clean = text.normalize("NFKC").replace(/[\u200B-\u200D\uFEFF]/g, "");
    for (const pattern of patterns) {
      const hit = clean.match(pattern);
      if (hit) return hit[0].trim();
    }
  }
  return null;
}
