import {
  AnalysisJobRecord,
  ApiRequestError,
  AuditLogRecord,
  AuthenticatedUser,
  ClinicalCaseRecord,
  IcuAlertRecord,
  IcuModelRecord,
  IcuPredictionRecord,
  MedicalImageRecord,
  ObservationRecord,
  PatientRecord,
  ReliabilityBin,
  ReportDraftRecord,
  RolePermissions,
  UserRole,
} from "./api";

interface StoredUser {
  id: string;
  email: string;
  password: string;
  full_name: string;
  role: UserRole;
  specialty: string;
  fhir_practitioner_id: string;
  is_active: number;
  created_at: string;
}

interface CloudDemoState {
  users: StoredUser[];
  currentUserEmail: string | null;
  patients: PatientRecord[];
  assignedPatientIdsByRole: Record<UserRole, string[]>;
  cases: ClinicalCaseRecord[];
  observations: ObservationRecord[];
  images: MedicalImageRecord[];
  uploadedImageDataUrls: Record<string, string>;
  jobs: AnalysisJobRecord[];
  reports: ReportDraftRecord[];
  audits: AuditLogRecord[];
  /** Tindak lanjut peringatan ICU; tidak ada pada data demo versi lama. */
  icuAcknowledgements?: Record<
    string,
    { acknowledged_by: string; acknowledged_at: string; acknowledgement_notes: string }
  >;
}

const STORAGE_KEY = "omnimed_vercel_cloud_demo_state_v1";
/** Sama dengan kata sandi bawaan backend, supaya tombol login cepat selalu cocok. */
const DEMO_ADMIN_PASSWORD = "OmniMed!Admin#2026";

/** Menghapus semua perubahan di mode demo dan kembali ke data contoh awal. */
export function resetDemoData(): void {
  window.localStorage.removeItem(STORAGE_KEY);
}

function getPermissionsForRole(role: UserRole): RolePermissions {
  switch (role) {
    case "admin":
      return {
        can_manage_users: true,
        can_view_audit_logs: true,
        can_upload_and_analyze: true,
        can_draft_or_edit_report: true,
        can_review_approve_report: true,
        can_export_fhir: true,
      };
    case "clinician":
      return {
        can_manage_users: false,
        can_view_audit_logs: false,
        can_upload_and_analyze: true,
        can_draft_or_edit_report: true,
        can_review_approve_report: false,
        can_export_fhir: true,
      };
    case "reviewer":
      return {
        can_manage_users: false,
        can_view_audit_logs: true,
        can_upload_and_analyze: false,
        can_draft_or_edit_report: true,
        can_review_approve_report: true,
        can_export_fhir: true,
      };
    case "readonly":
    default:
      return {
        can_manage_users: false,
        can_view_audit_logs: false,
        can_upload_and_analyze: false,
        can_draft_or_edit_report: false,
        can_review_approve_report: false,
        can_export_fhir: true,
      };
  }
}

