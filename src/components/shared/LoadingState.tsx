export function LoadingState({ variant = "card" }: { variant?: "card" | "table" | "text" }) {
  const base = "animate-pulse bg-surface-secondary rounded-md";

  if (variant === "table") {
    return (
      <tbody>
        {[...Array(5)].map((_, i) => (
          <tr key={i} className="border-b border-border">
            <td className="py-3 px-4"><div className={`${base} h-4 w-3/4`} /></td>
            <td className="py-3 px-4"><div className={`${base} h-4 w-1/2`} /></td>
            <td className="py-3 px-4"><div className={`${base} h-4 w-1/3`} /></td>
            <td className="py-3 px-4"><div className={`${base} h-4 w-1/4`} /></td>
          </tr>
        ))}
      </tbody>
    );
  }

  if (variant === "text") {
    return (
      <div className="space-y-3">
        {[...Array(3)].map((_, i) => (
          <div key={i} className={`${base} h-4 w-3/4`} />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {[...Array(3)].map((_, i) => (
        <div key={i} className={`${base} h-20`} />
      ))}
    </div>
  );
}