import type { ReactNode } from "react";

export function Eyebrow({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return <p className={`eyebrow ${dark ? "text-blue-on-dark" : "text-blue"}`}>{children}</p>;
}

export function H2({ children, id, className = "" }: { children: ReactNode; id?: string; className?: string }) {
  return (
    <h2
      id={id}
      className={`mt-4 max-w-[20ch] font-display text-[clamp(2rem,6vw,3.6rem)] font-extrabold leading-[1.02] tracking-[-0.025em] ${className}`}
    >
      {children}
    </h2>
  );
}

export const wrap = "mx-auto w-full max-w-6xl px-5 sm:px-8";
