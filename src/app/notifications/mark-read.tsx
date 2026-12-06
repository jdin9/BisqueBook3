"use client";

import { useEffect } from "react";
import { markNotificationsRead } from "./actions";

/** Once the list has been looked at, mark it all read (the page still shows what was new this time). */
export function MarkRead() {
  useEffect(() => {
    const t = window.setTimeout(() => { void markNotificationsRead(); }, 800);
    return () => window.clearTimeout(t);
  }, []);
  return null;
}
