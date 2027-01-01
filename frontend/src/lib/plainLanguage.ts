/**
 * Kamus bahasa awam OmniMed Insight.
 *
 * Semua istilah medis/teknis yang tampil ke pengguna diterjemahkan dari sini,
 * supaya satu istilah selalu punya satu arti di seluruh aplikasi.
 */
import type {
  AnalysisJobRecord,
  ClinicalCaseRecord,
  IcuObservationRecord,
  ReportDraftRecord,
  UserRole,
} from "./api";

export type Tone = "good" | "watch" | "alert" | "neutral";

export const TONE_BADGE: Record<Tone, string> = {
  good: "bg-emerald-100 text-emerald-900 border-emerald-300",
  watch: "bg-amber-100 text-amber-900 border-amber-300",
  alert: "bg-rose-100 text-rose-900 border-rose-300",
  neutral: "bg-slate-100 text-slate-800 border-slate-300",
};

interface PlainLabel {
  label: string;
  tone: Tone;
}

const unknownLabel = (code: string): PlainLabel => ({
  label: code,
  tone: "neutral",
});

// ---------------------------------------------------------------------------
// Status & peran
// ---------------------------------------------------------------------------
const CASE_STATUS: Record<ClinicalCaseRecord["status"], PlainLabel> = {
  OPEN: { label: "Baru dibuka", tone: "neutral" },
  IN_ANALYSIS: { label: "Sudah dianalisis AI", tone: "watch" },
  DRAFT_READY: { label: "Menunggu dokter", tone: "watch" },
  APPROVED: { label: "Disahkan dokter", tone: "good" },
  REJECTED: { label: "Ditolak dokter", tone: "alert" },
};

const REPORT_STATUS: Record<ReportDraftRecord["status"], PlainLabel> = {
  DRAFT_PENDING_REVIEW: { label: "Menunggu dokter", tone: "watch" },
  APPROVED: { label: "Disahkan dokter", tone: "good" },
  REJECTED: { label: "Ditolak dokter", tone: "alert" },
};

export const caseStatus = (s: string): PlainLabel =>
  CASE_STATUS[s as ClinicalCaseRecord["status"]] ?? unknownLabel(s);

export const reportStatus = (s: string): PlainLabel =>
  REPORT_STATUS[s as ReportDraftRecord["status"]] ?? unknownLabel(s);

export const ROLE_LABEL: Record<UserRole, string> = {
  clinician: "Dokter",
  reviewer: "Dokter Peninjau",
  admin: "Administrator",
  readonly: "Pengamat",
};

export const MODALITY_LABEL: Record<string, string> = {
  CXR: "Rontgen dada",
  MRI: "MRI otak",
};

export const modalityLabel = (m: string): string => MODALITY_LABEL[m] ?? m;

// ---------------------------------------------------------------------------
// Hasil analisis gambar
// ---------------------------------------------------------------------------
interface FindingText {
  label: string;
  meaning: string;
  isNormal?: boolean;
}

const OPACITY: FindingText = {
  label: "Bercak putih di jaringan paru",
  meaning:
    "Ada bagian paru yang tampak lebih putih dari biasanya. Penyebabnya bermacam-macam, misalnya infeksi atau cairan, dan hanya dokter yang bisa memastikannya.",
};
const NORMAL_CHEST: FindingText = {
  label: "Tidak ada pola mencurigakan di paru",
  meaning:
    "AI tidak menemukan pola yang menonjol. Ini bukan jaminan paru sehat; dokter tetap perlu melihat fotonya.",
  isNormal: true,
};
const NORMAL_BRAIN: FindingText = {
  label: "Tidak ada pola mencurigakan di otak",
  meaning:
    "AI tidak menemukan pola yang menonjol. Ini bukan jaminan otak sehat; dokter tetap perlu melihat gambarnya.",
  isNormal: true,
};
const BRAIN_SPOT: FindingText = {
  label: "Bintik terang di jaringan otak",
  meaning:
    "Ada area yang tampak lebih terang pada MRI. Hal ini bisa ringan (misalnya terkait usia atau migrain) atau perlu diperiksa lebih lanjut.",
};
const BRAIN_MASS: FindingText = {
  label: "Area menyerupai benjolan dengan bengkak",
  meaning:
    "Ada area yang tampak mendesak jaringan sekitarnya. Perlu segera dilihat oleh dokter spesialis.",
};
const BRAIN_VENTRICLE: FindingText = {
  label: "Rongga cairan otak tampak melebar / tidak simetris",
  meaning:
    "Ukuran rongga cairan kanan dan kiri tampak berbeda. Dokter perlu menilai apakah ini variasi normal.",
};

