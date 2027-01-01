use axum::{
    body::Body,
    http::{header, Request, StatusCode},
};
use http_body_util::BodyExt;
use omnimed_backend_rust::{
    build_app_router,
    config::AppConfig,
    db::{ensure_research_telemetry_columns, init_db},
    models::{InternalAiResponse, InternalIcuPredictResponse},
    routes::AppState,
};
use serde_json::{json, Value};
use std::sync::Arc;
use tempfile::TempDir;
use tower::ServiceExt;

async fn setup_test_app() -> (axum::Router, TempDir) {
    let (app, temp_dir, _) = setup_test_app_with_db().await;
    (app, temp_dir)
}

async fn setup_test_app_with_db() -> (axum::Router, TempDir, sqlx::SqlitePool) {
    let temp_dir = TempDir::new().expect("Failed to create temp dir");
    let mut cfg = AppConfig::from_env();
    cfg.database_url = "sqlite::memory:".to_string();
    cfg.storage_dir = temp_dir.path().join("storage");
    cfg.bootstrap_admin_email = "admin@omnimed-insight.local".to_string();
    cfg.bootstrap_admin_password = "AdminTestPassword!2026".to_string();
    cfg.seed_synthetic_demo = true;

    let pool = init_db(&cfg).await.expect("Failed to init test DB");
    let client = reqwest::Client::new();
    let state = Arc::new(AppState {
        db: pool.clone(),
        config: cfg,
        http_client: client,
    });

    (build_app_router(state), temp_dir, pool)
}

async fn login_as(app: &axum::Router, email: &str, password: &str) -> (String, String) {
    let req = Request::builder()
        .method("POST")
        .uri("/api/auth/login")
        .header(header::CONTENT_TYPE, "application/json")
        .body(Body::from(
            serde_json::to_vec(&json!({
                "email": email,
                "password": password
            }))
            .unwrap(),
        ))
        .unwrap();

    let resp = app.clone().oneshot(req).await.unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let bytes = resp.into_body().collect().await.unwrap().to_bytes();
    let body: Value = serde_json::from_slice(&bytes).unwrap();
    let token = body["session_token"].as_str().unwrap().to_string();
    let csrf = body["csrf_token"].as_str().unwrap().to_string();
    (token, csrf)
}

