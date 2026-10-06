import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Two-click confirmation: first click arms, second click (within 4s) runs. */
export function ConfirmButton({
  onConfirm,
  children,
  confirmLabel = "Toque de novo para confirmar",
  className,
}: {
  onConfirm: () => void;
  children: ReactNode;
  confirmLabel?: string;
  className?: string;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      type="button"
      onClick={() => (armed ? (setArmed(false), onConfirm()) : setArmed(true))}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold transition-colors",
        armed
          ? "bg-destructive text-destructive-foreground"
          : "bg-muted text-destructive hover:bg-secondary",
        className,
      )}
    >
      {armed ? confirmLabel : children}
    </button>
  );
}
