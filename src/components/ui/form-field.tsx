import type { ReactNode } from "react";

type FormFieldProps = {
  label: string;
  htmlFor?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
};

export function FormField({ label, htmlFor, hint, required, children }: FormFieldProps) {
  return (
    <div className="space-y-2.5">
      <label htmlFor={htmlFor} className="block text-sm font-semibold leading-5 text-[var(--ink)]">
        {label} {required && <span className="text-violet-600" aria-hidden="true">*</span>}
      </label>
      {children}
      {hint && <p className="text-xs leading-5 text-[var(--ink-soft)]">{hint}</p>}
    </div>
  );
}
