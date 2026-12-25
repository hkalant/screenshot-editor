"use client";

import { useEffect } from "react";
import { isTextTarget } from "@/lib/dom";

/**
 * Keeps Backspace from leaving the editor. Some browsers (Vivaldi, or others
 * with an extension) go back a page when a page has no use for the key, and
 * forward with Shift, so a press with nothing to delete would close the
 * editor. Text fields still get it.
 */
export function useKeepBackspace() {
  useEffect(() => {
    const keep = (event: KeyboardEvent) => {
      if (!event.defaultPrevented && !isTextTarget(event.target))
        event.preventDefault();
    };
    // The editor's own listeners skip a press that is already prevented, so
    // this one has to come after them all: it is put last in line again as
    // each press comes in.
    const onKeyDown = (event: KeyboardEvent) => {
      window.removeEventListener("keydown", keep);
      if (event.key !== "Backspace") return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      window.addEventListener("keydown", keep, { once: true });
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keydown", keep);
    };
  }, []);
}
