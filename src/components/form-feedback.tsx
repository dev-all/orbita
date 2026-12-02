"use client";
import { useId, useState } from "react";
import type { ZodIssue } from "zod";

export function useFormFeedback() {
  const id = useId();
  const [errors, setErrors] = useState<Record<string, string>>({});
  function report(form: HTMLFormElement, issues: ZodIssue[], resolve: (path: PropertyKey[]) => string = (path) => String(path[0] ?? "")) {
    const next: Record<string, string> = {};
    for (const issue of issues) {
      const name = resolve(issue.path); const control = form.elements.namedItem(name);
      const label = control instanceof HTMLElement && "labels" in control ? (control as HTMLInputElement).labels?.[0]?.textContent?.trim() : "";
      const message = /^(Invalid|Too |Expected|Unrecognized)/.test(issue.message)
        ? `Revisá ${label?.toLowerCase() || "este dato"}.` : issue.message;
      if (!next[name]) next[name] = message;
    }
    setErrors(next);
    requestAnimationFrame(() => {
      const first = Object.keys(next).map((name) => form.elements.namedItem(name)).find((control) => control instanceof HTMLElement);
      if (first instanceof HTMLElement) { first.focus(); first.scrollIntoView({ block: "center", behavior: "smooth" }); }
    });
  }
  function validateField(name: string, issues: ZodIssue[]) {
    setErrors((previous) => {
      const next = { ...previous };
      if (issues.length) next[name] = issues[0].message;
      else delete next[name];
      return next;
    });
  }
  return { errors, report, validateField, clear: () => setErrors({}), attributes: (name: string) => ({
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${id}-${name}` : undefined,
  }), summary: <>{!!Object.keys(errors).length && <div className="form-error-summary" role="alert"><strong>Revisá los campos señalados antes de continuar.</strong>
    <ul>{Object.entries(errors).map(([name, message]) => <li key={name} id={`${id}-${name}`}>{message}</li>)}</ul></div>}</> };
}
