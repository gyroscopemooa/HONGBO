/** 페이지 렌더링용 읽기 전용 작업의 대기 시간을 제한합니다.
 *  타임아웃은 대기만 종료합니다. 진행 중인 DB 요청 자체를 취소하지 않으므로 쓰기 작업에는 사용하지 않습니다.
 */
export async function readWithin<T>(label: string, read: () => Promise<T>, timeoutMs = 8000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve().then(read),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`[public-read-timeout] ${label} (${timeoutMs}ms)`)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/** 부가 공개 영역이 실패해도 핵심 콘텐츠는 유지합니다. 실제 핵심 목록에 사용하지 않고 부가 콘텐츠에만 사용합니다. */
export async function optionalRead<T>(label: string, read: () => Promise<T>, fallback: T, timeoutMs = 2500): Promise<T> {
  try {
    return await readWithin(label, read, timeoutMs);
  } catch (error) {
    console.warn(`[public-read] ${label} unavailable`, error instanceof Error ? error.message : String(error));
    return fallback;
  }
}
