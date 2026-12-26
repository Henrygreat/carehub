"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";

export type DropdownOption = {
  value: string;
  label: string;
  description?: string;
  badge?: string;
};

interface ResponsiveSelectProps {
  label: string;
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  className?: string;
}

/**
 * Accessible, colourful dropdown that renders as an animated popover on desktop
 * and a thumb-friendly bottom sheet on narrow mobile viewports.
 */
export function ResponsiveSelect({
  label,
  value,
  options,
  onChange,
  className = "",
}: ResponsiveSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = options.find((opt) => opt.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent | TouchEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        className={`flex h-10 w-full items-center justify-between gap-2 rounded-full border bg-white px-4 text-left text-xs font-semibold transition sm:w-auto sm:min-w-[155px] ${
          open
            ? "border-[#1B8754] ring-2 ring-[#1B8754]/15 text-slate-900"
            : "border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50"
        }`}
      >
        <span className="truncate">{selected?.label ?? label}</span>
        <ChevronDown
          size={15}
          className={`shrink-0 text-slate-400 transition-transform duration-200 ${
            open ? "rotate-180 text-[#1B8754]" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <>
          {/* Mobile Bottom Sheet */}
          <div className="fixed inset-0 z-50 flex items-end sm:hidden">
            <div
              className="animate-fade-in fixed inset-0 bg-slate-950/45 backdrop-blur-xs"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />
            <div
              role="listbox"
              aria-label={label}
              className="animate-sheet-up pb-safe relative z-10 w-full rounded-t-3xl bg-white p-4 shadow-2xl"
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200" />
              <div className="mb-2 flex items-center justify-between px-1">
                <p className="text-sm font-bold text-slate-900">{label}</p>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close options"
                  className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="max-h-[60vh] space-y-1 overflow-y-auto">
                {options.map((option) => {
                  const active = option.value === value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => {
                        onChange(option.value);
                        setOpen(false);
                      }}
                      className={`flex min-h-[46px] w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left text-sm font-medium transition ${
                        active
                          ? "bg-[#DCF6E8] font-semibold text-[#146C43]"
                          : "text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate">{option.label}</span>
                        {option.description && (
                          <span className="block truncate text-xs font-normal text-slate-500">
                            {option.description}
                          </span>
                        )}
                      </span>
                      {active && <Check size={17} className="shrink-0 text-[#1B8754]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Desktop Popover */}
          <div
            role="listbox"
            aria-label={label}
            className="animate-dropdown-pop absolute left-0 top-12 z-40 hidden max-h-72 min-w-[210px] overflow-y-auto rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl sm:block"
          >
            {options.map((option) => {
              const active = option.value === value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                    active
                      ? "bg-[#DCF6E8] font-semibold text-[#146C43]"
                      : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <span className="truncate">{option.label}</span>
                  {active && <Check size={14} className="shrink-0 text-[#1B8754]" />}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