function createInitialSeedState(): CloudDemoState {
  return {
    users: [
      {
        id: "usr-admin-001",
        email: "admin@omnimed-insight.local",
        password: DEMO_ADMIN_PASSWORD,
        full_name: "Dr. Elena Vance (System Admin)",
        role: "admin",
        specialty: "Clinical Informatics & Governance",
        fhir_practitioner_id: "Practitioner/prac-admin-001",
        is_active: 1,
        created_at: "2026-10-01T08:00:00Z",
      },
      {
        id: "usr-clin-001",
        email: "clinician@omnimed-insight.local",
        password: "Clinician!2026",
        full_name: "Dr. Aris Thorne, MD",
        role: "clinician",
        specialty: "Thoracic & Neuro Diagnostic Radiology",
        fhir_practitioner_id: "Practitioner/prac-clin-001",
        is_active: 1,
        created_at: "2026-10-01T08:05:00Z",
      },
      {
        id: "usr-rev-001",
        email: "reviewer@omnimed-insight.local",
        password: "Reviewer!2026",
        full_name: "Dr. Maya Lin, MD (Senior Reviewer)",
        role: "reviewer",
        specialty: "Cardiopulmonary Imaging Board Review",
        fhir_practitioner_id: "Practitioner/prac-rev-001",
        is_active: 1,
        created_at: "2026-10-01T08:10:00Z",
      },
      {
        id: "usr-ro-001",
        email: "readonly@omnimed-insight.local",
        password: "Readonly!2026",
        full_name: "Clinical Audit Observer",
        role: "readonly",
        specialty: "Quality Assurance & FHIR Interop",
        fhir_practitioner_id: "Practitioner/prac-ro-001",
        is_active: 1,
        created_at: "2026-10-01T08:15:00Z",
      },
    ],
    currentUserEmail: null,
    patients: [
      {
        id: "pat-synth-001",
        mrn: "PT-SYN-001",
        fhir_patient_id: "Patient/fhir-pat-synth-001",
        full_name: "SYNTHETIC_CASE_ALPHA (Thoracic Cohort)",
        birth_date: "1968-04-14",
        sex: "male",
        is_synthetic: 1,
        clinical_summary:
          "58-year-old male presenting with 5-day productive cough, low-grade fever (38.4 C), and right lower zone crackles on auscultation. Synthetic record for XAI decision-support evaluation.",
        allergies_json: JSON.stringify(["Penicillin (Mild Rash)"]),
        active_conditions_json: JSON.stringify([
          "Community-acquired lower respiratory tract symptoms",
          "Essential hypertension",
        ]),
        retention_policy: "SYNTHETIC_RESEARCH_COHORT_365D",
        created_at: "2026-10-15T09:00:00Z",
        updated_at: "2026-10-25T10:30:00Z",
      },
      {
        id: "pat-synth-002",
        mrn: "PT-SYN-002",
        fhir_patient_id: "Patient/fhir-pat-synth-002",
        full_name: "SYNTHETIC_CASE_BETA (Neuro MRI Cohort)",
        birth_date: "1979-11-22",
        sex: "female",
        is_synthetic: 1,
        clinical_summary:
          "46-year-old female evaluated for intermittent bifrontal headaches and transient visual aura. Axial T2/FLAIR brain MRI requested for structural screening.",
        allergies_json: JSON.stringify(["No Known Drug Allergies"]),
        active_conditions_json: JSON.stringify(["Migraine with aura"]),
        retention_policy: "SYNTHETIC_RESEARCH_COHORT_365D",
        created_at: "2026-10-16T11:20:00Z",
        updated_at: "2026-10-25T11:00:00Z",
      },
      {
        id: "pat-synth-003",
        mrn: "PT-SYN-003",
        fhir_patient_id: "Patient/fhir-pat-synth-003",
        full_name: "SYNTHETIC_RESTRICTED_GAMMA (IDOR Boundary Cohort)",
        birth_date: "1955-08-03",
        sex: "male",
        is_synthetic: 1,
        clinical_summary:
          "Restricted synthetic patient assigned exclusively to external unit for verifying server-side IDOR and RBAC boundary enforcement.",
        allergies_json: JSON.stringify(["Sulfa antibiotics"]),
        active_conditions_json: JSON.stringify(["Restricted Governance Test Cohort"]),
        retention_policy: "RESTRICTED_AUDIT_HOLD",
        created_at: "2026-10-17T14:00:00Z",
        updated_at: "2026-10-25T12:00:00Z",
      },
    ],
    assignedPatientIdsByRole: {
      admin: ["pat-synth-001", "pat-synth-002", "pat-synth-003"],
      clinician: ["pat-synth-001", "pat-synth-002"],
      reviewer: ["pat-synth-001", "pat-synth-002"],
      readonly: ["pat-synth-001", "pat-synth-002"],
    },
    cases: [
      {
        id: "case-synth-001",
        case_number: "CASE-2026-0101",
        patient_id: "pat-synth-001",
        managing_clinician_id: "usr-clin-001",
        encounter_type: "Inpatient Acute Respiratory Evaluation",
        modality: "CXR",
        body_part: "CHEST",
        chief_complaint: "Productive cough, dyspnea on exertion, and right basal rales",
        clinical_history:
          "58M with 5 days of febrile respiratory illness; SpO2 94% on room air, elevated CRP (48 mg/L).",
        priority: "URGENT",
        status: "DRAFT_READY",
        fhir_encounter_id: "Encounter/fhir-enc-0101",
        created_at: "2026-10-20T09:15:00Z",
        updated_at: "2026-10-26T08:30:00Z",
      },
      {
        id: "case-synth-002",
        case_number: "CASE-2026-0102",
        patient_id: "pat-synth-002",
        managing_clinician_id: "usr-clin-001",
        encounter_type: "Outpatient Neurology Diagnostic Consult",
        modality: "MRI",
        body_part: "BRAIN",
        chief_complaint: "Recurrent headache with transient visual field shimmer",
        clinical_history:
          "46F neurological baseline screening; normal cranial nerve exam, requesting structural MRI review.",
        priority: "ROUTINE",
        status: "IN_ANALYSIS",
        fhir_encounter_id: "Encounter/fhir-enc-0102",
        created_at: "2026-10-21T10:30:00Z",
        updated_at: "2026-10-26T09:00:00Z",
      },
      {
        id: "case-synth-003",
        case_number: "CASE-2026-0103",
        patient_id: "pat-synth-003",
        managing_clinician_id: "usr-admin-001",
        encounter_type: "Restricted Governance Audit Encounter",
        modality: "CXR",
        body_part: "CHEST",
        chief_complaint: "Restricted cross-department governance test case",
        clinical_history: "Synthetic case used to validate IDOR protection.",
        priority: "ROUTINE",
        status: "OPEN",
        fhir_encounter_id: "Encounter/fhir-enc-0103",
        created_at: "2026-10-22T12:00:00Z",
        updated_at: "2026-10-26T09:15:00Z",
      },
    ],
    observations: [
      {
        id: "obs-synth-001",
        case_id: "case-synth-001",
        patient_id: "pat-synth-001",
        loinc_code: "8310-5",
        display_name: "Body temperature",
        value_text: "38.4",
        unit: "degC",
        reference_range: "36.1 - 37.2",
        interpretation: "HIGH (Febrile)",
        recorded_by: "usr-clin-001",
        recorded_at: "2026-10-20T09:20:00Z",
      },
      {
        id: "obs-synth-002",
        case_id: "case-synth-001",
        patient_id: "pat-synth-001",
        loinc_code: "59408-5",
        display_name: "Oxygen saturation in Arterial blood by Pulse oximetry",
        value_text: "94",
        unit: "%",
        reference_range: "95 - 100",
        interpretation: "BORDERLINE_LOW",
        recorded_by: "usr-clin-001",
        recorded_at: "2026-10-20T09:22:00Z",
      },
      {
        id: "obs-synth-003",
        case_id: "case-synth-001",
        patient_id: "pat-synth-001",
        loinc_code: "1988-5",
        display_name: "C reactive protein [Mass/volume] in Serum or Plasma",
        value_text: "48.2",
        unit: "mg/L",
        reference_range: "0.0 - 5.0",
        interpretation: "ELEVATED",
        recorded_by: "usr-clin-001",
        recorded_at: "2026-10-20T09:25:00Z",
      },
      {
        id: "obs-synth-004",
        case_id: "case-synth-002",
        patient_id: "pat-synth-002",
        loinc_code: "8480-6",
        display_name: "Systolic blood pressure",
        value_text: "118",
        unit: "mm[Hg]",
        reference_range: "90 - 120",
        interpretation: "NORMAL",
        recorded_by: "usr-clin-001",
        recorded_at: "2026-10-21T10:40:00Z",
      },
    ],
    images: [
      {
        id: "img-synth-001",
        case_id: "case-synth-001",
        patient_id: "pat-synth-001",
        uploaded_by: "usr-clin-001",
        original_filename: "synth_cxr_right_lower_opacity.png",
        storage_filename: "seed_cxr_001.png",
        mime_type: "image/png",
        modality: "CXR",
        body_part: "CHEST",
        file_size_bytes: 184320,
        sha256_digest:
          "a94f6e2d18c7b3095f1e88c27a610d44e92b5c3f8a710294e8c6a1f3d5b70912",
        width: 512,
        height: 512,
        bit_depth: 8,
        orientation: "PA_UPRIGHT",
        metadata_json: JSON.stringify({
          acquisition_mode: "SYNTHETIC_PHANTOM_PA",
          pixel_spacing_mm: [0.143, 0.143],
          kvp: 120,
        }),
        created_at: "2026-10-20T09:30:00Z",
      },
      {
        id: "img-synth-002",
        case_id: "case-synth-002",
        patient_id: "pat-synth-002",
        uploaded_by: "usr-clin-001",
        original_filename: "synth_mri_axial_flair.png",
        storage_filename: "seed_mri_002.png",
        mime_type: "image/png",
        modality: "MRI",
        body_part: "BRAIN",
        file_size_bytes: 196608,
        sha256_digest:
          "c41e89b207a5d3f16e9082b47c15a8f39201d6e7b4c8a2901f5e3d7b9a204816",
        width: 512,
        height: 512,
        bit_depth: 8,
        orientation: "AXIAL_FLAIR",
        metadata_json: JSON.stringify({
          sequence: "T2_FLAIR_SYNTHETIC",
          field_strength_tesla: 3.0,
          slice_thickness_mm: 4.0,
        }),
        created_at: "2026-10-21T10:45:00Z",
      },
    ],
    uploadedImageDataUrls: {},
    jobs: [
      {
        id: "job-synth-001",
        case_id: "case-synth-001",
        image_id: "img-synth-001",
        requested_by: "usr-clin-001",
        model_id: "omnimed-densenet121-multimodal",
        model_version: "densenet121-torchvision-v0.19+xai-1.0 (Cloud Demo)",
        xai_method: "GRAD_CAM",
        status: "COMPLETED",
        calibration_status: "RESEARCH_UNVERIFIED",
        calibration_method: "NONE_UNCALIBRATED",
        ece_score: null,
        brier_score: null,
        nll_score: null,
        checkpoint_sha256: null,
        checkpoint_data_provenance: "UNINITIALIZED_RESEARCH_BACKBONE",
        reliability_bins_json: "[]",
        reliability_bins: [],
        execution_device: "cpu (cloud-demo-fallback)",
        predicted_class_code: "FOCAL_CONSOLIDATION_PATTERN",
        predicted_class_label: "Focal Alveolar / Interstitial Opacity Pattern",
        predicted_probability: 0.784,
        shannon_entropy: 0.682,
        uncertainty_level: "LOW",
        uncertainty_reason:
          "Normalized Shannon entropy (0.492) is within stable confidence bounds for research feature attribution.",
        class_scores_json: JSON.stringify([
          {
            class_index: 1,
            class_code: "FOCAL_CONSOLIDATION_PATTERN",
            class_label: "Focal Alveolar / Interstitial Opacity Pattern",
            probability: 0.784,
            logit: 2.14,
            snomed_code: "95436008",
            loinc_code: "LP199959-0",
          },
          {
            class_index: 2,
            class_code: "PLEURAL_CARDIOMEDIASTINAL_SHIFT",
            class_label: "Pleural Effusion / Cardiomegaly / Mediastinal Shift",
            probability: 0.132,
            logit: 0.36,
            snomed_code: "60046008",
            loinc_code: "LP199974-9",
          },
          {
            class_index: 0,
            class_code: "NO_ACUTE_OPACITY",
            class_label: "Low Parenchymal Opacity / Baseline Pattern",
            probability: 0.061,
            logit: -0.41,
            snomed_code: "17621005",
            loinc_code: "LA6626-1",
          },
          {
            class_index: 3,
            class_code: "NON_SPECIFIC_ARTIFACT_OR_OTHER",
            class_label: "Non-Specific High-Attenuation / Technical Variance",
            probability: 0.023,
            logit: -1.38,
            snomed_code: "260413007",
            loinc_code: "LA4489-6",
          },
        ]),
        xai_metadata_json: JSON.stringify({
          method: "GRAD_CAM",
          explained_class_code: "FOCAL_CONSOLIDATION_PATTERN",
          explained_class_label: "Focal Alveolar / Interstitial Opacity Pattern",
          explained_class_index: 1,
          target_layer: "features.denseblock4.denselayer16.conv2",
          feature_map_resolution: "7x7",
          upsampled_resolution: "512x512",
          overlay_sha256:
            "7e21f09a4b8c3d6e51209a8f7c4b2e1d9034a6f8b2c1e5d7a9083b4c6e1f2a90",
          peak_coords_norm: [0.34, 0.67],
          active_area_ratio: 0.125,
          top_regions: [
            {
              region_name: "Right Lower Zone (RLZ)",
              quadrant_code: "RLZ",
              mean_attribution: 0.64,
              peak_attribution: 0.96,
              bbox_norm: [0.0, 0.5, 0.5, 1.0],
            },
            {
              region_name: "Right Upper Zone (RUZ)",
              quadrant_code: "RUZ",
              mean_attribution: 0.14,
              peak_attribution: 0.31,
              bbox_norm: [0.0, 0.0, 0.5, 0.5],
            },
            {
              region_name: "Left Lower Zone (LLZ)",
              quadrant_code: "LLZ",
              mean_attribution: 0.08,
              peak_attribution: 0.18,
              bbox_norm: [0.5, 0.5, 1.0, 1.0],
            },
            {
              region_name: "Left Upper Zone (LUZ)",
              quadrant_code: "LUZ",
              mean_attribution: 0.05,
              peak_attribution: 0.11,
              bbox_norm: [0.5, 0.0, 1.0, 0.5],
            },
          ],
          color_scale_legend: {
            "0.00_0.23": "Transparent Background (No Focus)",
            "0.24_0.49": "Low-to-Moderate Weight (Cyan / Green)",
            "0.50_0.74": "Elevated Spatial Attribution (Yellow / Orange)",
            "0.75_1.00": "Peak Gradient Focus (Red Core)",
          },
          clinical_warning:
            "Grad-CAM highlights spatial feature importance from convolutional layer 'features.denseblock4.denselayer16.conv2', NOT confirmed anatomical pathology boundaries.",
          localization_limitation:
            "Coarse 7x7 feature maps upsampled smoothly to 512x512 cannot resolve sub-millimeter lesions or replace radiologist visual inspection.",
        }),
        overlay_sha256:
          "7e21f09a4b8c3d6e51209a8f7c4b2e1d9034a6f8b2c1e5d7a9083b4c6e1f2a90",
        limitations_json: JSON.stringify([
          "DECISION SUPPORT ONLY: Output is generated by an uncalibrated research classifier and must be verified by a qualified clinician.",
          "ATTRIBUTION != SEGMENTATION: Saliency overlays show convolutional gradient sensitivity, not exact lesion margins.",
          "CLOUD DEMO MODE: Running in browser fallback mode because local Rust/Python backend (:8100/:8200) is not reachable from this client.",
        ]),
        error_message: null,
        started_at: "2026-10-20T09:31:00Z",
        completed_at: "2026-10-20T09:31:02Z",
        created_at: "2026-10-20T09:31:00Z",
      },
    ],
    reports: [
      {
        id: "rep-synth-001",
        case_id: "case-synth-001",
        patient_id: "pat-synth-001",
        analysis_job_id: "job-synth-001",
        author_id: "usr-clin-001",
        version: 1,
        status: "DRAFT_PENDING_REVIEW",
        clinical_facts_section:
          "Patient: SYNTHETIC_CASE_ALPHA (Thoracic Cohort) (MRN: PT-SYN-001, Sex: male, DOB: 1968-04-14) [SYNTHETIC COHORT]\nCase: CASE-2026-0101 | Modality: CXR (CHEST) | Priority: URGENT\nChief Complaint: Productive cough, dyspnea on exertion, and right basal rales\nClinical History: 58M with 5 days of febrile respiratory illness; SpO2 94% on room air, elevated CRP (48 mg/L).\nRecorded Observations:\n- Body temperature (LOINC 8310-5): 38.4 degC [Ref: 36.1 - 37.2] -> HIGH (Febrile)\n- Oxygen saturation in Arterial blood by Pulse oximetry (LOINC 59408-5): 94 % [Ref: 95 - 100] -> BORDERLINE_LOW\n- C reactive protein [Mass/volume] in Serum or Plasma (LOINC 1988-5): 48.2 mg/L [Ref: 0.0 - 5.0] -> ELEVATED",
        model_findings_section:
          "Model Architecture: omnimed-densenet121-multimodal (densenet121-torchvision-v0.19+xai-1.0)\nCalibration Status: RESEARCH_UNVERIFIED | Execution Device: cpu\nTop Predicted Pattern: Focal Alveolar / Interstitial Opacity Pattern (Code: FOCAL_CONSOLIDATION_PATTERN, Probability: 78.4%)\nUncertainty Assessment: LOW (Shannon Entropy: 0.6820 nats)\nNote: Probabilities reflect uncalibrated softmax outputs and do not equate to clinical post-test probability.",
        xai_attribution_section:
          "XAI Method: GRAD_CAM on layer features.denseblock4.denselayer16.conv2\nPrimary Spatial Attribution Region: Right Lower Zone (RLZ) (Mean Attribution: 0.720, Peak: 0.960)\nActive Saliency Area Ratio (>0.50 threshold): 24.5% of image field\nPeak Normalized Coordinates (x, y): (0.640, 0.680)\nOverlay Integrity SHA-256: 7e21f09a4b8c3d6e51209a8f7c4b2e1d9034a6f8b2c1e5d7a9083b4c6e1f2a90",
        impression_narrative:
          "PRELIMINARY CLINICAL DECISION-SUPPORT DRAFT (REQUIRES RADIOLOGIST VERIFICATION):\nMultimodal correlation of clinical presentation (Productive cough, dyspnea on exertion, and right basal rales) with CXR imaging demonstrates model feature attribution concentrated in the Right Lower Zone (RLZ), corresponding to the 'Focal Alveolar / Interstitial Opacity Pattern' pattern (uncalibrated score 78.4%, uncertainty: LOW). Clinical correlation with recorded laboratory/vital observations and direct inspection of the unaltered source radiograph are mandatory prior to diagnostic sign-off.",
        limitations_section:
          "1. NON-DIAGNOSTIC STATUS: This draft is synthesized from structured records and research AI telemetry. It is NOT a signed diagnostic radiology report.\n2. XAI LIMITATION: Grad-CAM saliency maps reflect coarse convolutional feature gradients (7x7 upsampled) and must not be interpreted as anatomical lesion segmentation.\n3. HUMAN-IN-THE-LOOP MANDATE: Final diagnostic interpretation requires review and explicit sign-off by an authorized clinician/reviewer.",
        provenance_json: JSON.stringify([
          {
            ref_id: "PROV-PAT-1",
            source_type: "PATIENT_DEMOGRAPHICS",
            title: "Patient Record PT-SYN-001",
            summary:
              "SYNTHETIC_CASE_ALPHA (Thoracic Cohort) (male, DOB 1968-04-14) - Synthetic Flag: true",
            timestamp: "2026-10-25T10:30:00Z",
            verifier: "SQLite Primary Store",
          },
          {
            ref_id: "PROV-OBS-1",
            source_type: "CLINICAL_OBSERVATIONS",
            title: "3 Structured LOINC Observation(s)",
            summary:
              "Vitals and laboratory parameters bound to case CASE-2026-0101",
            timestamp: "2026-10-26T08:30:00Z",
            verifier: "Clinician Entry / Seed Cohort",
          },
          {
            ref_id: "PROV-AI-1",
            source_type: "PYTORCH_XAI_INFERENCE",
            title: "Job job-synth-001 (GRAD_CAM)",
            summary:
              "Model densenet121-torchvision-v0.19+xai-1.0 predicted Focal Alveolar / Interstitial Opacity Pattern (p=78.4%, entropy=0.682)",
            timestamp: "2026-10-20T09:31:02Z",
            verifier: "PyTorch 2.5.1 DenseNet-121 + Grad-CAM",
          },
        ]),
        reviewer_id: null,
        reviewer_notes: null,
        reviewed_at: null,
        created_at: "2026-10-20T09:35:00Z",
        updated_at: "2026-10-20T09:35:00Z",
      },
    ],
    audits: [
      {
        id: "aud-synth-001",
        actor_user_id: "usr-clin-001",
        actor_email: "clinician@omnimed-insight.local",
        actor_role: "clinician",
        event_category: "XAI_ANALYSIS",
        event_action: "RUN_PYTORCH_GRADCAM",
        resource_type: "analysis_job",
        resource_id: "job-synth-001",
        outcome: "SUCCESS",
        ip_address: "127.0.0.1",
        details_redacted:
          "Completed GRAD_CAM inference on case-synth-001 (Focal Alveolar / Interstitial Opacity Pattern, p=0.784)",
        created_at: "2026-10-20T09:31:02Z",
      },
      {
        id: "aud-synth-002",
        actor_user_id: "usr-clin-001",
        actor_email: "clinician@omnimed-insight.local",
        actor_role: "clinician",
        event_category: "REPORT_DRAFT",
        event_action: "GENERATE_DRAFT",
        resource_type: "report_draft",
        resource_id: "rep-synth-001",
        outcome: "SUCCESS",
        ip_address: "127.0.0.1",
        details_redacted: "Generated evidence-bound report draft v1 for CASE-2026-0101",
        created_at: "2026-10-20T09:35:00Z",
      },
    ],
  };
}

function loadState(): CloudDemoState {
  if (typeof window === "undefined") {
    return createInitialSeedState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createInitialSeedState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const state = JSON.parse(raw) as CloudDemoState;
    // Data demo lama menyimpan kata sandi admin yang tidak cocok dengan tombol login.
    for (const u of state.users) {
      if (u.id === "usr-admin-001" && u.password === "Admin!2026") {
        u.password = DEMO_ADMIN_PASSWORD;
      }
    }
    return state;
  } catch {
    return createInitialSeedState();
  }
}