const FINDINGS: Record<string, FindingText> = {
  // Kode dari layanan AI (Python)
  CXR_NO_ACUTE_FINDING: NORMAL_CHEST,
  CXR_PARENCHYMAL_OPACITY: OPACITY,
  CXR_PLEURAL_EFFUSION: {
    label: "Kemungkinan cairan di sekitar paru",
    meaning:
      "Sudut bawah paru tampak tumpul, yang kadang berarti ada cairan di selaput paru.",
  },
  CXR_CARDIOMEGALY_BORDERLINE: {
    label: "Bayangan jantung tampak lebih besar",
    meaning:
      "Jantung terlihat lebih lebar dari biasanya. Posisi saat difoto juga bisa membuatnya tampak besar.",
  },
  MRI_UNREMARKABLE_PARENCHYMA: NORMAL_BRAIN,
  MRI_FLAIR_HYPERINTENSITY: BRAIN_SPOT,
  MRI_MASS_EFFECT_EDEMA: BRAIN_MASS,
  MRI_VENTRICULAR_ASYMMETRY: BRAIN_VENTRICLE,
  // Kode dari mode demo di browser
  FOCAL_CONSOLIDATION_PATTERN: OPACITY,
  NO_ACUTE_OPACITY: NORMAL_CHEST,
  PLEURAL_CARDIOMEDIASTINAL_SHIFT: {
    label: "Perubahan di selaput paru atau sekitar jantung",
    meaning:
      "Batas paru atau posisi jantung tampak tidak seperti biasanya dan perlu dilihat dokter.",
  },
  NON_SPECIFIC_ARTIFACT_OR_OTHER: {
    label: "Pola tidak jelas / gangguan gambar",
    meaning: "AI tidak bisa mengelompokkan pola ini. Gambar mungkin kurang jelas.",
  },
  NO_ACUTE_PARENCHYMAL_LESION: NORMAL_BRAIN,
  WHITE_MATTER_FLAIR_HYPERINTENSITY: BRAIN_SPOT,
  MASS_EFFECT_EDEMA: BRAIN_MASS,
  VENTRICULAR_ASYMMETRY: BRAIN_VENTRICLE,
};

export function findingText(
  code: string | null | undefined,
  fallbackLabel?: string | null
): FindingText {
  return (
    (code ? FINDINGS[code] : undefined) ?? {
      label: fallbackLabel || "Pola belum dikenali",
      meaning: "Mintalah dokter menjelaskan arti pola ini.",
    }
  );
}

const REGIONS: Record<string, string> = {
  RUQ: "paru kanan atas",
  LUQ: "paru kiri atas",
  RLQ: "paru kanan bawah",
  LLQ: "paru kiri bawah",
  RUZ: "paru kanan atas",
  LUZ: "paru kiri atas",
  RLZ: "paru kanan bawah",
  LLZ: "paru kiri bawah",
  RAQ: "otak kanan depan",
  LAQ: "otak kiri depan",
  RPQ: "otak kanan belakang",
  LPQ: "otak kiri belakang",
};

export const regionLabel = (code: string, fallback: string): string =>
  REGIONS[code] ?? fallback;

const UNCERTAINTY: Record<string, PlainLabel & { meaning: string }> = {
  LOW: {
    label: "AI cukup yakin dengan pilihannya",
    tone: "neutral",
    meaning:
      "Satu pola jauh lebih menonjol dari yang lain. Yakin bukan berarti benar.",
  },
  MODERATE: {
    label: "AI agak ragu",
    tone: "watch",
    meaning: "Beberapa pola mendapat skor berdekatan. Periksa gambarnya baik-baik.",
  },
  HIGH_UNCERTAINTY: {
    label: "AI sangat ragu",
    tone: "alert",
    meaning: "AI tidak bisa membedakan polanya. Jangan mengandalkan hasil ini.",
  },
};

const UNFAMILIAR_IMAGE: PlainLabel & { meaning: string } = {
  label: "Gambar ini asing bagi AI",
  tone: "alert",
  meaning:
    "Gambar tidak mirip dengan yang pernah dipelajari AI. Jangan mengandalkan hasil ini, walaupun skornya tinggi.",
};

