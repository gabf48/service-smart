"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type FinanceSelectOption = { value: string; label: string };

const DEFAULT_BUTTON_CLASS = "flex w-full items-center justify-between gap-2 rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-left text-sm text-white transition hover:border-white/25 disabled:opacity-50";

type MenuPosition = { left: number; top?: number; bottom?: number; minWidth: number };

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
  const [query, setQuery] = useState("");
  const [position, setPosition] = useState<MenuPosition | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const selected = options.find((option) => option.value === value);
  const searchable = options.length > 8;
  const normalizedQuery = query.trim().toLowerCase();
  const visibleOptions = searchable && normalizedQuery
    ? options.filter((option) => option.label.toLowerCase().includes(normalizedQuery))
    : options;

  // The menu is rendered fixed to the viewport so scrollable modal containers
  // cannot clip it; flip upward when there is no room below the button.
  const updatePosition = useCallback(() => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUp = spaceBelow < 260 && spaceAbove > spaceBelow;
    setPosition({
      left: Math.max(8, Math.min(rect.left, window.innerWidth - rect.width - 8)),
      minWidth: rect.width,
      ...(openUp
        ? { bottom: window.innerHeight - rect.top + 4 }
        : { top: rect.bottom + 4 }),
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const reposition = () => updatePosition();
    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [open, updatePosition]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => {
          setQuery("");
          updatePosition();
          setOpen((prev) => !prev);
        }}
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
        <div
          className="fixed z-50 rounded-lg border border-white/15 bg-slate-900 shadow-2xl"
          style={{
            left: position?.left,
            top: position?.top,
            bottom: position?.bottom,
            minWidth: position?.minWidth,
            visibility: position ? undefined : "hidden",
          }}
        >
          {searchable && (
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && visibleOptions.length > 0) {
                  event.preventDefault();
                  onChange(visibleOptions[0].value);
                  setOpen(false);
                }
              }}
              placeholder="Caută..."
              aria-label="Filtrează opțiunile"
              className="w-full border-b border-white/10 bg-transparent px-3 py-2 text-sm text-white placeholder:text-white/35 focus:outline-none"
            />
          )}
          <ul role="listbox" className={`max-h-60 overflow-y-auto py-1 ${menuClassName}`}>
            {visibleOptions.length === 0 ? (
              <li className="px-3 py-2 text-sm text-white/40">Niciun rezultat</li>
            ) : visibleOptions.map((option) => (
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
        </div>
      )}
    </div>
  );
}