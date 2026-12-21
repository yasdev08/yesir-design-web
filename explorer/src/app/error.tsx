"use client";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="mx-auto max-w-lg p-8">
      <h1 className="text-2xl">This screen crashed</h1>
      <p className="mt-2 text-muted">Your properties are saved in this browser and were not affected. Try again; if it keeps happening, export a backup from Settings.</p>
      <Button variant="primary" className="mt-4" onClick={() => retry()}>Try again</Button>
    </div>
  );
}
