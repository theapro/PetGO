import React from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/* ------------------------------------------------------------------ */
/* Button                                                              */
/* ------------------------------------------------------------------ */

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger" | "amber";
  size?: "sm" | "md" | "lg";
}

export function Button({
  className,
  variant = "primary",
  size = "md",
  type = "button",
  ...props
}: ButtonProps) {
  const variants = {
    primary:
      "bg-teal-700 text-white shadow-[0_1px_2px_rgba(24,125,112,0.25),0_6px_14px_-6px_rgba(24,125,112,0.45)] hover:bg-teal-800 hover:-translate-y-px hover:shadow-[0_1px_2px_rgba(24,125,112,0.25),0_10px_20px_-8px_rgba(24,125,112,0.5)]",
    secondary: "bg-mint text-teal-800 hover:bg-mint-deep",
    outline:
      "border border-slate-200 bg-white text-slate-800 shadow-sm hover:border-slate-300 hover:bg-slate-50",
    ghost: "bg-transparent text-slate-700 hover:bg-slate-100",
    danger: "bg-red-600/95 text-white hover:bg-red-700 hover:-translate-y-px",
    amber: "bg-peach text-slate-900 hover:bg-[#f0baa5] hover:-translate-y-px shadow-sm",
  };
  const sizes = {
    sm: "h-9 px-3.5 text-[13px] rounded-[12px]",
    md: "h-11 px-5 text-sm rounded-[14px]",
    lg: "h-12 px-6 text-[15px] rounded-[16px]",
  };

  return (
    <button
      type={type}
      className={cn(
        "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-semibold transition-all duration-200 ease-out active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/40 focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:pointer-events-none disabled:opacity-50",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Card                                                                */
/* ------------------------------------------------------------------ */

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("rounded-[24px] border border-slate-200/80 bg-white shadow-soft", className)}
      {...props}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Badge                                                               */
/* ------------------------------------------------------------------ */

export function Badge({
  className,
  variant = "default",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  variant?: "default" | "success" | "warning" | "danger" | "info" | "demo";
}) {
  const styles = {
    default: "bg-slate-100 text-slate-700",
    success: "bg-mint text-teal-800",
    warning: "bg-butter text-amber-800",
    danger: "bg-red-50 text-red-700",
    info: "bg-slate-100 text-slate-700",
    demo: "bg-butter-soft text-amber-800",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium leading-none",
        styles[variant],
        className
      )}
      {...props}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Form fields                                                         */
/* ------------------------------------------------------------------ */

const fieldBase =
  "w-full rounded-[14px] border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-[0_1px_1px_rgba(41,47,45,0.02)] transition-all duration-150 placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-600 focus:outline-none focus:ring-4 focus:ring-teal-600/10 disabled:bg-slate-100 disabled:text-slate-500";

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldBase, "flex h-11 py-2", className)} {...props} />;
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea className={cn(fieldBase, "flex min-h-[96px] py-3 leading-relaxed", className)} {...props} />
  );
}

type SelectOption = { value: string; label: React.ReactNode; disabled?: boolean };

function collectOptions(children: React.ReactNode, out: SelectOption[] = []): SelectOption[] {
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    const el = child as React.ReactElement<{ value?: string | number; disabled?: boolean; children?: React.ReactNode }>;
    if (el.type === "option") {
      const label = el.props.children;
      const value = el.props.value !== undefined ? String(el.props.value) : String(label ?? "");
      out.push({ value, label, disabled: el.props.disabled });
    } else if (el.props.children) {
      collectOptions(el.props.children, out);
    }
  });
  return out;
}

