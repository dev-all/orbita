import { test } from "node:test";
import assert from "node:assert/strict";
import { installHistoryGuard } from "../src/components/use-history-guard";
async function until(check: () => boolean) { const deadline = Date.now() + 5000; while (!check() && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 5)); assert.ok(check(), "La navegación no llegó al estado esperado"); }
test("Atrás y Adelante conservan la ubicación hasta confirmar y mantienen el estado de Next", async () => {
  const events = new EventTarget(); let cursor = 0; let dirty = false; let proposed: (() => void) | undefined;
  const entries = [{ state: { __NA: true, tree: "initial" } as Record<string, unknown>, url: "https://example.com/" }];
  const history = {
    get state() { return entries[cursor].state; },
    pushState(data: Record<string, unknown>, _unused: string, url: string) { entries.splice(cursor + 1); entries.push({ state: data, url }); cursor++; },
    replaceState(data: Record<string, unknown>, _unused: string, url: string) { entries[cursor] = { state: data, url }; },
    go(delta: number) { setTimeout(() => { cursor += delta; const event = Object.assign(new Event("popstate"), { state: entries[cursor].state }); events.dispatchEvent(event); }, 0); },
  };
  const win = { history, location: { get href() { return entries[cursor].url; } }, setTimeout,
    addEventListener: events.addEventListener.bind(events), removeEventListener: events.removeEventListener.bind(events) } as unknown as Window;
  const cleanup = installHistoryGuard(win, () => dirty, (action) => { proposed = action; });
  win.history.pushState({ __NA: true, tree: "edited" }, "", "https://example.com/admin");
  dirty = true; win.history.go(-1); await until(() => !!proposed);
  assert.equal(win.location.href, "https://example.com/admin"); assert.ok(proposed);
  assert.equal(win.history.state.__NA, true); assert.equal(win.history.state.tree, "edited");
  // Choosing to stay does not execute the proposal.
  proposed = undefined; assert.equal(cursor, 1);
  win.history.go(-1); await until(() => !!proposed); assert.ok(proposed);
  dirty = false; (proposed as unknown as () => void)(); await until(() => win.location.href === "https://example.com/");
  assert.equal(win.location.href, "https://example.com/");
  dirty = true; proposed = undefined; win.history.go(1); await until(() => !!proposed);
  assert.equal(win.location.href, "https://example.com/"); assert.ok(proposed);
  dirty = false; (proposed as unknown as () => void)(); await until(() => win.location.href === "https://example.com/admin");
  assert.equal(win.location.href, "https://example.com/admin");
  // Next can retain a wrapper during Strict Mode replay or hot reload. The
  // cleaned-up guard must become transparent when a fresh one is installed.
  const capturedPush = win.history.pushState; const capturedReplace = win.history.replaceState;
  win.history.pushState = function (this: History, ...args) { capturedPush.apply(this, args); };
  win.history.replaceState = function (this: History, ...args) { capturedReplace.apply(this, args); };
  cleanup(); const cleanupAgain = installHistoryGuard(win, () => dirty, (action) => { proposed = action; });
  win.history.pushState({ __NA: true }, "", "https://example.com/third");
  win.history.go(-1); await until(() => win.location.href === "https://example.com/admin");
  win.history.pushState({ __NA: true }, "", "https://example.com/fourth");
  assert.equal(win.history.state.__orbitaPosition, 2);
  dirty = true; proposed = undefined; win.history.go(-1); await until(() => !!proposed);
  assert.equal(win.location.href, "https://example.com/fourth"); cleanupAgain();
});
