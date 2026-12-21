"use client";
import { Slider as RSlider, Switch as RSwitch, ToggleGroup, Tooltip as RTooltip } from "radix-ui";
import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { clamp, cn, formatNumber, round } from "@/lib/utils";

const field = "h-9 w-full min-w-0 rounded-md border border-line-strong bg-panel px-2.5 text-sm text-ink placeholder:text-muted";

export const Input = ({ className, ...p }: ComponentProps<"input">) => <input className={cn(field, className)} {...p} />;
export const Textarea = ({ className, ...p }: ComponentProps<"textarea">) => <textarea className={cn(field, "h-auto min-h-24 py-2 leading-relaxed", className)} {...p} />;
export const Select = ({ className, ...p }: ComponentProps<"select">) => <select className={cn(field, "pr-7", className)} {...p} />;

export function Field({ label, hint, error, children, className }: { label: string; hint?: ReactNode; error?: string; children: (id: string) => ReactNode; className?: string }) {
  const id = useId();
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="mb-1 block text-[13px] font-medium">{label}</label>
      {children(id)}
      {error ? <p role="alert" className="mt-1 text-xs text-bad">{error}</p> : hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

/** Number box that keeps what you type until you leave it, then clamps. Accepts a decimal comma. */
export function NumberInput({ value, onCommit, min = 0, max = 1e9, step = 1, unit, id, label, className, decimals, disabled }: {
  value: number; onCommit: (v: number) => void; min?: number; max?: number; step?: number; unit?: string; id?: string; label?: string; className?: string; decimals?: number; disabled?: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (decimals !== undefined ? value.toFixed(decimals) : unit === "DA" ? formatNumber(value) : String(round(value, 0.001)));
  const commit = (raw: string) => {
    setDraft(null);
    const v = Number(raw.replace(/[\s\u202f]/g, "").replace(",", "."));
    if (raw.trim() !== "" && Number.isFinite(v)) {
      const next = clamp(v, min, max);
      if (Math.abs(next - value) > 1e-9) onCommit(next);
    }
  };
  return (
    <span className={cn("relative block", className)}>
      <input
        id={id}
        aria-label={label}
        inputMode="decimal"
        autoComplete="off"
        disabled={disabled}
        className={cn(field, "num disabled:opacity-50", unit && (unit.length > 2 ? "pr-16" : unit.length > 1 ? "pr-9" : "pr-6"))}
        value={shown}
        onChange={(e) => setDraft(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={(e) => draft !== null && commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            // Confirm the number without submitting the form around it.
            e.preventDefault();
            commit(e.currentTarget.value);
          }
          if (e.key === "Escape") setDraft(null);
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            setDraft(null);
            onCommit(clamp(round(value + (e.key === "ArrowUp" ? step : -step) * (e.shiftKey ? 10 : 1), 0.001), min, max));
          }
        }}
      />
      {unit && <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-xs text-muted">{unit}</span>}
    </span>
  );
}

export function Slider({ value, onChange, onStart, min, max, step, label }: { value: number; onChange: (v: number) => void; onStart?: () => void; min: number; max: number; step: number; label: string }) {
  return (
    <RSlider.Root className="relative flex h-6 touch-none items-center select-none" value={[value]} min={min} max={max} step={step} onPointerDown={onStart} onValueChange={([v]) => onChange(v)}>
      <RSlider.Track className="relative h-1 grow rounded-full bg-line-strong/60">
        <RSlider.Range className="absolute h-full rounded-full bg-accent" />
      </RSlider.Track>
      <RSlider.Thumb aria-label={label} className="block size-4 rounded-full border-2 border-accent bg-white" />
    </RSlider.Root>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  const id = useId();
  return (
    <div className="flex min-h-8 items-center justify-between gap-3">
      <label htmlFor={id} className="text-sm">{label}</label>
      <RSwitch.Root id={id} checked={checked} onCheckedChange={onChange} className="h-5 w-9 shrink-0 rounded-full bg-line-strong p-0.5 transition-colors data-[state=checked]:bg-accent">
        <RSwitch.Thumb className="block size-4 rounded-full bg-white transition-transform data-[state=checked]:translate-x-4" />
      </RSwitch.Root>
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode; title?: string }[]; label: string; className?: string }) {
  return (
    <ToggleGroup.Root type="single" aria-label={label} value={value} onValueChange={(v) => v && onChange(v as T)} className={cn("inline-flex rounded-md border border-line-strong bg-panel p-0.5", className)}>
      {options.map((o) => (
        <ToggleGroup.Item key={o.value} value={o.value} title={o.title} aria-label={o.title} className="inline-flex h-7 flex-1 items-center justify-center gap-1.5 rounded-[5px] px-2.5 text-[13px] font-medium whitespace-nowrap text-muted transition-colors hover:text-ink data-[state=on]:bg-accent data-[state=on]:text-white [&_svg]:size-4">
          {o.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}

export function Tip({ text, children, side = "bottom" }: { text: string; children: ReactNode; side?: "top" | "bottom" | "left" | "right" }) {
  return (
    <RTooltip.Root>
      <RTooltip.Trigger asChild>{children}</RTooltip.Trigger>
      <RTooltip.Portal>
        <RTooltip.Content side={side} sideOffset={6} className="z-[70] max-w-64 rounded-md bg-navy px-2.5 py-1.5 text-xs text-white">{text}</RTooltip.Content>
      </RTooltip.Portal>
    </RTooltip.Root>
  );
}