/** Custom, fully styled dropdown. API-compatible with a native <select>. */
export function Select({
  className,
  value,
  onChange,
  children,
  disabled,
  id,
  name,
  ...rest
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  const options = collectOptions(children);
  const current = String(value ?? "");
  const selected = options.find((o) => o.value === current) ?? options[0];

  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const pick = (v: string) => {
    setOpen(false);
    onChange?.({ target: { value: v, name }, currentTarget: { value: v, name } } as unknown as React.ChangeEvent<HTMLSelectElement>);
  };

  return (
    <div ref={ref} className={cn("relative", className?.match(/\bw-\S+/) ? className.match(/\bw-\S+/)![0] : "w-full")}>
      <button
        type="button"
        id={id}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={rest["aria-label"]}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          fieldBase,
          "flex h-11 items-center justify-between gap-2 py-2 text-left",
          open && "border-teal-600 ring-4 ring-teal-600/10",
          className?.replace(/\bw-\S+/g, "")
        )}
      >
        <span className={cn("truncate", !current && "text-slate-500")}>{selected?.label}</span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#828B84"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={cn("shrink-0 transition-transform duration-200", open && "rotate-180")}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 max-h-60 animate-pop-in overflow-y-auto rounded-[16px] border border-slate-200/80 bg-white p-1.5 shadow-lg"
        >
          {options.map((o) => (
            <li key={o.value} role="option" aria-selected={o.value === current}>
              <button
                type="button"
                disabled={o.disabled}
                onClick={() => pick(o.value)}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-[10px] px-3 py-2 text-left text-sm transition-colors disabled:opacity-40",
                  o.value === current
                    ? "bg-mint font-medium text-teal-800"
                    : "text-slate-700 hover:bg-slate-100"
                )}
              >
                <span className="truncate">{o.label}</span>
                {o.value === current && <span className="text-teal-700">✓</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function NativeSelect({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        fieldBase,
        "flex h-11 cursor-pointer appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2214%22 height=%2214%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%23828B84%22 stroke-width=%222.2%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[length:14px] bg-[right_14px_center] bg-no-repeat py-2 pr-9",
        className
      )}
      {...props}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Feedback                                                            */
/* ------------------------------------------------------------------ */

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex animate-fade-up flex-col items-center justify-center rounded-[24px] border border-dashed border-slate-300/80 bg-white/60 px-6 py-14 text-center">
      {icon && <div className="mb-3 text-slate-400">{icon}</div>}
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-500">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function AlertBox({
  variant = "info",
  title,
  children,
}: {
  variant?: "info" | "error" | "success" | "warning";
  title?: string;
  children: React.ReactNode;
}) {
  const styles = {
    info: "border-slate-200 bg-slate-100/70 text-slate-800",
    error: "border-red-100 bg-red-50/80 text-red-800",
    success: "border-teal-100 bg-mint text-teal-900",
    warning: "border-amber-100 bg-butter-soft text-amber-900",
  };
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn("animate-fade-up rounded-[16px] border px-4 py-3 text-sm leading-relaxed", styles[variant])}
    >
      {title && <div className="mb-0.5 font-semibold">{title}</div>}
      <div>{children}</div>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-[16px]", className)} />;
}

/* ------------------------------------------------------------------ */
/* Avatar                                                              */
/* ------------------------------------------------------------------ */

export function Avatar({
  src,
  name,
  size = 36,
  className,
}: {
  src?: string | null;
  name: string;
  size?: number;
  className?: string;
}) {
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-mint text-xs font-semibold text-teal-800 ring-2 ring-white",
        className
      )}
      style={{ width: size, height: size }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} className="h-full w-full object-cover" />
      ) : (
        initials
      )}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Modal / drawer (bottom sheet on mobile, centered dialog on desktop) */
/* ------------------------------------------------------------------ */

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button
        type="button"
        aria-label="Yopish"
        onClick={onClose}
        className="absolute inset-0 animate-fade-up bg-slate-900/30 backdrop-blur-[2px]"
      />
      <div className="relative flex max-h-[88vh] w-full animate-slide-up flex-col rounded-t-[28px] bg-white shadow-lg sm:max-w-md sm:rounded-[24px]">
        <div className="flex items-center justify-between px-6 pb-2 pt-5">
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200"
          >
            ✕
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-3">{children}</div>
        {footer && <div className="border-t border-slate-100 px-6 py-4">{footer}</div>}
      </div>
    </div>
  );
}
