import type { Metadata } from "next";
import { Suspense } from "react";
import { StudioPage } from "@/studio/ui/StudioPage";

export const metadata: Metadata = { title: "3D Studio" };
export default function Page() {
  return (
    <Suspense>
      <StudioPage />
    </Suspense>
  );
}