#[tokio::test]
async fn test_health_and_authentication_lifecycle() {
    let (app, _tmp) = setup_test_app().await;

    // 1. Health endpoint
    let req = Request::builder()
        .uri("/health")
        .body(Body::empty())
        .unwrap();
    let resp = app.clone().oneshot(req).await.unwrap();
    assert_eq!(resp.status(), StatusCode::OK);

    // 2. Reject invalid credentials
    let bad_login = Request::builder()
        .method("POST")
        .uri("/api/auth/login")
        .header(header::CONTENT_TYPE, "application/json")
        .body(Body::from(
            serde_json::to_vec(&json!({
                "email": "clinician@omnimed-insight.local",
                "password": "WrongPassword123"
            }))
            .unwrap(),
        ))
        .unwrap();
    let bad_resp = app.clone().oneshot(bad_login).await.unwrap();
    assert_eq!(bad_resp.status(), StatusCode::UNAUTHORIZED);

    // 3. Valid login & session check
    let (token, _csrf) = login_as(&app, "clinician@omnimed-insight.local", "Clinician!2026").await;

    let me_req = Request::builder()
        .uri("/api/auth/me")
        .header(header::AUTHORIZATION, format!("Bearer {}", token))
        .body(Body::empty())
        .unwrap();
    let me_resp = app.clone().oneshot(me_req).await.unwrap();
    assert_eq!(me_resp.status(), StatusCode::OK);

    // 4. Logout revokes session immediately
    let logout_req = Request::builder()
        .method("POST")
        .uri("/api/auth/logout")
        .header(header::AUTHORIZATION, format!("Bearer {}", token))
        .body(Body::empty())
        .unwrap();
    let logout_resp = app.clone().oneshot(logout_req).await.unwrap();
    assert_eq!(logout_resp.status(), StatusCode::OK);

    let after_logout_req = Request::builder()
        .uri("/api/auth/me")
        .header(header::AUTHORIZATION, format!("Bearer {}", token))
        .body(Body::empty())
        .unwrap();
    let after_resp = app.clone().oneshot(after_logout_req).await.unwrap();
    assert_eq!(after_resp.status(), StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn test_cross_patient_idor_prevention_and_rbac_boundaries() {
    let (app, _tmp) = setup_test_app().await;

    let (clin_token, _) = login_as(&app, "clinician@omnimed-insight.local", "Clinician!2026").await;
    let (ro_token, _) = login_as(&app, "readonly@omnimed-insight.local", "Readonly!2026").await;
    let (admin_token, _) =
        login_as(&app, "admin@omnimed-insight.local", "AdminTestPassword!2026").await;

    // 1. Clinician can access assigned patient `pat-synth-001`
    let ok_pat_req = Request::builder()
        .uri("/api/patients/pat-synth-001")
        .header(header::AUTHORIZATION, format!("Bearer {}", clin_token))
        .body(Body::empty())
        .unwrap();
    let ok_pat_resp = app.clone().oneshot(ok_pat_req).await.unwrap();
    assert_eq!(ok_pat_resp.status(), StatusCode::OK);

    // 2. Clinician is BLOCKED (403 Forbidden) from unassigned patient `pat-synth-003` (IDOR check)
    let idor_req = Request::builder()
        .uri("/api/patients/pat-synth-003")
        .header(header::AUTHORIZATION, format!("Bearer {}", clin_token))
        .body(Body::empty())
        .unwrap();
    let idor_resp = app.clone().oneshot(idor_req).await.unwrap();
    assert_eq!(idor_resp.status(), StatusCode::FORBIDDEN);

    // 3. Clinician cannot access Admin user management endpoint
    let admin_ep_req = Request::builder()
        .uri("/api/admin/users")
        .header(header::AUTHORIZATION, format!("Bearer {}", clin_token))
        .body(Body::empty())
        .unwrap();
    let admin_ep_resp = app.clone().oneshot(admin_ep_req).await.unwrap();
    assert_eq!(admin_ep_resp.status(), StatusCode::FORBIDDEN);

    // 4. Read-only user cannot create a clinical case
    let ro_create_req = Request::builder()
        .method("POST")
        .uri("/api/cases")
        .header(header::AUTHORIZATION, format!("Bearer {}", ro_token))
        .header(header::CONTENT_TYPE, "application/json")
        .body(Body::from(
            serde_json::to_vec(&json!({
                "patient_id": "pat-synth-001",
                "encounter_type": "Consult",
                "modality": "CXR",
                "body_part": "CHEST",
                "chief_complaint": "Test",
                "clinical_history": "Test",
                "priority": "ROUTINE"
            }))
            .unwrap(),
        ))
        .unwrap();
    let ro_create_resp = app.clone().oneshot(ro_create_req).await.unwrap();
    assert_eq!(ro_create_resp.status(), StatusCode::FORBIDDEN);

    // 5. Verify Audit Log recorded the RBAC_DENIED event
    let audit_req = Request::builder()
        .uri("/api/admin/audit-logs")
        .header(header::AUTHORIZATION, format!("Bearer {}", admin_token))
        .body(Body::empty())
        .unwrap();
    let audit_resp = app.clone().oneshot(audit_req).await.unwrap();
    assert_eq!(audit_resp.status(), StatusCode::OK);
    let audit_bytes = audit_resp.into_body().collect().await.unwrap().to_bytes();
    let audit_json: Value = serde_json::from_slice(&audit_bytes).unwrap();
    let logs = audit_json["audit_logs"].as_array().unwrap();
    assert!(logs
        .iter()
        .any(|l| l["event_action"] == "UNAUTHORIZED_PATIENT_ACCESS_ATTEMPT"));
}

#[tokio::test]
async fn test_report_drafting_clinician_review_and_fhir_r4_bundle() {
    let (app, _tmp) = setup_test_app().await;

    let (clin_token, _) = login_as(&app, "clinician@omnimed-insight.local", "Clinician!2026").await;
    let (rev_token, _) = login_as(&app, "reviewer@omnimed-insight.local", "Reviewer!2026").await;

    // 1. Clinician generates evidence-grounded report draft for case-synth-001
    let draft_req = Request::builder()
        .method("POST")
        .uri("/api/cases/case-synth-001/reports/draft")
        .header(header::AUTHORIZATION, format!("Bearer {}", clin_token))
        .header(header::CONTENT_TYPE, "application/json")
        .body(Body::from(
            serde_json::to_vec(&json!({
                "clinician_context_note": "Correlate right basilar crackles with radiographic findings."
            }))
            .unwrap(),
        ))
        .unwrap();
    let draft_resp = app.clone().oneshot(draft_req).await.unwrap();
    assert_eq!(draft_resp.status(), StatusCode::CREATED);
    let draft_bytes = draft_resp.into_body().collect().await.unwrap().to_bytes();
    let draft_json: Value = serde_json::from_slice(&draft_bytes).unwrap();
    let report_id = draft_json["report"]["id"].as_str().unwrap().to_string();
    assert_eq!(draft_json["report"]["status"], "DRAFT_PENDING_REVIEW");

    // 2. Reviewer approves the draft with sign-off attestation
    let review_req = Request::builder()
        .method("POST")
        .uri(format!("/api/reports/{}/review", report_id))
        .header(header::AUTHORIZATION, format!("Bearer {}", rev_token))
        .header(header::CONTENT_TYPE, "application/json")
        .body(Body::from(
            serde_json::to_vec(&json!({
                "decision": "APPROVE",
                "reviewer_notes": "Reviewed sourced observations and phantom imaging. Approved for clinical record."
            }))
            .unwrap(),
        ))
        .unwrap();
    let review_resp = app.clone().oneshot(review_req).await.unwrap();
    assert_eq!(review_resp.status(), StatusCode::OK);
    let rev_bytes = review_resp.into_body().collect().await.unwrap().to_bytes();
    let rev_json: Value = serde_json::from_slice(&rev_bytes).unwrap();
    assert_eq!(rev_json["report"]["status"], "APPROVED");

    // 3. Validate FHIR R4 Bundle generation
    let fhir_req = Request::builder()
        .uri("/api/cases/case-synth-001/fhir-bundle")
        .header(header::AUTHORIZATION, format!("Bearer {}", clin_token))
        .body(Body::empty())
        .unwrap();
    let fhir_resp = app.clone().oneshot(fhir_req).await.unwrap();
    assert_eq!(fhir_resp.status(), StatusCode::OK);
    let fhir_bytes = fhir_resp.into_body().collect().await.unwrap().to_bytes();
    let fhir_json: Value = serde_json::from_slice(&fhir_bytes).unwrap();
    assert_eq!(fhir_json["bundle"]["resourceType"], "Bundle");
    assert_eq!(fhir_json["validation"]["is_valid_r4_structure"], true);
}

#[tokio::test]
async fn test_icu_stays_listing_and_rbac_boundaries() {
    let (app, _tmp) = setup_test_app().await;

    let (clin_token, _) = login_as(&app, "clinician@omnimed-insight.local", "Clinician!2026").await;
    let (admin_token, _) = login_as(&app, "admin@omnimed-insight.local", "AdminTestPassword!2026").await;

    // 1. Clinician only sees authorized assigned patient stays (stay-synth-001 and 002), not 003
    let req = Request::builder()
        .uri("/api/icu/stays")
        .header(header::AUTHORIZATION, format!("Bearer {}", clin_token))
        .body(Body::empty())
        .unwrap();
    let resp = app.clone().oneshot(req).await.unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let bytes = resp.into_body().collect().await.unwrap().to_bytes();
    let body: Value = serde_json::from_slice(&bytes).unwrap();
    let stays = body["stays"].as_array().unwrap();
    assert_eq!(stays.len(), 3);
    let stay_ids: Vec<&str> = stays.iter().map(|s| s["stay_id"].as_str().unwrap()).collect();
    assert!(stay_ids.contains(&"stay-synth-001"));
    assert!(stay_ids.contains(&"stay-synth-002"));
    assert!(stay_ids.contains(&"stay-synth-004"));
    assert!(!stay_ids.contains(&"stay-synth-003"));

    // 2. Admin sees all 4 stays across departments
    let admin_req = Request::builder()
        .uri("/api/icu/stays")
        .header(header::AUTHORIZATION, format!("Bearer {}", admin_token))
        .body(Body::empty())
        .unwrap();
    let admin_resp = app.clone().oneshot(admin_req).await.unwrap();
    assert_eq!(admin_resp.status(), StatusCode::OK);
    let admin_bytes = admin_resp.into_body().collect().await.unwrap().to_bytes();
    let admin_body: Value = serde_json::from_slice(&admin_bytes).unwrap();
    assert_eq!(admin_body["stays"].as_array().unwrap().len(), 4);
}

#[tokio::test]
async fn test_icu_workspace_idor_and_alert_lifecycle() {
    let (app, _tmp, db) = setup_test_app_with_db().await;

    // The real model raises no alert for the seeded patients, so add one to act on.
    sqlx::query(
        r#"
        INSERT INTO icu_alerts (
            id, prediction_id, stay_id, patient_id, risk_tier, risk_score,
            alert_time, status, created_at
        ) VALUES (
            'alert-test-001', 'pred-synth-001', 'stay-synth-001', 'pat-synth-001',
            'HIGH', 0.03, '2026-11-10T16:00:00Z', 'TRIGGERED', '2026-11-10T16:00:00Z'
        )
        "#,
    )
    .execute(&db)
    .await
    .unwrap();

    let (clin_token, _) = login_as(&app, "clinician@omnimed-insight.local", "Clinician!2026").await;
    let (rev_token, _) = login_as(&app, "reviewer@omnimed-insight.local", "Reviewer!2026").await;
    let (read_token, _) = login_as(&app, "readonly@omnimed-insight.local", "Readonly!2026").await;

    // 1. Cross-patient IDOR protection: Clinician cannot access unassigned stay-synth-003
    let idor_req = Request::builder()
        .uri("/api/icu/stays/stay-synth-003")
        .header(header::AUTHORIZATION, format!("Bearer {}", clin_token))
        .body(Body::empty())
        .unwrap();
    let idor_resp = app.clone().oneshot(idor_req).await.unwrap();
    assert_eq!(idor_resp.status(), StatusCode::FORBIDDEN);

    // 2. Clinician accesses assigned stay-synth-001
    let ws_req = Request::builder()
        .uri("/api/icu/stays/stay-synth-001")
        .header(header::AUTHORIZATION, format!("Bearer {}", clin_token))
        .body(Body::empty())
        .unwrap();
    let ws_resp = app.clone().oneshot(ws_req).await.unwrap();
    assert_eq!(ws_resp.status(), StatusCode::OK);
    let ws_bytes = ws_resp.into_body().collect().await.unwrap().to_bytes();
    let ws_body: Value = serde_json::from_slice(&ws_bytes).unwrap();
    assert_eq!(ws_body["stay"]["id"], "stay-synth-001");
    assert!(ws_body["observations"].as_array().unwrap().len() >= 14);
    assert!(ws_body["predictions"].as_array().unwrap().len() >= 1);
    assert_eq!(ws_body["alerts"].as_array().unwrap().len(), 1);
    let first_pred = &ws_body["predictions"][0];
    assert!(first_pred["calibration_method"].is_string());
    assert!(first_pred.get("ece_score").is_some());
    assert!(first_pred.get("calibrated_threshold").is_some());
    assert!(first_pred["monotone_constraints_active"].is_boolean());
    let pred_bins: Vec<Value> =
        serde_json::from_str(first_pred["reliability_bins_json"].as_str().unwrap()).unwrap();
    assert!(pred_bins.iter().all(|b| b.get("avg_confidence").is_some()));
    assert!(ws_body["active_model"]["calibration_method"].is_string());
    assert!(ws_body["active_model"]["monotone_constraints_active"].is_boolean());

    // 3. Readonly user blocked from acknowledging alert
    let ro_ack = Request::builder()
        .method("POST")
        .uri("/api/icu/alerts/alert-test-001/acknowledge")
        .header(header::AUTHORIZATION, format!("Bearer {}", read_token))
        .header(header::CONTENT_TYPE, "application/json")
        .body(Body::from(
            serde_json::to_vec(&json!({ "notes": "Readonly attempt" })).unwrap(),
        ))
        .unwrap();
    let ro_resp = app.clone().oneshot(ro_ack).await.unwrap();
    assert_eq!(ro_resp.status(), StatusCode::FORBIDDEN);

    // 4. Reviewer acknowledges alert-test-001
    let ack_req = Request::builder()
        .method("POST")
        .uri("/api/icu/alerts/alert-test-001/acknowledge")
        .header(header::AUTHORIZATION, format!("Bearer {}", rev_token))
        .header(header::CONTENT_TYPE, "application/json")
        .body(Body::from(
            serde_json::to_vec(&json!({
                "notes": "Clinician attending notified; blood cultures and fluid resuscitation initiated."
            }))
            .unwrap(),
        ))
        .unwrap();
    let ack_resp = app.clone().oneshot(ack_req).await.unwrap();
    assert_eq!(ack_resp.status(), StatusCode::OK);
    let ack_bytes = ack_resp.into_body().collect().await.unwrap().to_bytes();
    let ack_body: Value = serde_json::from_slice(&ack_bytes).unwrap();
    assert_eq!(ack_body["status"], "ACKNOWLEDGED");

    // 5. Model registry returns validated LightGBM model
    let mod_req = Request::builder()
        .uri("/api/icu/models")
        .header(header::AUTHORIZATION, format!("Bearer {}", clin_token))
        .body(Body::empty())
        .unwrap();
    let mod_resp = app.clone().oneshot(mod_req).await.unwrap();
    assert_eq!(mod_resp.status(), StatusCode::OK);
    let mod_bytes = mod_resp.into_body().collect().await.unwrap().to_bytes();
    let mod_body: Value = serde_json::from_slice(&mod_bytes).unwrap();
    assert!(mod_body["total"].as_i64().unwrap() >= 1);
    assert_eq!(mod_body["models"][0]["model_id"], "omnimed-icu-lightgbm-v1");
    assert_eq!(mod_body["models"][0]["prediction_horizon"], "6_to_12_hours");
    assert!(mod_body["models"][0]["calibration_method"].is_string());
    assert!(mod_body["models"][0].get("ece_score").is_some());
    assert!(mod_body["models"][0].get("calibrated_threshold").is_some());
    assert!(mod_body["models"][0]["monotone_constraints_active"].is_boolean());
    let model_bins: Vec<Value> = serde_json::from_str(
        mod_body["models"][0]["reliability_bins_json"]
            .as_str()
            .unwrap(),
    )
    .unwrap();
    assert!(model_bins.iter().all(|b| b.get("empirical_accuracy").is_some()));
}

#[tokio::test]
async fn test_research_telemetry_serde_defaults_and_idempotent_column_upgrade() {
    // 1. Verify legacy InternalAiResponse & InternalIcuPredictResponse payloads parse with defaults
    let legacy_ai_json = json!({
        "job_id": "job-1",
        "image_id": "img-1",
        "status": "COMPLETED",
        "model_id": "omnimed-densenet121-xai",
        "model_version": "1.0",
        "model_architecture": "DenseNet-121",
        "calibration_status": "RESEARCH_UNVERIFIED",
        "execution_device": "cpu",
        "inference_duration_ms": 12.0,
        "modality": "CXR",
        "image_metadata": {},
        "predicted_class_code": "CXR_NO_ACUTE_FINDING",
        "predicted_class_label": "Normal",
        "predicted_probability": 0.65,
        "shannon_entropy": 1.1,
        "uncertainty_level": "MODERATE",
        "uncertainty_reason": "Test",
        "class_scores": [],
        "xai": {},
        "limitations": [],
        "clinical_safety_notice": "Decision support only."
    });
    let parsed_ai: InternalAiResponse = serde_json::from_value(legacy_ai_json).unwrap();
    assert_eq!(parsed_ai.calibration_method, "NONE_UNCALIBRATED");
    assert_eq!(
        parsed_ai.checkpoint_data_provenance,
        "UNINITIALIZED_RESEARCH_BACKBONE"
    );
    assert!(parsed_ai.reliability_bins.is_empty());

    let legacy_icu_json = json!({
        "stay_id": "stay-1",
        "patient_id": "pat-1",
        "prediction_time": "ICU Hour 1",
        "prediction_horizon": "6_to_12_hours",
        "risk_score": 0.12,
        "risk_tier": "MODERATE",
        "model_id": "omnimed-icu-lightgbm-v1",
        "model_version": "1.0.0",
        "decision_threshold": 0.05,
        "data_quality_status": "ADEQUATE",
        "stale_observations_warning": null,
        "top_shap_attributions": [],
        "vital_signs_summary": {},
        "clinical_disclaimer": "Decision support only."
    });
    let parsed_icu: InternalIcuPredictResponse = serde_json::from_value(legacy_icu_json).unwrap();
    assert_eq!(parsed_icu.calibration_method, "NONE_UNCALIBRATED");
    assert!(!parsed_icu.monotone_constraints_active);
    assert!(parsed_icu.reliability_bins.is_empty());

    let zero_telemetry_json = serde_json::json!({
        "stay_id": "stay-zero",
        "patient_id": "pat-zero",
        "prediction_time": "ICU Hour 6",
        "prediction_horizon": "6_to_12_hours",
        "risk_score": 0.0,
        "risk_tier": "LOW",
        "model_id": "omnimed-icu-v1",
        "model_version": "1.0.0",
        "decision_threshold": 0.0,
        "calibration_method": "ISOTONIC_CALIBRATION",
        "ece_score": 0.0,
        "calibrated_threshold": 0.0,
        "monotone_constraints_active": true,
        "data_quality_status": "ADEQUATE",
        "top_shap_attributions": [],
        "vital_signs_summary": {},
        "clinical_disclaimer": "Decision support only."
    });
    let parsed_zero: InternalIcuPredictResponse =
        serde_json::from_value(zero_telemetry_json).unwrap();
    assert_eq!(parsed_zero.ece_score, Some(0.0));
    assert_eq!(parsed_zero.calibrated_threshold, Some(0.0));

    // 2. Verify ensure_research_telemetry_columns upgrades legacy SQLite tables idempotently
    let pool = sqlx::sqlite::SqlitePoolOptions::new()
        .connect("sqlite::memory:")
        .await
        .unwrap();
    sqlx::query("CREATE TABLE analysis_jobs (id TEXT PRIMARY KEY, calibration_status TEXT NOT NULL)")
        .execute(&pool)
        .await
        .unwrap();
    sqlx::query("CREATE TABLE icu_predictions (id TEXT PRIMARY KEY, risk_score REAL NOT NULL)")
        .execute(&pool)
        .await
        .unwrap();
    sqlx::query("CREATE TABLE icu_models (id TEXT PRIMARY KEY, model_id TEXT NOT NULL)")
        .execute(&pool)
        .await
        .unwrap();

    ensure_research_telemetry_columns(&pool).await.unwrap();
    // Second run must be a no-op and succeed idempotently
    ensure_research_telemetry_columns(&pool).await.unwrap();
}

#[tokio::test]
async fn test_seeded_icu_predictions_match_the_seeded_observations() {
    let (_app, _tmp, db) = setup_test_app_with_db().await;
    let inputs: Value = serde_json::from_str(include_str!(
        "../../ai-service-python/icu_pipeline/seed_inputs.json"
    ))
    .unwrap();
    let outputs: Value =
        serde_json::from_str(include_str!("../assets/icu_seed_predictions.json")).unwrap();

    for (input, output) in inputs["backend"]
        .as_array()
        .unwrap()
        .iter()
        .zip(outputs.as_array().unwrap())
    {
        let stay_id = input["stay_id"].as_str().unwrap();
        assert_eq!(output["stay_id"], stay_id);

        // If this fails: update seed_inputs.json, then run icu_pipeline.build_seed_predictions.
        let rows: Vec<(i64, String, f64)> = sqlx::query_as(
            "SELECT iculos_hour, variable_name, valuenum FROM icu_observations WHERE stay_id = ? ORDER BY iculos_hour, rowid",
        )
        .bind(stay_id)
        .fetch_all(&db)
        .await
        .unwrap();
        let expected: Vec<(i64, String, f64)> =
            serde_json::from_value(input["observations"].clone()).unwrap();
        assert_eq!(rows.len(), expected.len(), "{stay_id}");
        for (row, want) in rows.iter().zip(&expected) {
            assert!(
                row.0 == want.0 && row.1 == want.1 && (row.2 - want.2).abs() < 1e-9,
                "{stay_id}: {row:?} != {want:?}"
            );
        }

        let (score, tier): (f64, String) =
            sqlx::query_as("SELECT risk_score, risk_tier FROM icu_predictions WHERE stay_id = ?")
                .bind(stay_id)
                .fetch_one(&db)
                .await
                .unwrap();
        assert_eq!(score, output["risk_score"].as_f64().unwrap());

        // The "not measured" mark must survive the trip through the backend.
        let (shap,): (String,) =
            sqlx::query_as("SELECT shap_attributions_json FROM icu_predictions WHERE stay_id = ?")
                .bind(stay_id)
                .fetch_one(&db)
                .await
                .unwrap();
        let shap: Value = serde_json::from_str(&shap).unwrap();
        for (stored, want) in shap
            .as_array()
            .unwrap()
            .iter()
            .zip(output["top_shap_attributions"].as_array().unwrap())
        {
            assert!(want["measured"].is_boolean());
            assert_eq!(stored["measured"], want["measured"]);
        }
        assert_eq!(tier, output["risk_tier"].as_str().unwrap());
    }
}
