"use client";

import { useEffect, useRef, useState } from "react";

export type FinanceSelectOption = { value: string; label: string };

const DEFAULT_BUTTON_CLASS = "flex w-full items-center justify-between gap-2 rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-left text-sm text-white transition hover:border-white/25 disabled:opacity-50";

export function FinanceSelect({
  value,
  options,
  onChange,
  disabled = false,
  placeholder = "Alege",
  className = "",
  buttonClassName,
  menuClassName = "",
  ariaLabel,
}: {
  value: string;
  options: FinanceSelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  buttonClassName?: string;
  menuClassName?: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    if (!open) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
        className={buttonClassName ?? DEFAULT_BUTTON_CLASS}
      >
        <span className={`truncate ${selected ? "" : "text-white/40"}`}>{selected?.label ?? placeholder}</span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`h-3.5 w-3.5 shrink-0 text-white/40 transition ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <ul role="listbox" className={`absolute z-50 mt-1 max-h-60 min-w-full overflow-y-auto rounded-lg border border-white/15 bg-slate-900 py-1 shadow-2xl ${menuClassName}`}>
          {options.map((option) => (
            <li key={option.value}>
              <button
                type="button"
                role="option"
                aria-selected={option.value === value}
                onClick={() => { onChange(option.value); setOpen(false); }}
                className={`block w-full px-3 py-1.5 text-left text-sm transition hover:bg-white/10 ${option.value === value ? "text-cyan-200" : "text-white/80"}`}
              >
                {option.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}