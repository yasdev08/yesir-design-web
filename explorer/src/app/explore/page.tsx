import type { Metadata } from "next";
import { Suspense } from "react";
import { Explore } from "@/features/properties/Explore";

export const metadata: Metadata = { title: "Explore Properties" };
export default function Page() {
  return (
    <Suspense>
      <Explore />
    </Suspense>
  );
}
