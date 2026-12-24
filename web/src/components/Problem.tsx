export function Problem({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <p role="alert" className="dunari-problem">
      {text}
    </p>
  );
}
