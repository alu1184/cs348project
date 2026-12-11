"use client";

// Shared building blocks so every panel uses the same spacing, corners,
// colors and focus behaviour. Colors come from the tokens in globals.css.

import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { CloseIcon, DotsIcon } from "@/app/components/ui/icons";

function cx(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

export { cx };

// ---------- Button ----------

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "danger-outline";
type ButtonSize = "sm" | "md";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-accent text-white hover:bg-accent-hover",
  secondary: "border border-line-strong bg-surface text-fg hover:bg-subtle",
  ghost: "text-fg-muted hover:bg-subtle hover:text-fg",
  danger: "bg-danger text-white hover:bg-danger-hover",
  "danger-outline": "border border-line-strong bg-surface text-danger-fg hover:bg-danger-soft",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "h-8 gap-1.5 px-2.5 text-xs",
  md: "h-9 gap-2 px-3.5 text-sm",
};

export function buttonClass(variant: ButtonVariant = "secondary", size: ButtonSize = "md", extra?: string) {
  return cx(
    "inline-flex shrink-0 items-center justify-center rounded-lg font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50",
    BUTTON_VARIANTS[variant],
    BUTTON_SIZES[size],
    extra
  );
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

export function Button({ variant = "secondary", size = "md", className, type = "button", ...rest }: ButtonProps) {
  return <button type={type} className={buttonClass(variant, size, className)} {...rest} />;
}

// ---------- Card ----------

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section className={cx("rounded-xl border border-line bg-surface shadow-card", className)}>{children}</section>
  );
}

export function CardHeader({
  title,
  description,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 flex-1">
        <h2 className="text-base font-semibold text-fg">{title}</h2>
        {description && <div className="mt-0.5 max-w-2xl text-sm text-fg-muted">{description}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

// ---------- Badge ----------

export type Tone = "neutral" | "info" | "pro" | "warn" | "success" | "danger" | "orange";

const TONES: Record<Tone, string> = {
  neutral: "bg-neutral-soft text-neutral-fg",
  info: "bg-info-soft text-info-fg",
  pro: "bg-pro-soft text-pro-fg",
  warn: "bg-warn-soft text-warn-fg",
  success: "bg-success-soft text-success-fg",
  danger: "bg-danger-soft text-danger-fg",
  orange: "bg-orange-soft text-orange-fg",
};

export function toneClass(tone: Tone) {
  return TONES[tone];
}

export function Badge({ tone = "neutral", className, children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        TONES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

// Application statuses, in pipeline order, with one color each.
export const STATUS_TONES: Record<string, Tone> = {
  Applied: "info",
  OA: "pro",
  Interview: "warn",
  Offer: "success",
  Rejected: "danger",
  Withdrawn: "neutral",
};

// Solid colors for the pipeline bar (same hues as the status badges).
export const STATUS_BAR_COLORS: Record<string, string> = {
  Applied: "bg-blue-500",
  OA: "bg-violet-500",
  Interview: "bg-amber-500",
  Offer: "bg-emerald-500",
  Rejected: "bg-red-400",
  Withdrawn: "bg-slate-400",
};

export function StatusPill({ status }: { status: string }) {
  return <Badge tone={STATUS_TONES[status] ?? "neutral"}>{status}</Badge>;
}

// ---------- Alerts ----------

export function Notice({
  tone = "info",
  children,
  onDismiss,
}: {
  tone?: "info" | "success" | "warn" | "danger";
  children: ReactNode;
  onDismiss?: () => void;
}) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cx("flex items-start justify-between gap-3 rounded-lg px-3 py-2 text-sm", TONES[tone])}
    >
      <div className="min-w-0">{children}</div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="shrink-0 opacity-70 hover:opacity-100">
          <CloseIcon />
        </button>
      )}
    </div>
  );
}

// ---------- Form fields ----------

export const inputClass =
  "h-9 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-fg placeholder:text-fg-subtle";

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx("block text-sm", className)}>
      <span className="mb-1 block text-xs font-medium text-fg-muted">{label}</span>
      {children}
    </label>
  );
}

// ---------- Popover menu ----------

// Closes on outside click and Escape. `align` picks which edge lines up
// with the trigger.
export function useDismiss(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function onPointer(e: PointerEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);
  return ref;
}

export type MenuItem = {
  label: string;
  onSelect: () => void;
  danger?: boolean;
  hint?: string;
};

export function Menu({
  items,
  label = "More actions",
  trigger,
  align = "right",
}: {
  items: (MenuItem | "divider")[];
  label?: string;
  trigger?: ReactNode;
  align?: "left" | "right";
}) {
  // Fixed position computed from the trigger, so the menu is never clipped
  // by a scrolling container (like the applications table). It opens
  // upwards when there is not enough room below.
  const [position, setPosition] = useState<React.CSSProperties | null>(null);
  const close = useCallback(() => setPosition(null), []);
  const ref = useDismiss(position !== null, close);

  useEffect(() => {
    if (position === null) return;
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [position, close]);

  function toggle(button: HTMLElement) {
    if (position !== null) {
      close();
      return;
    }
    const rect = button.getBoundingClientRect();
    const roomBelow = window.innerHeight - rect.bottom;
    setPosition({
      ...(roomBelow < 260 ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
      ...(align === "right" ? { right: window.innerWidth - rect.right } : { left: rect.left }),
    });
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={position !== null}
        onClick={(e) => {
          e.stopPropagation();
          toggle(e.currentTarget);
        }}
        className={trigger ? undefined : "inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted hover:bg-subtle hover:text-fg"}
      >
        {trigger ?? <DotsIcon />}
      </button>
      {position !== null && (
        <div
          role="menu"
          style={position}
          className="fixed z-50 min-w-[12rem] rounded-xl border border-line bg-surface p-1 shadow-pop"
        >
          {items.map((item, i) =>
            item === "divider" ? (
              <div key={`d${i}`} className="my-1 border-t border-line" />
            ) : (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                onClick={(e) => {
                  e.stopPropagation();
                  close();
                  item.onSelect();
                }}
                className={cx(
                  "flex w-full flex-col items-start rounded-lg px-3 py-2 text-left text-sm hover:bg-subtle",
                  item.danger ? "text-danger-fg" : "text-fg"
                )}
              >
                {item.label}
                {item.hint && <span className="text-xs text-fg-subtle">{item.hint}</span>}
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}

// ---------- Side drawer ----------

export function Drawer({
  title,
  subtitle,
  onClose,
  children,
  labelledBy = "drawer-title",
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  labelledBy?: string;
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className="relative flex h-full w-full max-w-lg flex-col border-l border-line bg-surface shadow-pop"
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 id={labelledBy} className="text-base font-semibold text-fg">
              {title}
            </h2>
            {subtitle && <div className="mt-1 text-sm text-fg-muted">{subtitle}</div>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-fg-muted hover:bg-subtle hover:text-fg"
          >
            <CloseIcon />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

// ---------- Empty state ----------

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <p className="text-sm font-medium text-fg">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-fg-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// ---------- Dates ----------

// "Oct 20" for this year, "Oct 20, 2025" otherwise. Plain YYYY-MM-DD values
// are read as local dates so they never shift by a day.
export function formatShortDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(Number(value.slice(0, 4)), Number(value.slice(5, 7)) - 1, Number(value.slice(8, 10)))
    : new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

// "just now", "5 min ago", "3 h ago", "2 days ago", or a short date.
export function formatRelative(value: string | null | undefined): string {
  if (!value) return "never";
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.round(diff / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  return formatShortDate(value);
}
