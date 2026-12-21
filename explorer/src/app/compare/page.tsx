import type { Metadata } from "next";
import { Suspense } from "react";
import { Compare } from "@/features/Compare";

export const metadata: Metadata = { title: "Compare" };
export default function Page() {
  return (
    <Suspense>
      <Compare />
    </Suspense>
  );
}
