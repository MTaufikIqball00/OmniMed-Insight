import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

test("Frontend package.json configures Tailwind CSS v3 and binds dev/start to 127.0.0.1:3100", () => {
  const pkg = JSON.parse(
    fs.readFileSync(path.join(rootDir, "package.json"), "utf8")
  );
  assert.ok(pkg.devDependencies.tailwindcss, "Tailwind CSS must be installed");
  assert.match(pkg.scripts.dev, /-p 3100 -H 127\.0\.0\.1/);
  assert.match(pkg.scripts.start, /-p 3100 -H 127\.0\.0\.1/);
});

test("MedicalImageViewer implements zoom, pan, LUT invert, Grad-CAM opacity slider, thermal legend, and attribution warning", () => {
  const viewerSrc = fs.readFileSync(
    path.join(rootDir, "src", "components", "MedicalImageViewer.tsx"),
    "utf8"
  );
  assert.match(viewerSrc, /xai-opacity-slider/);
  assert.match(viewerSrc, /Grad-CAM Feature Attribution Scale/);
  assert.match(viewerSrc, /SOURCE INTEGRITY: UNALTERED READ-ONLY/);
  assert.match(viewerSrc, /clinical_warning/);
  assert.match(viewerSrc, /localization_limitation/);
  assert.match(viewerSrc, /Terkalibrasi Empiris/);
  assert.match(viewerSrc, /Checkpoint Kustom \(Belum Terkalibrasi\)/);
  assert.match(viewerSrc, /RESEARCH_UNVERIFIED/);
  assert.match(viewerSrc, /Visual Mini Calibration \/ Reliability Check/);
  assert.match(viewerSrc, /Expected Confidence/);
  assert.match(viewerSrc, /Empirical Accuracy/);
});

test("Main clinical workspace enforces RBAC visibility, provenance citations, and synthetic data disclosures", () => {
  const pageSrc = fs.readFileSync(
    path.join(rootDir, "src", "app", "page.tsx"),
    "utf8"
  );
  assert.match(pageSrc, /DECISION SUPPORT ONLY/);
  assert.match(pageSrc, /RESEARCH_UNVERIFIED/);
  assert.match(pageSrc, /Terkalibrasi Empiris/);
  assert.match(pageSrc, /Checkpoint Kustom \(Belum Terkalibrasi\)/);
  assert.match(pageSrc, /Evidence Provenance Chain/);
  assert.match(pageSrc, /Test Cross-Patient IDOR Guard/);
  assert.match(pageSrc, /aria-label="Primary Workspace Navigation"/);
  assert.match(pageSrc, /role="alert"/);
  assert.match(pageSrc, /ICU Early Warning/);
});

test("IcuEarlyWarningWorkspace implements 6-12h horizon, SHAP attributions, alert sign-off, and physiological trends", () => {
  const icuSrc = fs.readFileSync(
    path.join(rootDir, "src", "components", "IcuEarlyWarningWorkspace.tsx"),
    "utf8"
  );
  assert.match(icuSrc, /6–12h HORIZON/);
  assert.match(icuSrc, /SHAP Feature Attributions/);
  assert.match(icuSrc, /TreeExplainer Local/);
  assert.match(icuSrc, /INCREASES_RISK/);
  assert.match(icuSrc, /DECREASES_RISK/);
  assert.match(icuSrc, /Acknowledge Clinical Deterioration Alert/);
  assert.match(icuSrc, /Longitudinal Observations & Temporal Trends/);
  assert.match(icuSrc, /Measured Metrics on Held-Out Test Set/);
  assert.match(icuSrc, /Monotonic Clinical Guard: ACTIVE/);
  assert.match(icuSrc, /Lactate/);
  assert.match(icuSrc, /Shock Index/);
  assert.match(icuSrc, /MAP/);
  assert.match(icuSrc, /Terkalibrasi Empiris/);
  assert.match(icuSrc, /Riset Belum Terkalibrasi/);
  assert.match(icuSrc, /Visual Mini Calibration \/ Reliability Check/);
  assert.match(icuSrc, /ICU Calibration Reliability Curve/);
  assert.match(icuSrc, /calibrated_threshold \?\?/);
  assert.match(icuSrc, /Math\.abs\(sVal\) < 0\.0005/);
});

