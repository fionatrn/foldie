"use client";

import { useEffect, useRef } from "react";
import { fetchPicture, pastedPictures } from "@/lib/pasted";

/**
 * Takes Ctrl/⌘ + V where it brings pictures copied elsewhere, ahead of the page's own paste, also while a field has the
 * keys: a field can't hold a picture. `onPictures` gets them with the page that was picked as they were pasted.
 */
export function PicturePaste({ pageId, onPictures, onFail }: { pageId: string | null; onPictures: (files: File[], pageId: string | null) => void; onFail: () => void }) {
  // A picture may take a moment to come: it goes on the design as it is by then.
  const latest = useRef({ onPictures, onFail });
  useEffect(() => {
    latest.current = { onPictures, onFail };
  });
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const brought = pastedPictures(e.clipboardData);
      if (!brought) return;
      // The address of a picture is words too: a field being written in keeps it.
      const a = document.activeElement;
      if (typeof brought === "string" && a?.matches("input:not([type=range]), textarea, [contenteditable]")) return;
      e.preventDefault();
      if (typeof brought !== "string") return latest.current.onPictures(brought, pageId);
      fetchPicture(brought).then(
        (file) => latest.current.onPictures([file], pageId),
        () => latest.current.onFail(),
      );
    };
    document.addEventListener("paste", onPaste, true);
    return () => document.removeEventListener("paste", onPaste, true);
  }, [pageId]);
  return null;
}
