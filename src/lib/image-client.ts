"use client";

/** 브라우저에서 이미지를 WebP로 변환합니다. 게시글은 전체 해상도를 보존하고 광고는 지정 비율로 자릅니다. EXIF 위치정보는 제거됩니다. */
import { LIMITS } from "./constants";

const DEFAULT_MAX_W = 960;
const DEFAULT_RATIO = 16 / 9;

export interface ProcessOptions {
  /** 가로/세로 비율 (기본 16/9). 배너는 4/1 */
  ratio?: number;
  /** 결과 이미지 최대 가로 px (기본 960) */
  maxWidth?: number;
  /** true 면 자르지 않고 원본 비율 그대로 (긴 변 기준 maxWidth 이하로만 축소) */
  keepOriginal?: boolean;
  /** 자르지 않는 이미지의 원본 픽셀 크기를 보존합니다. */
  preserveResolution?: boolean;
  /** 본문 등 용량 제한이 있는 이미지의 저장 상한 */
  maxBytes?: number;
}

export async function processImage(file: Blob, opts: ProcessOptions = {}): Promise<Blob> {
  const RATIO = opts.ratio ?? DEFAULT_RATIO;
  const MAX_W = opts.maxWidth ?? DEFAULT_MAX_W;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("이미지를 읽을 수 없어요. 다른 파일을 선택해주세요.");
  }

  const a = bitmap.width / bitmap.height;
  let sw = bitmap.width;
  let sh = bitmap.height;
  let tw: number;
  let th: number;
  let sx = 0;
  let sy = 0;
  if (opts.keepOriginal) {
    const scale = opts.preserveResolution ? 1 : Math.min(1, MAX_W / Math.max(sw, sh));
    tw = Math.max(1, Math.round(sw * scale));
    th = Math.max(1, Math.round(sh * scale));
  } else {
    if (a > RATIO) sw = Math.round(bitmap.height * RATIO);
    else sh = Math.round(bitmap.width / RATIO);
    sx = Math.round((bitmap.width - sw) / 2);
    sy = Math.round((bitmap.height - sh) / 2);
    tw = Math.min(MAX_W, sw);
    th = Math.round(tw / RATIO);
  }

  const canvas = document.createElement("canvas");
  canvas.width = tw;
  canvas.height = th;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("이 브라우저에서는 이미지를 처리할 수 없어요.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, tw, th);
  bitmap.close?.();

  const toBlob = (type: string, q: number) => new Promise<Blob | null>((res) => canvas.toBlob(res, type, q));
  if (opts.maxBytes) {
    for (const quality of [0.86, 0.75, 0.6, 0.45]) {
      const blob = await toBlob("image/webp", quality);
      if (blob && blob.type === "image/webp" && blob.size <= opts.maxBytes) return blob;
    }
    const jpg = await toBlob("image/jpeg", 0.65);
    if (jpg && jpg.size <= opts.maxBytes) return jpg;
    throw new Error("본문 사진은 압축 후 350KB 이하여야 해요. 더 작은 사진을 선택해주세요.");
  }
  if (opts.keepOriginal && opts.preserveResolution) {
    const targetBytes = 1024 * 1024;
    let smallest: Blob | null = null;
    for (const type of ["image/webp", "image/jpeg"]) {
      for (const quality of [0.86, 0.78, 0.7, 0.6]) {
        const blob = await toBlob(type, quality);
        if (!blob || blob.type !== type) continue;
        if (blob.size <= targetBytes) return blob;
        if (!smallest || blob.size < smallest.size) smallest = blob;
      }
      // Keep WebP wherever the browser supports it to preserve transparency.
      if (smallest) break;
    }
    if (smallest && smallest.size <= LIMITS.uploadMaxBytes) return smallest;
    throw new Error("원본 해상도를 유지한 파일이 4MB를 초과해요. 파일 용량을 줄여 다시 올려주세요. 이미지를 자동으로 자르거나 축소하지 않습니다.");
  }
  const webp = await toBlob("image/webp", 0.86);
  if (webp && webp.type === "image/webp") return webp;
  const jpg = await toBlob("image/jpeg", 0.88);
  if (!jpg) throw new Error("이미지를 변환하지 못했어요.");
  return jpg;
}

export async function uploadImage(blob: Blob, purpose?: "body"): Promise<string> {
  const fd = new FormData();
  fd.append("file", blob, blob.type === "image/webp" ? "image.webp" : "image.jpg");
  if (purpose) fd.append("purpose", purpose);
  const res = await fetch("/api/upload", { method: "POST", body: fd });
  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !data.url) throw new Error(data.error ?? "이미지 업로드에 실패했어요.");
  return data.url;
}

/** 파일 선택 → 자동 크롭 → 업로드 → URL */
export async function processAndUpload(file: Blob, opts: ProcessOptions = {}): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("이미지 파일만 올릴 수 있어요.");
  if (file.size > 25 * 1024 * 1024) throw new Error("원본 이미지가 너무 커요. 25MB 이하로 올려주세요.");
  return uploadImage(await processImage(file, opts));
}
