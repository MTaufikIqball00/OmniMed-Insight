import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import test, { after, beforeEach } from "node:test";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "omnimed-test-"));
const require = createRequire(path.join(outDir, "index.js"));
after(() => fs.rmSync(outDir, { recursive: true, force: true }));

for (const name of ["api", "cloudFallback", "plainLanguage"]) {
  const src = fs.readFileSync(path.join(rootDir, "src", "lib", `${name}.ts`), "utf8");
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  });
  fs.writeFileSync(path.join(outDir, `${name}.js`), outputText);
}

fs.copyFileSync(
  path.join(rootDir, "src", "lib", "icuDemoPredictions.json"),
  path.join(outDir, "icuDemoPredictions.json")
);

/** Muat ulang modul, setara dengan memuat ulang halaman. */
function loadApi() {
  for (const key of Object.keys(require.cache)) {
    if (key.includes("omnimed-test-")) delete require.cache[key];
  }
  return require("./api.js");
}

const post = (body) => ({ method: "POST", body: JSON.stringify(body) });

beforeEach(() => {
  const store = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
  };
});

const serverOff = () => {
  globalThis.fetch = async () => {
    throw new TypeError("fetch failed");
  };
};

test("Koneksi putus setelah terhubung menjadi error, bukan hasil simulasi", async () => {
  globalThis.fetch = async (url) => {
    if (String(url).endsWith("/health")) return new Response("{}");
    throw new TypeError("fetch failed");
  };
  const api = loadApi();
  await assert.rejects(api.apiFetch("/api/cases/case-synth-001/analyze", post({})), {
    errorCode: "BACKEND_UNREACHABLE",
  });
  await assert.rejects(api.fetchAuthorizedImageBlobUrl("/api/images/x/raw"), {
    errorCode: "BACKEND_UNREACHABLE",
  });
  assert.equal(await api.getDataSource(), "live");
});

test("Permintaan AI ditunggu lebih lama dari batas 30 detik milik backend", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let aborted = false;
  globalThis.fetch = (url, { signal }) =>
    String(url).endsWith("/health")
      ? Promise.resolve(new Response("{}"))
      : new Promise((_, reject) =>
          signal.addEventListener("abort", () => {
            aborted = true;
            reject(new DOMException("aborted", "AbortError"));
          })
        );
  const api = loadApi();
  await api.getDataSource();
  const pending = assert.rejects(api.apiFetch("/api/cases/c/analyze", post({})), {
    errorCode: "REQUEST_TIMEOUT",
  });
  await new Promise(setImmediate);
  t.mock.timers.tick(30_000);
  assert.equal(aborted, false);
  t.mock.timers.tick(15_000);
  await pending;
});

test("Mode demo: semua tombol akun contoh bisa dipakai masuk", async () => {
  serverOff();
  const page = fs.readFileSync(path.join(rootDir, "src", "app", "page.tsx"), "utf8");
  const accounts = [...page.matchAll(/email: "([^"]+)",\s+pass: "([^"]+)"/g)];
  assert.equal(accounts.length, 4);
  for (const [, email, password] of accounts) {
    const res = await loadApi().apiFetch("/api/auth/login", post({ email, password }));
    assert.equal(res.user.email, email);
  }
});

test("Mode demo: tindakan pada peringatan ICU tersimpan, dan peran bisa diubah", async () => {
  serverOff();
  const api = loadApi();
  await api.apiFetch("/api/auth/login", post({ email: "admin@omnimed-insight.local", password: "OmniMed!Admin#2026" }));
  await api.apiFetch("/api/icu/alerts/alert-synth-004/acknowledge", post({ notes: "Pasien sudah diperiksa" }));
  const { alerts } = await api.apiFetch("/api/icu/stays/stay-synth-004");
  assert.equal(alerts[0].status, "ACKNOWLEDGED");
  assert.equal(alerts[0].acknowledgement_notes, "Pasien sudah diperiksa");

  const patch = (body) =>
    api.apiFetch("/api/admin/users/usr-ro-001", { method: "PATCH", body: JSON.stringify(body) });
  assert.equal((await patch({ role: "reviewer" })).user.role, "reviewer");
  assert.equal((await patch({ is_active: false })).user.is_active, 0);
});

test("Skor AI rendah tidak dianggap aman bila tanda vital tidak normal", () => {
  const plain = require("./plainLanguage.js");
  const obs = (values) =>
    Object.entries(values).map(([variable_name, valuenum]) => ({ variable_name, valuenum, iculos_hour: 14 }));
  const sick = plain.latestVitals(obs({ HR: 120, Lactate: 3.7, Resp: 26, MAP: 66 }));
  const healthy = plain.latestVitals(obs({ HR: 75, Lactate: 1, Resp: 15, MAP: 88 }));

  assert.equal(sick.filter((v) => v.level !== "normal").length, 3);
  assert.equal(plain.aiDisagreesWithVitals("LOW", sick), true);
  assert.equal(plain.aiDisagreesWithVitals("LOW", healthy), false);
  assert.equal(plain.aiDisagreesWithVitals("HIGH", sick), false);
});