export function uncertaintyText(
  level: string | null,
  reason: string | null
): (PlainLabel & { meaning: string }) | undefined {
  if (reason?.startsWith("OUT_OF_DISTRIBUTION")) return UNFAMILIAR_IMAGE;
  return UNCERTAINTY[level ?? ""];
}

/** Seberapa layak hasil model gambar dipercaya, berdasarkan asal pelatihannya. */
export function modelTrust(
  job: Pick<AnalysisJobRecord, "checkpoint_data_provenance">
): string {
  switch (job.checkpoint_data_provenance) {
    case "EXTERNAL_CLINICAL_COHORT":
      return "Model dilatih dengan data klinis, tetapi hasilnya tetap harus diperiksa dokter.";
    case "SYNTHETIC_BENCHMARK_FIXTURE":
      return "Model ini dilatih dengan gambar buatan, bukan foto pasien sungguhan. Gunakan untuk belajar, bukan untuk menilai kesehatan.";
    default:
      return "Model gambar ini belum dilatih untuk mengenali penyakit. Hasilnya hanya contoh cara kerja aplikasi, bukan penilaian kesehatan.";
  }
}

// ---------------------------------------------------------------------------
// Tanda vital & laboratorium (rentang umum orang dewasa)
// ---------------------------------------------------------------------------
export interface VitalInfo {
  name: string;
  meaning: string;
  unit: string;
  low?: number;
  high?: number;
}

export const VITALS: Record<string, VitalInfo> = {
  HR: { name: "Denyut jantung", meaning: "Berapa kali jantung berdetak tiap menit", unit: "kali/menit", low: 60, high: 100 },
  SBP: { name: "Tekanan darah atas", meaning: "Tekanan saat jantung memompa (sistolik)", unit: "mmHg", low: 90, high: 140 },
  MAP: { name: "Tekanan darah rata-rata", meaning: "Tekanan yang mendorong darah sampai ke organ", unit: "mmHg", low: 65, high: 110 },
  Resp: { name: "Laju napas", meaning: "Berapa kali bernapas tiap menit", unit: "kali/menit", low: 12, high: 20 },
  O2Sat: { name: "Kadar oksigen", meaning: "Seberapa banyak oksigen dibawa darah", unit: "%", low: 95 },
  Temp: { name: "Suhu tubuh", meaning: "Demam atau terlalu dingin bisa menandakan infeksi", unit: "°C", low: 36, high: 37.5 },
  Lactate: { name: "Laktat", meaning: "Naik bila organ kekurangan oksigen", unit: "mmol/L", high: 2 },
  WBC: { name: "Sel darah putih", meaning: "Sel pelawan infeksi", unit: "ribu/µL", low: 4, high: 11 },
};

export type VitalLevel = "low" | "normal" | "high";

export function vitalLevel(variable: string, value: number): VitalLevel | null {
  const info = VITALS[variable];
  if (!info || !Number.isFinite(value)) return null;
  if (info.low !== undefined && value < info.low) return "low";
  if (info.high !== undefined && value > info.high) return "high";
  return "normal";
}

export function normalRange(variable: string): string {
  const info = VITALS[variable];
  if (!info) return "";
  if (info.low !== undefined && info.high !== undefined)
    return `${info.low}–${info.high} ${info.unit}`;
  if (info.low !== undefined) return `minimal ${info.low} ${info.unit}`;
  return `maksimal ${info.high} ${info.unit}`;
}

const LAB_NAMES: Record<string, string> = {
  "8310-5": "Suhu tubuh",
  "59408-5": "Kadar oksigen",
  "2708-6": "Kadar oksigen",
  "1988-5": "CRP (tanda peradangan)",
  "6690-2": "Sel darah putih",
  "8480-6": "Tekanan darah atas",
  "8462-4": "Tekanan darah bawah",
  "8867-4": "Denyut jantung",
  "9279-1": "Laju napas",
};

/** Nama pemeriksaan dalam bahasa awam berdasarkan kode LOINC. */
export const labName = (loinc: string, fallback: string): string =>
  LAB_NAMES[loinc] ?? fallback;

