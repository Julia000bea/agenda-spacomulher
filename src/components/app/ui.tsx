import type { ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Status } from "@/lib/types";

export function Btn({
  variant = "primary",
  className,
  ...p
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "soft" | "ghost" }) {
  return (
    <button
      {...p}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-semibold transition active:scale-[0.97] disabled:opacity-50",
        variant === "primary" && "bg-primary text-primary-foreground shadow-sm hover:opacity-90",
        variant === "soft" && "bg-secondary text-secondary-foreground hover:opacity-90",
        variant === "ghost" && "text-muted-foreground hover:bg-muted",
        className,
      )}
    />
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-semibold">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

export function ErrorMsg({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
      {children}
    </p>
  );
}

export function NotesBadge({ notes, full }: { notes: string; full?: boolean }) {
  if (!notes.trim()) return null;
  return (
    <span className="chip bg-alert text-alert-foreground" title={notes}>
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
      <span className={full ? "" : "max-w-[14rem] truncate"}>{notes}</span>
    </span>
  );
}

const statusMap: Record<Status, [string, string]> = {
  agendado: ["Agendado", "bg-secondary text-secondary-foreground"],
  concluido: ["Concluído", "bg-success text-success-foreground"],
  cancelado: ["Cancelado", "bg-muted text-muted-foreground line-through"],
};
export function StatusChip({ status }: { status: Status }) {
  const [l, c] = statusMap[status];
  return <span className={cn("chip", c)}>{l}</span>;
}

export function PageTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-3">
      <h1 className="text-3xl font-semibold">{children}</h1>
      {action}
    </div>
  );
}
