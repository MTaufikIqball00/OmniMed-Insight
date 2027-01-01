"use client";

import React, { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { GLOSSARY } from "@/lib/plainLanguage";

const FAQ = [
  {
    q: "Apakah aplikasi ini bisa mendiagnosis penyakit?",
    a: "Tidak. Aplikasi ini alat bantu belajar dan riset. AI hanya menunjukkan pola, dan keputusan selalu ada di tangan dokter. Jika Anda merasa sakit, periksakan diri ke tenaga kesehatan.",
  },
  {
    q: "Apakah pasien di sini sungguhan?",
    a: "Bukan. Semua pasien adalah data buatan. Jangan memasukkan nama, foto, atau data kesehatan orang sungguhan.",
  },
  {
    q: "Warna merah pada foto berarti ada penyakit?",
    a: "Tidak selalu. Merah berarti area itu paling diperhatikan AI saat memilih jawaban. AI bisa saja memperhatikan bagian yang normal.",
  },
  {
    q: "Persen pada hasil gambar itu peluang sakit?",
    a: "Bukan. Itu skor kemiripan pola menurut AI. Skor 50% tidak berarti kemungkinan sakitnya 50%.",
  },
  {
    q: "Skor risiko ICU rendah, tetapi tanda vital merah. Mana yang diikuti?",
    a: "Utamakan kondisi pasien. AI bisa keliru, jadi aplikasi akan menampilkan peringatan dan menyarankan pasien diperiksa langsung.",
  },
  {
    q: "Apa itu mode demo?",
    a: "Saat server tidak berjalan, aplikasi memakai simulasi di browser supaya tetap bisa dicoba. Hasilnya bukan dari AI asli, dan selalu ditandai dengan pita kuning di atas halaman.",
  },
];

const ROLES = [
  { role: "Dokter", can: "Mendaftarkan pasien, mengunggah gambar, menjalankan AI, dan menulis draf laporan." },
  { role: "Dokter Peninjau", can: "Memeriksa hasil AI, lalu mengesahkan atau menolak laporan." },
  { role: "Administrator", can: "Mengatur pengguna dan melihat catatan aktivitas." },
  { role: "Pengamat", can: "Hanya melihat. Tidak bisa mengubah apa pun." },
];

export default function GuideTab() {
  const [query, setQuery] = useState("");
  const entries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.entries(GLOSSARY).filter(([, e]) =>
      `${e.term} ${e.plain} ${e.example ?? ""}`.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Panduan</h1>
        <p className="mt-1 max-w-2xl text-base text-slate-700">
          Cara memakai aplikasi dan arti istilahnya, dalam bahasa sehari-hari.
        </p>
      </div>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-bold text-slate-900">Membaca gambar medis</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
            <li>Buka <strong>Pasien</strong>, lalu pilih kasus atau buat kasus baru.</li>
            <li>Unggah foto rontgen dada atau MRI otak (PNG atau JPEG).</li>
            <li>Tekan <strong>Minta AI membaca gambar</strong> dan tunggu beberapa detik.</li>
            <li>Tekan <strong>Bandingkan</strong> untuk melihat foto asli di samping peta fokus AI.</li>
            <li>Buat draf laporan, lalu dokter mengesahkan atau menolaknya.</li>
          </ol>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-bold text-slate-900">Memantau pasien ICU</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
            <li>Buka <strong>Pantauan ICU</strong> dan pilih pasien.</li>
            <li>Lihat kotak tanda vital. Kotak merah berarti di luar rentang normal.</li>
            <li>Tekan <strong>Hitung ulang risiko</strong> untuk memperkirakan risiko sepsis 6–12 jam ke depan.</li>
            <li>Baca alasan skornya: merah menaikkan risiko, hijau menurunkan.</li>
            <li>Bila ada peringatan, periksa pasien lalu catat tindakannya.</li>
          </ol>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-bold text-slate-900">Siapa boleh melakukan apa</h2>
        <dl className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {ROLES.map((r) => (
            <div key={r.role} className="grid gap-1 p-4 sm:grid-cols-[12rem_1fr]">
              <dt className="text-sm font-semibold text-slate-900">{r.role}</dt>
              <dd className="text-sm text-slate-700">{r.can}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h2 className="text-lg font-bold text-slate-900">Pertanyaan yang sering muncul</h2>
        <div className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {FAQ.map((f) => (
            <details key={f.q} className="p-4">
              <summary className="cursor-pointer text-sm font-semibold text-slate-900">{f.q}</summary>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-700">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">Kamus istilah</h2>
          <label className="relative block w-full sm:w-72">
            <span className="sr-only">Cari istilah</span>
            <Search aria-hidden className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari istilah, misalnya sepsis"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm"
            />
          </label>
        </div>
        {entries.length === 0 ? (
          <p className="mt-3 text-sm text-slate-700">Istilah &ldquo;{query}&rdquo; belum ada di kamus.</p>
        ) : (
          <dl className="mt-3 grid gap-x-8 gap-y-5 rounded-xl border border-slate-200 bg-white p-5 md:grid-cols-2">
            {entries.map(([id, e]) => (
              <div key={id}>
                <dt className="text-sm font-semibold text-slate-900">{e.term}</dt>
                <dd className="mt-1 text-sm leading-relaxed text-slate-700">
                  {e.plain}
                  {e.example && <span className="mt-1 block text-slate-600">{e.example}</span>}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    </div>
  );
}
