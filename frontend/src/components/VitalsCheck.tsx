"use client";

import React from "react";
import { ArrowDown, ArrowUp, Check } from "lucide-react";
import { normalRange, VitalReading } from "@/lib/plainLanguage";

interface VitalsCheckProps {
  readings: VitalReading[];
  selected: string;
  onSelect: (variable: string) => void;
}

const LEVEL = {
  low: { text: "Di bawah normal", icon: ArrowDown, box: "border-rose-300 bg-rose-50", ink: "text-rose-800" },
  high: { text: "Di atas normal", icon: ArrowUp, box: "border-rose-300 bg-rose-50", ink: "text-rose-800" },
  normal: { text: "Normal", icon: Check, box: "border-slate-200 bg-white", ink: "text-emerald-800" },
} as const;

/** Nilai terakhir tiap tanda vital dibandingkan dengan rentang normal. */
export default function VitalsCheck({ readings, selected, onSelect }: VitalsCheckProps) {
  const abnormal = readings.filter((r) => r.level !== "normal").length;

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-base font-bold text-slate-900">Kondisi tubuh pasien sekarang</h3>
      <p className="mt-1 text-sm text-slate-700">
        {readings.length === 0
          ? "Belum ada pengukuran untuk pasien ini."
          : abnormal === 0
          ? `Semua ${readings.length} pengukuran terakhir berada di rentang normal.`
          : `${abnormal} dari ${readings.length} pengukuran terakhir berada di luar rentang normal.`}{" "}
        {readings.length > 0 && "Klik salah satu untuk melihat grafiknya."}
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {readings.map((r) => {
          const lv = LEVEL[r.level];
          const Icon = lv.icon;
          return (
            <button
              key={r.variable}
              type="button"
              onClick={() => onSelect(r.variable)}
              aria-pressed={selected === r.variable}
              title={r.info.meaning}
              className={`flex flex-col items-start rounded-lg border p-3 text-left ${lv.box} ${
                selected === r.variable ? "ring-2 ring-sky-600" : ""
              }`}
            >
              <span className="block text-xs font-medium text-slate-700">{r.info.name}</span>
              <span className="mt-1 block text-xl font-bold text-slate-900">
                {r.value.toLocaleString("id-ID", { maximumFractionDigits: 1 })}{" "}
                <span className="text-xs font-normal text-slate-600">{r.info.unit}</span>
              </span>
              <span className={`mt-1 flex items-center gap-1 text-xs font-semibold ${lv.ink}`}>
                <Icon aria-hidden className="h-3.5 w-3.5" />
                {lv.text}
              </span>
              <span className="mt-0.5 block text-xs text-slate-600">
                Normal: {normalRange(r.variable)}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-slate-600">
        Rentang umum orang dewasa. Batas tiap rumah sakit dan kondisi pasien bisa berbeda.
      </p>
    </section>
  );
}
