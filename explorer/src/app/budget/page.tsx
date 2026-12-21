import type { Metadata } from "next";
import { Suspense } from "react";
import { Budget } from "@/features/money/Budget";

export const metadata: Metadata = { title: "Budget Planner" };
export default function Page() {
  return (
    <Suspense>
      <Budget />
    </Suspense>
  );
}
