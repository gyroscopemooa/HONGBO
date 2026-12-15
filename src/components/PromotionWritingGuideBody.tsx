export function PromotionWritingGuideBody({ text }: { text: string }) {
  return (
    <div className="space-y-4 break-words text-[15px] leading-7 text-ink-2">
      {text.trim().split(/\n{2,}/).map((paragraph, index) => {
        if (paragraph === "---") return <hr key={index} className="border-line" />;
        if (paragraph.startsWith("**") && paragraph.endsWith("**")) {
          return <p key={index}><strong>{paragraph.slice(2, -2)}</strong></p>;
        }
        const lines = paragraph.split("\n");
        if (lines.every((line) => line.startsWith("- "))) {
          return (
            <ul key={index} className="list-disc pl-5">
              {lines.map((line, item) => <li key={item}>{line.slice(2)}</li>)}
            </ul>
          );
        }
        return <p key={index} className="whitespace-pre-line">{paragraph}</p>;
      })}
    </div>
  );
}
