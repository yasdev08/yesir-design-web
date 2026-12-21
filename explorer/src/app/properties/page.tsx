import type { Metadata } from "next";
import { Suspense } from "react";
import { MyProperties } from "@/features/properties/MyProperties";

export const metadata: Metadata = { title: "My Properties" };
export default function Page() {
  return (
    <Suspense>
      <MyProperties />
    </Suspense>
  );
}
