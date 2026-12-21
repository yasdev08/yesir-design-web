"use client";
import { AlertDialog as A, Dialog as D } from "radix-ui";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

const overlay = "fixed inset-0 z-50 bg-[#050a18]/60";
const box = "fixed top-1/2 left-1/2 z-[60] max-h-[90dvh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-line bg-panel p-5 text-ink";

export function Dialog({ open, onOpenChange, title, description, children, trigger, wide }: { open?: boolean; onOpenChange?: (o: boolean) => void; title: string; description?: string; children: ReactNode; trigger?: ReactNode; wide?: boolean }) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <D.Trigger asChild>{trigger}</D.Trigger>}
      <D.Portal>
        <D.Overlay className={overlay} />
        <D.Content className={cn(box, wide ? "max-w-2xl" : "max-w-md")} {...(description ? {} : { "aria-describedby": undefined })}>
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <D.Title className="text-lg">{title}</D.Title>
              {description && <D.Description className="mt-1 text-sm text-muted">{description}</D.Description>}
            </div>
            <D.Close asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Close"><X /></Button>
            </D.Close>
          </div>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

export function Confirm({ trigger, title, description, action, onConfirm }: { trigger: ReactNode; title: string; description: string; action: string; onConfirm: () => void }) {
  return (
    <A.Root>
      <A.Trigger asChild>{trigger}</A.Trigger>
      <A.Portal>
        <A.Overlay className={overlay} />
        <A.Content className={cn(box, "max-w-sm")}>
          <A.Title className="text-lg">{title}</A.Title>
          <A.Description className="mt-2 text-sm text-muted">{description}</A.Description>
          <div className="mt-5 flex justify-end gap-2">
            <A.Cancel asChild><Button>Cancel</Button></A.Cancel>
            <A.Action asChild><Button variant="danger" onClick={onConfirm}>{action}</Button></A.Action>
          </div>
        </A.Content>
      </A.Portal>
    </A.Root>
  );
}