/** "HIGH (Febrile - Synthetic)" -> "Di atas normal" */
export function interpretationLabel(raw: string): PlainLabel {
  const code = raw.trim().toUpperCase();
  if (code.startsWith("NORMAL") || code.startsWith("WITHIN")) return { label: "Normal", tone: "good" };
  if (code.startsWith("BORDERLINE_LOW") || code.startsWith("BORDERLINE LOW"))
    return { label: "Sedikit di bawah normal", tone: "watch" };
  if (code.startsWith("BORDERLINE_HIGH") || code.startsWith("BORDERLINE HIGH"))
    return { label: "Sedikit di atas normal", tone: "watch" };
  if (code.startsWith("LOW")) return { label: "Di bawah normal", tone: "alert" };
  if (code.startsWith("HIGH") || code.startsWith("ELEVATED"))
    return { label: "Di atas normal", tone: "alert" };
  return unknownLabel(raw);
}

export interface VitalReading {
  variable: string;
  info: VitalInfo;
  value: number;
  hour: number;
  level: VitalLevel;
}

/** Nilai terakhir tiap tanda vital, urut sesuai daftar VITALS. */
export function latestVitals(observations: IcuObservationRecord[]): VitalReading[] {
  const latest = new Map<string, IcuObservationRecord>();
  for (const o of observations) {
    const prev = latest.get(o.variable_name);
    if (!prev || o.iculos_hour >= prev.iculos_hour) latest.set(o.variable_name, o);
  }
  return Object.entries(VITALS).flatMap(([variable, info]) => {
    const o = latest.get(variable);
    if (!o) return [];
    const value = Number(o.valuenum);
    const level = vitalLevel(variable, value);
    return level ? [{ variable, info, value, hour: o.iculos_hour, level }] : [];
  });
}

/** Sejak berapa nilai di luar normal kita anggap tubuh pasien "perlu dicek". */
export const ABNORMAL_VITALS_WARNING = 3;

/**
 * True bila skor AI tampak tenang padahal beberapa tanda vital tidak normal.
 * Dalam keadaan ini UI tidak boleh memberi kesan pasien aman.
 */
export function aiDisagreesWithVitals(
  riskTier: string | undefined,
  readings: VitalReading[]
): boolean {
  const calm = riskTier === "LOW" || riskTier === "MODERATE";
  const abnormal = readings.filter((r) => r.level !== "normal").length;
  return calm && abnormal >= ABNORMAL_VITALS_WARNING;
}

// ---------------------------------------------------------------------------
// Risiko ICU
// ---------------------------------------------------------------------------
export const RISK_TIER: Record<string, PlainLabel> = {
  LOW: { label: "Rendah", tone: "good" },
  MODERATE: { label: "Sedang", tone: "watch" },
  HIGH: { label: "Tinggi", tone: "alert" },
  CRITICAL: { label: "Sangat tinggi", tone: "alert" },
  INSUFFICIENT_DATA: { label: "Data belum cukup", tone: "neutral" },
};

export const ACUITY: Record<string, PlainLabel> = {
  STABLE: { label: "Stabil", tone: "good" },
  MONITORING: { label: "Dipantau", tone: "watch" },
  DETERIORATING: { label: "Memburuk", tone: "alert" },
  CRITICAL: { label: "Kritis", tone: "alert" },
};

export const riskTier = (t: string): PlainLabel => RISK_TIER[t] ?? unknownLabel(t);
export const acuity = (a: string): PlainLabel => ACUITY[a] ?? unknownLabel(a);

/** 0.024 -> "sekitar 24 dari 1.000" */
export function outOfThousand(probability: number): string {
  const n = Math.round(probability * 1000);
  return n < 1 ? "kurang dari 1 dari 1.000" : `sekitar ${n.toLocaleString("id-ID")} dari 1.000`;
}

const EXTRA_FEATURES: Record<string, string> = {
  DBP: "Tekanan darah bawah",
  Creatinine: "Kreatinin (fungsi ginjal)",
  Platelets: "Trombosit (pembeku darah)",
  Glucose: "Gula darah",
  BUN: "Urea darah (fungsi ginjal)",
  HCO3: "Bikarbonat (keasaman darah)",
  Age: "Usia",
  Gender: "Jenis kelamin",
  ShockIndex: "Perbandingan denyut dan tekanan darah",
  shock_index: "Perbandingan denyut dan tekanan darah",
  pulse_pressure: "Selisih tekanan darah atas dan bawah",
  map_hypoperfusion_depth: "Seberapa rendah tekanan darah rata-rata",
  temp_deviation: "Jarak suhu dari normal",
  qsofa_vital_score: "Skor cepat tanda bahaya (qSOFA)",
};