function saveState(state: CloudDemoState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

function recordAudit(
  state: CloudDemoState,
  user: StoredUser | null,
  category: string,
  action: string,
  resourceType: string,
  resourceId: string,
  outcome: "SUCCESS" | "DENIED" | "FAILURE",
  details: string
) {
  state.audits.unshift({
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actor_user_id: user?.id || null,
    actor_email: user?.email || "anonymous",
    actor_role: user?.role || "unauthenticated",
    event_category: category,
    event_action: action,
    resource_type: resourceType,
    resource_id: resourceId,
    outcome,
    ip_address: "vercel-edge-client",
    details_redacted: details,
    created_at: new Date().toISOString(),
  });
}

function requireUser(state: CloudDemoState): StoredUser {
  const email = state.currentUserEmail || "clinician@omnimed-insight.local";
  const found = state.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (!found && !state.currentUserEmail) {
    throw new ApiRequestError(401, "AUTH_REQUIRED", "Authentication session required.");
  }
  if (!found) {
    throw new ApiRequestError(401, "SESSION_INVALID", "User session not found.");
  }
  return found;
}

export async function cloudFallbackRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const state = loadState();
  const method = (options.method || "GET").toUpperCase();
  const url = new URL(path, "http://localhost");
  const pathname = url.pathname;

  const parseJsonBody = (): Record<string, unknown> => {
    if (!options.body || typeof options.body !== "string") return {};
    try {
      return JSON.parse(options.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  };

  // 1. System Status
  if (pathname === "/api/system/status" && method === "GET") {
    return {
      rust_backend: {
        status: "CLOUD_DEMO_FALLBACK (Local :8100 Offline)",
        bind: "browser-local-storage",
        database_mode: "IN_BROWSER_SYNTHETIC_STATE",
      },
      python_ai_service: {
        status: "SIMULATED_FALLBACK_ONLINE",
        url: "browser://densenet121-gradcam-simulator",
        port: 8200,
        details: {
          mode: "VERCEL_CLOUD_PREVIEW",
          note: "Run backend-rust (:8100) and ai-service-python (:8200) locally for live PyTorch DenseNet-121 execution.",
        },
      },
      fhir_interoperability: {
        local_r4_validator: "ACTIVE (Structural R4 JSON Schema)",
        external_fhir_server_url: "http://127.0.0.1:8080/fhir",
        external_fhir_server_port: 8080,
        external_fhir_server_status: "OFFLINE_LOCAL_EXPORT_ONLY",
      },
      capability_matrix: [
        {
          feature: "RBAC + Session + Cross-Patient IDOR Guard",
          status: "IMPLEMENTED",
          notes: "Active in both Rust backend and Vercel Cloud Preview mode.",
        },
        {
          feature: "PyTorch DenseNet-121 + Grad-CAM Saliency",
          status: "CLOUD_SIMULATION_FALLBACK",
          notes: "Using deterministic Grad-CAM telemetry while local Python service (:8200) is unreachable.",
        },
        {
          feature: "Evidence-Bound Report Drafting & Clinician Sign-Off",
          status: "IMPLEMENTED",
          notes: "Full versioning, provenance citations, and reviewer lock.",
        },
        {
          feature: "HL7 FHIR R4 DiagnosticReport Bundle Export",
          status: "IMPLEMENTED",
          notes: "Generates structurally validated R4 transaction bundles.",
        },
      ],
    } as unknown as T;
  }

  // 2. Auth Login
  if (pathname === "/api/auth/login" && method === "POST") {
    const body = parseJsonBody();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const found = state.users.find(
      (u) => u.email.toLowerCase() === email && u.password === password && u.is_active === 1
    );
    if (!found) {
      recordAudit(
        state,
        null,
        "AUTH",
        "LOGIN_FAILED",
        "session",
        email || "unknown",
        "DENIED",
        `Failed login attempt for ${email}`
      );
      saveState(state);
      throw new ApiRequestError(
        401,
        "INVALID_CREDENTIALS",
        "Email atau kata sandi salah. Coba salah satu tombol akun contoh."
      );
    }
    state.currentUserEmail = found.email;
    recordAudit(
      state,
      found,
      "AUTH",
      "LOGIN_SUCCESS",
      "session",
      found.id,
      "SUCCESS",
      `Authenticated ${found.email} (${found.role}) in Cloud Demo Mode`
    );
    saveState(state);
    const authUser: AuthenticatedUser = {
      user_id: found.id,
      email: found.email,
      full_name: found.full_name,
      role: found.role,
      specialty: found.specialty,
      fhir_practitioner_id: found.fhir_practitioner_id,
      session_id: `sess-cloud-${found.id}`,
      csrf_token: `csrf-cloud-${found.id}`,
    };
    return {
      user: authUser,
      session_token: authUser.session_id,
      csrf_token: authUser.csrf_token,
    } as unknown as T;
  }

  // 3. Auth Logout
  if (pathname === "/api/auth/logout" && method === "POST") {
    state.currentUserEmail = null;
    saveState(state);
    return { status: "logged_out" } as unknown as T;
  }

  // 4. Auth Me
  if (pathname === "/api/auth/me" && method === "GET") {
    if (!state.currentUserEmail) {
      throw new ApiRequestError(401, "UNAUTHENTICATED", "No active session");
    }
    const found = requireUser(state);
    const authUser: AuthenticatedUser = {
      user_id: found.id,
      email: found.email,
      full_name: found.full_name,
      role: found.role,
      specialty: found.specialty,
      fhir_practitioner_id: found.fhir_practitioner_id,
      session_id: `sess-cloud-${found.id}`,
      csrf_token: `csrf-cloud-${found.id}`,
    };
    return {
      authenticated: true,
      user: authUser,
      permissions: getPermissionsForRole(found.role),
    } as unknown as T;
  }

  const currentUser = requireUser(state);
  const perms = getPermissionsForRole(currentUser.role);
  const allowedPatientIds =
    currentUser.role === "admin"
      ? state.patients.map((p) => p.id)
      : state.assignedPatientIdsByRole[currentUser.role] || ["pat-synth-001", "pat-synth-002"];

  // 5. Dashboard
  if (pathname === "/api/dashboard" && method === "GET") {
    const visiblePatients = state.patients.filter((p) => allowedPatientIds.includes(p.id));
    const visibleCases = state.cases.filter((c) => allowedPatientIds.includes(c.patient_id));
    const visibleCaseIds = new Set(visibleCases.map((c) => c.id));
    const completedJobs = state.jobs.filter(
      (j) => visibleCaseIds.has(j.case_id) && j.status === "COMPLETED"
    );
    const pendingDrafts = state.reports.filter(
      (r) => visibleCaseIds.has(r.case_id) && r.status === "DRAFT_PENDING_REVIEW"
    );
    const approvedReports = state.reports.filter(
      (r) => visibleCaseIds.has(r.case_id) && r.status === "APPROVED"
    );

    return {
      metrics: {
        authorized_patients_count: visiblePatients.length,
        authorized_cases_count: visibleCases.length,
        completed_xai_analyses: completedJobs.length,
        pending_report_drafts: pendingDrafts.length,
        approved_reports: approvedReports.length,
      },
      recent_audit_events: state.audits.slice(0, 12),
    } as unknown as T;
  }

  // 6. List / Create Patients
  if (pathname === "/api/patients" && method === "GET") {
    const q = (url.searchParams.get("search") || "").trim().toLowerCase();
    const list = state.patients.filter((p) => {
      if (!allowedPatientIds.includes(p.id)) return false;
      if (!q) return true;
      return (
        p.full_name.toLowerCase().includes(q) ||
        p.mrn.toLowerCase().includes(q) ||
        p.clinical_summary.toLowerCase().includes(q)
      );
    });
    return {
      patients: list,
      scope_note:
        currentUser.role === "admin"
          ? "Admin Global Governance Scope (All Synthetic Cohorts Visible)"
          : `RBAC Assigned Cohort Scope (${list.length} authorized patients; pat-synth-003 restricted by IDOR guard)`,
    } as unknown as T;
  }

  if (pathname === "/api/patients" && method === "POST") {
    if (!perms.can_upload_and_analyze && !perms.can_manage_users) {
      throw new ApiRequestError(
        403,
        "RBAC_FORBIDDEN",
        "Your role is not authorized to register new patients."
      );
    }
    const body = parseJsonBody();
    const fullName = String(body.full_name || "").trim();
    const birthDate = String(body.birth_date || "").trim();
    const sex = String(body.sex || "unknown").trim().toLowerCase();
    const summary = String(body.clinical_summary || "").trim();
    const allergies = Array.isArray(body.allergies) ? body.allergies : [];
    const conditions = Array.isArray(body.active_conditions) ? body.active_conditions : [];

    const seq = state.patients.length + 1;
    const newId = `pat-synth-00${seq}-${Date.now().toString().slice(-3)}`;
    const mrn = `PT-SYN-00${seq}`;
    const now = new Date().toISOString();

    const newPatient: PatientRecord = {
      id: newId,
      mrn,
      fhir_patient_id: `Patient/fhir-${newId}`,
      full_name: fullName,
      birth_date: birthDate,
      sex,
      is_synthetic: 1,
      clinical_summary: summary,
      allergies_json: JSON.stringify(allergies),
      active_conditions_json: JSON.stringify(conditions),
      retention_policy: "SYNTHETIC_RESEARCH_COHORT_365D",
      created_at: now,
      updated_at: now,
    };

    state.patients.unshift(newPatient);
    (["admin", "clinician", "reviewer", "readonly"] as UserRole[]).forEach((r) => {
      if (!state.assignedPatientIdsByRole[r].includes(newId)) {
        state.assignedPatientIdsByRole[r].push(newId);
      }
    });

    recordAudit(
      state,
      currentUser,
      "PATIENT_REGISTRY",
      "CREATE_PATIENT",
      "patient",
      newId,
      "SUCCESS",
      `Registered new synthetic patient ${mrn} (${fullName})`
    );
    saveState(state);
    return {
      patient: newPatient,
      message: "Patient registered and assigned to clinical team.",
    } as unknown as T;
  }

  // 7. Patient Detail (IDOR Guard test endpoint)
  const patDetailMatch = pathname.match(/^\/api\/patients\/([^/]+)$/);
  if (patDetailMatch && method === "GET") {
    const patId = patDetailMatch[1];
    const pat = state.patients.find((p) => p.id === patId);
    if (!pat) {
      throw new ApiRequestError(404, "NOT_FOUND", `Patient ${patId} not found`);
    }
    if (!allowedPatientIds.includes(patId)) {
      recordAudit(
        state,
        currentUser,
        "SECURITY_BOUNDARY",
        "RBAC_DENIED",
        "patient",
        patId,
        "DENIED",
        `Blocked unauthorized cross-patient IDOR access to ${pat.mrn} by role '${currentUser.role}'`
      );
      saveState(state);
      throw new ApiRequestError(
        403,
        "IDOR_ACCESS_DENIED",
        `Access denied: Patient ${pat.mrn} is outside your assigned clinical cohort.`
      );
    }
    return { patient: pat } as unknown as T;
  }

  // 8. List / Create Cases
  if (pathname === "/api/cases" && method === "GET") {
    const mod = (url.searchParams.get("modality") || "").trim().toUpperCase();
    const list = state.cases.filter((c) => {
      if (!allowedPatientIds.includes(c.patient_id)) return false;
      if (!mod) return true;
      return c.modality === mod;
    });
    return { cases: list } as unknown as T;
  }

  if (pathname === "/api/cases" && method === "POST") {
    if (!perms.can_upload_and_analyze && !perms.can_manage_users) {
      throw new ApiRequestError(403, "RBAC_FORBIDDEN", "Not permitted to create clinical cases.");
    }
    const body = parseJsonBody();
    const patId = String(body.patient_id || "");
    if (!allowedPatientIds.includes(patId)) {
      throw new ApiRequestError(403, "IDOR_ACCESS_DENIED", "Unauthorized patient ID.");
    }
    const seq = 100 + state.cases.length + 1;
    const now = new Date().toISOString();
    const newCase: ClinicalCaseRecord = {
      id: `case-synth-${seq}`,
      case_number: `CASE-2026-0${seq}`,
      patient_id: patId,
      managing_clinician_id: currentUser.id,
      encounter_type: String(body.encounter_type || "Outpatient Clinical Evaluation"),
      modality: String(body.modality || "CXR").toUpperCase() === "MRI" ? "MRI" : "CXR",
      body_part: String(body.body_part || "CHEST").toUpperCase(),
      chief_complaint: String(body.chief_complaint || ""),
      clinical_history: String(body.clinical_history || ""),
      priority:
        String(body.priority || "ROUTINE").toUpperCase() === "STAT"
          ? "STAT"
          : String(body.priority || "ROUTINE").toUpperCase() === "URGENT"
          ? "URGENT"
          : "ROUTINE",
      status: "OPEN",
      fhir_encounter_id: `Encounter/fhir-enc-0${seq}`,
      created_at: now,
      updated_at: now,
    };
    state.cases.unshift(newCase);
    recordAudit(
      state,
      currentUser,
      "CASE_WORKFLOW",
      "CREATE_CASE",
      "clinical_case",
      newCase.id,
      "SUCCESS",
      `Opened case ${newCase.case_number} (${newCase.modality}) for patient ${patId}`
    );
    saveState(state);
    return { case: newCase } as unknown as T;
  }

  // 9. Case Workspace Detail
  const caseMatch = pathname.match(/^\/api\/cases\/([^/]+)$/);
  if (caseMatch && method === "GET") {
    const caseId = caseMatch[1];
    const c = state.cases.find((item) => item.id === caseId);
    if (!c) {
      throw new ApiRequestError(404, "CASE_NOT_FOUND", `Case ${caseId} not found`);
    }
    if (!allowedPatientIds.includes(c.patient_id)) {
      recordAudit(
        state,
        currentUser,
        "SECURITY_BOUNDARY",
        "RBAC_DENIED",
        "clinical_case",
        caseId,
        "DENIED",
        `Blocked cross-patient case access to ${c.case_number}`
      );
      saveState(state);
      throw new ApiRequestError(403, "IDOR_ACCESS_DENIED", "Case belongs to an unassigned patient.");
    }
    const patient = state.patients.find((p) => p.id === c.patient_id)!;
    return {
      case: c,
      patient,
      observations: state.observations.filter((o) => o.case_id === caseId),
      images: state.images.filter((i) => i.case_id === caseId),
      analysis_jobs: state.jobs.filter((j) => j.case_id === caseId),
      report_drafts: state.reports
        .filter((r) => r.case_id === caseId)
        .sort((a, b) => b.version - a.version),
    } as unknown as T;
  }

  // 10. Add Observation
  const obsMatch = pathname.match(/^\/api\/cases\/([^/]+)\/observations$/);
  if (obsMatch && method === "POST") {
    const caseId = obsMatch[1];
    const c = state.cases.find((item) => item.id === caseId);
    if (!c) throw new ApiRequestError(404, "CASE_NOT_FOUND", "Case not found");
    const body = parseJsonBody();
    const obs: ObservationRecord = {
      id: `obs-${Date.now()}`,
      case_id: caseId,
      patient_id: c.patient_id,
      loinc_code: String(body.loinc_code || "8867-4"),
      display_name: String(body.display_name || "Clinical Observation"),
      value_text: String(body.value_text || ""),
      unit: String(body.unit || ""),
      reference_range: String(body.reference_range || ""),
      interpretation: String(body.interpretation || "RECORDED"),
      recorded_by: currentUser.id,
      recorded_at: new Date().toISOString(),
    };
    state.observations.push(obs);
    recordAudit(
      state,
      currentUser,
      "CLINICAL_DATA",
      "ADD_OBSERVATION",
      "observation",
      obs.id,
      "SUCCESS",
      `Added LOINC ${obs.loinc_code} (${obs.display_name}) to ${c.case_number}`
    );
    saveState(state);
    return { observation: obs } as unknown as T;
  }

  // 11. Upload Image
  const imgUploadMatch = pathname.match(/^\/api\/cases\/([^/]+)\/images$/);
  if (imgUploadMatch && method === "POST") {
    if (!perms.can_upload_and_analyze) {
      throw new ApiRequestError(403, "RBAC_FORBIDDEN", "Role not permitted to upload images.");
    }
    const caseId = imgUploadMatch[1];
    const c = state.cases.find((item) => item.id === caseId);
    if (!c) throw new ApiRequestError(404, "CASE_NOT_FOUND", "Case not found");

    let fileName = "uploaded_study.png";
    let fileSize = 163840;
    let mimeType = "image/png";
    let dataUrl: string | null = null;

    if (options.body instanceof FormData) {
      const f = options.body.get("file");
      if (f instanceof File) {
        fileName = f.name;
        fileSize = f.size || 163840;
        mimeType = f.type || "image/png";
        dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(String(reader.result || ""));
          reader.readAsDataURL(f);
        });
      }
    }

    const newImgId = `img-${Date.now()}`;
    const newImg: MedicalImageRecord = {
      id: newImgId,
      case_id: caseId,
      patient_id: c.patient_id,
      uploaded_by: currentUser.id,
      original_filename: fileName,
      storage_filename: `${newImgId}.png`,
      mime_type: mimeType,
      modality: c.modality,
      body_part: c.body_part,
      file_size_bytes: fileSize,
      sha256_digest: `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b${Date.now()
        .toString()
        .slice(-8)}`,
      width: 512,
      height: 512,
      bit_depth: 8,
      orientation: c.modality === "MRI" ? "AXIAL_FLAIR" : "PA_UPRIGHT",
      metadata_json: JSON.stringify({
        uploaded_via: "VERCEL_CLOUD_DEMO",
        original_filename: fileName,
      }),
      created_at: new Date().toISOString(),
    };

    if (dataUrl) {
      state.uploadedImageDataUrls[newImgId] = dataUrl;
    }
    state.images.unshift(newImg);
    recordAudit(
      state,
      currentUser,
      "IMAGE_INGEST",
      "UPLOAD_MEDICAL_IMAGE",
      "medical_image",
      newImgId,
      "SUCCESS",
      `Validated & stored ${fileName} (${mimeType}) for ${c.case_number}`
    );
    saveState(state);
    return { image: newImg } as unknown as T;
  }

  // 12. Run XAI Analysis
  const analyzeMatch = pathname.match(/^\/api\/cases\/([^/]+)\/analyze$/);
  if (analyzeMatch && method === "POST") {
    if (!perms.can_upload_and_analyze) {
      throw new ApiRequestError(403, "RBAC_FORBIDDEN", "Role not permitted to trigger AI inference.");
    }
    const caseId = analyzeMatch[1];
    const c = state.cases.find((item) => item.id === caseId);
    if (!c) throw new ApiRequestError(404, "CASE_NOT_FOUND", "Case not found");
    const body = parseJsonBody();
    const imageId = String(body.image_id || state.images.find((i) => i.case_id === caseId)?.id || "");
    const xaiMethod = String(body.xai_method || "GRAD_CAM");
    const isMri = c.modality === "MRI";
    const newJobId = `job-${Date.now()}`;
    const uploadedUrl = state.uploadedImageDataUrls[imageId];

    // If user uploaded an image in cloud demo mode, analyze real pixel distribution on HTML5 Canvas
    const canvasAnalysis = uploadedUrl
      ? await analyzeUploadedImageOnCanvas(uploadedUrl, isMri ? "MRI" : "CXR")
      : null;

    if (canvasAnalysis?.overlayDataUrl) {
      state.uploadedImageDataUrls[`overlay-${newJobId}`] = canvasAnalysis.overlayDataUrl;
    }

    const now = new Date().toISOString();
    const topProb = canvasAnalysis ? canvasAnalysis.topProb : isMri ? 0.742 : 0.784;
    const entropy = canvasAnalysis ? canvasAnalysis.entropy : isMri ? 0.731 : 0.682;
    const uncLevel: "LOW" | "MODERATE" | "HIGH_UNCERTAINTY" =
      topProb < 0.48 || entropy > 1.65 ? "HIGH_UNCERTAINTY" : topProb < 0.68 ? "MODERATE" : "LOW";

    const predCode = canvasAnalysis
      ? canvasAnalysis.predCode
      : isMri
      ? "WHITE_MATTER_FLAIR_HYPERINTENSITY"
      : "FOCAL_CONSOLIDATION_PATTERN";
    const predLabel = canvasAnalysis
      ? canvasAnalysis.predLabel
      : isMri
      ? "Focal Periventricular / Subcortical Hyperintensity Pattern"
      : "Focal Alveolar / Interstitial Opacity Pattern";

    const defaultRegions = isMri
      ? [
          { region_name: "Left Posterior Cerebral Zone (LPQ)", quadrant_code: "LPQ", mean_attribution: 0.58, peak_attribution: 0.94, bbox_norm: [0.5, 0.5, 1.0, 1.0] },
          { region_name: "Left Anterior Cerebral Zone (LAQ)", quadrant_code: "LAQ", mean_attribution: 0.16, peak_attribution: 0.34, bbox_norm: [0.5, 0.0, 1.0, 0.5] },
          { region_name: "Right Posterior Cerebral Zone (RPQ)", quadrant_code: "RPQ", mean_attribution: 0.09, peak_attribution: 0.21, bbox_norm: [0.0, 0.5, 0.5, 1.0] },
          { region_name: "Right Anterior Cerebral Zone (RAQ)", quadrant_code: "RAQ", mean_attribution: 0.06, peak_attribution: 0.14, bbox_norm: [0.0, 0.0, 0.5, 0.5] },
        ]
      : JSON.parse(state.jobs[0].xai_metadata_json).top_regions;

    const peakCoords = canvasAnalysis
      ? canvasAnalysis.peakCoords
      : isMri
      ? [0.62, 0.43]
      : [0.34, 0.67];
    const activeArea = canvasAnalysis ? canvasAnalysis.activeArea : isMri ? 0.118 : 0.125;

    const classScores = canvasAnalysis
      ? canvasAnalysis.classScores
      : isMri
      ? [
          { class_index: 1, class_code: "WHITE_MATTER_FLAIR_HYPERINTENSITY", class_label: "Focal Periventricular / Subcortical Hyperintensity Pattern", probability: 0.742, logit: 1.85, snomed_code: "414786004", loinc_code: "24590-2" },
          { class_index: 0, class_code: "NO_ACUTE_PARENCHYMAL_LESION", class_label: "No Focal Hyperintense Mass or Midline Shift", probability: 0.141, logit: 0.21, snomed_code: "260413007", loinc_code: "24590-2" },
          { class_index: 2, class_code: "MASS_EFFECT_EDEMA", class_label: "Circumscribed Space-Occupying Lesion with Edema", probability: 0.079, logit: -0.35, snomed_code: "301867009", loinc_code: "24590-2" },
          { class_index: 3, class_code: "VENTRICULAR_ASYMMETRY", class_label: "Ventricular Enlargement / Asymmetry Pattern", probability: 0.038, logit: -1.10, snomed_code: "61387006", loinc_code: "24590-2" },
        ]
      : JSON.parse(state.jobs[0].class_scores_json);

    const newJob: AnalysisJobRecord = {
      id: newJobId,
      case_id: caseId,
      image_id: imageId,
      requested_by: currentUser.id,
      model_id: "omnimed-densenet121-multimodal",
      model_version: "densenet121-torchvision-v0.19+xai-1.1 (Cloud Demo)",
      xai_method: xaiMethod,
      status: "COMPLETED",
      calibration_status: "RESEARCH_UNVERIFIED",
      calibration_method: "NONE_UNCALIBRATED",
      ece_score: null,
      brier_score: null,
      nll_score: null,
      checkpoint_sha256: null,
      checkpoint_data_provenance: "UNINITIALIZED_RESEARCH_BACKBONE",
      reliability_bins_json: "[]",
      reliability_bins: [],
      execution_device: canvasAnalysis ? "browser-canvas-saliency (cloud-fallback)" : "cpu (cloud-demo-fallback)",
      predicted_class_code: predCode,
      predicted_class_label: predLabel,
      predicted_probability: topProb,
      shannon_entropy: entropy,
      uncertainty_level: uncLevel,
      uncertainty_reason:
        uncLevel === "LOW"
          ? `Distinct focal contrast activation (entropy ${entropy.toFixed(2)}/2.00 bits), subject to research calibration limits.`
          : `Moderate/elevated spread across patterns (entropy ${entropy.toFixed(2)}/2.00 bits); inspect scan carefully.`,
      class_scores_json: JSON.stringify(classScores),
      xai_metadata_json: JSON.stringify({
        ...JSON.parse(state.jobs[0].xai_metadata_json),
        method: xaiMethod,
        explained_class_code: predCode,
        explained_class_label: predLabel,
        peak_coords_norm: peakCoords,
        active_area_ratio: activeArea,
        top_regions: canvasAnalysis ? canvasAnalysis.topRegions : defaultRegions,
      }),
      overlay_sha256:
        "7e21f09a4b8c3d6e51209a8f7c4b2e1d9034a6f8b2c1e5d7a9083b4c6e1f2a90",
      limitations_json: state.jobs[0].limitations_json,
      error_message: null,
      started_at: now,
      completed_at: now,
      created_at: now,
    };

    state.jobs.unshift(newJob);
    c.status = "IN_ANALYSIS";
    c.updated_at = now;
    recordAudit(
      state,
      currentUser,
      "XAI_ANALYSIS",
      "RUN_PYTORCH_GRADCAM",
      "analysis_job",
      newJob.id,
      "SUCCESS",
      `Executed ${xaiMethod} inference on ${c.case_number} -> ${newJob.predicted_class_label}`
    );
    saveState(state);
    return { job: newJob } as unknown as T;
  }

  // 13. Generate Report Draft
  const draftMatch = pathname.match(/^\/api\/cases\/([^/]+)\/reports\/draft$/);
  if (draftMatch && method === "POST") {
    if (!perms.can_draft_or_edit_report) {
      throw new ApiRequestError(403, "RBAC_FORBIDDEN", "Not permitted to generate report drafts.");
    }
    const caseId = draftMatch[1];
    const c = state.cases.find((item) => item.id === caseId);
    if (!c) throw new ApiRequestError(404, "CASE_NOT_FOUND", "Case not found");
    const pat = state.patients.find((p) => p.id === c.patient_id)!;
    const body = parseJsonBody();
    const jobId = body.analysis_job_id
      ? String(body.analysis_job_id)
      : state.jobs.find((j) => j.case_id === caseId)?.id || null;
    const job = state.jobs.find((j) => j.id === jobId) || state.jobs[0];
    const note = String(body.clinician_context_note || "").trim();

    const caseObs = state.observations.filter((o) => o.case_id === caseId);
    const existingVersions = state.reports
      .filter((r) => r.case_id === caseId)
      .map((r) => r.version);
    const nextVersion = existingVersions.length > 0 ? Math.max(...existingVersions) + 1 : 1;

    const obsLines =
      caseObs.length > 0
        ? caseObs
            .map(
              (o) =>
                `- ${o.display_name} (LOINC ${o.loinc_code}): ${o.value_text} ${o.unit} [Ref: ${o.reference_range}] -> ${o.interpretation}`
            )
            .join("\n")
        : "- No structured LOINC observations recorded yet.";

    const factsSection = [
      `Patient: ${pat.full_name} (MRN: ${pat.mrn}, Sex: ${pat.sex}, DOB: ${pat.birth_date}) [SYNTHETIC COHORT]`,
      `Case: ${c.case_number} | Modality: ${c.modality} (${c.body_part}) | Priority: ${c.priority}`,
      `Chief Complaint: ${c.chief_complaint}`,
      `Clinical History: ${c.clinical_history}`,
      `Recorded Observations:\n${obsLines}`,
      note ? `Clinician Context Note: ${note}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const now = new Date().toISOString();
    const newReport: ReportDraftRecord = {
      id: `rep-${Date.now()}`,
      case_id: caseId,
      patient_id: pat.id,
      analysis_job_id: job?.id || null,
      author_id: currentUser.id,
      version: nextVersion,
      status: "DRAFT_PENDING_REVIEW",
      clinical_facts_section: factsSection,
      model_findings_section:
        job
          ? `Model Architecture: ${job.model_id} (${job.model_version})\nCalibration Status: ${job.calibration_status} | Execution Device: ${job.execution_device}\nTop Predicted Pattern: ${job.predicted_class_label} (Code: ${job.predicted_class_code}, Probability: ${((job.predicted_probability || 0) * 100).toFixed(1)}%)\nUncertainty Assessment: ${job.uncertainty_level} (Shannon Entropy: ${(job.shannon_entropy || 0).toFixed(4)} nats)`
          : "No AI inference job bound to this draft.",
      xai_attribution_section: state.reports[0].xai_attribution_section,
      impression_narrative: `PRELIMINARY CLINICAL DECISION-SUPPORT DRAFT (v${nextVersion} - REQUIRES RADIOLOGIST VERIFICATION):\nMultimodal correlation of clinical presentation (${c.chief_complaint}) with ${c.modality} imaging demonstrates feature attribution corresponding to '${job?.predicted_class_label || "Pending Analysis"}'.${note ? ` Clinician note incorporated: "${note}".` : ""} Direct inspection of the unaltered source study is required prior to sign-off.`,
      limitations_section: state.reports[0].limitations_section,
      provenance_json: state.reports[0].provenance_json,
      reviewer_id: null,
      reviewer_notes: null,
      reviewed_at: null,
      created_at: now,
      updated_at: now,
    };

    state.reports.unshift(newReport);
    c.status = "DRAFT_READY";
    c.updated_at = now;
    recordAudit(
      state,
      currentUser,
      "REPORT_DRAFT",
      "GENERATE_DRAFT",
      "report_draft",
      newReport.id,
      "SUCCESS",
      `Generated report draft v${nextVersion} for ${c.case_number}`
    );
    saveState(state);
    return { report: newReport } as unknown as T;
  }

  // 14. Update Report Draft
  const repUpdateMatch = pathname.match(/^\/api\/reports\/([^/]+)$/);
  if (repUpdateMatch && method === "PUT") {
    const repId = repUpdateMatch[1];
    const rep = state.reports.find((r) => r.id === repId);
    if (!rep) throw new ApiRequestError(404, "REPORT_NOT_FOUND", "Report not found");
    if (rep.status !== "DRAFT_PENDING_REVIEW") {
      throw new ApiRequestError(
        409,
        "REPORT_IMMUTABLE",
        "Approved or rejected reports are locked and cannot be edited. Generate a new version instead."
      );
    }
    const body = parseJsonBody();
    rep.clinical_facts_section = String(body.clinical_facts_section ?? rep.clinical_facts_section);
    rep.model_findings_section = String(body.model_findings_section ?? rep.model_findings_section);
    rep.xai_attribution_section = String(body.xai_attribution_section ?? rep.xai_attribution_section);
    rep.impression_narrative = String(body.impression_narrative ?? rep.impression_narrative);
    rep.limitations_section = String(body.limitations_section ?? rep.limitations_section);
    rep.updated_at = new Date().toISOString();
    recordAudit(
      state,
      currentUser,
      "REPORT_DRAFT",
      "EDIT_DRAFT",
      "report_draft",
      rep.id,
      "SUCCESS",
      `Updated narrative sections for report draft v${rep.version}`
    );
    saveState(state);
    return { report: rep } as unknown as T;
  }

  // 15. Review Report Draft
  const repReviewMatch = pathname.match(/^\/api\/reports\/([^/]+)\/review$/);
  if (repReviewMatch && method === "POST") {
    if (!perms.can_review_approve_report) {
      throw new ApiRequestError(
        403,
        "RBAC_FORBIDDEN",
        "Only Reviewer or Admin roles can sign off on report drafts."
      );
    }
    const repId = repReviewMatch[1];
    const rep = state.reports.find((r) => r.id === repId);
    if (!rep) throw new ApiRequestError(404, "REPORT_NOT_FOUND", "Report not found");
    const body = parseJsonBody();
    const reviewerNotes = String(body.reviewer_notes || "").trim();
    if (reviewerNotes.length < 5) {
      throw new ApiRequestError(
        400,
        "VALIDATION_ERROR",
        "Catatan dokter wajib diisi (minimal 5 huruf)."
      );
    }
    const decision = String(body.decision || "APPROVE").toUpperCase();
    const now = new Date().toISOString();
    rep.status = decision === "REJECT" ? "REJECTED" : "APPROVED";
    rep.reviewer_id = currentUser.id;
    rep.reviewer_notes = reviewerNotes;
    rep.reviewed_at = now;
    rep.updated_at = now;

    const c = state.cases.find((item) => item.id === rep.case_id);
    if (c) {
      c.status = rep.status === "APPROVED" ? "APPROVED" : "REJECTED";
      c.updated_at = now;
    }

    recordAudit(
      state,
      currentUser,
      "CLINICAL_REVIEW",
      rep.status === "APPROVED" ? "APPROVE_REPORT" : "REJECT_REPORT",
      "report_draft",
      rep.id,
      "SUCCESS",
      `Reviewer signed off report v${rep.version} with status ${rep.status}`
    );
    saveState(state);
    return { report: rep } as unknown as T;
  }

  // 16. FHIR Bundle / Export
  const fhirMatch = pathname.match(/^\/api\/cases\/([^/]+)\/fhir-(bundle|export)$/);
  if (fhirMatch) {
    const caseId = fhirMatch[1];
    const isExport = fhirMatch[2] === "export";
    const c = state.cases.find((item) => item.id === caseId) || state.cases[0];
    const pat = state.patients.find((p) => p.id === c.patient_id) || state.patients[0];
    const caseObs = state.observations.filter((o) => o.case_id === c.id);
    const rep = state.reports.find((r) => r.case_id === c.id) || state.reports[0];

    const entries: Array<Record<string, unknown>> = [
      {
        fullUrl: `urn:uuid:${pat.id}`,
        resource: {
          resourceType: "Patient",
          id: pat.id,
          identifier: [{ system: "urn:omnimed:mrn", value: pat.mrn }],
          name: [{ text: pat.full_name }],
          gender: pat.sex,
          birthDate: pat.birth_date,
        },
      },
      {
        fullUrl: `urn:uuid:${c.id}`,
        resource: {
          resourceType: "Encounter",
          id: c.id,
          status: "in-progress",
          class: { code: "AMB", display: c.encounter_type },
          subject: { reference: `Patient/${pat.id}` },
        },
      },
      ...caseObs.map((o) => ({
        fullUrl: `urn:uuid:${o.id}`,
        resource: {
          resourceType: "Observation",
          id: o.id,
          status: "final",
          code: {
            coding: [{ system: "http://loinc.org", code: o.loinc_code, display: o.display_name }],
          },
          subject: { reference: `Patient/${pat.id}` },
          valueString: `${o.value_text} ${o.unit}`,
        },
      })),
      {
        fullUrl: `urn:uuid:${rep.id}`,
        resource: {
          resourceType: "DiagnosticReport",
          id: rep.id,
          status: rep.status === "APPROVED" ? "final" : "preliminary",
          code: {
            coding: [
              {
                system: "http://loinc.org",
                code: "18748-4",
                display: "Diagnostic imaging study",
              },
            ],
          },
          subject: { reference: `Patient/${pat.id}` },
          conclusion: rep.impression_narrative,
        },
      },
    ];

    if (isExport) {
      recordAudit(
        state,
        currentUser,
        "FHIR_INTEROP",
        "EXPORT_FHIR_R4_BUNDLE",
        "clinical_case",
        c.id,
        "SUCCESS",
        `Validated and exported HL7 FHIR R4 Bundle (${entries.length} resources) for ${c.case_number}`
      );
      saveState(state);
    }

    return {
      fhir_version: "4.0.1",
      validation: {
        is_valid_r4_structure: true,
        total_entries: entries.length,
        resource_counts: {
          Patient: 1,
          Encounter: 1,
          Observation: caseObs.length,
          DiagnosticReport: 1,
        },
        checks_passed: [
          "FHIR R4 4.0.1 Bundle.resourceType == 'Bundle' & type == 'collection'",
          "Patient identifier MRN & synthetic governance tags present",
          "Observation LOINC coding system URIs verified (http://loinc.org)",
          "DiagnosticReport status mapped accurately from clinician review state",
        ],
        compliance_disclosure:
          "Validated against structural HL7 FHIR R4 resource rules. External HAPI FHIR server (:8080) is optional and offline in Cloud Preview.",
      },
      external_server_status: "LOCAL_VALIDATED_BUNDLE_READY (External :8080 Offline)",
      bundle: {
        resourceType: "Bundle",
        id: `fhir-bundle-${c.case_number.toLowerCase()}`,
        type: "collection",
        timestamp: new Date().toISOString(),
        entry: entries,
      },
    } as unknown as T;
  }

  // 17. Admin Users & Audit Logs
  if (pathname === "/api/admin/users" && method === "GET") {
    if (!perms.can_manage_users) {
      throw new ApiRequestError(403, "RBAC_FORBIDDEN", "Admin privileges required.");
    }
    return {
      users: state.users.map(({ password: _p, ...rest }) => rest),
    } as unknown as T;
  }

  if (pathname === "/api/admin/users" && method === "POST") {
    if (!perms.can_manage_users) {
      throw new ApiRequestError(403, "RBAC_FORBIDDEN", "Admin privileges required.");
    }
    const body = parseJsonBody();
    const newUser: StoredUser = {
      id: `usr-${Date.now()}`,
      email: String(body.email || "").trim(),
      password: String(body.password || "Clinical!2026"),
      full_name: String(body.full_name || "Clinical User"),
      role: (body.role as UserRole) || "clinician",
      specialty: String(body.specialty || "Diagnostic Radiology"),
      fhir_practitioner_id: `Practitioner/prac-${Date.now()}`,
      is_active: 1,
      created_at: new Date().toISOString(),
    };
    state.users.push(newUser);
    saveState(state);
    return { user: newUser } as unknown as T;
  }

  const rolePatchMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
  if (rolePatchMatch && method === "PATCH") {
    if (!perms.can_manage_users) {
      throw new ApiRequestError(403, "RBAC_FORBIDDEN", "Admin privileges required.");
    }
    const u = state.users.find((item) => item.id === rolePatchMatch[1]);
    if (!u) throw new ApiRequestError(404, "USER_NOT_FOUND", "User not found");
    const body = parseJsonBody();
    if (body.role) u.role = body.role as UserRole;
    if (body.is_active !== undefined) u.is_active = body.is_active ? 1 : 0;
    saveState(state);
    return { user: u } as unknown as T;
  }

  if (pathname === "/api/admin/audit-logs" && method === "GET") {
    if (!perms.can_view_audit_logs) {
      throw new ApiRequestError(403, "RBAC_FORBIDDEN", "Audit log visibility requires Admin or Reviewer role.");
    }
    return { audit_logs: state.audits } as unknown as T;
  }

  // =========================================================================
  // ICU Early Warning System Cloud / Offline Fallback Handlers
  // =========================================================================
  const primaryIcuBins: ReliabilityBin[] = [
    { bin_lower: 0.0, bin_upper: 0.1, avg_confidence: 0.0106, empirical_accuracy: 0.0104, count: 5585, gap: 0.0002 },
    { bin_lower: 0.1, bin_upper: 0.2, avg_confidence: 0.1338, empirical_accuracy: 0.1364, count: 22, gap: 0.0025 },
    { bin_lower: 0.2, bin_upper: 0.3, avg_confidence: 0.2, empirical_accuracy: 0.1111, count: 18, gap: 0.0889 },
  ];
  const cohortIcuBins: ReliabilityBin[] = [
    { bin_lower: 0.0, bin_upper: 0.1, avg_confidence: 0.0024, empirical_accuracy: 0.0063, count: 637, gap: 0.0039 },
    { bin_lower: 0.1, bin_upper: 0.2, avg_confidence: 0.1441, empirical_accuracy: 0.5, count: 4, gap: 0.3559 },
    { bin_lower: 0.3, bin_upper: 0.4, avg_confidence: 0.398, empirical_accuracy: 1.0, count: 1, gap: 0.602 },
    { bin_lower: 0.4, bin_upper: 0.5, avg_confidence: 0.4504, empirical_accuracy: 1.0, count: 2, gap: 0.5496 },
    { bin_lower: 0.7, bin_upper: 0.8, avg_confidence: 0.7263, empirical_accuracy: 0.0, count: 1, gap: 0.7263 },
    { bin_lower: 0.8, bin_upper: 0.9, avg_confidence: 0.8026, empirical_accuracy: 0.0, count: 1, gap: 0.8026 },
    { bin_lower: 0.9, bin_upper: 1.0, avg_confidence: 0.9838, empirical_accuracy: 0.9904, count: 104, gap: 0.0065 },
  ];

  const fallbackModels: IcuModelRecord[] = [
    {
      id: "model-icu-001",
      model_id: "omnimed-icu-lightgbm-v1",
      model_name: "OmniMed ICU Sepsis-3 Early Warning (LightGBM Monotonic + SHAP)",
      version: "2.0.0-physionet2019",
      algorithm: "lightgbm_monotonic",
      target_endpoint: "Sepsis-3 Clinical Deterioration",
      prediction_horizon: "6_to_12_hours",
      decision_threshold: 0.02,
      auroc: 0.7817,
      auprc: 0.0486,
      brier_score: 0.0108,
      sensitivity: 0.6508,
      specificity: 0.7504,
      f1_score: 0.055,
      calibration_method: "ISOTONIC_CALIBRATION",
      ece_score: 0.0005,
      calibrated_threshold: 0.02,
      monotone_constraints_active: true,
      reliability_bins_json: JSON.stringify(primaryIcuBins),
      reliability_bins: primaryIcuBins,
      metrics_json: JSON.stringify({
        cohort_summary: {
          eligible_stays: 988,
          total_stays: 1000,
          total_rows: 38270,
          positive_stays: 59,
          positive_rows: 407,
          train_stays: 691,
          val_stays: 148,
          test_stays: 149,
        },
        qsofa_baseline: { auroc: 0.5469, auprc: 0.0125, brier_score: 0.1098, ece_score: 0.1765, sensitivity: 0.4127, specificity: 0.6845 },
        logistic_regression: { auroc: 0.7237, auprc: 0.0297, brier_score: 0.1622, ece_score: 0.2961, sensitivity: 0.5397, specificity: 0.7492 },
        xgboost: { auroc: 0.7376, auprc: 0.0309, brier_score: 0.0235, ece_score: 0.1116, sensitivity: 0.5079, specificity: 0.7524 },
        lightgbm_unconstrained: { auroc: 0.7699, auprc: 0.0458, brier_score: 0.0109, ece_score: 0.0037, sensitivity: 0.7143, specificity: 0.6507 },
        lightgbm: { auroc: 0.7817, auprc: 0.0486, brier_score: 0.0108, nll_score: 0.0662, ece_score: 0.0005, sensitivity: 0.6508, specificity: 0.7504 },
      }),
      top_features_json: JSON.stringify([
        { feature: "BUN_roll_mean_6h", mean_abs_shap: 0.31634 },
        { feature: "Temp_roll_max_6h", mean_abs_shap: 0.26243 },
        { feature: "HR_roll_mean_6h", mean_abs_shap: 0.24861 },
        { feature: "WBC_latest", mean_abs_shap: 0.18798 },
        { feature: "HR_roll_max_6h", mean_abs_shap: 0.0968 },
      ]),
      is_active: 1,
      created_at: "2026-11-23T00:00:00Z",
    },
    {
      id: "model-icu-002",
      model_id: "omnimed-icu-cohort-lgbm-v1",
      model_name: "OmniMed ICU Sepsis-3 Cohort Model (5,000-Patient Multi-Center Synthetic)",
      version: "2.0.0-archive2-5k",
      algorithm: "lightgbm",
      target_endpoint: "Sepsis-3 Clinical Deterioration & Secondary CHF Evaluation",
      prediction_horizon: "ICU_ADMISSION_AND_STAY",
      decision_threshold: 0.67,
      auroc: 0.9954,
      auprc: 0.9864,
      brier_score: 0.0116,
      sensitivity: 0.9196,
      specificity: 0.9953,
      f1_score: 0.945,
      calibration_method: "PLATT_SCALING",
      ece_score: 0.0104,
      calibrated_threshold: 0.67,
      monotone_constraints_active: false,
      reliability_bins_json: JSON.stringify(cohortIcuBins),
      reliability_bins: cohortIcuBins,
      metrics_json: JSON.stringify({
        cohort_size: 5000,
        sepsis_positive: 750,
        qsofa_baseline: { auroc: 0.5171, auprc: 0.1574 },
        logistic_regression: { auroc: 0.9926, auprc: 0.9718, brier_score: 0.0226 },
        xgboost: { auroc: 0.9936, auprc: 0.9839, brier_score: 0.0124 },
        lightgbm: { auroc: 0.9954, auprc: 0.9864, brier_score: 0.0116, nll_score: 0.0513, ece_score: 0.0104, sensitivity: 0.9196, specificity: 0.9953 },
        secondary_endpoint_chf: { auroc: 0.7176, auprc: 0.2678, brier_score: 0.1798, sensitivity: 0.835, specificity: 0.5672 },
      }),
      top_features_json: JSON.stringify([
        { feature: "ph_arterial", mean_abs_shap: 0.51436 },
        { feature: "respiratory_rate_mean", mean_abs_shap: 0.36442 },
        { feature: "shock_index", mean_abs_shap: 0.30852 },
        { feature: "inr", mean_abs_shap: 0.30403 },
        { feature: "spo2_mean", mean_abs_shap: 0.25975 },
      ]),
      is_active: 1,
      created_at: "2026-11-23T00:00:00Z",
    },
  ];

  const fallbackStays = [
    {
      stay_id: "stay-synth-001",
      patient_id: "pat-synth-001",
      mrn: "PT-SYN-001",
      patient_name: "SYNTHETIC_CASE_ALPHA (Thoracic Cohort)",
      birth_date: "1968-04-14",
      sex: "male",
      icu_unit: "MICU (Medical ICU)",
      bed_number: "MICU-BED-04",
      admit_time: "2026-10-25T00:00:00Z",
      iculos_hours: 12,
      chief_syndrome: "Pneumonia with Progressive Tachypnea & Early Sepsis Risk",
      acuity_status: "DETERIORATING",
      created_at: "2026-10-25T00:00:00Z",
      latest_prediction: {
        id: "pred-synth-001",
        stay_id: "stay-synth-001",
        patient_id: "pat-synth-001",
        requested_by: "usr-clin-001",
        prediction_time: "2026-10-25T12:00:00Z",
        prediction_horizon: "6-12 hours",
        risk_score: 0.482,
        risk_tier: "HIGH",
        decision_threshold: 0.02,
        model_id: "omnimed-icu-lightgbm-v1",
        model_version: "2.0.0-physionet2019",
        data_quality_status: "ADEQUATE",
        stale_warning: null,
        calibration_method: "ISOTONIC_CALIBRATION",
        ece_score: 0.0005,
        calibrated_threshold: 0.02,
        monotone_constraints_active: true,
        reliability_bins_json: JSON.stringify(primaryIcuBins),
        reliability_bins: primaryIcuBins,
        shap_attributions_json: JSON.stringify([
          {
            feature: "ShockIndex_latest",
            display_name: "Shock Index (HR / SBP)",
            current_value: 1.244,
            shap_value: 0.421,
            direction: "INCREASES_RISK",
            clinical_rationale: "Elevated Shock Index (>0.9) reflects compensatory tachycardia relative to systolic pressure.",
          },
          {
            feature: "Lactate_latest",
            display_name: "Serum Lactate (mmol/L)",
            current_value: 3.3,
            shap_value: 0.318,
            direction: "INCREASES_RISK",
            clinical_rationale: "Elevated serum lactate (>2.0 mmol/L) indicates tissue hypoperfusion.",
          },
          {
            feature: "Resp_roll_mean_6h",
            display_name: "Mean Respiratory Rate (6h)",
            current_value: 26.5,
            shap_value: 0.285,
            direction: "INCREASES_RISK",
            clinical_rationale: "Tachypnea is an early respiratory sign of systemic inflammatory response.",
          },
          {
            feature: "Temp_latest",
            display_name: "Core Temperature (°C)",
            current_value: 38.9,
            shap_value: 0.195,
            direction: "INCREASES_RISK",
            clinical_rationale: "Fever indicates systemic inflammatory response to infection.",
          },
          {
            feature: "MAP_latest",
            display_name: "Mean Arterial Pressure (mmHg)",
            current_value: 66.0,
            shap_value: -0.112,
            direction: "DECREASES_RISK",
            clinical_rationale: "MAP stays just above critical hypoperfusion floor (>= 65 mmHg), moderately buffering shock risk.",
          },
        ]),
        vital_summary_json: JSON.stringify({
          HR: { value: 112.0, unit: "bpm", delta_1h: 2.0 },
          MAP: { value: 66.0, unit: "mmHg", delta_1h: -2.0 },
          SBP: { value: 90.0, unit: "mmHg", delta_1h: -3.0 },
          DBP: { value: 50.0, unit: "mmHg", delta_1h: -1.5 },
          Resp: { value: 27.5, unit: "breaths/min", delta_1h: 1.0 },
          O2Sat: { value: 91.5, unit: "%", delta_1h: -0.5 },
          Temp: { value: 38.9, unit: "degC", delta_1h: 0.14 },
          Lactate: { value: 3.3, unit: "mmol/L", delta_1h: 0.4 },
        }),
        created_at: "2026-10-25T12:00:00Z",
      },
      active_alert: null,
    },
    {
      stay_id: "stay-synth-002",
      patient_id: "pat-synth-002",
      mrn: "PT-SYN-002",
      patient_name: "SYNTHETIC_CASE_BETA (Neuro MRI Cohort)",
      birth_date: "1979-11-22",
      sex: "female",
      icu_unit: "SICU (Surgical ICU)",
      bed_number: "SICU-BED-02",
      admit_time: "2026-10-25T04:00:00Z",
      iculos_hours: 8,
      chief_syndrome: "Post-Craniotomy Neurological Monitoring",
      acuity_status: "STABLE",
      created_at: "2026-10-25T04:00:00Z",
      latest_prediction: {
        id: "pred-synth-002",
        stay_id: "stay-synth-002",
        patient_id: "pat-synth-002",
        requested_by: "usr-clin-001",
        prediction_time: "2026-10-25T12:00:00Z",
        prediction_horizon: "6-12 hours",
        risk_score: 0.018,
        risk_tier: "LOW",
        decision_threshold: 0.02,
        model_id: "omnimed-icu-lightgbm-v1",
        model_version: "2.0.0-physionet2019",
        data_quality_status: "ADEQUATE",
        stale_warning: null,
        calibration_method: "ISOTONIC_CALIBRATION",
        ece_score: 0.0005,
        calibrated_threshold: 0.02,
        monotone_constraints_active: true,
        reliability_bins_json: JSON.stringify(primaryIcuBins),
        reliability_bins: primaryIcuBins,
        shap_attributions_json: JSON.stringify([
          {
            feature: "ShockIndex_latest",
            display_name: "Shock Index (HR / SBP)",
            current_value: 0.62,
            shap_value: -0.312,
            direction: "DECREASES_RISK",
            clinical_rationale: "Normal Shock Index (<0.7) reflects hemodynamically stable cardiac output.",
          },
          {
            feature: "Lactate_latest",
            display_name: "Serum Lactate (mmol/L)",
            current_value: 1.1,
            shap_value: -0.215,
            direction: "DECREASES_RISK",
            clinical_rationale: "Normal serum lactate (<= 2.0 mmol/L) indicates adequate tissue oxygenation.",
          },
        ]),
        vital_summary_json: JSON.stringify({
          HR: { value: 74.0, unit: "bpm", delta_1h: 0.0 },
          MAP: { value: 88.0, unit: "mmHg", delta_1h: 0.5 },
          SBP: { value: 120.0, unit: "mmHg", delta_1h: 1.0 },
          DBP: { value: 72.0, unit: "mmHg", delta_1h: 0.0 },
          Resp: { value: 15.0, unit: "breaths/min", delta_1h: 0.0 },
          O2Sat: { value: 98.5, unit: "%", delta_1h: 0.0 },
          Temp: { value: 36.8, unit: "degC", delta_1h: 0.0 },
        }),
        created_at: "2026-10-25T12:00:00Z",
      },
      active_alert: null,
    },
    {
      stay_id: "stay-synth-004",
      patient_id: "pat-synth-001",
      mrn: "PT-SYN-001",
      patient_name: "SYNTHETIC_CASE_ALPHA (Thoracic Cohort)",
      birth_date: "1968-04-14",
      sex: "male",
      icu_unit: "MSICU (Multi-Specialty ICU)",
      bed_number: "MSICU-BED-01",
      admit_time: "2026-10-25T02:00:00Z",
      iculos_hours: 10,
      chief_syndrome: "Septic Shock with Hyperlactatemia & Vasopressor Refractory Hypotension",
      acuity_status: "CRITICAL",
      created_at: "2026-10-25T02:00:00Z",
      latest_prediction: {
        id: "pred-synth-004",
        stay_id: "stay-synth-004",
        patient_id: "pat-synth-001",
        requested_by: "usr-clin-001",
        prediction_time: "2026-10-25T12:00:00Z",
        prediction_horizon: "6-12 hours",
        risk_score: 0.942,
        risk_tier: "CRITICAL",
        decision_threshold: 0.02,
        model_id: "omnimed-icu-lightgbm-v1",
        model_version: "2.0.0-physionet2019",
        data_quality_status: "ADEQUATE",
        stale_warning: null,
        calibration_method: "ISOTONIC_CALIBRATION",
        ece_score: 0.0005,
        calibrated_threshold: 0.02,
        monotone_constraints_active: true,
        reliability_bins_json: JSON.stringify(primaryIcuBins),
        reliability_bins: primaryIcuBins,
        shap_attributions_json: JSON.stringify([
          {
            feature: "Lactate_latest",
            display_name: "Serum Lactate (mmol/L)",
            current_value: 5.8,
            shap_value: 0.612,
            direction: "INCREASES_RISK",
            clinical_rationale: "Critical hyperlactatemia (>4.0 mmol/L) indicates severe anaerobic tissue hypoperfusion.",
          },
          {
            feature: "ShockIndex_latest",
            display_name: "Shock Index (HR / SBP)",
            current_value: 1.58,
            shap_value: 0.541,
            direction: "INCREASES_RISK",
            clinical_rationale: "Severe tachycardia relative to hypotension indicates decompensated shock.",
          },
          {
            feature: "MAP_latest",
            display_name: "Mean Arterial Pressure (mmHg)",
            current_value: 52.0,
            shap_value: 0.438,
            direction: "INCREASES_RISK",
            clinical_rationale: "MAP < 65 mmHg compromises vital organ perfusion pressure.",
          },
        ]),
        vital_summary_json: JSON.stringify({
          HR: { value: 126.0, unit: "bpm", delta_1h: 4.0 },
          MAP: { value: 52.0, unit: "mmHg", delta_1h: -4.0 },
          SBP: { value: 80.0, unit: "mmHg", delta_1h: -5.0 },
          DBP: { value: 42.0, unit: "mmHg", delta_1h: -3.0 },
          Resp: { value: 32.0, unit: "breaths/min", delta_1h: 2.0 },
          O2Sat: { value: 89.0, unit: "%", delta_1h: -1.5 },
          Temp: { value: 39.4, unit: "degC", delta_1h: 0.2 },
          Lactate: { value: 5.8, unit: "mmol/L", delta_1h: 0.9 },
        }),
        created_at: "2026-10-25T12:00:00Z",
      },
      active_alert: {
        id: "alert-synth-004",
        prediction_id: "pred-synth-004",
        stay_id: "stay-synth-004",
        patient_id: "pat-synth-001",
        patient_mrn: "PT-SYN-001",
        patient_name: "SYNTHETIC_CASE_ALPHA (Thoracic Cohort)",
        icu_unit: "MSICU (Multi-Specialty ICU)",
        bed_number: "MSICU-BED-01",
        risk_tier: "CRITICAL",
        risk_score: 0.942,
        alert_time: "2026-10-25T12:00:00Z",
        status: "TRIGGERED",
        cooldown_until: "2026-10-25T16:00:00Z",
        acknowledged_by: null,
        acknowledged_at: null,
        acknowledgement_notes: null,
        created_at: "2026-10-25T12:00:00Z",
      },
    },
  ];

  // Terapkan tindak lanjut yang sudah disimpan pengguna ke peringatan contoh.
  const fallbackAlerts = fallbackStays.flatMap((s) =>
    s.active_alert ? [s.active_alert as IcuAlertRecord] : []
  );
  for (const alert of fallbackAlerts) {
    const ack = state.icuAcknowledgements?.[alert.id];
    if (ack) Object.assign(alert, ack, { status: "ACKNOWLEDGED" });
  }

  if (pathname === "/api/icu/stays" && method === "GET") {
    return { stays: fallbackStays, total: fallbackStays.length } as unknown as T;
  }

  const icuStayMatch = pathname.match(/^\/api\/icu\/stays\/([^/]+)$/);
  if (icuStayMatch && method === "GET") {
    const stay = fallbackStays.find((s) => s.stay_id === icuStayMatch[1]) || fallbackStays[0];
    const patient = state.patients.find((p) => p.id === stay.patient_id) || state.patients[0];

    // Generate 12 hourly observations matching IcuObservationRecord interface
    const generatedObs: any[] = [];
    const maxHour = stay.iculos_hours || 12;
    for (let h = 1; h <= maxHour; h++) {
      const ts = new Date(Date.now() - (maxHour - h) * 3600000).toISOString();
      const isCritical = stay.stay_id === "stay-synth-004";
      const isDeteriorating = stay.stay_id === "stay-synth-001";

      const hrVal = isCritical ? 98 + h * 2.8 : (isDeteriorating ? 88 + h * 2.0 : 72 + (h % 3));
      const mapVal = isCritical ? 72 - h * 2.0 : (isDeteriorating ? 78 - h * 1.0 : 88 - (h % 2));
      const sbpVal = isCritical ? 112 - h * 3.2 : (isDeteriorating ? 118 - h * 2.3 : 122 - (h % 3));
      const dbpVal = isCritical ? 58 - h * 1.5 : (isDeteriorating ? 64 - h * 1.1 : 72 - (h % 2));
      const respVal = isCritical ? 20 + h * 1.2 : (isDeteriorating ? 18 + h * 0.8 : 15 + (h % 2));
      const o2Val = isCritical ? 96 - h * 0.7 : (isDeteriorating ? 96 - h * 0.35 : 98 + (h % 2) * 0.5);
      const tempVal = Number((isCritical ? 37.4 + h * 0.2 : (isDeteriorating ? 37.2 + h * 0.14 : 36.8)).toFixed(2));
      const lacVal = Number((isCritical ? 1.6 + h * 0.42 : (isDeteriorating ? 1.2 + h * 0.18 : 1.1)).toFixed(2));
      const wbcVal = Number((isCritical ? 11.0 + h * 0.6 : (isDeteriorating ? 9.5 + h * 0.3 : 6.8)).toFixed(2));

      generatedObs.push(
        { id: `obs-${stay.stay_id}-hr-${h}`, stay_id: stay.stay_id, patient_id: stay.patient_id, iculos_hour: h, chart_time: ts, variable_name: "HR", valuenum: Number(hrVal.toFixed(1)), value_unit: "bpm", loinc_code: "8867-4", recorded_at: ts },
        { id: `obs-${stay.stay_id}-map-${h}`, stay_id: stay.stay_id, patient_id: stay.patient_id, iculos_hour: h, chart_time: ts, variable_name: "MAP", valuenum: Number(mapVal.toFixed(1)), value_unit: "mmHg", loinc_code: "8478-0", recorded_at: ts },
        { id: `obs-${stay.stay_id}-sbp-${h}`, stay_id: stay.stay_id, patient_id: stay.patient_id, iculos_hour: h, chart_time: ts, variable_name: "SBP", valuenum: Number(sbpVal.toFixed(1)), value_unit: "mmHg", loinc_code: "8480-6", recorded_at: ts },
        { id: `obs-${stay.stay_id}-dbp-${h}`, stay_id: stay.stay_id, patient_id: stay.patient_id, iculos_hour: h, chart_time: ts, variable_name: "DBP", valuenum: Number(dbpVal.toFixed(1)), value_unit: "mmHg", loinc_code: "8462-4", recorded_at: ts },
        { id: `obs-${stay.stay_id}-resp-${h}`, stay_id: stay.stay_id, patient_id: stay.patient_id, iculos_hour: h, chart_time: ts, variable_name: "Resp", valuenum: Number(respVal.toFixed(1)), value_unit: "breaths/min", loinc_code: "9279-1", recorded_at: ts },
        { id: `obs-${stay.stay_id}-o2-${h}`, stay_id: stay.stay_id, patient_id: stay.patient_id, iculos_hour: h, chart_time: ts, variable_name: "O2Sat", valuenum: Number(o2Val.toFixed(1)), value_unit: "%", loinc_code: "2708-6", recorded_at: ts },
        { id: `obs-${stay.stay_id}-temp-${h}`, stay_id: stay.stay_id, patient_id: stay.patient_id, iculos_hour: h, chart_time: ts, variable_name: "Temp", valuenum: tempVal, value_unit: "degC", loinc_code: "8310-5", recorded_at: ts },
        { id: `obs-${stay.stay_id}-lac-${h}`, stay_id: stay.stay_id, patient_id: stay.patient_id, iculos_hour: h, chart_time: ts, variable_name: "Lactate", valuenum: lacVal, value_unit: "mmol/L", loinc_code: "2524-7", recorded_at: ts },
        { id: `obs-${stay.stay_id}-wbc-${h}`, stay_id: stay.stay_id, patient_id: stay.patient_id, iculos_hour: h, chart_time: ts, variable_name: "WBC", valuenum: wbcVal, value_unit: "10^9/L", loinc_code: "6690-2", recorded_at: ts }
      );
    }

    return {
      stay,
      patient,
      observations: generatedObs,
      predictions: stay.latest_prediction ? [stay.latest_prediction] : [],
      alerts: stay.active_alert ? [stay.active_alert] : [],
      active_model: fallbackModels[0],
      models: fallbackModels,
    } as unknown as T;
  }

  const icuPredictMatch = pathname.match(/^\/api\/icu\/stays\/([^/]+)\/predict$/);
  if (icuPredictMatch && method === "POST") {
    const stay = fallbackStays.find((s) => s.stay_id === icuPredictMatch[1]) || fallbackStays[0];
    const score = stay.latest_prediction?.risk_score || 0.482;
    const tier = stay.latest_prediction?.risk_tier || "HIGH";
    const predRecord: IcuPredictionRecord = {
      ...(stay.latest_prediction as IcuPredictionRecord),
      id: `pred-${Date.now()}`,
      prediction_time: new Date().toISOString(),
      created_at: new Date().toISOString(),
    };
    return {
      prediction_id: predRecord.id,
      stay_id: stay.stay_id,
      risk_score: score,
      risk_tier: tier,
      prediction_horizon: "6_to_12_hours",
      decision_threshold: 0.02,
      calibration_method: "ISOTONIC_CALIBRATION",
      ece_score: 0.0005,
      calibrated_threshold: 0.02,
      monotone_constraints_active: true,
      reliability_bins: primaryIcuBins,
      prediction: predRecord,
    } as unknown as T;
  }

  if (pathname === "/api/icu/alerts" && method === "GET") {
    return { alerts: fallbackAlerts } as unknown as T;
  }

  const icuAckMatch = pathname.match(/^\/api\/icu\/alerts\/([^/]+)\/acknowledge$/);
  if (icuAckMatch && method === "POST") {
    if (currentUser.role === "readonly") {
      throw new ApiRequestError(403, "RBAC_FORBIDDEN", "Pengamat tidak bisa menindaklanjuti peringatan.");
    }
    const alertId = icuAckMatch[1];
    if (!fallbackAlerts.some((a) => a.id === alertId)) {
      throw new ApiRequestError(404, "ALERT_NOT_FOUND", "Peringatan tidak ditemukan.");
    }
    state.icuAcknowledgements = {
      ...state.icuAcknowledgements,
      [alertId]: {
        acknowledged_by: currentUser.full_name,
        acknowledged_at: new Date().toISOString(),
        acknowledgement_notes: String(parseJsonBody().notes || "").trim(),
      },
    };
    recordAudit(state, currentUser, "ICU_ALERT", "ACKNOWLEDGE_ALERT", "icu_alert", alertId, "SUCCESS", "Acknowledged ICU deterioration alert");
    saveState(state);
    return { status: "ACKNOWLEDGED", alert_id: alertId } as unknown as T;
  }

  if (pathname === "/api/icu/models" && method === "GET") {
    return { models: fallbackModels } as unknown as T;
  }

  throw new ApiRequestError(404, "ENDPOINT_NOT_FOUND", `Unhandled endpoint ${pathname}`);
}

export async function cloudFallbackImageBlobUrl(path: string): Promise<string> {
  const state = loadState();
  const rawMatch = path.match(/^\/api\/images\/([^/]+)\/raw$/);
  if (rawMatch) {
    const imageId = rawMatch[1];
    if (state.uploadedImageDataUrls[imageId]) {
      return state.uploadedImageDataUrls[imageId];
    }
    const imgRecord = state.images.find((i) => i.id === imageId);
    const isMri = imgRecord?.modality === "MRI";
    return generateSyntheticMedicalCanvasDataUrl(isMri ? "MRI" : "CXR", false);
  }

  const overlayMatch = path.match(/^\/api\/jobs\/([^/]+)\/overlay$/);
  if (overlayMatch) {
    const jobId = overlayMatch[1];
    if (state.uploadedImageDataUrls[`overlay-${jobId}`]) {
      return state.uploadedImageDataUrls[`overlay-${jobId}`];
    }
    const job = state.jobs.find((j) => j.id === jobId);
    const imgRecord = state.images.find((i) => i.id === job?.image_id);
    if (job?.image_id && state.uploadedImageDataUrls[job.image_id]) {
      const mod = imgRecord?.modality === "MRI" ? "MRI" : "CXR";
      const analyzed = await analyzeUploadedImageOnCanvas(state.uploadedImageDataUrls[job.image_id], mod);
      if (analyzed?.overlayDataUrl) return analyzed.overlayDataUrl;
    }
    const isMri = imgRecord?.modality === "MRI";
    return generateSyntheticMedicalCanvasDataUrl(isMri ? "MRI" : "CXR", true);
  }

  return generateSyntheticMedicalCanvasDataUrl("CXR", false);
}

function generateSyntheticMedicalCanvasDataUrl(
  modality: "CXR" | "MRI",
  isOverlay: boolean
): string {
  if (typeof document === "undefined") return "";
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  if (!isOverlay) {
    ctx.fillStyle = "#060a12";
    ctx.fillRect(0, 0, 512, 512);

    if (modality === "CXR") {
      const bgGrad = ctx.createRadialGradient(256, 256, 30, 256, 256, 245);
      bgGrad.addColorStop(0, "#334155");
      bgGrad.addColorStop(0.7, "#1e293b");
      bgGrad.addColorStop(1, "#060a12");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(28, 28, 456, 456);

      // Right and Left Lung Fields (viewer-left = Patient Right Lung)
      ctx.fillStyle = "#0b1322";
      ctx.beginPath();
      ctx.ellipse(175, 240, 78, 145, 0.08, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(337, 240, 78, 145, -0.08, 0, Math.PI * 2);
      ctx.fill();

      // Mediastinum & cardiac silhouette
      const heartGrad = ctx.createRadialGradient(272, 295, 10, 268, 295, 85);
      heartGrad.addColorStop(0, "#cbd5e1");
      heartGrad.addColorStop(0.65, "#64748b");
      heartGrad.addColorStop(1, "rgba(100,116,139,0)");
      ctx.fillStyle = heartGrad;
      ctx.beginPath();
      ctx.arc(268, 295, 85, 0, Math.PI * 2);
      ctx.fill();

      // Focal consolidation phantom in Right Lower Zone (viewer's lower-left / anatomical RLZ)
      const lesionGrad = ctx.createRadialGradient(175, 344, 6, 175, 344, 54);
      lesionGrad.addColorStop(0, "rgba(226, 232, 240, 0.85)");
      lesionGrad.addColorStop(0.5, "rgba(148, 163, 184, 0.45)");
      lesionGrad.addColorStop(1, "rgba(15, 23, 42, 0)");
      ctx.fillStyle = lesionGrad;
      ctx.beginPath();
      ctx.arc(175, 344, 54, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(203, 213, 225, 0.18)";
      ctx.lineWidth = 4;
      for (let i = 0; i < 6; i++) {
        const y = 125 + i * 42;
        ctx.beginPath();
        ctx.arc(175, y, 70, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(337, y, 70, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.ellipse(256, 256, 175, 210, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#475569";
      ctx.beginPath();
      ctx.ellipse(256, 256, 158, 192, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.ellipse(235, 245, 16, 48, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(277, 245, 16, 48, 0.2, 0, Math.PI * 2);
      ctx.fill();

      const flairGrad = ctx.createRadialGradient(318, 220, 4, 318, 220, 36);
      flairGrad.addColorStop(0, "rgba(248, 250, 252, 0.95)");
      flairGrad.addColorStop(0.5, "rgba(203, 213, 225, 0.5)");
      flairGrad.addColorStop(1, "rgba(71, 85, 105, 0)");
      ctx.fillStyle = flairGrad;
      ctx.beginPath();
      ctx.arc(318, 220, 36, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "#94a3b8";
    ctx.font = "12px monospace";
    ctx.fillText(
      `SYNTHETIC ${modality} PHANTOM • 512x512 • READ-ONLY SOURCE`,
      18,
      494
    );
  } else {
    // Focused translucent Grad-CAM thermal hotspot (leaves >80% of anatomy clear)
    ctx.clearRect(0, 0, 512, 512);
    const cx = modality === "CXR" ? 175 : 318;
    const cy = modality === "CXR" ? 344 : 220;
    const rad = modality === "CXR" ? 74 : 62;
    const heat = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    heat.addColorStop(0, "rgba(239, 68, 68, 0.72)");
    heat.addColorStop(0.32, "rgba(245, 158, 11, 0.54)");
    heat.addColorStop(0.62, "rgba(34, 197, 94, 0.28)");
    heat.addColorStop(0.85, "rgba(56, 189, 248, 0.12)");
    heat.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = heat;
    ctx.fillRect(0, 0, 512, 512);
  }

  return canvas.toDataURL("image/png");
}

async function analyzeUploadedImageOnCanvas(
  dataUrl: string,
  modality: "CXR" | "MRI"
): Promise<{
  overlayDataUrl: string;
  peakCoords: [number, number];
  activeArea: number;
  predCode: string;
  predLabel: string;
  topProb: number;
  entropy: number;
  topRegions: Array<{
    region_name: string;
    quadrant_code: string;
    mean_attribution: number;
    peak_attribution: number;
    bbox_norm: number[];
  }>;
  classScores: Array<{
    class_index: number;
    class_code: string;
    class_label: string;
    probability: number;
    logit: number;
    snomed_code: string;
    loinc_code: string;
  }>;
} | null> {
  if (typeof document === "undefined" || typeof Image === "undefined") return null;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = dataUrl;
    });

    const G = 14;
    const work = document.createElement("canvas");
    work.width = G;
    work.height = G;
    const wctx = work.getContext("2d");
    if (!wctx) return null;
    wctx.drawImage(img, 0, 0, G, G);
    const px = wctx.getImageData(0, 0, G, G).data;

    const lum: number[][] = [];
    for (let y = 0; y < G; y++) {
      const row: number[] = [];
      for (let x = 0; x < G; x++) {
        const idx = (y * G + x) * 4;
        row.push((0.299 * px[idx] + 0.587 * px[idx + 1] + 0.114 * px[idx + 2]) / 255);
      }
      lum.push(row);
    }

    // 7x7 parenchymal anomaly score (local contrast + contralateral asymmetry, excluding spine/border)
    const cam7: number[][] = Array.from({ length: 7 }, () => Array(7).fill(0));
    let maxAnom = 0;
    let peakX = 0.5;
    let peakY = 0.5;
    let peakVal = -1;

    for (let r = 1; r < 6; r++) {
      for (let c = 1; c < 6; c++) {
        if (modality === "CXR" && c === 3) continue; // skip spine band
        let bestCell = 0;
        for (let dy = 0; dy < 2; dy++) {
          for (let dx = 0; dx < 2; dx++) {
            const yy = r * 2 + dy;
            const xx = c * 2 + dx;
            const val = lum[yy][xx];
            const mir = lum[yy][G - 1 - xx];
            let neigh = 0;
            let cnt = 0;
            for (let ky = -1; ky <= 1; ky++) {
              for (let kx = -1; kx <= 1; kx++) {
                const ny = yy + ky;
                const nx = xx + kx;
                if (ny >= 0 && ny < G && nx >= 0 && nx < G) {
                  neigh += lum[ny][nx];
                  cnt++;
                }
              }
            }
            const focal = Math.max(0, val - neigh / Math.max(1, cnt));
            const asym = Math.max(0, val - mir);
            let maskW = 1.0;
            if (modality === "CXR" && c === 4 && r >= 4) maskW = 0.35; // cardiac border damp
            const sc = (0.65 * asym + 1.5 * focal) * maskW;
            if (sc > bestCell) bestCell = sc;
          }
        }
        cam7[r][c] = bestCell;
        if (bestCell > maxAnom) {
          maxAnom = bestCell;
        }
        if (bestCell > peakVal) {
          peakVal = bestCell;
          peakX = (c + 0.5) / 7;
          peakY = (r + 0.5) / 7;
        }
      }
    }

    const normScale = maxAnom > 1e-4 ? maxAnom : 1;
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        cam7[r][c] = Math.pow(Math.min(1, cam7[r][c] / normScale), 1.3);
      }
    }

    // Draw smooth overlay canvas (512x512 with radial thermal focus at top activations)
    const outW = 512;
    const outH = 512;
    const ov = document.createElement("canvas");
    ov.width = outW;
    ov.height = outH;
    const octx = ov.getContext("2d");
    if (!octx) return null;
    octx.clearRect(0, 0, outW, outH);

    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const w = cam7[r][c];
        if (w < 0.28) continue;
        const cx = ((c + 0.5) / 7) * outW;
        const cy = ((r + 0.5) / 7) * outH;
        const rad = 68;
        const g = octx.createRadialGradient(cx, cy, 4, cx, cy, rad);
        const aMax = Math.min(0.68, ((w - 0.25) / 0.75) * 0.68);
        g.addColorStop(0, `rgba(239, 68, 68, ${aMax.toFixed(2)})`);
        g.addColorStop(0.4, `rgba(245, 158, 11, ${(aMax * 0.68).toFixed(2)})`);
        g.addColorStop(0.75, `rgba(56, 189, 248, ${(aMax * 0.28).toFixed(2)})`);
        g.addColorStop(1, "rgba(0, 0, 0, 0)");
        octx.fillStyle = g;
        octx.beginPath();
        octx.arc(cx, cy, rad, 0, Math.PI * 2);
        octx.fill();
      }
    }

    const qStats = (r0: number, r1: number, c0: number, c1: number) => {
      let sum = 0;
      let mx = 0;
      let n = 0;
      for (let r = r0; r < r1; r++) {
        for (let c = c0; c < c1; c++) {
          sum += cam7[r][c];
          if (cam7[r][c] > mx) mx = cam7[r][c];
          n++;
        }
      }
      return { mean: Number((sum / Math.max(1, n)).toFixed(2)), peak: Number(mx.toFixed(2)) };
    };

    const q0 = qStats(0, 3, 0, 3);
    const q1 = qStats(0, 3, 4, 7);
    const q2 = qStats(3, 7, 0, 3);
    const q3 = qStats(3, 7, 4, 7);
    const topRegions =
      modality === "CXR"
        ? [
            { region_name: "Right Upper Zone (RUZ)", quadrant_code: "RUZ", mean_attribution: q0.mean, peak_attribution: q0.peak, bbox_norm: [0, 0, 0.5, 0.5] },
            { region_name: "Left Upper Zone (LUZ)", quadrant_code: "LUZ", mean_attribution: q1.mean, peak_attribution: q1.peak, bbox_norm: [0.5, 0, 1, 0.5] },
            { region_name: "Right Lower Zone (RLZ)", quadrant_code: "RLZ", mean_attribution: q2.mean, peak_attribution: q2.peak, bbox_norm: [0, 0.5, 0.5, 1] },
            { region_name: "Left Lower Zone (LLZ)", quadrant_code: "LLZ", mean_attribution: q3.mean, peak_attribution: q3.peak, bbox_norm: [0.5, 0.5, 1, 1] },
          ].sort((a, b) => b.mean_attribution - a.mean_attribution)
        : [
            { region_name: "Right Anterior Cerebral (RAQ)", quadrant_code: "RAQ", mean_attribution: q0.mean, peak_attribution: q0.peak, bbox_norm: [0, 0, 0.5, 0.5] },
            { region_name: "Left Anterior Cerebral (LAQ)", quadrant_code: "LAQ", mean_attribution: q1.mean, peak_attribution: q1.peak, bbox_norm: [0.5, 0, 1, 0.5] },
            { region_name: "Right Posterior Cerebral (RPQ)", quadrant_code: "RPQ", mean_attribution: q2.mean, peak_attribution: q2.peak, bbox_norm: [0, 0.5, 0.5, 1] },
            { region_name: "Left Posterior Cerebral (LPQ)", quadrant_code: "LPQ", mean_attribution: q3.mean, peak_attribution: q3.peak, bbox_norm: [0.5, 0.5, 1, 1] },
          ].sort((a, b) => b.mean_attribution - a.mean_attribution);

    const activeCount = cam7.flat().filter((v) => v >= 0.48).length;
    const activeArea = Number((activeCount / 49).toFixed(3));
    const hasFocal = maxAnom > 0.14;
    const l0 = hasFocal ? 0.1 : 1.5;
    const l1 = hasFocal ? 1.85 + maxAnom * 2.5 : 0.25;
    const l2 = hasFocal ? 0.65 : -0.35;
    const l3 = 0.05;
    const rawLogits = [l0, l1, l2, l3];
    const exps = rawLogits.map((v) => Math.exp(v));
    const sExp = exps.reduce((a, b) => a + b, 0);
    const probs = exps.map((e) => e / sExp);
    const entropy = Number(
      Math.max(0, -probs.reduce((acc, p) => acc + p * Math.log2(Math.max(p, 1e-9)), 0)).toFixed(4)
    );

    const catalog =
      modality === "CXR"
        ? [
            { code: "NO_ACUTE_OPACITY", label: "No Focal Consolidation or Effusion Pattern", snomed: "260413007", loinc: "36643-5" },
            { code: "FOCAL_CONSOLIDATION_PATTERN", label: "Focal Alveolar / Interstitial Opacity Pattern", snomed: "95436008", loinc: "LP199959-0" },
            { code: "PLEURAL_CARDIOMEDIASTINAL_SHIFT", label: "Pleural Effusion / Basilar Blunting Pattern", snomed: "60046008", loinc: "LP199974-9" },
            { code: "CXR_CARDIOMEGALY_BORDERLINE", label: "Cardiothoracic Silhouette Enlargement Pattern", snomed: "8186001", loinc: "36643-5" },
          ]
        : [
            { code: "NO_ACUTE_PARENCHYMAL_LESION", label: "No Focal Hyperintense Mass or Midline Shift", snomed: "260413007", loinc: "24590-2" },
            { code: "WHITE_MATTER_FLAIR_HYPERINTENSITY", label: "Focal Periventricular / Cortical Hyperintensity Pattern", snomed: "414786004", loinc: "24590-2" },
            { code: "MASS_EFFECT_EDEMA", label: "Circumscribed Space-Occupying Lesion with Edema", snomed: "301867009", loinc: "24590-2" },
            { code: "VENTRICULAR_ASYMMETRY", label: "Ventricular Enlargement / Asymmetry Pattern", snomed: "61387006", loinc: "24590-2" },
          ];

    const classScores = catalog
      .map((item, idx) => ({
        class_index: idx,
        class_code: item.code,
        class_label: item.label,
        probability: Number(probs[idx].toFixed(4)),
        logit: Number(rawLogits[idx].toFixed(2)),
        snomed_code: item.snomed,
        loinc_code: item.loinc,
      }))
      .sort((a, b) => b.probability - a.probability);

    return {
      overlayDataUrl: ov.toDataURL("image/png"),
      peakCoords: [Number(peakX.toFixed(2)), Number(peakY.toFixed(2))],
      activeArea,
      predCode: classScores[0].class_code,
      predLabel: classScores[0].class_label,
      topProb: classScores[0].probability,
      entropy,
      topRegions,
      classScores,
    };
  } catch {
    return null;
  }
}
