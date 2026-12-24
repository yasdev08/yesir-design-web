"use client";

import { useEffect } from "react";
import { firstUtmSource } from "@/lib/first-utm";

/** Remembers where the visit came from, so a form sent later can say so. */
export function FirstUtm() {
  useEffect(() => {
    firstUtmSource();
  }, []);
  return null;
}
