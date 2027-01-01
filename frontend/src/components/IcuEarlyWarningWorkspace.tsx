"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Info,
  Layers,
  RefreshCw,
  Shield,
  ShieldAlert,
  UserCheck,
  Zap,
} from "lucide-react";
import {
  apiFetch,
  ApiRequestError,
  AuthenticatedUser,
  IcuAlertRecord,
  IcuModelRecord,
  IcuObservationRecord,
  IcuPredictionRecord,
  IcuShapItem,
  IcuStayRecord,
  PatientRecord,
  ReliabilityBin,
} from "@/lib/api";

import { Technical, Term } from "@/components/PlainUi";
import VitalsCheck from "@/components/VitalsCheck";
import {
  acuity,
  aiDisagreesWithVitals,
  featureLabel,
  latestVitals,
  normalRange,
  outOfThousand,
  riskTier,
  TONE_BADGE,
  VITALS,
} from "@/lib/plainLanguage";

function parseIcuReliabilityBins(
  bins?: ReliabilityBin[],
  binsJson?: string
): ReliabilityBin[] {
  if (Array.isArray(bins) && bins.length > 0) return bins;
  if (!binsJson) return [];
  try {
    const parsed = JSON.parse(binsJson);
    return Array.isArray(parsed) ? (parsed as ReliabilityBin[]) : [];
  } catch {
    return [];
  }
}

