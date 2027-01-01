"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  Brain,
  CheckCircle2,
  ClipboardCheck,
  FileCode2,
  FileText,
  Home,
  Printer,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import MedicalImageViewer from "@/components/MedicalImageViewer";
import IcuEarlyWarningWorkspace from "@/components/IcuEarlyWarningWorkspace";
import CaseSteps from "@/components/CaseSteps";
import GuideTab from "@/components/GuideTab";
import {
  DetailProvider,
  Technical,
  Term,
  useDetailPreference,
} from "@/components/PlainUi";
import {
  caseStatus,
  findingText,
  interpretationLabel,
  labName,
  modalityLabel,
  modelTrust,
  regionLabel,
  reportStatus,
  ROLE_LABEL,
  TONE_BADGE,
  uncertaintyText,
} from "@/lib/plainLanguage";
import {
  AnalysisJobRecord,
  apiFetch,
  ApiRequestError,
  AuditLogRecord,
  AuthenticatedUser,
  ClassScoreItem,
  ClinicalCaseRecord,
  DataSource,
  getDataSource,
  MedicalImageRecord,
  ObservationRecord,
  PatientRecord,
  ProvenanceCitation,
  ReportDraftRecord,
  RolePermissions,
  setAuthTokens,
  XaiMetadata,
} from "@/lib/api";

type NavTab =
  | "overview"
  | "patients"
  | "icu-early-warning"
  | "workspace"
  | "reports"
  | "guide"
  | "fhir"
  | "admin-users"
  | "audit-status";

interface SystemStatusData {
  rust_backend: { status: string; bind: string; database_mode: string };
  python_ai_service: {
    status: string;
    url: string;
    port: number;
    details: Record<string, unknown>;
  };
  fhir_interoperability: {
    local_r4_validator: string;
    external_fhir_server_url: string;
    external_fhir_server_port: number;
    external_fhir_server_status: string;
  };
  capability_matrix: Array<{
    feature: string;
    status: string;
    notes: string;
  }>;
}

const DEMO_ACCOUNTS = [
  {
    role: "Dokter",
    email: "clinician@omnimed-insight.local",
    pass: "Clinician!2026",
    desc: "Coba semua langkah: unggah gambar, jalankan AI, tulis laporan",
  },
  {
    role: "Dokter Peninjau",
    email: "reviewer@omnimed-insight.local",
    pass: "Reviewer!2026",
    desc: "Periksa hasil AI, lalu sahkan atau tolak laporan",
  },
  {
    role: "Administrator",
    email: "admin@omnimed-insight.local",
    pass: "OmniMed!Admin#2026",
    desc: "Atur pengguna dan lihat catatan aktivitas",
  },
  {
    role: "Pengamat",
    email: "readonly@omnimed-insight.local",
    pass: "Readonly!2026",
    desc: "Lihat-lihat saja, tidak bisa mengubah apa pun",
  },
];

interface TabErrorBoundaryProps {
  tabName: string;
  children: React.ReactNode;
}

interface TabErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class TabErrorBoundary extends React.Component<
  TabErrorBoundaryProps,
  TabErrorBoundaryState