const FEATURE_SUFFIX: Array<[string, string]> = [
  ["_time_since_meas", "lama sejak diukur"],
  ["_roll_mean_6h", "rata-rata 6 jam"],
  ["_roll_min_6h", "terendah 6 jam"],
  ["_roll_max_6h", "tertinggi 6 jam"],
  ["_roll_std_6h", "naik-turun 6 jam"],
  ["_trend_3h", "perubahan 3 jam"],
  ["_missing", "belum diukur"],
  ["_latest", "terakhir"],
];

/** "HR_roll_mean_6h" -> "Denyut jantung (rata-rata 6 jam)" */
export function featureLabel(feature: string, fallback?: string): string {
  const exact = EXTRA_FEATURES[feature];
  if (exact) return exact;
  for (const [suffix, text] of FEATURE_SUFFIX) {
    if (!feature.endsWith(suffix)) continue;
    const base = feature.slice(0, -suffix.length);
    const name = VITALS[base]?.name ?? EXTRA_FEATURES[base];
    if (name) return `${name} (${text})`;
  }
  return VITALS[feature]?.name ?? fallback ?? feature;
}

// ---------------------------------------------------------------------------
// Glosarium
// ---------------------------------------------------------------------------
export interface GlossaryEntry {
  term: string;
  plain: string;
  example?: string;
}

export const GLOSSARY: Record<string, GlossaryEntry> = {
  xai: {
    term: "XAI (AI yang bisa menjelaskan)",
    plain: "AI yang tidak hanya memberi jawaban, tetapi juga menunjukkan alasannya.",
    example: "Seperti murid yang menulis cara menghitung, bukan hanya hasil akhirnya.",
  },
  gradcam: {
    term: "Peta fokus AI (Grad-CAM)",
    plain: "Warna di atas foto yang menunjukkan bagian mana yang paling diperhatikan AI. Merah berarti paling diperhatikan, bukan berarti sakit.",
    example: "Seperti stabilo yang dipakai AI untuk menandai bagian penting.",
  },
  occlusion: {
    term: "Uji tutup gambar (Occlusion)",
    plain: "AI menutup gambar sedikit demi sedikit untuk melihat bagian mana yang mengubah jawabannya. Lebih teliti, tetapi lebih lama.",
  },
  uncertainty: {
    term: "Tingkat keraguan",
    plain: "Seberapa ragu AI terhadap jawabannya sendiri. Makin ragu, makin perlu diperiksa manusia.",
  },
  calibration: {
    term: "Kalibrasi",
    plain: "Pemeriksaan apakah angka persen dari AI sesuai kenyataan.",
    example: "Ramalan hujan 70% disebut terkalibrasi bila memang hujan pada 7 dari 10 hari seperti itu.",
  },
  sepsis: {
    term: "Sepsis",
    plain: "Keadaan gawat ketika tubuh bereaksi berlebihan terhadap infeksi sampai merusak organnya sendiri. Makin cepat diketahui, makin baik.",
  },
  icu: {
    term: "ICU",
    plain: "Ruang perawatan intensif untuk pasien yang perlu dipantau terus-menerus.",
  },
  threshold: {
    term: "Batas waspada",
    plain: "Skor di atas batas ini membuat aplikasi memberi peringatan. Batasnya sengaja rendah supaya tanda awal tidak terlewat.",
  },
  shap: {
    term: "Alasan skor (SHAP)",
    plain: "Rincian faktor yang menaikkan atau menurunkan skor risiko. Ini alasan hitungan AI, bukan penyebab penyakit.",
  },
  lactate: {
    term: "Laktat",
    plain: "Zat dalam darah yang naik ketika organ kekurangan oksigen.",
  },
  map: {
    term: "MAP (tekanan darah rata-rata)",
    plain: "Tekanan yang mendorong darah ke organ. Umumnya perlu minimal 65 mmHg.",
  },
  fhir: {
    term: "FHIR",
    plain: "Format data standar internasional supaya rumah sakit berbeda bisa saling membaca data pasien.",
    example: "Seperti PDF yang bisa dibuka di komputer mana pun, tetapi untuk data kesehatan.",
  },
  synthetic: {
    term: "Data sintetis",
    plain: "Data buatan untuk latihan dan percobaan. Tidak ada pasien sungguhan di aplikasi ini.",
  },
  audit: {
    term: "Catatan aktivitas (audit)",
    plain: "Daftar siapa melakukan apa dan kapan, supaya setiap tindakan bisa ditelusuri.",
  },
  rbac: {
    term: "Hak akses",
    plain: "Aturan yang membatasi apa yang boleh dilihat dan dilakukan setiap peran.",
  },
};
