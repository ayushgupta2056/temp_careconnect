import { cn } from "@/lib/utils";

const control =
  "w-full rounded-xl border-[3px] border-border bg-card text-card-foreground px-4 text-base placeholder:text-muted-foreground/80 shadow-brutal-sm transition focus-visible:outline-none focus-visible:ring-0 focus:shadow-brutal focus:-translate-y-px aria-[invalid=true]:border-danger aria-[invalid=true]:bg-danger-bg/30 disabled:opacity-60";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn(control, "h-12", className)} {...props} />;
}

export function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea className={cn(control, "min-h-28 py-3 leading-relaxed", className)} {...props} />;
}

export function Select({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <div className="relative">
      <select className={cn(control, "h-12 appearance-none pr-10", className)} {...props}>
        {children}
      </select>
      <svg aria-hidden viewBox="0 0 20 20" className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2">
        <path d="M5 7l5 6 5-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

export function Label({ className, ...props }: React.ComponentProps<"label">) {
  return <label className={cn("mb-1.5 block text-sm font-bold uppercase tracking-wide", className)} {...props} />;
}

/** Label + control + help + inline error, wired for screen readers. */
export function Field({
  id,
  label,
  required,
  help,
  error,
  className,
  children,
}: {
  id: string;
  label: React.ReactNode;
  required?: boolean;
  help?: React.ReactNode;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <Label htmlFor={id}>
        {label}
        {required ? <span className="ml-0.5 text-danger" aria-hidden> *</span> : <span className="ml-1 font-normal normal-case text-muted-foreground">(optional)</span>}
      </Label>
      {children}
      {help && !error && <p id={`${id}-help`} className="mt-1.5 text-sm text-muted-foreground">{help}</p>}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-danger">
          <svg aria-hidden viewBox="0 0 20 20" className="size-4 shrink-0" fill="currentColor"><path d="M10 2a8 8 0 100 16 8 8 0 000-16zm-.9 4h1.8v6H9.1V6zm0 7.5h1.8v1.8H9.1v-1.8z" /></svg>
          {error}
        </p>
      )}
    </div>
  );
}

/** aria props for a control inside <Field> */
export function fieldAria(id: string, error?: string, help?: unknown) {
  return {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : help ? `${id}-help` : undefined,
  } as const;
}
