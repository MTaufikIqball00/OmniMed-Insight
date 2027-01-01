//! Teks bahasa Indonesia untuk draf laporan.
//!
//! Label pola, area, dan pemeriksaan harus sama dengan
//! `frontend/src/lib/plainLanguage.ts`; kesamaannya dijaga oleh
//! `frontend/__tests__/behavior.test.mjs`.

pub fn finding<'a>(code: &str, fallback: &'a str) -> &'a str {
    match code {
        "CXR_NO_ACUTE_FINDING" => "Tidak ada pola mencurigakan di paru",
        "CXR_PARENCHYMAL_OPACITY" => "Bercak putih di jaringan paru",
        "CXR_PLEURAL_EFFUSION" => "Kemungkinan cairan di sekitar paru",
        "CXR_CARDIOMEGALY_BORDERLINE" => "Bayangan jantung tampak lebih besar",
        "MRI_UNREMARKABLE_PARENCHYMA" => "Tidak ada pola mencurigakan di otak",
        "MRI_FLAIR_HYPERINTENSITY" => "Bintik terang di jaringan otak",
        "MRI_MASS_EFFECT_EDEMA" => "Area menyerupai benjolan dengan bengkak",
        "MRI_VENTRICULAR_ASYMMETRY" => "Rongga cairan otak tampak melebar / tidak simetris",
        _ => fallback,
    }
}

pub fn region<'a>(code: &str, fallback: &'a str) -> &'a str {
    match code {
        "RUQ" => "paru kanan atas",
        "LUQ" => "paru kiri atas",
        "RLQ" => "paru kanan bawah",
        "LLQ" => "paru kiri bawah",
        "RAQ" => "otak kanan depan",
        "LAQ" => "otak kiri depan",
        "RPQ" => "otak kanan belakang",
        "LPQ" => "otak kiri belakang",
        _ => fallback,
    }
}

pub fn lab_name<'a>(loinc: &str, fallback: &'a str) -> &'a str {
    match loinc {
        "8310-5" => "Suhu tubuh",
        "59408-5" | "2708-6" => "Kadar oksigen",
        "1988-5" => "CRP (tanda peradangan)",
        "6690-2" => "Sel darah putih",
        "8480-6" => "Tekanan darah atas",
        "8462-4" => "Tekanan darah bawah",
        "8867-4" => "Denyut jantung",
        "9279-1" => "Laju napas",
        _ => fallback,
    }
}

pub fn interpretation(raw: &str) -> &str {
    let code = raw.trim().to_uppercase().replace(' ', "_");
    if code.starts_with("NORMAL") || code.starts_with("WITHIN") {
        "normal"
    } else if code.starts_with("BORDERLINE_LOW") {
        "sedikit di bawah normal"
    } else if code.starts_with("BORDERLINE_HIGH") {
        "sedikit di atas normal"
    } else if code.starts_with("LOW") {
        "di bawah normal"
    } else if code.starts_with("HIGH") || code.starts_with("ELEVATED") {
        "di atas normal"
    } else {
        raw
    }
}

pub fn modality(code: &str) -> &str {
    match code {
        "CXR" => "rontgen dada",
        "MRI" => "MRI otak",
        other => other,
    }
}

pub fn sex(code: &str) -> &str {
    match code {
        "male" => "laki-laki",
        "female" => "perempuan",
        _ => "lainnya",
    }
}

pub fn priority(code: &str) -> &str {
    match code {
        "ROUTINE" => "biasa",
        "URGENT" => "segera",
        "STAT" => "darurat",
        other => other,
    }
}

pub fn uncertainty(level: &str) -> &str {
    match level {
        "LOW" => "AI cukup yakin dengan pilihannya",
        "MODERATE" => "AI agak ragu",
        "HIGH_UNCERTAINTY" => "AI sangat ragu",
        other => other,
    }
}

pub fn provenance(code: &str) -> &str {
    match code {
        "EXTERNAL_CLINICAL_COHORT" => "dilatih dengan data klinis",
        "SYNTHETIC_BENCHMARK_FIXTURE" => "dilatih dengan gambar buatan, bukan foto pasien",
        _ => "belum dilatih untuk mengenali penyakit",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn interpretation_handles_seeded_and_free_text_values() {
        assert_eq!(interpretation("HIGH (Febrile - Synthetic)"), "di atas normal");
        assert_eq!(interpretation("BORDERLINE_LOW (Synthetic)"), "sedikit di bawah normal");
        assert_eq!(interpretation("WITHIN_REFERENCE (Synthetic)"), "normal");
        assert_eq!(interpretation("perlu diulang"), "perlu diulang");
    }
}
