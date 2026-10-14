"use client";
import { useEffect, type RefObject } from "react";
export function useModalFocus(open: boolean, root: RefObject<HTMLElement | null>, onClose: () => void) {
  useEffect(() => {
    if (!open || !root.current) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow; const inerted: { element: HTMLElement; value: boolean }[] = [];
    // Query DOM siblings independently rather than mutating anything reached
    // through the ref argument (which React's compiler treats as immutable).
    for (const sibling of document.querySelectorAll<HTMLElement>("body *")) {
      if (sibling.parentElement?.contains(root.current) && !sibling.contains(root.current) && !root.current.contains(sibling)) {
        inerted.push({ element: sibling, value: sibling.inert }); sibling.inert = true;
      }
    }
    document.body.style.overflow = "hidden";
    const controls = () => Array.from(root.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]') || []).filter((item) => item.getClientRects().length > 0);
    (root.current.querySelector<HTMLElement>("[data-autofocus]") || controls()[0] || root.current).focus();
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") { event.preventDefault(); onClose(); } if (event.key !== "Tab") return; const list = controls(); if (!list.length) { event.preventDefault(); root.current?.focus(); return; } const first = list[0]; const last = list[list.length - 1]; if (event.shiftKey && (document.activeElement === first || document.activeElement === root.current)) { event.preventDefault(); last.focus(); } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === root.current)) { event.preventDefault(); first.focus(); } };
    const guard = (event: FocusEvent) => { if (event.target instanceof Node && !root.current?.contains(event.target)) root.current?.focus(); };
    document.addEventListener("keydown", key); document.addEventListener("focusin", guard);
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("focusin", guard); document.body.style.overflow = overflow; for (const entry of inerted) entry.element.inert = entry.value; requestAnimationFrame(() => previous?.isConnected && previous.focus()); };
  }, [open, root, onClose]);
}
