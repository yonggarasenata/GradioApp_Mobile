import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-9", className)} aria-hidden="true">
      <rect width="64" height="64" rx="16" className="fill-primary" />
      <path d="M42.5 24.5a12 12 0 1 0 1.9 11.5H33" fill="none" className="stroke-highlight" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Brand({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <BrandMark />
      <span className="grid leading-tight">
        <span className="text-base font-semibold tracking-tight">Gradio</span>
        <span className="text-xs text-muted-foreground">Admin Dashboard</span>
      </span>
    </span>
  );
}
