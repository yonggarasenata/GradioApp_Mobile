import { ArrowDown, ArrowUp } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { STATUSES, type Status } from "@/lib/admin-data";
import { cn } from "@/lib/utils";

export function StatusBadge({ status }: { status: Status }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "shrink-0 border-transparent font-medium capitalize",
        status === "published" && "bg-primary/10 text-primary",
        status === "draft" && "bg-highlight/30 text-highlight-foreground",
        status === "archived" && "bg-muted text-muted-foreground",
      )}
    >
      {status}
    </Badge>
  );
}

export function StatusSelect({ id, value, onChange }: { id: string; value: Status; onChange: (status: Status) => void }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as Status)}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {STATUSES.map((s) => (
          <SelectItem key={s.value} value={s.value}>
            {s.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function Field({ id, label, hint, children, className }: { id: string; label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function MoveButtons({ label, canUp, canDown, onUp, onDown }: { label: string; canUp: boolean; canDown: boolean; onUp: () => void; onDown: () => void }) {
  return (
    <div className="flex shrink-0">
      <Button type="button" variant="ghost" size="icon" disabled={!canUp} onClick={onUp} aria-label={`Move ${label} up`}>
        <ArrowUp className="size-4" />
      </Button>
      <Button type="button" variant="ghost" size="icon" disabled={!canDown} onClick={onDown} aria-label={`Move ${label} down`}>
        <ArrowDown className="size-4" />
      </Button>
    </div>
  );
}

export function errorText(error: unknown, fallback: string): string {
  const message = error instanceof Error ? error.message : "";
  if (/duplicate key/i.test(message)) return "That value is already used. Choose another one.";
  if (/row-level security|permission denied/i.test(message)) return "Only administrators can change content.";
  return fallback;
}
