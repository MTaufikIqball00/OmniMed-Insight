"use client";

import React from "react";
import { Check } from "lucide-react";

export type CaseStepTarget = "workspace" | "reports";

interface CaseStepsProps {
  hasImage: boolean;
  hasAnalysis: boolean;
  hasReport: boolean;
  isReviewed: boolean;
  onGo: (target: CaseStepTarget) => void;
}

/** Menunjukkan sudah sampai mana sebuah kasus dan apa langkah berikutnya. */
export default function CaseSteps({
  hasImage,
  hasAnalysis,
  hasReport,
  isReviewed,
  onGo,
}: CaseStepsProps) {
  const steps: Array<{ label: string; hint: string; done: boolean; target: CaseStepTarget }> = [
    { label: "Unggah gambar", hint: "Foto rontgen atau MRI", done: hasImage, target: "workspace" },
    { label: "Minta AI membaca", hint: "AI menandai area penting", done: hasAnalysis, target: "workspace" },
    { label: "Buat draf laporan", hint: "Disusun otomatis", done: hasReport, target: "reports" },
    { label: "Diputuskan dokter", hint: "Sahkan atau tolak", done: isReviewed, target: "reports" },
  ];
  const current = steps.findIndex((s) => !s.done);

  return (
    <ol aria-label="Langkah kasus" className="grid grid-cols-2 gap-2 lg:grid-cols-4">
      {steps.map((s, i) => {
        const isCurrent = i === current;
        return (
          <li key={s.label}>
            <button
              type="button"
              onClick={() => onGo(s.target)}
              aria-current={isCurrent ? "step" : undefined}
              className={`flex h-full w-full items-center gap-3 rounded-lg border p-3 text-left ${
                isCurrent
                  ? "border-sky-600 bg-sky-50"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                  s.done
                    ? "bg-emerald-700 text-white"
                    : isCurrent
                    ? "bg-sky-700 text-white"
                    : "bg-slate-200 text-slate-700"
                }`}
              >
                {s.done ? <Check aria-hidden className="h-4 w-4" /> : i + 1}
              </span>
              <span>
                <span className="block text-sm font-semibold text-slate-900">
                  {s.label}
                  {s.done && <span className="sr-only"> (selesai)</span>}
                </span>
                <span className="block text-xs text-slate-600">
                  {isCurrent ? "Langkah berikutnya" : s.hint}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