function ReliabilityCurveMini({
  bins,
  calibrationMethod,
  eceScore,
}: {
  bins: ReliabilityBin[];
  calibrationMethod: string;
  eceScore: number | null;
}) {
  const isCalibrated =
    calibrationMethod !== "NONE_UNCALIBRATED" && eceScore !== null;
  const totalCount = bins.reduce((acc, b) => acc + (Number(b.count) || 0), 0);
  const sorted = [...bins].sort((a, b) => a.avg_confidence - b.avg_confidence);

  // SVG plot geometry (viewBox 0 0 240 120)
  const padL = 24;
  const padR = 12;
  const padT = 10;
  const padB = 20;
  const plotW = 240 - padL - padR;
  const plotH = 120 - padT - padB;
  const toX = (v: number) => padL + Math.max(0, Math.min(1, v)) * plotW;
  const toY = (v: number) => padT + (1 - Math.max(0, Math.min(1, v))) * plotH;

  const points = sorted
    .map((b) => `${toX(b.avg_confidence).toFixed(1)},${toY(b.empirical_accuracy).toFixed(1)}`)
    .join(" ");

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-bold text-slate-900">
          Visual Mini Calibration / Reliability Check
        </span>
        {isCalibrated ? (
          <span className="rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-900">
            Terkalibrasi Empiris (ECE = {eceScore.toFixed(4)})
          </span>
        ) : (
          <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-900">
            Riset Belum Terkalibrasi
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between text-xs text-slate-600 font-mono">
        <span>Method: {calibrationMethod}</span>
        <span>
          ECE: {eceScore !== null ? eceScore.toFixed(4) : "N/A"} • {bins.length} bins (n={totalCount})
        </span>
      </div>

      {sorted.length > 0 ? (
        <div className="rounded border border-slate-200 bg-white p-2">
          <svg
            viewBox="0 0 240 120"
            className="h-28 w-full overflow-visible"
            role="img"
            aria-label="ICU Calibration Reliability Curve"
          >
            {/* Grid */}
            <line x1={padL} y1={toY(0.5)} x2={240 - padR} y2={toY(0.5)} stroke="#e2e8f0" strokeDasharray="2,2" />
            <line x1={toX(0.5)} y1={padT} x2={toX(0.5)} y2={120 - padB} stroke="#e2e8f0" strokeDasharray="2,2" />
            <rect x={padL} y={padT} width={plotW} height={plotH} fill="none" stroke="#cbd5e1" strokeWidth="1" />

            {/* Ideal Diagonal y = x */}
            <line
              x1={toX(0)}
              y1={toY(0)}
              x2={toX(1)}
              y2={toY(1)}
              stroke="#94a3b8"
              strokeWidth="1.2"
              strokeDasharray="4,3"
            />

            {/* Empirical Reliability Curve */}
            {sorted.length > 1 && (
              <polyline
                fill="none"
                stroke="#0284c7"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={points}
              />
            )}
            {sorted.map((b, idx) => (
              <circle
                key={idx}
                cx={toX(b.avg_confidence)}
                cy={toY(b.empirical_accuracy)}
                r="3.2"
                className="fill-sky-600 stroke-white"
                strokeWidth="1"
              >
                <title>
                  Bin [{b.bin_lower.toFixed(1)}–{b.bin_upper.toFixed(1)}]: Conf {(b.avg_confidence * 100).toFixed(1)}%, Emp Acc {(b.empirical_accuracy * 100).toFixed(1)}% (n={b.count})
                </title>
              </circle>
            ))}

            {/* Axis Labels */}
            <text x={padL} y={116} fontSize="8" fill="#64748b">0.0</text>
            <text x={240 - padR - 14} y={116} fontSize="8" fill="#64748b">1.0</text>
            <text x={padL + plotW / 2 - 28} y={116} fontSize="8" fill="#475569">Avg Confidence</text>
            <text x={4} y={padT + 6} fontSize="8" fill="#64748b">1.0</text>
            <text x={4} y={120 - padB} fontSize="8" fill="#64748b">0.0</text>
          </svg>
        </div>
      ) : (
        <p className="rounded border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-xs text-amber-900">
          Reliability bins belum tersedia untuk prediksi/model ini (skor masih mentah sebelum kalibrasi pasca-pelatihan).
        </p>
      )}
    </div>
  );
}

interface IcuEarlyWarningWorkspaceProps {
  user: AuthenticatedUser | null;
  onShowNotice?: (notice: { type: "success" | "error" | "warning"; title: string; message: string }) => void;
}

export default function IcuEarlyWarningWorkspace({
  user,
  onShowNotice,
}: IcuEarlyWarningWorkspaceProps) {
  // Stays & Active Selection
  const [stays, setStays] = useState<IcuStayRecord[]>([]);
  const [selectedStayId, setSelectedStayId] = useState<string>("stay-synth-001");
  const [loadingStays, setLoadingStays] = useState<boolean>(true);

  // Active Workspace Data
  const [activeStay, setActiveStay] = useState<IcuStayRecord | null>(null);
  const [activePatient, setActivePatient] = useState<PatientRecord | null>(null);
  const [observations, setObservations] = useState<IcuObservationRecord[]>([]);
  const [predictions, setPredictions] = useState<IcuPredictionRecord[]>([]);
  const [alerts, setAlerts] = useState<IcuAlertRecord[]>([]);
  const [activeModel, setActiveModel] = useState<IcuModelRecord | null>(null);
  const [allModels, setAllModels] = useState<IcuModelRecord[]>([]);
  const [loadingWorkspace, setLoadingWorkspace] = useState<boolean>(false);

  // Action States
  const [predicting, setPredicting] = useState<boolean>(false);
  const [acknowledgingAlertId, setAcknowledgingAlertId] = useState<string | null>(null);
  const [ackNotes, setAckNotes] = useState<string>("");
  const [submittingAck, setSubmittingAck] = useState<boolean>(false);
  const [showModelModal, setShowModelModal] = useState<boolean>(false);
  const [selectedVitalTab, setSelectedVitalTab] = useState<string>("HR");

  // Load Stays List
  const loadStays = useCallback(async () => {
    try {
      setLoadingStays(true);
      const res = await apiFetch<{ stays?: IcuStayRecord[]; total?: number }>("/api/icu/stays");
      const loadedStays = Array.isArray(res?.stays) ? res.stays : [];
      setStays(loadedStays);
      if (loadedStays.length > 0 && !loadedStays.some((s) => s.stay_id === selectedStayId)) {
        setSelectedStayId(loadedStays[0].stay_id);
      }
    } catch (err) {
      const msg = err instanceof ApiRequestError ? err.message : "Coba muat ulang halaman.";
      onShowNotice?.({ type: "error", title: "Daftar pasien ICU gagal dimuat", message: msg });
    } finally {
      setLoadingStays(false);
    }
  }, [selectedStayId, onShowNotice]);

  useEffect(() => {
    loadStays();
  }, [loadStays]);

  // Load Active Stay Workspace
  const loadStayWorkspace = useCallback(async (stayId: string) => {
    try {
      setLoadingWorkspace(true);
      const res = await apiFetch<{
        stay?: IcuStayRecord;
        patient?: PatientRecord;
        observations?: IcuObservationRecord[];
        predictions?: IcuPredictionRecord[];
        alerts?: IcuAlertRecord[];
        active_model?: IcuModelRecord;
        models?: IcuModelRecord[];
      }>(`/api/icu/stays/${stayId}`);

      const st = res?.stay || null;
      setActiveStay(st);

      const pat = res?.patient || (st ? {
        id: st.patient_id,
        mrn: st.mrn || "PT-SYN-001",
        fhir_patient_id: `Patient/${st.patient_id}`,
        full_name: st.patient_name || "Synthetic Patient",
        birth_date: st.birth_date || "1970-01-01",
        sex: st.sex || "male",
        is_synthetic: 1,
        clinical_summary: st.chief_syndrome || "",
        allergies_json: JSON.stringify([]),
        active_conditions_json: JSON.stringify([]),
        retention_policy: "RESEARCH_COHORT",
        created_at: st.created_at || new Date().toISOString(),
        updated_at: st.created_at || new Date().toISOString(),
      } : null);
      setActivePatient(pat);

      setObservations(Array.isArray(res?.observations) ? res.observations : []);
      setPredictions(Array.isArray(res?.predictions) ? res.predictions : (st?.latest_prediction ? [st.latest_prediction] : []));
      setAlerts(Array.isArray(res?.alerts) ? res.alerts : (st?.active_alert ? [st.active_alert] : []));

      if (res?.active_model) setActiveModel(res.active_model);
      if (Array.isArray(res?.models) && res.models.length > 0) {
        setAllModels(res.models);
      } else if (res?.active_model) {
        setAllModels([res.active_model]);
      }
    } catch (err) {
      const msg = err instanceof ApiRequestError ? err.message : "Coba muat ulang halaman.";
      onShowNotice?.({ type: "error", title: "Data pasien ICU gagal dimuat", message: msg });
    } finally {
      setLoadingWorkspace(false);
    }
  }, [onShowNotice]);

  useEffect(() => {
    if (selectedStayId) {
      loadStayWorkspace(selectedStayId);
    }
  }, [selectedStayId, loadStayWorkspace]);

  // On-Demand Risk Assessment
  const handleTriggerPrediction = async () => {
    if (!selectedStayId) return;
    try {
      setPredicting(true);
      const res = await apiFetch<{
        prediction_id: string;
        risk_score: number;
        risk_tier: string;
        prediction_horizon: string;
      }>(`/api/icu/stays/${selectedStayId}/predict`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      onShowNotice?.({
        type: "success",
        title: "Risiko selesai dihitung",
        message: `Risiko sepsis 6–12 jam ke depan: ${riskTier(res.risk_tier).label.toLowerCase()}.`,
      });
      await loadStayWorkspace(selectedStayId);
      await loadStays();
    } catch (err) {
      const msg = err instanceof ApiRequestError ? err.message : "Coba lagi.";
      onShowNotice?.({ type: "error", title: "Risiko gagal dihitung", message: msg });
    } finally {
      setPredicting(false);
    }
  };

  // Acknowledge Alert
  const handleAcknowledgeAlert = async () => {
    if (!acknowledgingAlertId || !ackNotes.trim()) return;
    try {
      setSubmittingAck(true);
      await apiFetch(`/api/icu/alerts/${acknowledgingAlertId}/acknowledge`, {
        method: "POST",
        body: JSON.stringify({ notes: ackNotes }),
      });
      onShowNotice?.({
        type: "success",
        title: "Peringatan sudah ditindaklanjuti",
        message: "Catatan Anda tersimpan beserta waktunya.",
      });
      setAcknowledgingAlertId(null);
      setAckNotes("");
      await loadStayWorkspace(selectedStayId);
      await loadStays();
    } catch (err) {
      const msg = err instanceof ApiRequestError ? err.message : "Coba lagi.";
      onShowNotice?.({ type: "error", title: "Catatan gagal disimpan", message: msg });
    } finally {
      setSubmittingAck(false);
    }
  };

  // Latest Prediction and SHAP
  const latestPrediction = useMemo(() => {
    if (Array.isArray(predictions) && predictions.length > 0) return predictions[0];
    return activeStay?.latest_prediction || null;
  }, [predictions, activeStay]);

  const parsedShapItems: IcuShapItem[] = useMemo(() => {
    if (!latestPrediction?.shap_attributions_json) return [];
    try {
      const parsed = JSON.parse(latestPrediction.shap_attributions_json);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [latestPrediction]);

  const icuCalibrationMethod =
    latestPrediction?.calibration_method ||
    activeModel?.calibration_method ||
    "NONE_UNCALIBRATED";
  const icuEceScore =
    typeof latestPrediction?.ece_score === "number"
      ? latestPrediction.ece_score
      : typeof activeModel?.ece_score === "number"
      ? activeModel.ece_score
      : null;
  const icuMonotoneActive = Boolean(
    latestPrediction?.monotone_constraints_active ??
      activeModel?.monotone_constraints_active ??
      false
  );
  const icuReliabilityBins: ReliabilityBin[] = useMemo(() => {
    const predBins = parseIcuReliabilityBins(
      latestPrediction?.reliability_bins,
      latestPrediction?.reliability_bins_json
    );
    if (predBins.length > 0) return predBins;
    return parseIcuReliabilityBins(
      activeModel?.reliability_bins,
      activeModel?.reliability_bins_json
    );
  }, [latestPrediction, activeModel]);

  const activeThresholdValue =
    typeof latestPrediction?.calibrated_threshold === "number"
      ? latestPrediction.calibrated_threshold
      : typeof latestPrediction?.decision_threshold === "number"
      ? latestPrediction.decision_threshold
      : typeof activeModel?.calibrated_threshold === "number"
      ? activeModel.calibrated_threshold
      : typeof activeModel?.decision_threshold === "number"
      ? activeModel.decision_threshold
      : 0.0326;

  // Observation Filter by selected vital
  const filteredObservations = useMemo(() => {
    if (!Array.isArray(observations)) return [];
    return observations
      .filter((o) => o && o.variable_name === selectedVitalTab)
      .sort((a, b) => (Number(a?.iculos_hour) || 0) - (Number(b?.iculos_hour) || 0));
  }, [observations, selectedVitalTab]);

  const vitalReadings = useMemo(() => latestVitals(observations), [observations]);
  const abnormalVitals = vitalReadings.filter((v) => v.level !== "normal");
  const aiConflict = aiDisagreesWithVitals(latestPrediction?.risk_tier, vitalReadings);
  const selectedVital = VITALS[selectedVitalTab];

  // Safe time formatting helper
  const formatAlertTime = (t?: string | null) => {
    if (!t) return "—";
    try {
      const d = new Date(t);
      return isNaN(d.getTime()) ? String(t) : d.toLocaleTimeString();
    } catch {
      return String(t);
    }
  };

  // Risk Tier Styling
  const getTierBadge = (tier: string) => TONE_BADGE[riskTier(tier).tone];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Pantauan ICU</h1>
          <p className="max-w-2xl text-sm text-slate-700">
            Memperkirakan risiko <Term id="sepsis">sepsis</Term> dalam 6–12 jam ke depan dari tanda
            vital dan hasil laboratorium. Alat bantu, bukan pengganti pemeriksaan langsung.
          </p>
          <Technical>
            <p className="mt-1 font-mono text-xs text-slate-500">
              RESEARCH PREVIEW • 6–12h HORIZON • PhysioNet 2019 Sepsis-3
            </p>
          </Technical>
        </div>
        <div className="flex items-center gap-2 self-end sm:self-auto">
          {activeModel && (
            <Technical>
            <button
              onClick={() => setShowModelModal(true)}
              className="text-sm bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 px-3 py-1.5 rounded-md font-medium flex items-center gap-1.5 transition shadow-sm"
              aria-label="View Model Metrics & Provenance"
            >
              <Info className="h-3.5 w-3.5 text-sky-600" />
              Ukuran kinerja model (AUROC: {typeof activeModel.auroc === "number" ? activeModel.auroc.toFixed(3) : "—"})
            </button>
            </Technical>
          )}
          <button
            onClick={() => loadStayWorkspace(selectedStayId)}
            disabled={loadingWorkspace}
            className="text-sm bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 px-2.5 py-1.5 rounded-md transition shadow-sm flex items-center gap-1"
            title="Muat ulang data"
            aria-label="Muat ulang data"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingWorkspace ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Patient & ICU Stay Selector Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <label htmlFor="icu-stay-select" className="shrink-0 text-sm font-semibold text-slate-700">
              Pasien:
            </label>
            <select
              id="icu-stay-select"
              value={selectedStayId}
              onChange={(e) => setSelectedStayId(e.target.value)}
              disabled={loadingStays}
              className="min-w-0 flex-1 sm:w-96 text-sm font-medium border border-slate-300 rounded-md px-3 py-1.5 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              {(stays || []).map((s) => (
                <option key={s.stay_id} value={s.stay_id}>
                  {s.patient_name}, {s.icu_unit} {s.bed_number} ({acuity(s.acuity_status).label})
                </option>
              ))}
            </select>
          </div>

          {activeStay && (
            <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
              <span className="font-mono bg-slate-100 px-2 py-1 rounded border border-slate-200">
                {activePatient?.mrn || activeStay.mrn}
              </span>
              <span className="bg-slate-100 px-2 py-1 rounded border border-slate-200">
                Ruang: <strong className="text-slate-800">{activeStay.icu_unit}</strong> ({activeStay.bed_number})
              </span>
              <span className="bg-slate-100 px-2 py-1 rounded border border-slate-200">
                Sudah dirawat: <strong className="text-slate-800">{activeStay.iculos_hours} jam</strong>
              </span>
              <span
                className={`font-semibold px-2.5 py-1 rounded border ${TONE_BADGE[acuity(activeStay.acuity_status).tone]}`}
              >
                Status perawatan: {acuity(activeStay.acuity_status).label}
              </span>
            </div>
          )}
        </div>
      </div>

      {aiConflict && latestPrediction && (
        <div role="alert" className="flex gap-3 rounded-lg border-2 border-rose-600 bg-rose-50 p-4 text-rose-950">
          <AlertTriangle aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
          <div>
            <p className="text-sm font-bold">Jangan andalkan skor AI untuk pasien ini</p>
            <p className="mt-1 text-sm leading-relaxed">
              AI menilai risikonya {riskTier(latestPrediction.risk_tier).label.toLowerCase()}, tetapi{" "}
              {abnormalVitals.length} tanda vital berada di luar rentang normal:{" "}
              {abnormalVitals.map((v) => v.info.name.toLowerCase()).join(", ")}. Periksa pasien secara langsung.
            </p>
          </div>
        </div>
      )}

      {/* Main Workspace 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Longitudinal Vitals & Observations (7 Cols) */}
        <div className="lg:col-span-7 space-y-6">
          <VitalsCheck
            readings={vitalReadings}
            selected={selectedVitalTab}
            onSelect={setSelectedVitalTab}
          />

          {/* Longitudinal Vital Trends Card */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Grafik {selectedVital?.name.toLowerCase() ?? selectedVitalTab}
                </h3>
                <p className="text-sm text-slate-600">
                  {selectedVital?.meaning}. Area hijau adalah rentang normal ({normalRange(selectedVitalTab)}).
                </p>
              </div>
            </div>

            {/* Simple SVG Chart of Hourly Trends */}
            <div className="pt-4 pb-2">
              {filteredObservations.length === 0 ? (
                <div className="text-center py-10 text-sm text-slate-400 bg-slate-50 rounded-md border border-dashed border-slate-200">
                  Belum ada data {selectedVital?.name.toLowerCase() ?? selectedVitalTab} untuk pasien ini.
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between text-sm text-slate-500 mb-2">
                    <span>
                      Satuan: {selectedVital?.unit ?? filteredObservations[0]?.value_unit}
                    </span>
                    <span>
                      Terakhir: <strong className="text-slate-900">{filteredObservations[filteredObservations.length - 1]?.valuenum ?? "—"}</strong>
                    </span>
                  </div>

                  {/* SVG Line Sparkline */}
                  <div className="h-44 w-full bg-slate-50 rounded-md p-3 border border-slate-200 flex flex-col justify-between relative overflow-hidden">
                    <svg className="w-full h-32" viewBox="0 0 400 100" preserveAspectRatio="none" role="img" aria-label={`Grafik ${selectedVital?.name ?? selectedVitalTab} tiap jam`}>

                      {/* Points Calculation */}
                      {(() => {
                        const vals = filteredObservations.map((o) => Number(o?.valuenum ?? 0)).filter((v) => !isNaN(v));
                        // Batas normal ikut masuk skala supaya area hijau selalu terlihat.
                        const limits = [selectedVital?.low, selectedVital?.high].filter(
                          (v): v is number => v !== undefined
                        );
                        const scale = [...vals, ...limits];
                        const pad = (Math.max(...scale) - Math.min(...scale)) * 0.1 || 1;
                        const min = Math.min(...scale) - pad;
                        const max = Math.max(...scale) + pad;
                        const range = max - min;
                        const toY = (v: number) => 90 - ((v - min) / range) * 80;
                        const bandTop = selectedVital?.high !== undefined ? toY(selectedVital.high) : 0;
                        const bandBottom = selectedVital?.low !== undefined ? toY(selectedVital.low) : 100;
                        const n = filteredObservations.length;
                        const points = filteredObservations.map((o, idx) => {
                          const v = Number(o?.valuenum ?? 0);
                          const x = n > 1 ? (idx / (n - 1)) * 380 + 10 : 200;
                          const y = 90 - ((v - min) / range) * 80;
                          return `${x},${isNaN(y) ? 50 : y}`;
                        });
                        return (
                          <>
                            {limits.length > 0 && (
                              <rect x="0" y={bandTop} width="400" height={bandBottom - bandTop} fill="#d1fae5" />
                            )}
                            <polyline
                              fill="none"
                              stroke="#0369a1"
                              vectorEffect="non-scaling-stroke"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              points={points.join(" ")}
                            />
                            {filteredObservations.map((o, idx) => {
                              const v = Number(o?.valuenum ?? 0);
                              const x = n > 1 ? (idx / (n - 1)) * 380 + 10 : 200;
                              const y = 90 - ((v - min) / range) * 80;
                              return (
                                // Garis nol-panjang berujung bulat: tetap bundar walau grafik melar.
                                <line
                                  key={idx}
                                  x1={x}
                                  y1={isNaN(y) ? 50 : y}
                                  x2={x}
                                  y2={isNaN(y) ? 50 : y}
                                  stroke="#075985"
                                  strokeWidth="7"
                                  strokeLinecap="round"
                                  vectorEffect="non-scaling-stroke"
                                >
                                  <title>{`Jam ke-${o.iculos_hour}: ${v}`}</title>
                                </line>
                              );
                            })}
                          </>
                        );
                      })()}
                    </svg>
                    <div className="flex items-center justify-between text-xs text-slate-600 border-t border-slate-200 pt-1">
                      <span>Jam ke-{filteredObservations[0]?.iculos_hour ?? 1}</span>
                      <span>Lama perawatan</span>
                      <span>Jam ke-{filteredObservations[filteredObservations.length - 1]?.iculos_hour ?? 1}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <Technical>
            <div className="mt-4 pt-4 border-t border-slate-100">
              <h4 className="text-sm font-semibold text-slate-700 mb-2">
                Catatan pengukuran terbaru
              </h4>
              <div className="overflow-x-auto max-h-48 overflow-y-auto rounded border border-slate-200">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 sticky top-0">
                    <tr>
                      <th className="px-3 py-1.5">Jam ke-</th>
                      <th className="px-3 py-1.5">Pengukuran</th>
                      <th className="px-3 py-1.5">Nilai</th>
                      <th className="px-3 py-1.5">Satuan</th>
                      <th className="px-3 py-1.5">LOINC</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {(observations || []).slice(-12).reverse().map((obs) => (
                      <tr key={obs.id || Math.random()} className="hover:bg-slate-50">
                        <td className="px-3 py-1 text-slate-500">{obs.iculos_hour ?? "—"}</td>
                        <td className="px-3 py-1 font-semibold text-slate-900">{obs.variable_name ?? "—"}</td>
                        <td className="px-3 py-1 text-sky-700 font-bold">{obs.valuenum ?? "—"}</td>
                        <td className="px-3 py-1 text-slate-500">{obs.value_unit ?? "—"}</td>
                        <td className="px-3 py-1 text-slate-400">{obs.loinc_code || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            </Technical>
          </div>

          {/* Active Deterioration Alerts & Clinical Review Card */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900 flex items-center justify-between pb-3 border-b border-slate-100">
              <span className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-rose-600" />
                Peringatan
              </span>
              <span className="text-sm bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono">
                {(alerts || []).length} peringatan
              </span>
            </h3>

            <div className="mt-3 space-y-3">
              {(alerts || []).length === 0 ? (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-md text-sm text-slate-700 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-slate-500 flex-shrink-0" />
                  Tidak ada peringatan untuk pasien ini.
                </div>
              ) : (
                (alerts || []).map((al) => (
                  <div
                    key={al.id || Math.random()}
                    className={`p-3.5 rounded-lg border text-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                      al.status === "TRIGGERED"
                        ? "bg-rose-50/80 border-rose-300 text-rose-950"
                        : "bg-slate-50 border-slate-200 text-slate-700"
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`font-bold px-2 py-0.5 rounded border text-xs ${getTierBadge(al.risk_tier || "MODERATE")}`}>
                          Risiko {riskTier(al.risk_tier).label.toLowerCase()}
                        </span>
                        <span className="text-slate-500 text-xs">
                          Skor: <strong>{((Number(al.risk_score) || 0) * 100).toFixed(1)}%</strong>
                        </span>
                        <span className="text-slate-400 text-xs">
                          Pukul {formatAlertTime(al.alert_time)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700">
                        Ada tanda awal sepsis untuk 6–12 jam ke depan. Periksa pasien, lalu catat tindakannya.
                      </p>
                      {al.acknowledged_by && (
                        <p className="text-xs text-emerald-700 flex items-center gap-1 font-medium">
                          <CheckCircle2 className="h-3 w-3" />
                          Ditindaklanjuti oleh {al.acknowledged_by}: &quot;{al.acknowledgement_notes}&quot;
                        </p>
                      )}
                    </div>

                    {al.status === "TRIGGERED" && user?.role !== "readonly" && (
                      <button
                        onClick={() => {
                          setAcknowledgingAlertId(al.id);
                          setAckNotes("");
                        }}
                        className="bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm px-3 py-1.5 rounded-md transition shadow-sm whitespace-nowrap self-end sm:self-auto flex items-center gap-1"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        Catat tindakan
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Column: AI Risk Estimation & SHAP Explainability (5 Cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Risk Prediction Panel */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Zap aria-hidden className="h-4 w-4 text-sky-700" />
                Risiko sepsis 6–12 jam ke depan
              </h3>
              <button
                onClick={handleTriggerPrediction}
                disabled={predicting || user?.role === "readonly"}
                className="text-sm bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white px-3 py-1.5 rounded-md font-medium transition shadow-xs flex items-center gap-1.5"
                title="Hitung ulang dengan data terbaru"
              >
                <RefreshCw className={`h-3 w-3 ${predicting ? "animate-spin" : ""}`} />
                {predicting ? "Menghitung…" : "Hitung ulang risiko"}
              </button>
            </div>

            {/* Risk Gauge & Probability Bar */}
            {latestPrediction ? (
              <div className="space-y-4">
                {(() => {
                  const score = Number(latestPrediction.risk_score) || 0;
                  const insufficient = latestPrediction.risk_tier === "INSUFFICIENT_DATA";
                  if (insufficient) {
                    return (
                      <p className="rounded-lg border border-slate-300 bg-slate-50 p-4 text-sm text-slate-800">
                        <strong>Data belum cukup.</strong> Tambahkan pengukuran tanda vital sebelum
                        menghitung risiko. Ini bukan berarti risikonya rendah.
                      </p>
                    );
                  }
                  const above = score >= activeThresholdValue;
                  // Batas waspada sangat kecil (±2%), jadi skala bar dibuat relatif terhadap
                  // batas itu: batas selalu di tengah, ujung kanan = 2x batas atau lebih.
                  const position = Math.min(100, (score / (activeThresholdValue * 2)) * 100);
                  return (
                    <>
                      <div>
                        <p>
                          <span className={`inline-block rounded border px-3 py-1 text-lg font-bold ${aiConflict ? TONE_BADGE.neutral : getTierBadge(latestPrediction.risk_tier)}`}>
                            {riskTier(latestPrediction.risk_tier).label}
                          </span>
                        </p>
                        <p className="mt-2 text-sm leading-relaxed text-slate-700">
                          Menurut AI, {outOfThousand(score)} pasien dengan data serupa akan mengalami
                          sepsis. Skor ini <strong>{above ? "melewati" : "di bawah"}</strong>{" "}
                          <Term id="threshold">batas waspada</Term>.
                          {aiConflict && (
                            <strong className="text-rose-800"> Skor ini tidak sejalan dengan kondisi pasien.</strong>
                          )}
                        </p>
                      </div>
                      <div>
                        <div className="relative h-3 w-full rounded-full bg-slate-200">
                          <div
                            className={`h-full rounded-full ${above ? "bg-rose-600" : "bg-sky-700"}`}
                            style={{ width: `${Math.max(2, position)}%` }}
                          />
                          <div aria-hidden className="absolute -top-1 left-1/2 h-5 w-0.5 bg-slate-900" />
                        </div>
                        <div className="mt-1.5 grid grid-cols-3 text-xs text-slate-600">
                          <span>Skor: {(score * 100).toFixed(1)}%</span>
                          <span className="text-center font-semibold text-slate-900">
                            Batas: {(activeThresholdValue * 100).toFixed(1)}%
                          </span>
                          <span className="text-right">Jauh di atas batas</span>
                        </div>
                      </div>
                    </>
                  );
                })()}

                {latestPrediction.data_quality_status !== "ADEQUATE" && (
                  <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
                    Sebagian data kosong atau sudah lama, jadi skor ini kurang bisa diandalkan.
                  </p>
                )}

                <Technical>
                {/* Calibration & Monotonic Clinical Guard Telemetry Badges */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {icuCalibrationMethod !== "NONE_UNCALIBRATED" && icuEceScore !== null ? (
                    <span className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-bold text-emerald-900">
                      Terkalibrasi Empiris (ECE = {icuEceScore.toFixed(4)}) • {icuCalibrationMethod}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-0.5 font-bold text-amber-900">
                      Riset Belum Terkalibrasi
                    </span>
                  )}
                  <span
                    title="Monotonic LightGBM constraints: Lactate ↑, Shock Index ↑, MAP ↓ strictly constrained against clinical polarity inversion."
                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-bold ${
                      icuMonotoneActive
                        ? "border-teal-300 bg-teal-50 text-teal-900"
                        : "border-slate-300 bg-slate-100 text-slate-700"
                    }`}
                  >
                    <Shield className="h-3 w-3" />
                    {icuMonotoneActive
                      ? "Monotonic Clinical Guard: ACTIVE"
                      : "Monotonic Clinical Guard: INACTIVE"}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Clinical polarity guard: <strong>Lactate ↑</strong>, <strong>Shock Index ↑</strong>, <strong>MAP ↓</strong> strictly constrained against clinical polarity inversion.
                </p>

                {/* Horizon & Freshness Badges */}
                <div className="grid grid-cols-2 gap-2 pt-1 text-sm">
                  <div className="bg-slate-50 p-2.5 rounded border border-slate-200">
                    <span className="text-slate-500 block text-xs">Jangka perkiraan:</span>
                    <strong className="text-slate-800 flex items-center gap-1 mt-0.5">
                      <Clock className="h-3 w-3 text-sky-600" />
                      6–12 jam
                    </strong>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded border border-slate-200">
                    <span className="text-slate-500 block text-xs">Kualitas data:</span>
                    <strong className="text-slate-800 flex items-center gap-1 mt-0.5">
                      <Shield className="h-3 w-3 text-emerald-600" />
                      {latestPrediction.data_quality_status || "ADEQUATE"}
                    </strong>
                  </div>
                </div>

                {/* Visual Mini Calibration / Reliability Curve */}
                <ReliabilityCurveMini
                  bins={icuReliabilityBins}
                  calibrationMethod={icuCalibrationMethod}
                  eceScore={icuEceScore}
                />
                </Technical>
              </div>
            ) : (
              <div className="text-center py-8 text-sm text-slate-400">
                Risiko belum dihitung. Tekan &quot;Hitung ulang risiko&quot;.
              </div>
            )}
          </div>

          {/* Explainable AI (SHAP Feature Attributions) */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Term id="shap">Alasan di balik skor</Term>
                <Technical>
                  <span className="text-xs font-normal text-slate-500">SHAP Feature Attributions</span>
                </Technical>
              </h3>
              <Technical>
              <div className="flex items-center gap-1.5">
                <span
                  title="Monotonic LightGBM constraints enforce Lactate ↑, Shock Index ↑, MAP ↓ against clinical polarity inversion"
                  className={`text-[11px] font-bold px-2 py-0.5 rounded border ${
                    icuMonotoneActive
                      ? "bg-teal-50 text-teal-800 border-teal-200"
                      : "bg-slate-100 text-slate-600 border-slate-200"
                  }`}
                >
                  {icuMonotoneActive ? "Monotonic Clinical Guard: ACTIVE" : "Monotonic Clinical Guard: INACTIVE"}
                </span>
                <span className="text-xs bg-indigo-50 text-indigo-700 font-medium px-2 py-0.5 rounded border border-indigo-200">
                  TreeExplainer Local
                </span>
              </div>
              </Technical>
            </div>

            {parsedShapItems.length > 0 && (
              <p className="text-sm leading-relaxed text-slate-700">
                Hal yang paling memengaruhi hitungan AI. <strong className="text-rose-700">Merah</strong>{" "}
                menaikkan skor risiko, <strong className="text-emerald-700">hijau</strong> menurunkannya.
                Makin panjang garisnya, makin besar pengaruhnya.
              </p>
            )}

            <div className="space-y-3">
              {(parsedShapItems || []).length === 0 ? (
                <div className="text-center py-6 text-sm text-slate-400">
                  Hitung risiko dulu untuk melihat alasannya.
                </div>
              ) : (() => {
                const topSlice = (parsedShapItems || []).slice(0, 6);
                const maxAbs = Math.max(
                  ...topSlice.map((it) => Math.abs(Number(it?.shap_value || 0))),
                  0.05
                );
                const getNormalHint = (featName: string): string => {
                  const base = featName.split("_")[0];
                  // Hanya nilai terukur yang bisa dibandingkan dengan rentang normal.
                  const comparable = /_(latest|roll_(mean|min|max)_6h)$/.test(featName);
                  return comparable && VITALS[base] ? `normal ${normalRange(base)}` : "";
                };
                return topSlice.map((item, idx) => {
                  const isPositive = item?.direction === "INCREASES_RISK" || Number(item?.shap_value || 0) > 0;
                  const sVal = Number(item?.shap_value || 0);
                  const cVal = Number(item?.current_value || 0);
                  const barPct = Math.max(8, Math.min(100, (Math.abs(sVal) / maxAbs) * 100));
                  const normalHint = getNormalHint(item?.feature || "");
                  return (
                    <div key={idx} className="p-2.5 bg-slate-50 rounded-md border border-slate-200 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1 text-sm">
                        <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                          {isPositive ? (
                            <>
                              <ArrowUpRight className="h-3.5 w-3.5 text-rose-500" />
                              <span
                                className="text-[11px] font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200"
                                title="INCREASES_RISK"
                              >
                                ↑ Menaikkan <span className="sr-only">INCREASES_RISK</span>
                              </span>
                            </>
                          ) : (
                            <>
                              <ArrowDownRight className="h-3.5 w-3.5 text-emerald-500" />
                              <span
                                className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200"
                                title="DECREASES_RISK"
                              >
                                ↓ Menurunkan <span className="sr-only">DECREASES_RISK</span>
                              </span>
                            </>
                          )}
                          {featureLabel(item?.feature || "", item?.display_name)}
                        </span>
                        <span className="font-mono text-xs text-slate-600">
                          {item?.measured === false ? (
                            <strong>Tidak diukur</strong>
                          ) : (
                            <>
                              Nilai: <strong>{cVal}</strong>{" "}
                              {normalHint ? <span className="text-slate-600">({normalHint})</span> : null}
                            </>
                          )}
                          <Technical>{" "}|{" "}<strong className={isPositive ? "text-rose-600" : "text-emerald-600"}>
                            {Math.abs(sVal) < 0.0005
                              ? "0.000"
                              : sVal > 0
                                ? `+${sVal.toFixed(3)}`
                                : sVal.toFixed(3)}
                          </strong></Technical>
                        </span>
                      </div>

                      {item?.measured === false && (
                        <p className="text-xs leading-snug text-slate-600">
                          Pemeriksaan ini belum dilakukan. AI mengisinya dengan angka umum dari data latih ({cVal}).
                        </p>
                      )}

                      {/* Proportional Directional Impact Bar */}
                      <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden flex">
                        <div
                          className={`h-full ${isPositive ? "bg-rose-500" : "bg-emerald-500"}`}
                          style={{ width: `${barPct}%` }}
                        />
                      </div>

                      <Technical>
                        <p className="text-xs text-slate-600 leading-snug">
                          {item?.clinical_rationale || ""}
                        </p>
                      </Technical>
                    </div>
                  );
                });
              })()}
            </div>

            {/* Actionable Follow-up Guidance */}
            {latestPrediction && (
              <div className="p-3 bg-sky-50 border border-sky-200 rounded-md text-xs text-sky-950 space-y-1">
                <p className="font-bold text-sky-900">Yang perlu dilakukan</p>
                {aiConflict ? (
                  <ul className="list-disc pl-4 space-y-0.5">
                    <li>Periksa pasien secara langsung sekarang, walau skor AI rendah.</li>
                    <li>Beri tahu dokter penanggung jawab tentang tanda vital yang tidak normal.</li>
                  </ul>
                ) : latestPrediction.risk_tier === "CRITICAL" || latestPrediction.risk_tier === "HIGH" ? (
                  <ul className="list-disc pl-4 space-y-0.5">
                    <li>Periksa pasien secara langsung: kesadaran, kehangatan kulit, dan jumlah urine.</li>
                    <li>Dokter menilai perlunya cek ulang laktat, darah lengkap, atau kultur darah.</li>
                    <li>Bila ada peringatan, tekan <strong>Catat tindakan</strong> setelah ada rencana.</li>
                  </ul>
                ) : (
                  <ul className="list-disc pl-4 space-y-0.5">
                    <li>Lanjutkan pemantauan rutin. Skor rendah bukan jaminan pasien aman.</li>
                    <li>Hitung ulang risiko bila tanda vital atau hasil laboratorium berubah.</li>
                  </ul>
                )}
              </div>
            )}

            <div className="p-3 bg-slate-100 rounded text-xs text-slate-500 border border-slate-200 flex items-start gap-2">
              <Info className="h-3.5 w-3.5 text-slate-400 mt-0.5 flex-shrink-0" />
              <span>
                Ini alasan hitungan AI, bukan penyebab penyakit.
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Alert Acknowledgement Modal */}
      {acknowledgingAlertId && (
        <div role="dialog" aria-modal="true" aria-label="Jendela informasi" className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg border border-slate-200 shadow-xl max-w-lg w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-rose-600" />
              Catat tindakan untuk peringatan ini
            </h3>
            <p className="text-sm text-slate-600">
              Dengan menyimpan, Anda menyatakan sudah menilai pasien dan punya rencana tindakan.
            </p>

            <div className="space-y-1.5">
              <label htmlFor="ack-notes-input" className="text-sm font-semibold text-slate-700">
                Apa yang sudah dilakukan?
              </label>
              <textarea
                id="ack-notes-input"
                rows={3}
                value={ackNotes}
                onChange={(e) => setAckNotes(e.target.value)}
                className="w-full text-sm border border-slate-300 rounded-md p-2.5 focus:outline-none focus:ring-2 focus:ring-sky-600 font-sans"
                placeholder="Contoh: pasien diperiksa langsung, dokter jaga sudah diberi tahu"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setAcknowledgingAlertId(null)}
                disabled={submittingAck}
                className="px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100 rounded-md font-medium"
              >
                Batal
              </button>
              <button
                onClick={handleAcknowledgeAlert}
                disabled={submittingAck || !ackNotes.trim()}
                className="px-4 py-1.5 text-sm bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-md font-semibold transition flex items-center gap-1.5"
              >
                {submittingAck ? "Menyimpan…" : "Simpan"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Model Metrics & Provenance Modal */}
      {showModelModal && activeModel && (
        <div role="dialog" aria-modal="true" aria-label="Jendela informasi" className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg border border-slate-200 shadow-xl max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Layers className="h-5 w-5 text-sky-600" />
                Model Specifications & Validation Metrics
              </h3>
              <button
                onClick={() => setShowModelModal(false)}
                aria-label="Tutup"
                className="text-slate-600 hover:text-slate-900 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            {(allModels || []).length > 1 && (
              <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1.5 rounded-md">
                {(allModels || []).map((m) => (
                  <button
                    key={m.model_id || Math.random()}
                    onClick={() => setActiveModel(m)}
                    className={`text-sm px-3 py-1.5 rounded font-medium transition flex-1 ${
                      activeModel?.model_id === m.model_id
                        ? "bg-white text-sky-800 shadow-xs font-bold border border-sky-200"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {m.model_name || m.model_id}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="bg-slate-50 p-2.5 rounded border border-slate-200">
                <span className="text-slate-500 block">Model ID:</span>
                <strong className="text-slate-800 font-mono">{activeModel.model_id || "—"}</strong>
              </div>
              <div className="bg-slate-50 p-2.5 rounded border border-slate-200">
                <span className="text-slate-500 block">Algorithm:</span>
                <strong className="text-slate-800">{(activeModel.algorithm || "LightGBM").toUpperCase()} + Tree SHAP</strong>
              </div>
              <div className="bg-slate-50 p-2.5 rounded border border-slate-200">
                <span className="text-slate-500 block">Prediction Horizon:</span>
                <strong className="text-slate-800">{(activeModel.prediction_horizon || "6-12 hours").replace(/_/g, " ")}</strong>
              </div>
              <div className="bg-slate-50 p-2.5 rounded border border-slate-200">
                <span className="text-slate-500 block">Decision Threshold:</span>
                <strong className="text-slate-800 font-mono">
                  {((Number(activeModel.calibrated_threshold ?? activeModel.decision_threshold) || 0) * 100).toFixed(2)}%
                </strong>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {activeModel.calibration_method &&
              activeModel.calibration_method !== "NONE_UNCALIBRATED" &&
              typeof activeModel.ece_score === "number" ? (
                <span className="rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-bold text-emerald-900">
                  Terkalibrasi Empiris (ECE = {activeModel.ece_score.toFixed(4)}) • {activeModel.calibration_method}
                </span>
              ) : (
                <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 font-bold text-amber-900">
                  Riset Belum Terkalibrasi
                </span>
              )}
              <span
                title="Monotonic LightGBM constraints: Lactate ↑, Shock Index ↑, MAP ↓ strictly constrained against clinical polarity inversion."
                className={`rounded border px-2 py-0.5 font-bold ${
                  activeModel.monotone_constraints_active
                    ? "border-teal-300 bg-teal-50 text-teal-900"
                    : "border-slate-300 bg-slate-100 text-slate-700"
                }`}
              >
                {activeModel.monotone_constraints_active
                  ? "Monotonic Clinical Guard: ACTIVE"
                  : "Monotonic Clinical Guard: INACTIVE"}
              </span>
            </div>

            <ReliabilityCurveMini
              bins={parseIcuReliabilityBins(
                activeModel.reliability_bins,
                activeModel.reliability_bins_json
              )}
              calibrationMethod={activeModel.calibration_method || "NONE_UNCALIBRATED"}
              eceScore={
                typeof activeModel.ece_score === "number"
                  ? activeModel.ece_score
                  : null
              }
            />

            <h4 className="text-sm font-semibold text-slate-700 uppercase tracking-wider pt-2">
              Measured Metrics on Held-Out Test Set:
            </h4>
            <div className="grid grid-cols-5 gap-2 text-center text-sm">
              <div className="bg-sky-50 border border-sky-200 p-2 rounded">
                <span className="text-sky-700 block text-[11px]">AUROC</span>
                <strong className="text-sky-950 text-sm font-bold">{typeof activeModel.auroc === "number" ? activeModel.auroc.toFixed(4) : "—"}</strong>
              </div>
              <div className="bg-sky-50 border border-sky-200 p-2 rounded">
                <span className="text-sky-700 block text-[11px]">AUPRC</span>
                <strong className="text-sky-950 text-sm font-bold">{typeof activeModel.auprc === "number" ? activeModel.auprc.toFixed(4) : "—"}</strong>
              </div>
              <div className="bg-sky-50 border border-sky-200 p-2 rounded">
                <span className="text-sky-700 block text-[11px]">Brier Score</span>
                <strong className="text-sky-950 text-sm font-bold">{typeof activeModel.brier_score === "number" ? activeModel.brier_score.toFixed(4) : "—"}</strong>
              </div>
              <div className="bg-sky-50 border border-sky-200 p-2 rounded">
                <span className="text-sky-700 block text-[11px]">Sensitivity</span>
                <strong className="text-sky-950 text-sm font-bold">{typeof activeModel.sensitivity === "number" ? (activeModel.sensitivity * 100).toFixed(1) + "%" : "—"}</strong>
              </div>
              <div className="bg-sky-50 border border-sky-200 p-2 rounded">
                <span className="text-sky-700 block text-[11px]">Specificity</span>
                <strong className="text-sky-950 text-sm font-bold">{typeof activeModel.specificity === "number" ? (activeModel.specificity * 100).toFixed(1) + "%" : "—"}</strong>
              </div>
            </div>

            <div className="text-xs text-slate-500 bg-slate-50 p-3 rounded border border-slate-200 leading-relaxed">
              {(() => {
                let parsedMeta: Record<string, unknown> = {};
                try {
                  parsedMeta = JSON.parse(activeModel.metrics_json || "{}");
                } catch {
                  parsedMeta = {};
                }
                const cohortSummary = parsedMeta.cohort_summary as Record<string, unknown> | undefined;
                if ((activeModel.model_id || "").includes("cohort")) {
                  return (
                    <>
                      <strong>Dataset Provenance (Archive2 Cohort):</strong> Trained and evaluated on the 5,000-patient synthetic ICU clinical cohort (83 baseline vital, laboratory, and comorbidity predictors; post-event interventions, post-stay outcomes, and synthetic target proxies strictly excluded). Secondary CHF endpoint AUROC = 0.7176.
                    </>
                  );
                }
                const staysCount = cohortSummary?.eligible_stays ?? cohortSummary?.total_stays;
                const rowsCount = cohortSummary?.total_rows;
                return (
                  <>
                    <strong>Dataset Provenance (PhysioNet 2019):</strong> Trained and tested on{" "}
                    {typeof staysCount === "number" ? staysCount : "real"} ICU stays
                    {typeof rowsCount === "number" ? ` (${rowsCount.toLocaleString()} observation hours)` : ""}{" "}
                    from the Computing in Cardiology Challenge 2019 (CC BY 4.0). Split grouped strictly by unique patient ID (70% Train, 15% Val, 15% Test) with verified zero patient overlap.
                  </>
                );
              })()}
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setShowModelModal(false)}
                className="px-4 py-1.5 text-sm bg-slate-800 text-white rounded-md font-semibold hover:bg-slate-900"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
