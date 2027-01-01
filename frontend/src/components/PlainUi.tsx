"use client";

import React, { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { HelpCircle } from "lucide-react";
import { GLOSSARY } from "@/lib/plainLanguage";

const DETAIL_KEY = "omnimed_show_technical_detail";

const DetailContext = createContext<boolean>(false);

/** True bila pengguna memilih tampilan "Detail" (untuk tenaga ahli). */
export const useShowDetail = (): boolean => useContext(DetailContext);
export const DetailProvider = DetailContext.Provider;

/** Pilihan tampilan Sederhana/Detail yang diingat di browser ini. */
export function useDetailPreference(): [boolean, (next: boolean) => void] {
  const [showDetail, setShowDetail] = useState(false);
  useEffect(() => {
    setShowDetail(window.localStorage.getItem(DETAIL_KEY) === "1");
  }, []);
  const update = (next: boolean) => {
    setShowDetail(next);
    window.localStorage.setItem(DETAIL_KEY, next ? "1" : "0");
  };
  return [showDetail, update];
}

/** Isi teknis yang hanya muncul di tampilan Detail. */
export function Technical({ children }: { children: React.ReactNode }) {
  return useShowDetail() ? <>{children}</> : null;
}

/** Istilah yang bisa diklik untuk melihat arti sederhananya. */
export function Term({ id, children }: { id: string; children?: React.ReactNode }) {
  const entry = GLOSSARY[id];
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const popupId = useId();

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !wrapRef.current?.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  if (!entry) return <>{children}</>;
  return (
    <span ref={wrapRef} className="relative inline-block">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={popupId}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1 rounded text-left underline decoration-dotted underline-offset-4"
      >
        {children ?? entry.term}
        <HelpCircle aria-hidden className="h-3.5 w-3.5 shrink-0 opacity-70" />
        <span className="sr-only">(lihat arti)</span>
      </button>
      {open && (
        <span
          id={popupId}
          role="note"
          className="absolute left-0 top-full z-30 mt-1 block w-64 max-w-[80vw] rounded-lg border border-slate-300 bg-white p-3 text-left text-sm font-normal normal-case leading-relaxed tracking-normal text-slate-700 shadow-lg"
        >
          <strong className="block text-slate-900">{entry.term}</strong>
          {entry.plain}
        </span>
      )}
    </span>
  );
}
