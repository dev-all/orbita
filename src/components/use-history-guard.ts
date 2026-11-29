"use client";
import { useEffect, useRef } from "react";

// Keep Next's own history state intact. Undo a traversal before asking, so a
// cancelled Back/Forward never unmounts the edited form or changes its values.
export function useHistoryGuard(dirty: boolean, confirm: (action: () => void) => void) {
  const latest = useRef({ dirty, confirm });
  useEffect(() => { latest.current = { dirty, confirm }; }, [dirty, confirm]);
  useEffect(() => installHistoryGuard(window, () => latest.current.dirty, (action) => latest.current.confirm(action)), []);
}

export function installHistoryGuard(win: Window, isDirty: () => boolean, confirm: (action: () => void) => void) {
    const history = win.history;
    const field = "__orbitaPosition";
    let position: number = Number.isInteger(history.state?.[field]) ? history.state[field] : 0;
    let restoring: { position: number; delta: number } | null = null;
    let approved = false;
    let active = true;
    const originalPush = history.pushState; const originalReplace = history.replaceState;
    const push: History["pushState"] = function (this: History, data, unused, url) {
      if (!active) { originalPush.call(this, data, unused, url); return; }
      const next = position + 1; originalPush.call(this, { ...data, [field]: next }, unused, url); position = next;
    };
    const replace: History["replaceState"] = function (this: History, data, unused, url) {
      if (!active) { originalReplace.call(this, data, unused, url); return; }
      originalReplace.call(this, { ...data, [field]: position }, unused, url);
    };
    history.pushState = push; history.replaceState = replace;
    replace.call(history, history.state, "", win.location.href);
    const pop = (event: PopStateEvent) => {
      if (!active) return;
      const target = event.state?.[field];
      if (!Number.isInteger(target)) return; // Cross-document travel uses beforeunload.
      if (restoring) {
        event.stopImmediatePropagation();
        const previous = restoring;
        if (target !== previous.position) { history.go(previous.position - target); return; }
        position = target; restoring = null;
        confirm(() => { approved = true; win.setTimeout(() => history.go(previous.delta), 0); });
        return;
      }
      if (approved || !isDirty()) { approved = false; position = target; return; }
      const delta = target - position;
      if (!delta) return;
      event.stopImmediatePropagation(); restoring = { position, delta }; history.go(-delta);
    };
    win.addEventListener("popstate", pop, true);
    return () => {
      active = false;
      win.removeEventListener("popstate", pop, true);
      if (history.pushState === push) history.pushState = originalPush;
      if (history.replaceState === replace) history.replaceState = originalReplace;
    };
}
