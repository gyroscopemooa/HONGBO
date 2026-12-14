// CSAI 고객센터 위젯 (테스트용)
const ID = "csai-widget-crsFngVpCg";
const css = `
#${ID}{position:fixed;right:16px;bottom:16px;z-index:2147483000;font-family:system-ui,sans-serif}
#${ID}>summary{list-style:none;cursor:pointer;background:#2468bd;color:#fff;padding:12px 18px;border-radius:24px;font-size:14px;font-weight:600;box-shadow:0 3px 15px #15284222}
#${ID}>summary::-webkit-details-marker{display:none}
#${ID} .csai-widget-close,#${ID}[open] .csai-widget-open{display:none}
#${ID}[open] .csai-widget-close{display:inline}
#${ID} iframe{position:fixed;right:16px;bottom:72px;width:min(380px,calc(100vw - 32px));height:min(650px,calc(100dvh - 88px));border:1px solid #e0e6ed;border-radius:14px;background:#fff;box-shadow:0 6px 24px #15284222}
@media(max-width:700px){#${ID}[open]{inset:0;background:white}#${ID}[open]>summary{border-radius:0;display:block;text-align:right;padding:14px 16px;height:52px;box-sizing:border-box}#${ID} iframe{inset:52px 0 0;width:100%;height:calc(100dvh - 52px);border:0;border-radius:0}}
`;

export function CsaiWidget() {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <details id={ID}>
        <summary>
          <span className="csai-widget-open">고객 상담</span>
          <span className="csai-widget-close">상담창 닫기</span>
        </summary>
        <iframe src="https://cslikeme.com/widget/crsFngVpCg" title="AI 고객센터" loading="lazy" />
      </details>
    </>
  );
}
