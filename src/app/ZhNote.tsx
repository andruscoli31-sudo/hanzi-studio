// Parola cinese decorativa accanto a un titolo: nascosta agli screen reader, solo caratteri semplificati.
export function ZhNote({ text }: { text: string }) {
  return (
    <span className="zh-note" aria-hidden="true" lang="zh-CN">
      {text}
    </span>
  );
}