> {
  constructor(props: TabErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): TabErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error(
      `[OmniMed Tab Error: ${this.props.tabName}]`,
      error,
      errorInfo
    );
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-xl border border-rose-300 bg-rose-50/70 p-6 text-rose-950 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="rounded-lg bg-rose-100 p-2 text-rose-700">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div className="space-y-2 flex-1">
              <h3 className="text-base font-semibold text-rose-900">
                Gagal memuat modul {this.props.tabName}
              </h3>
              <p className="text-sm text-rose-800">
                Terjadi kesalahan pada rendering komponen tab ini. Data sistem
                utama tetap aman dan Anda dapat beralih ke modul lain atau memuat
                ulang tab.
              </p>
              {this.state.error?.message && (
                <div className="rounded border border-rose-200 bg-white/90 p-3 font-mono text-sm text-rose-800">
                  {this.state.error.message}
                </div>
              )}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() =>
                    this.setState({ hasError: false, error: null })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-1.5 text-sm font-medium text-white transition hover:bg-rose-700 shadow-sm"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Coba Muat Ulang Modul
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function OmniMedApp() {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [permissions, setPermissions] = useState<RolePermissions | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(true);

  // Login State
  const [dataSource, setDataSource] = useState<DataSource | null>(null);
  const [showDetail, setShowDetail] = useDetailPreference();
  const [loginEmail, setLoginEmail] = useState<string>("");
  const [loginPassword, setLoginPassword] = useState<string>("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState<boolean>(false);

  // Navigation & Global Banner Feedback
  const [activeTab, setActiveTab] = useState<NavTab>("overview");
  const [bannerNotice, setBannerNotice] = useState<{
    type: "success" | "error" | "warning";
    title: string;
    message: string;
  } | null>(null);

  // System Status & Dashboard
  const [systemStatus, setSystemStatus] = useState<SystemStatusData | null>(
    null
  );
  const [dashboardMetrics, setDashboardMetrics] = useState<{
    authorized_patients_count: number;
    authorized_cases_count: number;
    completed_xai_analyses: number;
    pending_report_drafts: number;
    approved_reports: number;
  } | null>(null);
  const [recentAudits, setRecentAudits] = useState<AuditLogRecord[]>([]);

  // Patients & Cases
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [patientScopeNote, setPatientScopeNote] = useState<string>("");
  const [patientSearch, setPatientSearch] = useState<string>("");
  const [cases, setCases] = useState<ClinicalCaseRecord[]>([]);
  const [modalityFilter, setModalityFilter] = useState<string>("");

  // Active Case Workspace
  const [selectedCaseId, setSelectedCaseId] = useState<string>("case-synth-001");
  const [activeCase, setActiveCase] = useState<ClinicalCaseRecord | null>(null);
  const [activePatient, setActivePatient] = useState<PatientRecord | null>(null);
  const [caseObservations, setCaseObservations] = useState<ObservationRecord[]>(
    []
  );
  const [caseImages, setCaseImages] = useState<MedicalImageRecord[]>([]);
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);
  const [caseJobs, setCaseJobs] = useState<AnalysisJobRecord[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [caseReports, setCaseReports] = useState<ReportDraftRecord[]>([]);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState<boolean>(false);

  // Action Loading States
  const [uploadingImage, setUploadingImage] = useState<boolean>(false);
  const [runningAnalysis, setRunningAnalysis] = useState<boolean>(false);
  const [xaiMethodChoice, setXaiMethodChoice] = useState<
    "GRAD_CAM" | "GRAD_CAM_PLUS_OCCLUSION"
  >("GRAD_CAM");
  const [generatingDraft, setGeneratingDraft] = useState<boolean>(false);
  const [clinicianContextNote, setClinicianContextNote] = useState<string>("");

  // Report Edit & Review State
  const [editFacts, setEditFacts] = useState<string>("");
  const [editModelFindings, setEditModelFindings] = useState<string>("");
  const [editXaiSection, setEditXaiSection] = useState<string>("");
  const [editImpression, setEditImpression] = useState<string>("");
  const [editLimitations, setEditLimitations] = useState<string>("");
  const [reviewerNote, setReviewerNote] = useState<string>("");
  const [savingReport, setSavingReport] = useState<boolean>(false);

  // Observation Form
  const [obsLoinc, setObsLoinc] = useState<string>("8867-4");
  const [obsName, setObsName] = useState<string>("Heart rate");
  const [obsVal, setObsVal] = useState<string>("88");
  const [obsUnit, setObsUnit] = useState<string>("/min");
  const [obsRange, setObsRange] = useState<string>("60 - 100");
  const [obsInterp, setObsInterp] = useState<string>("NORMAL (Synthetic)");

  // FHIR Bundle State
  const [fhirData, setFhirData] = useState<{
    fhir_version: string;
    validation: {
      is_valid_r4_structure: boolean;
      total_entries: number;
      resource_counts: Record<string, number>;
      checks_passed: string[];
      compliance_disclosure: string;
    };
    external_server_status: string;
    bundle: Record<string, unknown>;
  } | null>(null);
  const [loadingFhir, setLoadingFhir] = useState<boolean>(false);

  // Admin Users & Audit Logs
  const [adminUsers, setAdminUsers] = useState<
    Array<{
      id: string;
      email: string;
      full_name: string;
      role: string;
      specialty: string;
      fhir_practitioner_id: string;
      is_active: number;
      created_at: string;
    }>
  >([]);
  const [newUserEmail, setNewUserEmail] = useState<string>("");
  const [newUserName, setNewUserName] = useState<string>("");
  const [newUserRole, setNewUserRole] = useState<string>("clinician");
  const [newUserSpecialty, setNewUserSpecialty] = useState<string>(
    "Diagnostic Radiology"
  );
  const [newUserPassword, setNewUserPassword] = useState<string>("");
  const [fullAuditLogs, setFullAuditLogs] = useState<AuditLogRecord[]>([]);

  // New Patient & Case Creation Modal State
  const [showAddPatientModal, setShowAddPatientModal] = useState<boolean>(false);
  const [newPatientName, setNewPatientName] = useState<string>("");
  const [newPatientDob, setNewPatientDob] = useState<string>("1985-05-20");
  const [newPatientSex, setNewPatientSex] = useState<string>("male");
  const [newPatientSummary, setNewPatientSummary] = useState<string>("");
  const [newPatientAllergies, setNewPatientAllergies] = useState<string>("");
  const [newPatientConditions, setNewPatientConditions] = useState<string>("");
  const [submittingPatient, setSubmittingPatient] = useState<boolean>(false);

  const [showAddCaseModal, setShowAddCaseModal] = useState<boolean>(false);
  const [targetPatientForCase, setTargetPatientForCase] = useState<PatientRecord | null>(null);
  const [newCaseModality, setNewCaseModality] = useState<string>("CXR");
  const [newCaseBodyPart, setNewCaseBodyPart] = useState<string>("CHEST");
  const [newCasePriority, setNewCasePriority] = useState<string>("URGENT");
  const [newCaseEncounterType, setNewCaseEncounterType] = useState<string>("Pemeriksaan rawat jalan");
  const [newCaseChiefComplaint, setNewCaseChiefComplaint] = useState<string>("");
  const [newCaseClinicalHistory, setNewCaseClinicalHistory] = useState<string>("");
  const [submittingCase, setSubmittingCase] = useState<boolean>(false);

  const loadSystemStatus = useCallback(async () => {
    try {
      const st = await apiFetch<SystemStatusData>("/api/system/status");
      setSystemStatus(st);
    } catch {
      // ignore when backend is starting
    }
  }, []);

  const loadDashboardAndLists = useCallback(async () => {
    try {
      const [dash, patResp, caseResp] = await Promise.all([
        apiFetch<{
          metrics: {
            authorized_patients_count: number;
            authorized_cases_count: number;
            completed_xai_analyses: number;
            pending_report_drafts: number;
            approved_reports: number;
          };
          recent_audit_events: AuditLogRecord[];
        }>("/api/dashboard"),
        apiFetch<{
          patients: PatientRecord[];
          scope_note: string;
        }>(`/api/patients?search=${encodeURIComponent(patientSearch)}`),
        apiFetch<{ cases: ClinicalCaseRecord[] }>(
          `/api/cases?modality=${encodeURIComponent(modalityFilter)}`
        ),
      ]);
      setDashboardMetrics(dash.metrics);
      setRecentAudits(dash.recent_audit_events);
      setPatients(patResp.patients);
      setPatientScopeNote(patResp.scope_note);
      setCases(caseResp.cases);
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 401) {
        setUser(null);
      } else {
        setBannerNotice({
          type: "error",
          title: "Data tidak bisa dimuat",
          message: err instanceof Error ? err.message : "Coba muat ulang halaman.",
        });
      }
    }
  }, [patientSearch, modalityFilter]);

  const loadCaseWorkspace = useCallback(async (caseId: string) => {
    if (!caseId) return;
    setWorkspaceLoading(true);
    try {
      const data = await apiFetch<{
        case: ClinicalCaseRecord;
        patient: PatientRecord;
        observations: ObservationRecord[];
        images: MedicalImageRecord[];
        analysis_jobs: AnalysisJobRecord[];
        report_drafts: ReportDraftRecord[];
      }>(`/api/cases/${caseId}`);

      setActiveCase(data.case);
      setActivePatient(data.patient);
      setCaseObservations(data.observations);
      setCaseImages(data.images);
      if (data.images.length > 0) {
        setSelectedImageId((prev) =>
          prev && data.images.some((i) => i.id === prev)
            ? prev
            : data.images[0].id
        );
      } else {
        setSelectedImageId(null);
      }

      setCaseJobs(data.analysis_jobs);
      if (data.analysis_jobs.length > 0) {
        setSelectedJobId(data.analysis_jobs[0].id);
      } else {
        setSelectedJobId(null);
      }

      setCaseReports(data.report_drafts);
      if (data.report_drafts.length > 0) {
        const rep = data.report_drafts[0];
        setSelectedReportId(rep.id);
        setEditFacts(rep.clinical_facts_section);
        setEditModelFindings(rep.model_findings_section);
        setEditXaiSection(rep.xai_attribution_section);
        setEditImpression(rep.impression_narrative);
        setEditLimitations(rep.limitations_section);
      } else {
        setSelectedReportId(null);
      }
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setBannerNotice({
          type: "error",
          title: "Kasus tidak bisa dibuka",
          message: err.message,
        });
      }
    } finally {
      setWorkspaceLoading(false);
    }
  }, []);

  // Initial Session Restore & System Status Probe
  useEffect(() => {
    getDataSource().then(setDataSource);
    loadSystemStatus();
    apiFetch<{
      authenticated: boolean;
      user: AuthenticatedUser;
      permissions: RolePermissions;
    }>("/api/auth/me")
      .then((res) => {
        setAuthTokens(null, res.user.csrf_token);
        setUser(res.user);
        setPermissions(res.permissions);
      })
      .catch(() => {
        setUser(null);
      })
      .finally(() => {
        setAuthChecking(false);
      });
  }, [loadSystemStatus]);

  useEffect(() => {
    if (user) {
      loadDashboardAndLists();
      loadCaseWorkspace(selectedCaseId);
    }
  }, [user, selectedCaseId, loadDashboardAndLists, loadCaseWorkspace]);

  const login = async (email: string, password: string) => {
    setLoggingIn(true);
    setLoginError(null);
    try {
      const resp = await apiFetch<{
        user: AuthenticatedUser;
        session_token: string;
        csrf_token: string;
      }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email,
          password,
        }),
      });
      setAuthTokens(resp.session_token, resp.csrf_token);
      const me = await apiFetch<{
        user: AuthenticatedUser;
        permissions: RolePermissions;
      }>("/api/auth/me");
      setUser(me.user);
      setPermissions(me.permissions);
      setBannerNotice(null);
    } catch (err) {
      setLoginError(
        err instanceof Error ? err.message : "Gagal masuk. Coba lagi."
      );
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    setAuthTokens(null, null);
    setUser(null);
    setPermissions(null);
    setActiveTab("overview");
  };

  const openCase = (caseId: string) => {
    setSelectedCaseId(caseId);
    setActiveTab("workspace");
  };

  const handleResetDemo = async () => {
    if (!window.confirm("Hapus semua perubahan di mode demo dan kembali ke data contoh awal?")) return;
    const { resetDemoData } = await import("@/lib/cloudFallback");
    resetDemoData();
    window.location.reload();
  };

  const updateUser = async (
    userId: string,
    changes: { role?: string; is_active?: boolean }
  ) => {
    try {
      await apiFetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        body: JSON.stringify(changes),
      });
      await loadAdminUsers();
    } catch (err) {
      setBannerNotice({
        type: "error",
        title: "Pengguna tidak bisa diubah",
        message: err instanceof Error ? err.message : "Coba lagi.",
      });
    }
  };

  const handleTestIdorBoundary = async () => {
    try {
      await apiFetch("/api/patients/pat-synth-003");
      setBannerNotice({
        type: "warning",
        title: "Admin Override Active",
        message:
          "As an Administrator, you have global audit visibility into pat-synth-003. Sign in as Clinician, Reviewer, or Read-Only to observe server-side 403 IDOR blocking.",
      });
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setBannerNotice({
          type: "error",
          title: `Server-Side IDOR Guard Verified (HTTP ${err.status} • ${err.errorCode})`,
          message: `${err.message} An immutable RBAC_DENIED event has been written to the audit log.`,
        });
        loadDashboardAndLists();
      }
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeCase) return;
    setUploadingImage(true);
    setBannerNotice(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await apiFetch<{ image: MedicalImageRecord }>(
        `/api/cases/${activeCase.id}/images`,
        {
          method: "POST",
          body: formData,
        }
      );
      setBannerNotice({
        type: "success",
        title: "Gambar tersimpan",
        message: `${res.image.original_filename} siap dianalisis. Langkah berikutnya: minta AI membaca gambar.`,
      });
      await loadCaseWorkspace(activeCase.id);
      setSelectedImageId(res.image.id);
    } catch (err) {
      setBannerNotice({
        type: "error",
        title: "Gambar ditolak",
        message: err instanceof Error ? err.message : "Gagal mengunggah. Gunakan file PNG atau JPEG.",
      });
    } finally {
      setUploadingImage(false);
      e.target.value = "";
    }
  };

  const handleRunAnalysis = async () => {
    if (!activeCase || !selectedImageId) return;
    setRunningAnalysis(true);
    setBannerNotice(null);
    try {
      const res = await apiFetch<{ job: AnalysisJobRecord }>(
        `/api/cases/${activeCase.id}/analyze`,
        {
          method: "POST",
          body: JSON.stringify({
            image_id: selectedImageId,
            xai_method: xaiMethodChoice,
          }),
        }
      );
      setBannerNotice({
        type: "success",
        title: "AI selesai membaca gambar",
        message: `Pola yang paling menonjol: ${findingText(res.job.predicted_class_code, res.job.predicted_class_label).label}. Hasil ini perlu diperiksa dokter.`,
      });
      await loadCaseWorkspace(activeCase.id);
      await loadDashboardAndLists();
      setSelectedJobId(res.job.id);
    } catch (err) {
      setBannerNotice({
        type: "error",
        title: "AI gagal membaca gambar",
        message: err instanceof Error ? err.message : "Coba lagi.",
      });
    } finally {
      setRunningAnalysis(false);
    }
  };

  const handleAddObservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCase) return;
    try {
      await apiFetch(`/api/cases/${activeCase.id}/observations`, {
        method: "POST",
        body: JSON.stringify({
          loinc_code: obsLoinc,
          display_name: obsName,
          value_text: obsVal,
          unit: obsUnit,
          reference_range: obsRange,
          interpretation: obsInterp,
        }),
      });
      setBannerNotice({
        type: "success",
        title: "Hasil pemeriksaan ditambahkan",
        message: `${obsName} masuk ke kasus ${activeCase.case_number}.`,
      });
      await loadCaseWorkspace(activeCase.id);
    } catch (err) {
      setBannerNotice({
        type: "error",
        title: "Hasil pemeriksaan gagal ditambahkan",
        message: err instanceof Error ? err.message : "Failed",
      });
    }
  };

  const handleCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPatientName.trim() || !newPatientDob.trim() || !newPatientSummary.trim()) {
      setBannerNotice({
        type: "error",
        title: "Data belum lengkap",
        message: "Nama lengkap, tanggal lahir (YYYY-MM-DD), dan ringkasan klinis wajib diisi.",
      });
      return;
    }
    setSubmittingPatient(true);
    setBannerNotice(null);
    try {
      const allergiesArr = newPatientAllergies
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const conditionsArr = newPatientConditions
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await apiFetch<{ patient: PatientRecord; message: string }>("/api/patients", {
        method: "POST",
        body: JSON.stringify({
          full_name: newPatientName.trim(),
          birth_date: newPatientDob.trim(),
          sex: newPatientSex,
          clinical_summary: newPatientSummary.trim(),
          allergies: allergiesArr.length > 0 ? allergiesArr : undefined,
          active_conditions: conditionsArr.length > 0 ? conditionsArr : undefined,
        }),
      });

      setBannerNotice({
        type: "success",
        title: "Pasien Baru Berhasil Didaftarkan",
        message: `Pasien ${res.patient.full_name} (${res.patient.mrn}) berhasil ditambahkan dan ditugaskan ke tim klinis Anda.`,
      });
      await loadDashboardAndLists();
      setShowAddPatientModal(false);
      setNewPatientName("");
      setNewPatientSummary("");
      setNewPatientAllergies("");
      setNewPatientConditions("");
    } catch (err) {
      setBannerNotice({
        type: "error",
        title: "Gagal Mendaftarkan Pasien",
        message: err instanceof Error ? err.message : "Terjadi kesalahan saat pendaftaran pasien.",
      });
    } finally {
      setSubmittingPatient(false);
    }
  };

  const handleCreateCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetPatientForCase) return;
    if (!newCaseChiefComplaint.trim()) {
      setBannerNotice({
        type: "error",
        title: "Data belum lengkap",
        message: "Keluhan utama kasus (chief complaint) wajib diisi.",
      });
      return;
    }
    setSubmittingCase(true);
    setBannerNotice(null);
    try {
      const res = await apiFetch<{ case: ClinicalCaseRecord }>("/api/cases", {
        method: "POST",
        body: JSON.stringify({
          patient_id: targetPatientForCase.id,
          encounter_type: newCaseEncounterType.trim() || "Pemeriksaan rawat jalan",
          modality: newCaseModality,
          body_part: newCaseBodyPart,
          chief_complaint: newCaseChiefComplaint.trim(),
          clinical_history:
            newCaseClinicalHistory.trim() ||
            `Pemeriksaan pencitraan ${newCaseModality} untuk evaluasi klinis ${newCaseChiefComplaint.trim()}.`,
          priority: newCasePriority,
        }),
      });

      setBannerNotice({
        type: "success",
        title: `Kasus Baru ${res.case.case_number} Dibuka`,
        message: `Kasus pencitraan ${res.case.modality} (${res.case.body_part}) dibuka untuk ${targetPatientForCase.full_name}. Langkah berikutnya: unggah gambar.`,
      });

      await loadDashboardAndLists();
      setSelectedCaseId(res.case.id);
      setShowAddCaseModal(false);
      setActiveTab("workspace");
    } catch (err) {
      setBannerNotice({
        type: "error",
        title: "Gagal Membuka Kasus Baru",
        message: err instanceof Error ? err.message : "Terjadi kesalahan saat membuka kasus.",
      });
    } finally {
      setSubmittingCase(false);
    }
  };

  const handleGenerateDraft = async () => {
    if (!activeCase) return;
    setGeneratingDraft(true);
    setBannerNotice(null);
    try {
      const noteSent = clinicianContextNote.trim();
      const res = await apiFetch<{ report: ReportDraftRecord }>(
        `/api/cases/${activeCase.id}/reports/draft`,
        {
          method: "POST",
          body: JSON.stringify({
            analysis_job_id: selectedJobId,
            clinician_context_note: noteSent,
          }),
        }
      );
      setBannerNotice({
        type: "success",
        title: `Draf laporan versi ${res.report.version} selesai dibuat`,
        message: noteSent
          ? "Catatan Anda masuk ke Bagian 1. Periksa seluruh draf sebelum diputuskan."
          : "Draf disusun dari hasil pemeriksaan dan temuan AI. Periksa dulu sebelum diputuskan.",
      });
      await loadCaseWorkspace(activeCase.id);
      setSelectedReportId(res.report.id);
      setEditFacts(res.report.clinical_facts_section);
      setEditModelFindings(res.report.model_findings_section);
      setEditXaiSection(res.report.xai_attribution_section);
      setEditImpression(res.report.impression_narrative);
      setEditLimitations(res.report.limitations_section);
      setClinicianContextNote("");
      await loadDashboardAndLists();
      setActiveTab("reports");
    } catch (err) {
      setBannerNotice({
        type: "error",
        title: "Draf laporan gagal dibuat",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setGeneratingDraft(false);
    }
  };

  const handleSaveReportEdits = async () => {
    if (!selectedReportId || !activeCase) return;
    setSavingReport(true);
    try {
      await apiFetch(`/api/reports/${selectedReportId}`, {
        method: "PUT",
        body: JSON.stringify({
          clinical_facts_section: editFacts,
          model_findings_section: editModelFindings,
          xai_attribution_section: editXaiSection,
          impression_narrative: editImpression,
          limitations_section: editLimitations,
        }),
      });
      setBannerNotice({
        type: "success",
        title: "Draf laporan tersimpan",
        message: "Perubahan Anda juga tercatat di catatan aktivitas.",
      });
      await loadCaseWorkspace(activeCase.id);
    } catch (err) {
      setBannerNotice({
        type: "error",
        title: "Draf laporan gagal disimpan",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSavingReport(false);
    }
  };

  const handleReviewDecision = async (decision: "APPROVE" | "REJECT") => {
    if (!selectedReportId || !activeCase) return;
    setSavingReport(true);
    try {
      await apiFetch(`/api/reports/${selectedReportId}/review`, {
        method: "POST",
        body: JSON.stringify({
          decision,
          reviewer_notes: reviewerNote,
        }),
      });
      setBannerNotice({
        type: "success",
        title: decision === "APPROVE" ? "Laporan disahkan" : "Laporan ditolak",
        message: "Keputusan dan catatan Anda sudah tersimpan.",
      });
      setReviewerNote("");
      await loadCaseWorkspace(activeCase.id);
      await loadDashboardAndLists();
    } catch (err) {
      setBannerNotice({
        type: "error",
        title: "Keputusan gagal disimpan",
        message: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSavingReport(false);
    }
  };

  const loadFhirBundle = useCallback(
    async (doExport: boolean) => {
      if (!activeCase) return;
      setLoadingFhir(true);
      try {
        const path = doExport
          ? `/api/cases/${activeCase.id}/fhir-export`
          : `/api/cases/${activeCase.id}/fhir-bundle`;
        const data = await apiFetch<{
          fhir_version: string;
          validation: {
            is_valid_r4_structure: boolean;
            total_entries: number;
            resource_counts: Record<string, number>;
            checks_passed: string[];
            compliance_disclosure: string;
          };
          external_server_status: string;
          bundle: Record<string, unknown>;
        }>(path, {
          method: doExport ? "POST" : "GET",
        });
        setFhirData(data);
        if (doExport) {
          setBannerNotice({
            type: "success",
            title: "Data FHIR siap dipakai",
            message: `Status: ${data.external_server_status}`,
          });
        }
      } catch (err) {
        setBannerNotice({
          type: "error",
          title: "Data FHIR gagal dibuat",
          message: err instanceof Error ? err.message : "Failed",
        });
      } finally {
        setLoadingFhir(false);
      }
    },
    [activeCase]
  );

  const loadAdminUsers = useCallback(async () => {
    try {
      const res = await apiFetch<{
        users: Array<{
          id: string;
          email: string;
          full_name: string;
          role: string;
          specialty: string;
          fhir_practitioner_id: string;
          is_active: number;
          created_at: string;
        }>;
      }>("/api/admin/users");
      setAdminUsers(res.users);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setBannerNotice({
          type: "error",
          title: "Daftar pengguna tidak bisa dibuka",
          message: err.message,
        });
      }
    }
  }, []);

  const loadAuditTrail = useCallback(async () => {
    try {
      const res = await apiFetch<{ audit_logs: AuditLogRecord[] }>(
        "/api/admin/audit-logs"
      );
      setFullAuditLogs(res.audit_logs);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setBannerNotice({
          type: "error",
          title: "Catatan aktivitas tidak bisa dibuka",
          message: err.message,
        });
      }
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    if (activeTab === "fhir") {
      loadFhirBundle(false);
    } else if (activeTab === "admin-users") {
      loadAdminUsers();
    } else if (activeTab === "audit-status") {
      loadSystemStatus();
      if (permissions?.can_view_audit_logs) {
        loadAuditTrail();
      }
    }
  }, [
    user,
    activeTab,
    permissions,
    loadFhirBundle,
    loadAdminUsers,
    loadAuditTrail,
    loadSystemStatus,
  ]);

  // Di layar sempit menu bisa digeser; pastikan menu yang aktif selalu terlihat.
  useEffect(() => {
    document
      .querySelector('nav [aria-current="page"]')
      ?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [activeTab]);

  const selectedImage = useMemo(
    () => caseImages.find((i) => i.id === selectedImageId) || caseImages[0] || null,
    [caseImages, selectedImageId]
  );

  const selectedJob = useMemo(
    () => caseJobs.find((j) => j.id === selectedJobId) || caseJobs[0] || null,
    [caseJobs, selectedJobId]
  );

  const selectedReport = useMemo(
    () =>
      caseReports.find((r) => r.id === selectedReportId) ||
      caseReports[0] ||
      null,
    [caseReports, selectedReportId]
  );

  const parsedClassScores: ClassScoreItem[] = useMemo(() => {
    if (!selectedJob) return [];
    try {
      return JSON.parse(selectedJob.class_scores_json) as ClassScoreItem[];
    } catch {
      return [];
    }
  }, [selectedJob]);

  const parsedXaiMeta: XaiMetadata | null = useMemo(() => {
    if (!selectedJob) return null;
    try {
      return JSON.parse(selectedJob.xai_metadata_json) as XaiMetadata;
    } catch {
      return null;
    }
  }, [selectedJob]);

  const parsedLimitations: string[] = useMemo(() => {
    if (!selectedJob) return [];
    try {
      return JSON.parse(selectedJob.limitations_json) as string[];
    } catch {
      return [];
    }
  }, [selectedJob]);

  const parsedProvenance: ProvenanceCitation[] = useMemo(() => {
    if (!selectedReport) return [];
    try {
      return JSON.parse(selectedReport.provenance_json) as ProvenanceCitation[];
    } catch {
      return [];
    }
  }, [selectedReport]);

  const imagingCalibration = useMemo(() => {
    const details = systemStatus?.python_ai_service?.details as
      | Record<string, unknown>
      | undefined;
    const status =
      selectedJob?.calibration_status ||
      (typeof details?.calibration_status === "string"
        ? details.calibration_status
        : "RESEARCH_UNVERIFIED");
    const method =
      selectedJob?.calibration_method ||
      (typeof details?.calibration_method === "string"
        ? details.calibration_method
        : "NONE_UNCALIBRATED");
    const ece =
      typeof selectedJob?.ece_score === "number"
        ? selectedJob.ece_score
        : typeof details?.ece_score === "number"
        ? details.ece_score
        : null;
    const sha =
      selectedJob?.checkpoint_sha256 ??
      (typeof details?.checkpoint_sha256 === "string"
        ? details.checkpoint_sha256
        : null);
    const provenance =
      selectedJob?.checkpoint_data_provenance ||
      (typeof details?.checkpoint_data_provenance === "string"
        ? details.checkpoint_data_provenance
        : "UNINITIALIZED_RESEARCH_BACKBONE");
    return { status, method, ece, sha, provenance };
  }, [selectedJob, systemStatus]);

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900 text-slate-100">
        <div className="flex items-center gap-3">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-sky-400 border-t-transparent" />
          <span className="text-sm font-medium">
            Menyiapkan OmniMed Insight…
          </span>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 1: HALAMAN MASUK
  // =========================================================================
  const demoBanner = dataSource === "demo" && (
    <div role="status" className="border-b border-amber-300 bg-amber-100 px-4 py-2.5 text-sm text-amber-950">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p>
          <strong>Mode demo:</strong> server tidak ditemukan, jadi semua hasil AI di sini adalah{" "}
          <strong>simulasi</strong>, bukan hasil AI asli.
        </p>
        <div className="flex gap-4">
          <button type="button" onClick={() => window.location.reload()} className="font-semibold underline">
            Hubungkan lagi
          </button>
          <button type="button" onClick={handleResetDemo} className="font-semibold underline">
            Ulangi data demo
          </button>
        </div>
      </div>
    </div>
  );

  if (!user) {
    return (
      <div className="min-h-screen bg-white text-slate-900">
        {demoBanner}
        <main className="mx-auto grid w-full max-w-6xl gap-12 px-6 py-12 lg:grid-cols-2 lg:py-20">
          <div>
            <div className="flex items-center gap-2.5 text-lg font-bold">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-700 text-white">
                <Stethoscope aria-hidden className="h-5 w-5" />
              </span>
              OmniMed Insight
            </div>
            <h1 className="mt-8 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
              Lihat apa yang diperhatikan AI pada gambar medis
            </h1>
            <p className="mt-4 max-w-lg text-lg leading-relaxed text-slate-700">
              AI membantu membaca rontgen dan memantau pasien ICU, lalu menunjukkan
              alasannya. Keputusan tetap di tangan dokter.
            </p>
            <ul className="mt-8 max-w-lg space-y-4 text-base text-slate-700">
              <li className="flex gap-3">
                <Brain aria-hidden className="mt-1 h-5 w-5 shrink-0 text-sky-700" />
                <span><strong className="text-slate-900">Gambar medis.</strong> AI mewarnai bagian foto yang paling ia perhatikan.</span>
              </li>
              <li className="flex gap-3">
                <Zap aria-hidden className="mt-1 h-5 w-5 shrink-0 text-sky-700" />
                <span><strong className="text-slate-900">Pantauan ICU.</strong> Perkiraan risiko sepsis 6–12 jam ke depan beserta alasannya.</span>
              </li>
              <li className="flex gap-3">
                <FileText aria-hidden className="mt-1 h-5 w-5 shrink-0 text-sky-700" />
                <span><strong className="text-slate-900">Laporan.</strong> Draf disusun otomatis, lalu disahkan atau ditolak dokter.</span>
              </li>
            </ul>
            <p className="mt-8 flex max-w-lg gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950">
              <AlertTriangle aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <span>
                <strong>Bukan alat diagnosis.</strong> Ini proyek belajar dan riset dengan data
                pasien buatan. Jika Anda sakit, temui tenaga kesehatan.
              </span>
            </p>
          </div>

          <div>
            <h2 className="text-xl font-bold">Coba sekarang</h2>
            <p className="mt-1 text-base text-slate-700">Pilih peran. Anda langsung masuk tanpa mendaftar.</p>

            {loginError && (
              <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900">
                <AlertCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <div className="mt-4 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-300">
              {DEMO_ACCOUNTS.map((acct, i) => (
                <button
                  key={acct.email}
                  type="button"
                  disabled={loggingIn}
                  onClick={() => login(acct.email, acct.pass)}
                  className={`flex w-full items-center justify-between gap-4 p-4 text-left disabled:opacity-60 ${
                    i === 0 ? "bg-sky-700 text-white hover:bg-sky-800" : "bg-white hover:bg-slate-50"
                  }`}
                >
                  <span>
                    <span className="block text-base font-semibold">Masuk sebagai {acct.role}</span>
                    <span className={`block text-sm ${i === 0 ? "text-sky-50" : "text-slate-600"}`}>{acct.desc}</span>
                  </span>
                  <span aria-hidden>→</span>
                </button>
              ))}
            </div>
            <p aria-live="polite" className="mt-2 min-h-5 text-sm text-slate-600">
              {loggingIn ? "Sedang masuk…" : ""}
            </p>

            <details className="mt-2 rounded-xl border border-slate-200 p-4">
              <summary className="cursor-pointer text-sm font-semibold">Punya akun sendiri?</summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  login(loginEmail, loginPassword);
                }}
                className="mt-4 space-y-4"
              >
                <div>
                  <label htmlFor="login-email" className="block text-sm font-medium">Email</label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="username"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="login-password" className="block text-sm font-medium">Kata sandi</label>
                  <input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loggingIn}
                  className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  Masuk
                </button>
              </form>
            </details>
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // AUTHENTICATED APPLICATION SHELL
  // =========================================================================
  const navTabs: Array<{ id: NavTab; label: string; icon: typeof Home; show: boolean }> = [
    { id: "overview", label: "Beranda", icon: Home, show: true },
    { id: "patients", label: "Pasien", icon: Users, show: true },
    { id: "workspace", label: "Gambar Medis", icon: Brain, show: true },
    { id: "reports", label: "Laporan", icon: FileText, show: true },
    { id: "icu-early-warning", label: "Pantauan ICU", icon: Zap, show: true },
    { id: "guide", label: "Panduan", icon: BookOpen, show: true },
    { id: "admin-users", label: "Pengguna", icon: UserCheck, show: Boolean(permissions?.can_manage_users) },
    {
      id: "audit-status",
      label: "Aktivitas & Sistem",
      icon: Shield,
      show: showDetail || Boolean(permissions?.can_view_audit_logs),
    },
    { id: "fhir", label: "Data FHIR", icon: FileCode2, show: showDetail },
  ];

  const changeDetail = (next: boolean) => {
    setShowDetail(next);
    // Tab khusus tampilan Detail tidak boleh tetap terbuka tanpa menunya.
    if (!next && (activeTab === "fhir" || (activeTab === "audit-status" && !permissions?.can_view_audit_logs))) {
      setActiveTab("overview");
    }
  };

  const latestReport = caseReports[0] ?? null;
  const caseSteps = (
    <CaseSteps
      hasImage={caseImages.length > 0}
      hasAnalysis={caseJobs.some((j) => j.status === "COMPLETED")}
      hasReport={caseReports.length > 0}
      isReviewed={Boolean(latestReport && latestReport.status !== "DRAFT_PENDING_REVIEW")}
      onGo={setActiveTab}
    />
  );

  return (
    <DetailProvider value={showDetail}>
    <div className="min-h-screen flex flex-col bg-slate-50">
      <div className="print:hidden">
      {demoBanner}
      <div className="bg-slate-900 px-4 py-2 text-sm text-slate-100">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <p>
            <strong className="text-amber-300">Alat bantu, bukan diagnosis.</strong>{" "}
            Semua pasien adalah data buatan, dan hasil AI harus diperiksa dokter.
            <Technical>
              {" "}<span className="font-mono">DECISION SUPPORT ONLY • RESEARCH_UNVERIFIED • AI: {systemStatus?.python_ai_service.status || "…"}</span>
            </Technical>
          </p>
        </div>
      </div>
      </div>

      {/* Top Navigation Header */}
      <header className="z-20 md:sticky md:top-0 border-b border-slate-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 pt-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-700 text-white">
              <Stethoscope aria-hidden className="h-5 w-5" />
            </span>
            <span className="text-base font-bold tracking-tight text-slate-900">OmniMed Insight</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div role="group" aria-label="Pilihan tampilan" className="flex rounded-lg border border-slate-300 p-0.5">
              {[
                { detail: false, label: "Sederhana", title: "Bahasa sehari-hari, tanpa angka teknis" },
                { detail: true, label: "Detail", title: "Tampilkan istilah dan angka teknis" },
              ].map((o) => (
                <button
                  key={o.label}
                  type="button"
                  title={o.title}
                  aria-pressed={showDetail === o.detail}
                  onClick={() => changeDetail(o.detail)}
                  className={`rounded-md px-3 py-1 text-sm font-semibold ${
                    showDetail === o.detail ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold text-slate-900">{user.full_name}</p>
              <p className="text-xs text-slate-600">{ROLE_LABEL[user.role]}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <LogOut aria-hidden className="h-3.5 w-3.5" />
              Keluar
            </button>
          </div>

          <nav aria-label="Menu utama" className="-mx-4 flex w-[calc(100%+2rem)] gap-1 overflow-x-auto px-4">
            {navTabs.filter((t) => t.show).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-semibold focus-visible:ring-inset ${
                    isActive
                      ? "border-sky-700 text-sky-800"
                      : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
                  }`}
                >
                  <Icon aria-hidden className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 space-y-6">
        {/* Global Notification / Error Alert */}
        {bannerNotice && (
          <div
            role="alert"
            className={`flex items-start justify-between gap-4 rounded-xl border p-4 text-sm shadow-sm ${
              bannerNotice.type === "success"
                ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                : bannerNotice.type === "warning"
                ? "border-amber-300 bg-amber-50 text-amber-950"
                : "border-rose-300 bg-rose-50 text-rose-950"
            }`}
          >
            <div className="flex items-start gap-2.5">
              {bannerNotice.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 mt-0.5" />
              ) : bannerNotice.type === "warning" ? (
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
              ) : (
                <XCircle className="h-4 w-4 shrink-0 text-rose-700 mt-0.5" />
              )}
              <div>
                <p className="font-bold">{bannerNotice.title}</p>
                <p className="mt-0.5">{bannerNotice.message}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setBannerNotice(null)}
              className="text-sm font-semibold underline"
            >
              Tutup
            </button>
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 1: BERANDA                                                  */}
        {/* =============================================================== */}
        {activeTab === "overview" && (
          <div className="space-y-8">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Mau mengerjakan apa?</h1>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                {[
                  { tab: "patients" as NavTab, icon: Brain, title: "Membaca gambar medis", text: "Pilih pasien, lalu minta AI membaca rontgen atau MRI." },
                  { tab: "icu-early-warning" as NavTab, icon: Zap, title: "Memantau pasien ICU", text: "Lihat tanda vital dan perkiraan risiko sepsis." },
                  { tab: "guide" as NavTab, icon: BookOpen, title: "Belajar dulu", text: "Cara memakai aplikasi dan arti istilah medis." },
                ].map((a) => (
                  <button
                    key={a.title}
                    type="button"
                    onClick={() => setActiveTab(a.tab)}
                    className="flex items-start gap-3 rounded-xl border border-slate-300 bg-white p-4 text-left hover:border-sky-600 hover:bg-sky-50"
                  >
                    <a.icon aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" />
                    <span>
                      <span className="block text-base font-semibold text-slate-900">{a.title}</span>
                      <span className="mt-0.5 block text-sm text-slate-700">{a.text}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {activeCase && activePatient && (
              <section>
                <h2 className="text-lg font-bold text-slate-900">Lanjutkan kasus terakhir</h2>
                <p className="mb-3 mt-1 text-sm text-slate-700">
                  {modalityLabel(activeCase.modality)}, {activePatient.full_name}
                </p>
                {caseSteps}
              </section>
            )}

            <section>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-slate-900">Ringkasan</h2>
                <button
                  type="button"
                  onClick={() => {
                    loadDashboardAndLists();
                    loadSystemStatus();
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-800 hover:underline"
                >
                  <RefreshCw aria-hidden className="h-3.5 w-3.5" />
                  Perbarui
                </button>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-4 rounded-xl border border-slate-200 bg-white p-5 md:grid-cols-5">
                {[
                  { label: "Pasien", value: dashboardMetrics?.authorized_patients_count },
                  { label: "Kasus", value: dashboardMetrics?.authorized_cases_count },
                  { label: "Gambar dibaca AI", value: dashboardMetrics?.completed_xai_analyses },
                  { label: "Laporan menunggu dokter", value: dashboardMetrics?.pending_report_drafts },
                  { label: "Laporan disahkan", value: dashboardMetrics?.approved_reports },
                ].map((m) => (
                  <div key={m.label} className="flex flex-col-reverse justify-end">
                    <dt className="text-sm text-slate-600">{m.label}</dt>
                    <dd className="text-2xl font-bold text-slate-900">{m.value ?? "–"}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section>
              <h2 className="text-lg font-bold text-slate-900">Daftar kasus</h2>
              {cases.length === 0 ? (
                <p className="mt-3 rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-700">
                  Belum ada kasus. Buka menu Pasien untuk membuat kasus baru.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                  {cases.map((c) => {
                    const st = caseStatus(c.status);
                    return (
                      <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                            {modalityLabel(c.modality)}
                            <span className={`rounded border px-2 py-0.5 text-xs font-semibold ${TONE_BADGE[st.tone]}`}>
                              {st.label}
                            </span>
                            <span className="font-mono text-xs font-normal text-slate-600">{c.case_number}</span>
                          </p>
                          <p className="mt-1 text-sm text-slate-700">{c.chief_complaint}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openCase(c.id)}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-900 hover:bg-slate-50"
                        >
                          Buka kasus
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <Technical>
              <section className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="text-sm font-bold text-slate-900">Status kemampuan sistem</h2>
                <ul className="mt-3 divide-y divide-slate-200 text-sm">
                  {(systemStatus?.capability_matrix || []).map((cap) => (
                    <li key={cap.feature} className="py-3">
                      <p className="flex flex-wrap items-center justify-between gap-2 font-semibold text-slate-900">
                        {cap.feature}
                        <span className={`rounded border px-2 py-0.5 text-[11px] font-bold ${TONE_BADGE[cap.status.startsWith("IMPLEMENTED") ? "good" : "neutral"]}`}>
                          {cap.status}
                        </span>
                      </p>
                      <p className="mt-1 text-slate-600">{cap.notes}</p>
                    </li>
                  ))}
                </ul>
              </section>
            </Technical>
          </div>
        )}

        {activeTab === "guide" && <GuideTab />}

        {/* =============================================================== */}
        {/* TAB 2: AUTHORIZED PATIENTS & CASES + IDOR VERIFICATION          */}
        {/* =============================================================== */}
        {activeTab === "patients" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  Pasien
                </h1>
                <p className="text-sm text-slate-600">
                  Pilih kasus untuk mulai, atau daftarkan pasien baru (data buatan).
                </p>
                <Technical>
                  <p className="text-xs text-slate-500">{patientScopeNote}</p>
                </Technical>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {permissions?.can_upload_and_analyze && (
                  <button
                    type="button"
                    onClick={() => setShowAddPatientModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3.5 py-2 text-sm font-bold text-white shadow-sm hover:bg-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    <UserPlus className="h-4 w-4" />
                    Tambah pasien
                  </button>
                )}

                <Technical>
                <button
                  type="button"
                  onClick={handleTestIdorBoundary}
                  className="inline-flex items-center gap-2 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2 text-sm font-semibold text-rose-900 hover:bg-rose-100"
                >
                  <ShieldAlert className="h-4 w-4 text-rose-700" />
                  Test Cross-Patient IDOR Guard (Request Unassigned pat-synth-003)
                </button>
                </Technical>
              </div>
            </div>

            {/* Search & Modality Filter Bar */}
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="relative flex-1 min-w-[240px]">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  aria-label="Cari pasien"
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  placeholder="Cari nama, nomor rekam medis, atau keluhan"
                  className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
                />
              </div>

              <select
                aria-label="Saring kasus menurut jenis gambar"
                value={modalityFilter}
                onChange={(e) => setModalityFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700"
              >
                <option value="">Semua jenis gambar</option>
                <option value="CXR">Rontgen dada</option>
                <option value="MRI">MRI otak</option>
              </select>

            </div>

            {patients.length === 0 && (
              <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-700">
                Tidak ada pasien yang cocok. Ubah kata pencarian atau tambahkan pasien baru.
              </p>
            )}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {patients.map((p) => {
                const patientCases = cases.filter((c) => c.patient_id === p.id);
                return (
                  <div
                    key={p.id}
                    className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-sm font-bold text-slate-900">
                            {p.full_name}
                          </h2>
                          <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                            Data buatan
                          </span>
                        </div>
                        <p className="font-mono text-sm text-slate-500">
                          {p.mrn} • lahir {p.birth_date} •{" "}
                          {p.sex === "male" ? "laki-laki" : p.sex === "female" ? "perempuan" : "lainnya"}
                        </p>
                      </div>
                      <Technical>
                        <span className="font-mono text-xs text-slate-500">
                          {p.fhir_patient_id}
                        </span>
                      </Technical>
                    </div>

                    <p className="text-sm text-slate-700 leading-relaxed">
                      {p.clinical_summary}
                    </p>

                    <div className="border-t border-slate-100 pt-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold text-slate-700">
                          Kasus gambar medis ({patientCases.length})
                        </p>
                        {permissions?.can_upload_and_analyze && (
                          <button
                            type="button"
                            onClick={() => {
                              setTargetPatientForCase(p);
                              setNewCaseModality("CXR");
                              setNewCaseBodyPart("CHEST");
                              setNewCaseChiefComplaint("");
                              setNewCaseClinicalHistory("");
                              setShowAddCaseModal(true);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-bold text-sky-700 hover:underline"
                          >
                            <Plus className="h-3 w-3" />
                            Buat kasus
                          </button>
                        )}
                      </div>

                      {patientCases.map((c) => (
                        <div
                          key={c.id}
                          className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                        >
                          <div>
                            <span className="font-semibold text-slate-900">
                              {modalityLabel(c.modality)}
                            </span>{" "}
                            <span className={`rounded border px-1.5 py-0.5 text-xs ${TONE_BADGE[caseStatus(c.status).tone]}`}>
                              {caseStatus(c.status).label}
                            </span>
                            <span className="block font-mono text-xs text-slate-600">
                              {c.case_number}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => openCase(c.id)}
                            className="font-semibold text-sky-700 hover:underline"
                          >
                            Buka →
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Modal Tambah Pasien Baru */}
            {showAddPatientModal && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Formulir"
                className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
              >
                <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                        <UserPlus className="h-5 w-5 text-sky-700" />
                        Tambah pasien
                      </h2>
                      <p className="text-sm text-slate-500">
                        Gunakan data buatan, jangan data orang sungguhan.
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Tutup"
                      onClick={() => setShowAddPatientModal(false)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <form onSubmit={handleCreatePatient} className="space-y-4">
                    <div className="space-y-1">
                      <label className="block text-sm font-semibold text-slate-700">
                        Nama Lengkap Pasien *
                      </label>
                      <input
                        type="text"
                        required
                        value={newPatientName}
                        onChange={(e) => setNewPatientName(e.target.value)}
                        placeholder="Contoh: Budi Santoso / Siti Rahmawati"
                        className="w-full rounded-lg border border-slate-300 p-2.5 text-sm focus:ring-2 focus:ring-sky-500"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block text-sm font-semibold text-slate-700">
                          Tanggal lahir *
                        </label>
                        <input
                          type="date"
                          required
                          value={newPatientDob}
                          onChange={(e) => setNewPatientDob(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 p-2.5 text-sm focus:ring-2 focus:ring-sky-500"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-sm font-semibold text-slate-700">
                          Jenis Kelamin *
                        </label>
                        <select
                          value={newPatientSex}
                          onChange={(e) => setNewPatientSex(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm focus:ring-2 focus:ring-sky-500"
                        >
                          <option value="male">Laki-laki</option>
                          <option value="female">Perempuan</option>
                          <option value="other">Lainnya</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-sm font-semibold text-slate-700">
                        Keluhan dan riwayat kesehatan *
                      </label>
                      <textarea
                        required
                        rows={3}
                        value={newPatientSummary}
                        onChange={(e) => setNewPatientSummary(e.target.value)}
                        placeholder="Contoh: Pasien usia 40 tahun dengan riwayat batuk berdahak 4 hari dan sesak napas saat aktivitas sedang..."
                        className="w-full rounded-lg border border-slate-300 p-2.5 text-sm focus:ring-2 focus:ring-sky-500"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block text-sm font-semibold text-slate-700">
                          Alergi (pisahkan dengan koma)
                        </label>
                        <input
                          type="text"
                          value={newPatientAllergies}
                          onChange={(e) => setNewPatientAllergies(e.target.value)}
                          placeholder="Misal: Penicillin, NSAID"
                          className="w-full rounded-lg border border-slate-300 p-2.5 text-sm focus:ring-2 focus:ring-sky-500"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-sm font-semibold text-slate-700">
                          Penyakit yang sedang diderita
                        </label>
                        <input
                          type="text"
                          value={newPatientConditions}
                          onChange={(e) => setNewPatientConditions(e.target.value)}
                          placeholder="Misal: Hipertensi, Batuk Kronis"
                          className="w-full rounded-lg border border-slate-300 p-2.5 text-sm focus:ring-2 focus:ring-sky-500"
                        />
                      </div>
                    </div>

                    <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 space-y-1">
                      <p className="font-bold flex items-center gap-1.5">
                        <AlertCircle className="h-3.5 w-3.5 text-amber-700" />
                        Hanya untuk data buatan
                      </p>
                      <p>
                        Aplikasi membuatkan nomor rekam medis dan menugaskan pasien ini ke akun Anda.
                      </p>
                    </div>

                    <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => setShowAddPatientModal(false)}
                        className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={submittingPatient}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-4 py-2 text-sm font-bold text-white hover:bg-sky-600 disabled:opacity-50"
                      >
                        <UserPlus className="h-4 w-4" />
                        {submittingPatient ? "Menyimpan…" : "Simpan pasien"}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* Modal Buka Kasus Imaging Baru */}
            {showAddCaseModal && targetPatientForCase && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Formulir"
                className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
              >
                <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                        <Plus className="h-5 w-5 text-sky-700" />
                        Buat kasus gambar medis
                      </h2>
                      <p className="text-sm text-slate-500">
                        Pasien: <strong>{targetPatientForCase.full_name}</strong> ({targetPatientForCase.mrn})
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Tutup"
                      onClick={() => setShowAddCaseModal(false)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <form onSubmit={handleCreateCase} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block text-sm font-semibold text-slate-700">
                          Jenis gambar *
                        </label>
                        <select
                          value={newCaseModality}
                          onChange={(e) => {
                            const mod = e.target.value;
                            setNewCaseModality(mod);
                            setNewCaseBodyPart(mod === "CXR" ? "CHEST" : "BRAIN");
                          }}
                          className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm focus:ring-2 focus:ring-sky-500"
                        >
                          <option value="CXR">Rontgen dada</option>
                          <option value="MRI">MRI otak</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="block text-sm font-semibold text-slate-700">
                          Bagian tubuh *
                        </label>
                        <input
                          type="text"
                          required
                          value={newCaseBodyPart}
                          onChange={(e) => setNewCaseBodyPart(e.target.value.toUpperCase())}
                          className="w-full rounded-lg border border-slate-300 p-2.5 text-sm uppercase focus:ring-2 focus:ring-sky-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block text-sm font-semibold text-slate-700">
                          Seberapa mendesak *
                        </label>
                        <select
                          value={newCasePriority}
                          onChange={(e) => setNewCasePriority(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm focus:ring-2 focus:ring-sky-500"
                        >
                          <option value="ROUTINE">Biasa</option>
                          <option value="URGENT">Segera</option>
                          <option value="STAT">Darurat</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="block text-sm font-semibold text-slate-700">
                          Jenis kunjungan
                        </label>
                        <input
                          type="text"
                          value={newCaseEncounterType}
                          onChange={(e) => setNewCaseEncounterType(e.target.value)}
                          placeholder="Pemeriksaan rawat jalan"
                          className="w-full rounded-lg border border-slate-300 p-2.5 text-sm focus:ring-2 focus:ring-sky-500"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-sm font-semibold text-slate-700">
                        Keluhan utama *
                      </label>
                      <input
                        type="text"
                        required
                        value={newCaseChiefComplaint}
                        onChange={(e) => setNewCaseChiefComplaint(e.target.value)}
                        placeholder="Contoh: Batuk produktif 5 hari, demam, nyeri dada kanan"
                        className="w-full rounded-lg border border-slate-300 p-2.5 text-sm focus:ring-2 focus:ring-sky-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-sm font-semibold text-slate-700">
                        Keterangan tambahan
                      </label>
                      <textarea
                        rows={2}
                        value={newCaseClinicalHistory}
                        onChange={(e) => setNewCaseClinicalHistory(e.target.value)}
                        placeholder="Hal lain yang perlu diketahui dokter"
                        className="w-full rounded-lg border border-slate-300 p-2.5 text-sm focus:ring-2 focus:ring-sky-500"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => setShowAddCaseModal(false)}
                        className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={submittingCase}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-4 py-2 text-sm font-bold text-white hover:bg-sky-600 disabled:opacity-50"
                      >
                        <Plus className="h-4 w-4" />
                        {submittingCase ? "Membuat kasus…" : "Buat kasus dan unggah gambar"}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB: ICU EARLY WARNING & SEPSIS DETERIORATION WORKSPACE         */}
        {/* =============================================================== */}
        {activeTab === "icu-early-warning" && (
          <TabErrorBoundary tabName="Pantauan ICU">
            <IcuEarlyWarningWorkspace
              user={user}
              onShowNotice={(n) => setBannerNotice(n)}
            />
          </TabErrorBoundary>
        )}

        {/* =============================================================== */}
        {/* TAB 3: MEDICAL IMAGE VIEWER & PYTORCH GRAD-CAM XAI WORKSPACE    */}
        {/* =============================================================== */}
        {activeTab === "workspace" && (
          <div className="space-y-6">
            <div>
              <h1 className="text-xl font-bold text-slate-900">Gambar Medis</h1>
              <p className="text-sm text-slate-600">
                AI menandai bagian gambar yang ia perhatikan, lalu dokter yang menilai.
              </p>
            </div>
            {caseSteps}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex min-w-0 max-w-full flex-wrap items-center gap-3">
                <label
                  htmlFor="workspace-case-select"
                  className="text-sm font-semibold text-slate-700"
                >
                  Kasus:
                </label>
                <select
                  id="workspace-case-select"
                  value={selectedCaseId}
                  onChange={(e) => setSelectedCaseId(e.target.value)}
                  className="max-w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900"
                >
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>
                      {modalityLabel(c.modality)}: {c.chief_complaint.slice(0, 48)}
                    </option>
                  ))}
                </select>
                {activePatient && (
                  <span className="text-sm text-slate-600">
                    Pasien: <strong>{activePatient.full_name}</strong> (
                    <code>{activePatient.mrn}</code>)
                  </span>
                )}
              </div>

              {/* Upload Supported Medical Image */}
              <div className="flex items-center gap-2">
                {permissions?.can_upload_and_analyze ? (
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3.5 py-2 text-sm font-semibold text-sky-900 hover:bg-sky-100">
                    <Upload className="h-3.5 w-3.5 text-sky-700" />
                    {uploadingImage
                      ? "Mengunggah…"
                      : "Unggah gambar (PNG/JPEG)"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      onChange={handleImageUpload}
                      disabled={uploadingImage}
                      className="sr-only"
                    />
                  </label>
                ) : (
                  <span className="rounded bg-slate-100 px-2.5 py-1.5 text-sm text-slate-500">
                    {ROLE_LABEL[user.role]} tidak bisa mengunggah gambar
                  </span>
                )}
              </div>
            </div>

            {workspaceLoading ? (
              <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
                Memuat kasus…
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Left Column: Medical Image & Grad-CAM Viewer + Clinical Context */}
                <div className="space-y-6 lg:col-span-7">
                  {selectedImage ? (
                    <MedicalImageViewer
                      image={selectedImage}
                      activeJob={selectedJob}
                    />
                  ) : (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
                      Belum ada gambar untuk kasus ini. Unggah foto PNG atau JPEG untuk mulai.
                    </div>
                  )}

                  {/* Clinical History & Sourced LOINC Observations */}
                  {activeCase && (
                    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          Keluhan dan hasil pemeriksaan
                        </h3>
                        <p className="mt-1 text-sm text-slate-700">
                          {activeCase.clinical_history}
                        </p>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead>
                            <tr className="border-b border-slate-200 text-slate-500">
                              <Technical><th className="py-2 pr-3">LOINC</th></Technical>
                              <th className="py-2 pr-3">Pemeriksaan</th>
                              <th className="py-2 pr-3">Hasil</th>
                              <th className="py-2 pr-3">Normal</th>
                              <th className="py-2">Penilaian</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {caseObservations.map((o) => (
                              <tr key={o.id}>
                                <Technical>
                                  <td className="py-2 pr-3 font-mono text-slate-600">
                                    {o.loinc_code}
                                  </td>
                                </Technical>
                                <td className="py-2 pr-3 font-medium text-slate-900">
                                  {labName(o.loinc_code, o.display_name)}
                                </td>
                                <td className="py-2 pr-3 font-bold text-slate-900">
                                  {o.value_text} {o.unit}
                                </td>
                                <td className="py-2 pr-3 text-slate-500">
                                  {o.reference_range}
                                </td>
                                <td className="py-2">
                                  <span className={`inline-block rounded border px-2 py-0.5 text-xs font-semibold ${TONE_BADGE[interpretationLabel(o.interpretation).tone]}`}>
                                    {interpretationLabel(o.interpretation).label}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {permissions?.can_upload_and_analyze && showDetail && (
                        <form
                          onSubmit={handleAddObservation}
                          className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 sm:grid-cols-6"
                        >
                          <input
                            type="text"
                            value={obsLoinc}
                            onChange={(e) => setObsLoinc(e.target.value)}
                            placeholder="Kode LOINC"
                            aria-label="Kode LOINC"
                            className="rounded border border-slate-300 px-2 py-1.5 text-sm"
                          />
                          <input
                            type="text"
                            value={obsName}
                            onChange={(e) => setObsName(e.target.value)}
                            placeholder="Nama pemeriksaan"
                            aria-label="Nama pemeriksaan"
                            className="rounded border border-slate-300 px-2 py-1.5 text-sm sm:col-span-2"
                          />
                          <input
                            type="text"
                            value={obsVal}
                            onChange={(e) => setObsVal(e.target.value)}
                            placeholder="Hasil"
                            aria-label="Hasil"
                            className="rounded border border-slate-300 px-2 py-1.5 text-sm"
                          />
                          <input
                            type="text"
                            value={obsUnit}
                            onChange={(e) => setObsUnit(e.target.value)}
                            placeholder="Satuan"
                            aria-label="Satuan"
                            className="rounded border border-slate-300 px-2 py-1.5 text-sm"
                          />
                          <button
                            type="submit"
                            className="inline-flex items-center justify-center gap-1 rounded bg-slate-900 px-2.5 py-1.5 text-sm font-semibold text-white hover:bg-slate-800"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Tambah
                          </button>
                        </form>
                      )}
                    </div>
                  )}
                </div>

                {/* Right Column: AI Execution Control, Model Outputs, Uncertainty & Provenance */}
                <div className="space-y-6 lg:col-span-5">
                  {/* Run Configured Model Card */}
                  <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-bold text-slate-900">
                          Minta AI membaca gambar
                        </h2>
                        <p className="text-sm text-slate-600">
                          Hasilnya berupa pola yang menonjol dan{" "}
                          <Term id="gradcam">peta fokus AI</Term>.
                        </p>
                      </div>
                      <Technical>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {imagingCalibration.status === "CALIBRATED_CHECKPOINT" &&
                        imagingCalibration.ece !== null ? (
                          <span className="rounded border border-emerald-300 bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-900">
                            Terkalibrasi Empiris (ECE ={" "}
                            {imagingCalibration.ece.toFixed(4)})
                          </span>
                        ) : imagingCalibration.status === "CUSTOM_CHECKPOINT" ? (
                          <span className="rounded border border-sky-300 bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-900">
                            Checkpoint Kustom (Belum Terkalibrasi)
                          </span>
                        ) : (
                          <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900 border border-amber-300">
                            Riset Belum Terkalibrasi (RESEARCH_UNVERIFIED)
                          </span>
                        )}
                        {imagingCalibration.method !== "NONE_UNCALIBRATED" && (
                          <span className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                            {imagingCalibration.method}
                          </span>
                        )}
                        {imagingCalibration.sha && (
                          <span
                            className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700"
                            title={`SHA-256: ${imagingCalibration.sha}`}
                          >
                            SHA-256: {imagingCalibration.sha.slice(0, 12)}…
                          </span>
                        )}
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                            imagingCalibration.provenance ===
                            "EXTERNAL_CLINICAL_COHORT"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                              : "border-amber-200 bg-amber-50 text-amber-900"
                          }`}
                        >
                          {imagingCalibration.provenance}
                        </span>
                      </div>
                      </Technical>
                    </div>

                    <div className="space-y-2">
                      <label
                        htmlFor="xai-method-select"
                        className="block text-sm font-medium text-slate-700"
                      >
                        Cara AI membaca
                      </label>
                      <select
                        id="xai-method-select"
                        value={xaiMethodChoice}
                        onChange={(e) =>
                          setXaiMethodChoice(
                            e.target.value as
                              | "GRAD_CAM"
                              | "GRAD_CAM_PLUS_OCCLUSION"
                          )
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
                      >
                        <option value="GRAD_CAM">
                          Cepat (Grad-CAM)
                        </option>
                        <option value="GRAD_CAM_PLUS_OCCLUSION">
                          Lebih teliti, sekitar 10–30 detik (Grad-CAM + Occlusion)
                        </option>
                      </select>
                    </div>

                    {permissions?.can_upload_and_analyze ? (
                      <button
                        type="button"
                        disabled={!selectedImageId || runningAnalysis}
                        onClick={handleRunAnalysis}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-sky-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-sky-600 disabled:opacity-50"
                      >
                        <Sparkles className="h-4 w-4" />
                        {runningAnalysis
                          ? "AI sedang membaca gambar…"
                          : "Minta AI membaca gambar"}
                      </button>
                    ) : (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
                        Sebagai <strong>{ROLE_LABEL[user.role]}</strong>, Anda hanya bisa melihat hasil yang sudah ada.
                      </div>
                    )}
                  </div>

                  {/* Completed Job Output & Uncertainty Card */}
                  {selectedJob ? (
                    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                      {(() => {
                        const finding = findingText(
                          selectedJob.predicted_class_code,
                          selectedJob.predicted_class_label
                        );
                        const unc = uncertaintyText(
                          selectedJob.uncertainty_level,
                          selectedJob.uncertainty_reason
                        );
                        const top = parsedXaiMeta?.top_regions?.[0];
                        return (
                          <div className="space-y-4">
                            <div>
                              <p className="text-sm text-slate-600">Pola yang paling menonjol menurut AI</p>
                              <h3 className="mt-0.5 text-lg font-bold text-slate-900">{finding.label}</h3>
                              <Technical>
                                <p className="font-mono text-xs text-slate-500">
                                  {selectedJob.predicted_class_label} • {selectedJob.id.slice(0, 16)} •{" "}
                                  {selectedJob.execution_device}
                                </p>
                              </Technical>
                              <p className="mt-2 text-sm leading-relaxed text-slate-700">{finding.meaning}</p>
                              {top && (
                                <p className="mt-2 text-sm leading-relaxed text-slate-700">
                                  AI paling memperhatikan bagian{" "}
                                  <strong>{regionLabel(top.quadrant_code, top.region_name)}</strong>.
                                </p>
                              )}
                            </div>

                            <div className="flex gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm leading-relaxed text-amber-950">
                              <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                              <p>
                                <strong>Seberapa bisa dipercaya?</strong>{" "}
                                {dataSource === "demo"
                                  ? "Ini simulasi mode demo, bukan hasil AI asli."
                                  : modelTrust(selectedJob)}
                              </p>
                            </div>

                            {unc && (
                              <div className={`rounded-lg border p-3 text-sm ${TONE_BADGE[unc.tone]}`}>
                                <p className="font-bold">{unc.label}</p>
                                <p className="mt-0.5">{unc.meaning}</p>
                                <Technical>
                                  <p className="mt-1 text-xs">
                                    {selectedJob.uncertainty_level} • entropi{" "}
                                    {Math.max(0, Number(selectedJob.shannon_entropy || 0)).toFixed(2)} / 2.00 bits.{" "}
                                    {selectedJob.uncertainty_reason}
                                  </p>
                                </Technical>
                              </div>
                            )}

                            <div>
                              <p className="text-sm font-bold text-slate-900">Yang perlu dilakukan</p>
                              <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-slate-700">
                                <li>
                                  Tekan <strong>Bandingkan</strong> di atas gambar untuk melihat foto asli di
                                  samping peta fokus AI.
                                </li>
                                <li>
                                  {finding.isNormal
                                    ? "Tetap periksa seluruh gambar, karena AI bisa melewatkan sesuatu."
                                    : "Cocokkan bagian yang ditandai dengan keluhan dan hasil pemeriksaan pasien."}
                                </li>
                                <li>Buat draf laporan untuk diperiksa dokter.</li>
                              </ol>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Candidate Class Probability Distribution */}
                      <div className="space-y-2">
                        <p className="text-sm font-bold text-slate-900">
                          Skor kemiripan tiap pola
                        </p>
                        <p className="text-xs text-slate-600">
                          Ini bukan peluang sakit, hanya seberapa mirip gambar dengan tiap pola.
                        </p>
                        {parsedClassScores.map((cs) => (
                          <div key={cs.class_code} className="space-y-1">
                            <div className="flex justify-between text-sm">
                              <span className="font-medium text-slate-800">
                                {findingText(cs.class_code, cs.class_label).label}
                              </span>
                              <span className="font-mono font-bold text-slate-900">
                                {(cs.probability * 100).toFixed(1)}%
                              </span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-sky-600"
                                style={{
                                  width: `${Math.max(3, cs.probability * 100)}%`,
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Anatomical Quadrant Attribution Summary */}
                      {parsedXaiMeta && (
                        <div className="space-y-2 border-t border-slate-100 pt-3">
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-bold text-slate-900">
                              Bagian yang diperhatikan AI
                            </p>
                            <span className="text-xs text-slate-600">
                              Makin panjang, makin diperhatikan
                            </span>
                          </div>
                          <div className="space-y-2">
                            {parsedXaiMeta.top_regions.map((reg, idx) => {
                              const peakPct = Math.round((Number(reg.peak_attribution) || 0) * 100);
                              const meanPct = Math.round((Number(reg.mean_attribution) || 0) * 100);
                              return (
                                <div
                                  key={reg.quadrant_code}
                                  className={`rounded-lg border px-2.5 py-2 text-sm space-y-1 ${
                                    idx === 0
                                      ? "border-rose-200 bg-rose-50/50"
                                      : "border-slate-200 bg-slate-50"
                                  }`}
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="font-semibold text-slate-800 first-letter:uppercase">
                                      {regionLabel(reg.quadrant_code, reg.region_name)}
                                    </span>
                                    <Technical>
                                      <span className="font-mono text-xs text-slate-700">
                                        Rata-rata {meanPct}% • Puncak{" "}
                                        <strong>{peakPct}%</strong>
                                      </span>
                                    </Technical>
                                  </div>
                                  <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${
                                        idx === 0 ? "bg-rose-500" : "bg-sky-500"
                                      }`}
                                      style={{ width: `${Math.max(4, peakPct)}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <Technical>
                      <div className="border-t border-slate-100 pt-3 space-y-1.5">
                        <p className="text-sm font-bold uppercase tracking-wider text-slate-500">
                          Mandatory Model &amp; Clinical Limitations
                        </p>
                        <ul className="list-disc pl-4 text-sm text-slate-600 space-y-1">
                          {parsedLimitations.map((lim, i) => (
                            <li key={i}>{lim}</li>
                          ))}
                        </ul>
                      </div>
                      </Technical>

                      {/* Proceed to Evidence-Grounded Report Drafting */}
                      {permissions?.can_draft_or_edit_report && (
                        <div className="border-t border-slate-200 pt-4 space-y-2">
                          <label htmlFor="draft-note" className="block text-sm font-semibold text-slate-800">
                            Catatan tambahan untuk laporan (boleh kosong)
                          </label>
                          <input
                            id="draft-note"
                            type="text"
                            value={clinicianContextNote}
                            onChange={(e) =>
                              setClinicianContextNote(e.target.value)
                            }
                            placeholder="Contoh: batuk membaik sejak kemarin"
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                          />
                          <button
                            type="button"
                            disabled={generatingDraft}
                            onClick={handleGenerateDraft}
                            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
                          >
                            <FileText className="h-4 w-4" />
                            {generatingDraft
                              ? "Menyusun draf laporan…"
                              : "Buat draf laporan"}
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 space-y-3">
                      <Brain className="mx-auto h-8 w-8 text-slate-400" />
                      <p className="font-semibold text-slate-700">
                        AI belum membaca gambar ini
                      </p>
                      <p>
                        Unggah gambar bila belum ada, lalu tekan &ldquo;Minta AI membaca gambar&rdquo;.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 4: EVIDENCE-GROUNDED REPORT DRAFTING & CLINICIAN REVIEW     */}
        {/* =============================================================== */}
        {activeTab === "reports" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  Laporan
                </h1>
                <p className="text-sm text-slate-600">
                  Draf disusun otomatis dari data pasien dan hasil AI. Laporan baru berlaku setelah disahkan dokter.
                </p>
              </div>
              {permissions?.can_draft_or_edit_report && (
                <button
                  type="button"
                  disabled={generatingDraft}
                  onClick={handleGenerateDraft}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-4 py-2 text-sm font-bold text-white hover:bg-sky-600"
                >
                  <Plus className="h-4 w-4" />
                  {generatingDraft ? "Menyusun…" : "Buat draf baru"}
                </button>
              )}
            </div>

            <div className="print:hidden">{caseSteps}</div>

            {caseReports.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm print:hidden">
                <div className="flex items-center gap-2.5">
                  <FileText className="h-4 w-4 text-sky-700" />
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Versi laporan ({caseReports.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Pilih versi untuk melihat isinya.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {caseReports.map((rep) => {
                    const isSelected = rep.id === selectedReportId;
                    return (
                      <button
                        key={rep.id}
                        type="button"
                        onClick={() => {
                          setSelectedReportId(rep.id);
                          setEditFacts(rep.clinical_facts_section);
                          setEditModelFindings(rep.model_findings_section);
                          setEditXaiSection(rep.xai_attribution_section);
                          setEditImpression(rep.impression_narrative);
                          setEditLimitations(rep.limitations_section);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition border ${
                          isSelected
                            ? "bg-sky-900 text-white border-sky-900 shadow-sm ring-2 ring-sky-500/30"
                            : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        <span>Versi {rep.version}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${
                            rep.status === "APPROVED"
                              ? isSelected
                                ? "bg-emerald-400 text-slate-950"
                                : "bg-emerald-100 text-emerald-800"
                              : rep.status === "REJECTED"
                              ? isSelected
                                ? "bg-rose-400 text-slate-950"
                                : "bg-rose-100 text-rose-800"
                              : isSelected
                              ? "bg-amber-400 text-slate-950"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {reportStatus(rep.status).label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {!selectedReport ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500 space-y-3">
                <FileText className="mx-auto h-8 w-8 text-slate-400" />
                <p className="font-semibold text-slate-700">
                  Belum ada laporan untuk kasus ini
                </p>
                <p>
                  {permissions?.can_draft_or_edit_report ? "Tekan “Buat draf baru” di atas untuk menyusunnya." : "Laporan dibuat oleh dokter yang menangani kasus ini."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Report Sections Editor / Inspector */}
                <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
                    <div>
                      <Technical>
                        <span className="font-mono text-sm text-slate-500">
                          {selectedReport.id} • v{selectedReport.version}
                        </span>
                      </Technical>
                      <h2 className="text-base font-bold text-slate-900">
                        Laporan {activeCase?.case_number}, versi {selectedReport.version}
                      </h2>
                    </div>
                    <span
                      className={`rounded-md px-3 py-1 text-sm font-bold ${
                        selectedReport.status === "APPROVED"
                          ? "bg-emerald-100 text-emerald-900"
                          : selectedReport.status === "REJECTED"
                          ? "bg-rose-100 text-rose-900"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {reportStatus(selectedReport.status).label}
                    </span>
                  </div>

                  {/* Ringkasan bahasa awam, bisa dicetak */}
                  {(() => {
                    const job =
                      caseJobs.find((j) => j.id === selectedReport.analysis_job_id) ?? null;
                    const finding = job
                      ? findingText(job.predicted_class_code, job.predicted_class_label)
                      : null;
                    return (
                      <section className="rounded-lg border border-sky-200 bg-sky-50 p-4 print:border-slate-400 print:bg-white">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-bold text-slate-900">Ringkasan bahasa sederhana</h3>
                          <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-900 hover:bg-slate-50 print:hidden"
                          >
                            <Printer aria-hidden className="h-3.5 w-3.5" />
                            Cetak / simpan PDF
                          </button>
                        </div>
                        <dl className="mt-3 space-y-2 text-sm leading-relaxed text-slate-800">
                          <div>
                            <dt className="font-semibold">Pasien</dt>
                            <dd>{activePatient?.full_name} ({activePatient?.mrn}), data buatan</dd>
                          </div>
                          <div>
                            <dt className="font-semibold">Pemeriksaan</dt>
                            <dd>{activeCase ? modalityLabel(activeCase.modality) : "-"}. Keluhan: {activeCase?.chief_complaint}</dd>
                          </div>
                          <div>
                            <dt className="font-semibold">Yang dilihat AI</dt>
                            <dd>
                              {finding
                                ? `${finding.label}. ${finding.meaning}`
                                : "Laporan ini dibuat tanpa hasil AI."}
                              {job && (
                                <span className="block text-slate-700">
                                  {dataSource === "demo"
                                    ? "Ini simulasi mode demo, bukan hasil AI asli."
                                    : modelTrust(job)}
                                </span>
                              )}
                            </dd>
                          </div>
                          <div>
                            <dt className="font-semibold">Keputusan dokter</dt>
                            <dd>
                              {selectedReport.status === "DRAFT_PENDING_REVIEW"
                                ? "Belum diperiksa dokter. Jangan dijadikan pegangan."
                                : `${reportStatus(selectedReport.status).label}. Catatan: “${selectedReport.reviewer_notes ?? "-"}”`}
                            </dd>
                          </div>
                        </dl>
                        <p className="mt-3 text-xs text-slate-700">
                          Alat bantu belajar dan riset, bukan hasil diagnosis.
                        </p>
                      </section>
                    );
                  })()}

                  {[
                    {
                      label: "1. Data dan hasil pemeriksaan pasien",
                      val: editFacts,
                      setter: setEditFacts,
                      badge: "Dari data pasien",
                      rows: 8,
                    },
                    {
                      label:
                        "2. Hasil AI dan tingkat keraguannya",
                      val: editModelFindings,
                      setter: setEditModelFindings,
                      badge: "Dari AI",
                      rows: 6,
                    },
                    {
                      label: "3. Bagian gambar yang diperhatikan AI",
                      val: editXaiSection,
                      setter: setEditXaiSection,
                      badge: "Dari AI",
                      rows: 5,
                    },
                    {
                      label:
                        "4. Kesan dan kesimpulan sementara",
                      val: editImpression,
                      setter: setEditImpression,
                      badge: "Perlu ditinjau dokter",
                      rows: 6,
                    },
                    {
                      label: "5. Keterbatasan dan peringatan",
                      val: editLimitations,
                      setter: setEditLimitations,
                      badge: "Wajib dibaca",
                      rows: 5,
                    },
                  ].map((sec) => (
                    <div key={sec.label} className="space-y-1.5 print:hidden">
                      <div className="flex items-center justify-between">
                        <label htmlFor={`report-${sec.label[0]}`} className="text-sm font-bold text-slate-800">
                          {sec.label}
                        </label>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {sec.badge}
                        </span>
                      </div>
                      <textarea
                        id={`report-${sec.label[0]}`}
                        rows={sec.rows || 5}
                        value={sec.val}
                        disabled={
                          !permissions?.can_draft_or_edit_report ||
                          selectedReport.status === "APPROVED"
                        }
                        onChange={(e) => sec.setter(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-sm text-slate-800 disabled:opacity-75 focus:bg-white focus:ring-2 focus:ring-sky-500"
                      />
                      {sec.label.startsWith("1.") && sec.val.includes("Catatan tambahan dokter:") && (
                        <div className="rounded-md border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs text-sky-800">
                          Catatan tambahan Anda ada di baris paling bawah bagian ini.
                        </div>
                      )}
                    </div>
                  ))}

                  {permissions?.can_draft_or_edit_report &&
                    selectedReport.status !== "APPROVED" && (
                      <div className="flex justify-end print:hidden">
                        <button
                          type="button"
                          disabled={savingReport}
                          onClick={handleSaveReportEdits}
                          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-bold text-white hover:bg-slate-800"
                        >
                          Simpan perubahan
                        </button>
                      </div>
                    )}
                </div>

                {/* Right Column: Provenance Citations & Clinician Review Sign-Off */}
                <div className="lg:col-span-4 space-y-6 print:hidden">
                  {/* Clinician / Reviewer Sign-Off Box */}
                  <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                    <div className="flex items-center gap-2">
                      <ClipboardCheck className="h-5 w-5 text-sky-700" />
                      <h3 className="text-sm font-bold text-slate-900">
                        Keputusan dokter
                      </h3>
                    </div>

                    {selectedReport.reviewed_at && (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm space-y-1">
                        <p className="font-bold text-slate-900">
                          {reportStatus(selectedReport.status).label}
                        </p>
                        <p className="text-slate-600">
                          Oleh: <code>{selectedReport.reviewer_id}</code>
                        </p>
                        <p className="text-slate-600">
                          {new Date(selectedReport.reviewed_at).toLocaleString("id-ID")}
                        </p>
                        <p className="mt-1 italic text-slate-800">
                          &ldquo;{selectedReport.reviewer_notes}&rdquo;
                        </p>
                      </div>
                    )}

                    {selectedReport.status === "APPROVED" ? (
                      <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-950 space-y-2">
                        <div className="flex items-center gap-1.5 font-bold text-emerald-900">
                          <CheckCircle2 className="h-4 w-4 text-emerald-700 flex-shrink-0" />
                          <span>Versi {selectedReport.version} sudah disahkan</span>
                        </div>
                        <p className="text-xs text-emerald-800">
                          Laporan terkunci dan tidak bisa diubah.
                        </p>
                        <p className="text-xs text-emerald-800">
                          Perlu revisi? Tekan <strong>Buat draf baru</strong> di atas.
                        </p>
                      </div>
                    ) : selectedReport.status === "REJECTED" ? (
                      <div className="rounded-lg border border-rose-300 bg-rose-50 p-4 text-sm text-rose-950 space-y-2">
                        <div className="flex items-center gap-1.5 font-bold text-rose-900">
                          <AlertTriangle className="h-4 w-4 text-rose-700 flex-shrink-0" />
                          <span>Versi {selectedReport.version} ditolak</span>
                        </div>
                        <p className="text-xs text-rose-800">
                          Tekan <strong>Buat draf baru</strong> di atas untuk memperbaikinya.
                        </p>
                      </div>
                    ) : permissions?.can_review_approve_report ? (
                      <div className="space-y-3">
                        <div>
                          <label
                            htmlFor="reviewer-attestation-note"
                            className="block text-sm font-semibold text-slate-800"
                          >
                            Catatan dokter (wajib)
                          </label>
                          <p className="text-xs text-slate-500">
                            Tulis alasan keputusan Anda, minimal 5 huruf.
                          </p>
                        </div>
                        <textarea
                          id="reviewer-attestation-note"
                          rows={3}
                          value={reviewerNote}
                          onChange={(e) => setReviewerNote(e.target.value)}
                          placeholder="Contoh: foto sudah saya periksa, sesuai dengan keluhan pasien"
                          className="w-full rounded-lg border border-slate-300 p-2.5 text-sm focus:ring-2 focus:ring-sky-500"
                        />
                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            disabled={savingReport || reviewerNote.trim().length < 5}
                            onClick={() => handleReviewDecision("APPROVE")}
                            className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-bold text-white hover:bg-emerald-600 disabled:opacity-50"
                          >
                            Sahkan
                          </button>
                          <button
                            type="button"
                            disabled={savingReport || reviewerNote.trim().length < 5}
                            onClick={() => handleReviewDecision("REJECT")}
                            className="rounded-lg bg-rose-700 px-3 py-2 text-sm font-bold text-white hover:bg-rose-600 disabled:opacity-50"
                          >
                            Tolak
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500">
                        Peran Anda tidak bisa mengesahkan atau menolak laporan.
                      </p>
                    )}
                  </div>

                  {/* Provenance & Evidence References */}
                  <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                    <h3 className="text-sm font-bold text-slate-900">
                      Sumber isi laporan ({parsedProvenance.length})
                    </h3>
                    <div className="space-y-2.5">
                      {parsedProvenance.map((cit) => (
                        <div
                          key={cit.ref_id}
                          className="[overflow-wrap:anywhere] rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm space-y-1"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className="break-all rounded bg-sky-100 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-900">
                              [{cit.ref_id}]
                            </span>
                            <span className="text-[11px] font-semibold text-slate-500">
                              {cit.source_type}
                            </span>
                          </div>
                          <p className="font-semibold text-slate-900">
                            {cit.title}
                          </p>
                          <p className="text-slate-600">{cit.summary}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 5: FHIR R4 INTEROPERABILITY & BUNDLE VALIDATOR              */}
        {/* =============================================================== */}
        {activeTab === "fhir" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  Data FHIR
                </h1>
                <p className="text-sm text-slate-600">
                  Data kasus dalam format standar HL7 FHIR R4, supaya bisa dibaca sistem rumah sakit lain.
                </p>
              </div>
              {permissions?.can_export_fhir && (
                <button
                  type="button"
                  disabled={loadingFhir}
                  onClick={() => loadFhirBundle(true)}
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-700 px-4 py-2 text-sm font-bold text-white hover:bg-sky-600"
                >
                  <FileCode2 className="h-4 w-4" />
                  Periksa dan catat ekspor
                </button>
              )}
            </div>

            {fhirData && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-5 space-y-4">
                  <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold text-slate-900">
                        Hasil pemeriksaan format
                      </h2>
                      <span className="rounded bg-emerald-100 px-2.5 py-0.5 text-sm font-bold text-emerald-900">
                        VALID R4 BUNDLE
                      </span>
                    </div>
                    <p className="text-sm text-slate-600">
                      External Server (Port 8300) Status:{" "}
                      <strong className="text-slate-900">
                        {fhirData.external_server_status}
                      </strong>
                    </p>
                    <div className="grid grid-cols-2 gap-2 pt-2">
                      {Object.entries(
                        fhirData.validation.resource_counts || {}
                      ).map(([resType, count]) => (
                        <div
                          key={resType}
                          className="flex items-center justify-between rounded border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                        >
                          <span className="font-medium text-slate-700">
                            {resType}
                          </span>
                          <span className="font-mono font-bold text-slate-900">
                            {count}
                          </span>
                        </div>
                      ))}
                    </div>
                    <ul className="list-disc pl-4 text-sm text-slate-600 space-y-1 pt-2">
                      {fhirData.validation.checks_passed.map((chk, idx) => (
                        <li key={idx}>{chk}</li>
                      ))}
                    </ul>
                    <p className="rounded bg-amber-50 p-2.5 text-xs text-amber-900 border border-amber-200">
                      {fhirData.validation.compliance_disclosure}
                    </p>
                  </div>
                </div>

                <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-slate-950 p-4 shadow-sm">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2 text-sm text-slate-400">
                    <span>FHIR R4 Bundle JSON Payload</span>
                    <span className="font-mono">
                      {fhirData.validation.total_entries} Resources
                    </span>
                  </div>
                  <pre className="mt-3 max-h-[500px] overflow-auto font-mono text-sm text-sky-300">
                    {JSON.stringify(fhirData.bundle, null, 2)}
                  </pre>
                </div>
              </div>
            )}
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 6: ADMINISTRATOR USER MANAGEMENT & RBAC                     */}
        {/* =============================================================== */}
        {activeTab === "admin-users" && (
          <div className="space-y-6">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Pengguna
              </h1>
              <p className="text-sm text-slate-600">
                Perubahan peran dan status langsung berlaku.
              </p>
            </div>

            {permissions?.can_manage_users && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
                  <h2 className="text-sm font-bold text-slate-900 mb-3">
                    Daftar pengguna ({adminUsers.length})
                  </h2>
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-3">Nama dan email</th>
                        <th className="py-2 pr-3">Peran</th>
                        <th className="py-2 pr-3">Bidang</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2">Tindakan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {adminUsers.map((u) => (
                        <tr key={u.id}>
                          <td className="py-2.5 pr-3">
                            <p className="font-bold text-slate-900">
                              {u.full_name}
                            </p>
                            <p className="font-mono text-slate-500">{u.email}</p>
                          </td>
                          <td className="py-2.5 pr-3">
                            <select
                              aria-label={`Change role for ${u.email}`}
                              value={u.role}
                              onChange={(e) => updateUser(u.id, { role: e.target.value })}
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-sm font-semibold"
                            >
                              <option value="admin">{ROLE_LABEL.admin}</option>
                              <option value="clinician">{ROLE_LABEL.clinician}</option>
                              <option value="reviewer">{ROLE_LABEL.reviewer}</option>
                              <option value="readonly">{ROLE_LABEL.readonly}</option>
                            </select>
                          </td>
                          <td className="py-2.5 pr-3 text-slate-600">
                            {u.specialty}
                          </td>
                          <td className="py-2.5 pr-3">
                            <span
                              className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                                u.is_active === 1
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-rose-100 text-rose-800"
                              }`}
                            >
                              {u.is_active === 1 ? "Aktif" : "Nonaktif"}
                            </span>
                          </td>
                          <td className="py-2.5">
                            {u.id !== user.user_id && (
                              <button
                                type="button"
                                onClick={() => updateUser(u.id, { is_active: u.is_active === 0 })}
                                className="text-sm font-semibold text-sky-700 hover:underline"
                              >
                                {u.is_active === 1 ? "Nonaktifkan" : "Aktifkan"}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Provision New User Form */}
                <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                  <h2 className="text-sm font-bold text-slate-900">
                    Tambah pengguna
                  </h2>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      try {
                        await apiFetch("/api/admin/users", {
                          method: "POST",
                          body: JSON.stringify({
                            email: newUserEmail,
                            full_name: newUserName,
                            role: newUserRole,
                            specialty: newUserSpecialty,
                            password: newUserPassword,
                            assign_all_synthetic_patients: true,
                          }),
                        });
                        setNewUserEmail("");
                        setNewUserName("");
                        setNewUserPassword("");
                        loadAdminUsers();
                        setBannerNotice({
                          type: "success",
                          title: "Pengguna dibuat",
                          message:
                            "Akun sudah bisa dipakai untuk masuk.",
                        });
                      } catch (err) {
                        setBannerNotice({
                          type: "error",
                          title: "Pengguna gagal dibuat",
                          message:
                            err instanceof Error ? err.message : "Error",
                        });
                      }
                    }}
                    className="space-y-3 text-sm"
                  >
                    <input
                      type="text"
                      required
                      value={newUserName}
                      onChange={(e) => setNewUserName(e.target.value)}
                      placeholder="Nama lengkap"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                    <input
                      type="email"
                      required
                      value={newUserEmail}
                      onChange={(e) => setNewUserEmail(e.target.value)}
                      placeholder="Email"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                    <select
                      aria-label="Select new user role"
                      value={newUserRole}
                      onChange={(e) => setNewUserRole(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                    >
                      <option value="clinician">{ROLE_LABEL.clinician}</option>
                      <option value="reviewer">{ROLE_LABEL.reviewer}</option>
                      <option value="readonly">{ROLE_LABEL.readonly}</option>
                      <option value="admin">{ROLE_LABEL.admin}</option>
                    </select>
                    <input
                      type="text"
                      required
                      value={newUserSpecialty}
                      onChange={(e) => setNewUserSpecialty(e.target.value)}
                      placeholder="Bidang"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newUserPassword}
                      onChange={(e) => setNewUserPassword(e.target.value)}
                      placeholder="Kata sandi awal (minimal 8 huruf)"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                    <button
                      type="submit"
                      className="w-full rounded-lg bg-sky-700 px-4 py-2 font-bold text-white hover:bg-sky-600"
                    >
                      Buat pengguna
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* =============================================================== */}
        {/* TAB 7: SECURITY AUDIT TRAIL & LIVE SERVICE HEALTH               */}
        {/* =============================================================== */}
        {activeTab === "audit-status" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  Aktivitas &amp; Sistem
                </h1>
                <p className="text-sm text-slate-600">
                  Status layanan, dan catatan siapa melakukan apa.
                </p>
              </div>
            </div>

            {/* Service Port Health Cards */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-bold text-slate-900">
                    Frontend UI (:3100)
                  </span>
                  <span className="rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                    ONLINE
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Next.js 14 + Tailwind CSS v3
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-bold text-slate-900">
                    Rust Backend (:8100)
                  </span>
                  <span className="rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                    {systemStatus?.rust_backend.status || "ONLINE"}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  {systemStatus?.rust_backend.database_mode || "Axum + SQLx"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-bold text-slate-900">
                    Python XAI (:8200)
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                      systemStatus?.python_ai_service.status === "ONLINE"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {systemStatus?.python_ai_service.status || "CHECKING"}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  PyTorch DenseNet-121 + Grad-CAM
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-bold text-slate-900">
                    FHIR R4 (:8300)
                  </span>
                  <span className="rounded bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-900">
                    LOCAL R4 ACTIVE
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  {systemStatus?.fhir_interoperability
                    .external_fhir_server_status || "Optional external server"}
                </p>
              </div>
            </div>

            {/* Immutable Security & Workflow Audit Log Table */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                Catatan aktivitas
              </h2>
              {!permissions?.can_view_audit_logs ? (
                <p className="text-sm text-slate-500">
                  Menampilkan aktivitas terbaru Anda ({recentAudits.length}). Catatan lengkap hanya untuk Administrator dan Dokter Peninjau.
                </p>
              ) : null}

              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3">Waktu</th>
                      <th className="py-2 pr-3">Pelaku</th>
                      <th className="py-2 pr-3">Kategori</th>
                      <th className="py-2 pr-3">Tindakan</th>
                      <th className="py-2 pr-3">Objek</th>
                      <th className="py-2 pr-3">Hasil</th>
                      <th className="py-2">Rincian</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(permissions?.can_view_audit_logs
                      ? fullAuditLogs
                      : recentAudits
                    ).map((log) => (
                      <tr key={log.id}>
                        <td className="py-2 pr-3 font-mono text-xs text-slate-500">
                          {log.created_at.slice(0, 19).replace("T", " ")}
                        </td>
                        <td className="py-2 pr-3">
                          <span className="font-medium text-slate-900">
                            {log.actor_email}
                          </span>{" "}
                          <span className="text-[11px] uppercase text-slate-500">
                            ({log.actor_role})
                          </span>
                        </td>
                        <td className="py-2 pr-3 font-mono text-xs text-slate-700">
                          {log.event_category}
                        </td>
                        <td className="py-2 pr-3 font-semibold text-slate-900">
                          {log.event_action}
                        </td>
                        <td className="py-2 pr-3 font-mono text-xs text-slate-600">
                          {log.resource_type}:{log.resource_id.slice(0, 14)}
                        </td>
                        <td className="py-2 pr-3">
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                              log.outcome === "SUCCESS"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {log.outcome}
                          </span>
                        </td>
                        <td className="py-2 text-slate-600">
                          {log.details_redacted}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
    </DetailProvider>
  );
}