test("Setiap pola dari layanan AI punya penjelasan bahasa awam", () => {
  const plain = require("./plainLanguage.js");
  const engine = fs.readFileSync(
    path.join(rootDir, "..", "ai-service-python", "app", "xai_engine.py"),
    "utf8"
  );
  const codes = [...engine.matchAll(/"code": "((?:CXR|MRI)_[A-Z_]+)"/g)].map((m) => m[1]);
  assert.equal(codes.length, 8);
  for (const code of codes) {
    assert.notEqual(plain.findingText(code, "BELUM ADA").label, "BELUM ADA", code);
  }
  assert.equal(plain.featureLabel("HR_roll_mean_6h"), "Denyut jantung (rata-rata 6 jam)");
});

test("Mode demo: draf dan berkas ekspor hanya berisi data kasusnya sendiri", async () => {
  serverOff();
  const api = loadApi();
  await api.apiFetch("/api/auth/login", post({ email: "admin@omnimed-insight.local", password: "OmniMed!Admin#2026" }));
  const before = await api.apiFetch("/api/cases/case-synth-002/fhir-bundle");
  assert.equal(before.validation.resource_counts.DiagnosticReport, 0);

  const { report } = await api.apiFetch(
    "/api/cases/case-synth-002/reports/draft",
    post({ clinician_context_note: "Tolong cek ulang" })
  );
  const text = JSON.stringify(report);
  assert.equal(report.analysis_job_id, null);
  assert.match(report.model_findings_section, /AI belum membaca gambar/);
  assert.match(report.clinical_facts_section, /Catatan tambahan dokter: Tolong cek ulang/);
  assert.doesNotMatch(text, /paru|CASE-2026-0101/);
});

test("Istilah di draf laporan backend sama dengan istilah di layar", () => {
  const plain = require("./plainLanguage.js");
  const rust = fs.readFileSync(path.join(rootDir, "..", "backend-rust", "src", "plain_id.rs"), "utf8");
  const entries = (fn) => {
    const body = rust.slice(rust.indexOf(`pub fn ${fn}`)).split("\n}\n")[0];
    return [...body.matchAll(/^\s+("[^=]+") => "([^"]+)"/gm)].flatMap(([, keys, label]) =>
      [...keys.matchAll(/"([^"]+)"/g)].map(([, key]) => [key, label])
    );
  };
  const check = (fn, count, translate) => {
    const found = entries(fn);
    assert.equal(found.length, count, fn);
    for (const [key, label] of found) assert.equal(translate(key).toLowerCase(), label.toLowerCase(), key);
  };
  check("finding", 8, (k) => plain.findingText(k, "").label);
  check("region", 8, (k) => plain.regionLabel(k, ""));
  check("lab_name", 9, (k) => plain.labName(k, ""));
  check("uncertainty", 3, (k) => plain.uncertaintyText(k, null).label);
  assert.equal(plain.interpretationLabel("WITHIN_REFERENCE (Synthetic)").tone, "good");
});

test("Gambar yang asing bagi AI diberi peringatan walaupun skornya tinggi", () => {
  const plain = require("./plainLanguage.js");
  const text = plain.uncertaintyText("HIGH_UNCERTAINTY", "OUT_OF_DISTRIBUTION: distance 0.17");
  assert.equal(text.label, "Gambar ini asing bagi AI");
  assert.equal(text.tone, "alert");
});

test("Mode demo: skor ICU dihitung model asli dari data yang tampil di layar", async () => {
  serverOff();
  const api = loadApi();
  await api.apiFetch("/api/auth/login", post({ email: "admin@omnimed-insight.local", password: "OmniMed!Admin#2026" }));
  const inputs = JSON.parse(
    fs.readFileSync(path.join(rootDir, "..", "ai-service-python", "icu_pipeline", "seed_inputs.json"), "utf8")
  ).demo;
  const { stays } = await api.apiFetch("/api/icu/stays");
  assert.deepEqual(stays.map((s) => s.stay_id), inputs.map((s) => s.stay_id));
  for (const input of inputs) {
    const { observations, predictions, alerts } = await api.apiFetch(`/api/icu/stays/${input.stay_id}`);
    assert.deepEqual(
      observations.map((o) => [o.iculos_hour, o.variable_name, o.valuenum]),
      input.observations,
      "Data pasien berubah: perbarui seed_inputs.json, lalu jalankan icu_pipeline.build_seed_predictions"
    );
    const measured = new Set(input.observations.map(([, name]) => name));
    for (const item of JSON.parse(predictions[0].shap_attributions_json)) {
      const signal = item.feature.split("_")[0];
      if (signal === "BUN" && !/_(missing|time_since_meas)$/.test(item.feature)) {
        assert.equal(item.measured, measured.has(signal), item.feature);
      }
    }
    const alarming = ["HIGH", "CRITICAL"].includes(predictions[0].risk_tier);
    assert.equal(alerts.length, alarming ? 1 : 0);
  }
});
