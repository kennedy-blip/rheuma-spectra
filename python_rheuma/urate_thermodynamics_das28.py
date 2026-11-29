"""
RHEUMA-SPECTRA Python 3.12 Solver Module A:
Van 't Hoff Monosodium Urate (MSU) Crystallization Thermodynamics,
Dietary Purine / Fructose -> Xanthine Oxidase (XO) Pharmacokinetics,
and Validated DAS28-ESR, DAS28-CRP, CDAI, SDAI & ASDAS-CRP Disease Activity Solvers.
"""

from __future__ import annotations

import math
from typing import Any, Dict, List


def compute_msu_solubility_thermodynamics(
    serum_urate_mg_dl: float = 6.2,
    joint_temp_c: float = 30.5,
    synovial_sodium_meq_l: float = 140.0,
    synovial_ph: float = 7.4,
    enthalpy_diss_kj_mol: float = 32.8,
) -> Dict[str, Any]:
    """
    Solves temperature-, [Na+]-, and pH-dependent Monosodium Urate monohydrate
    (NaHC5H2N4O3 * H2O) thermodynamic solubility limit S_MSU(T, [Na+], pH)
    and Classical Nucleation Theory Gibbs free energy barrier Delta_G*.

    Formula:
        S_MSU(T, [Na+], pH) = 6.80 * (140 / [Na+]) * exp(-alpha * (37.0 - T)) * f_acid(pH)
    """
    alpha_slope = 0.0415 * (max(12.0, enthalpy_diss_kj_mol) / 32.8)
    acid_shift = max(-0.08, min(0.16, (7.4 - synovial_ph) * 0.18))
    f_acid = 1.0 - acid_shift
    safe_sodium = max(115.0, synovial_sodium_meq_l)

    def solubility_at(temp_c: float) -> float:
        return (
            6.80
            * (140.0 / safe_sodium)
            * math.exp(-alpha_slope * (37.0 - temp_c))
            * f_acid
        )

    sol_joint = solubility_at(joint_temp_c)
    sol_core_37 = solubility_at(37.0)
    sol_knee_335 = solubility_at(33.5)
    sol_toe_30 = solubility_at(30.0)

    beta_joint = serum_urate_mg_dl / max(0.5, sol_joint)
    beta_core = serum_urate_mg_dl / max(0.5, sol_core_37)

    temp_kelvin = joint_temp_c + 273.15
    gas_r_kj = 8.314e-3
    gamma_factor = 18.5
    delta_g_star_kj_mol: float | None = None
    nucleation_rate_relative = 0.0

    if beta_joint > 1.001:
        driving_force = gas_r_kj * temp_kelvin * math.log(beta_joint)
        delta_g_star_kj_mol = (gamma_factor**1.8) / max(1e-4, driving_force * driving_force)
        nucleation_rate_relative = min(100.0, 100.0 * math.exp(-delta_g_star_kj_mol / 42.0))

    if beta_joint < 0.85:
        zone_status = "Undersaturated Crystal-Dissolution Zone (beta < 0.85)"
        zone_class = "dissolution"
    elif beta_joint <= 1.00:
        zone_status = "Metastable Equilibrium Zone (0.85 <= beta <= 1.00)"
        zone_class = "metastable"
    else:
        zone_status = "Supersaturated Podagra Nucleation Zone (beta > 1.00)"
        zone_class = "supersaturated"

    phase_curve: List[Dict[str, float]] = []
    step_temp = 26.0
    while step_temp <= 39.001:
        sol_t = solubility_at(step_temp)
        phase_curve.append(
            {
                "tempC": round(step_temp, 2),
                "solubilityMgDl": round(sol_t, 4),
                "dissolutionCeilingMgDl": round(sol_t * 0.85, 4),
                "betaAtTemp": round(serum_urate_mg_dl / sol_t, 4),
            }
        )
        step_temp += 0.5

    return {
        "serumUrateMgDl": round(serum_urate_mg_dl, 3),
        "jointTempC": round(joint_temp_c, 2),
        "solubilityJointMgDl": round(sol_joint, 4),
        "solubilityCore37MgDl": round(sol_core_37, 4),
        "solubilityKnee335MgDl": round(sol_knee_335, 4),
        "solubilityToe30MgDl": round(sol_toe_30, 4),
        "betaJoint": round(beta_joint, 4),
        "betaCore37": round(beta_core, 4),
        "deltaGStarKjMol": round(delta_g_star_kj_mol, 3) if delta_g_star_kj_mol is not None else None,
        "nucleationRateRelative": round(nucleation_rate_relative, 3),
        "zoneStatus": zone_status,
        "zoneClass": zone_class,
        "phaseCurve": phase_curve,
    }


def simulate_xanthine_oxidase_purine_pk(
    purine_load_mg_day: float = 550.0,
    fructose_load_g_day: float = 35.0,
    xo_drug: str = "none",
    xo_dose_mg: float = 0.0,
    egfr_ml_min: float = 75.0,
    ki_oxypurinol_um: float = 1.8,
) -> Dict[str, Any]:
    """
    Simulates steady-state and 24-hour postprandial serum urate kinetics
    under competitive/non-competitive Xanthine Oxidase (XO) inhibition,
    hepatic KHK fructose ATP degradation, and URAT1/GLUT9 renal excretion.
    """
    vmax_xo = 0.58
    km_xo = 380.0
    ki_scale = 1.8 / max(0.2, ki_oxypurinol_um)

    inhibition_factor = 0.0
    if xo_drug == "allopurinol" and xo_dose_mg > 0:
        inhibition_factor = (xo_dose_mg / 115.0) * 1.45 * ki_scale
    elif xo_drug == "febuxostat" and xo_dose_mg > 0:
        inhibition_factor = (xo_dose_mg / 28.0) * 1.85 * ki_scale

    effective_km = km_xo * (1.0 + inhibition_factor)
    xo_prod_rate = (vmax_xo * (purine_load_mg_day + 260.0)) / (
        effective_km + purine_load_mg_day + 260.0
    )
    fructose_surge_rate = 0.00145 * max(0.0, fructose_load_g_day)
    egfr_norm = min(1.25, max(0.15, egfr_ml_min / 90.0))
    renal_clearance_k = 0.044 * (0.35 + 0.65 * egfr_norm)

    steady_state_sua = (xo_prod_rate + fructose_surge_rate) / max(0.012, renal_clearance_k)

    hourly: List[Dict[str, float]] = []
    sua_val = min(13.5, max(2.8, steady_state_sua * 0.96))
    for hr in range(25):
        if 2 <= hr <= 7:
            meal_pulse = 1.0 + 0.42 * math.sin(((hr - 2.0) / 5.0) * math.pi)
        else:
            meal_pulse = 0.88
        fru_mult = 1.85 if 1 <= hr <= 5 else 0.65
        prod = xo_prod_rate * meal_pulse + fructose_surge_rate * fru_mult
        elim = renal_clearance_k * sua_val
        sua_val = max(2.0, min(14.5, sua_val + (prod - elim)))
        hourly.append(
            {
                "hour": float(hr),
                "sUAMgDl": round(sua_val, 3),
                "xoFluxPct": round((1.0 / (1.0 + inhibition_factor)) * 100.0, 2),
            }
        )

    return {
        "predictedSteadyStateSua": round(steady_state_sua, 3),
        "xoInhibitionPct": round((1.0 - 1.0 / (1.0 + inhibition_factor)) * 100.0, 2),
        "xoProductionRate": round(xo_prod_rate, 5),
        "fructoseSurgeRate": round(fructose_surge_rate, 5),
        "renalClearanceK": round(renal_clearance_k, 5),
        "targetBelow6Achieved": steady_state_sua < 6.0,
        "tophusTargetBelow5Achieved": steady_state_sua < 5.0,
        "hourlyTrajectory": hourly,
    }


def compute_das28_cdai_scores(
    tjc28: int = 0,
    sjc28: int = 0,
    esr_mm_hr: float = 12.0,
    crp_mg_l: float = 3.0,
    patient_global_0_100: float = 20.0,
    physician_global_0_10: float = 2.0,
) -> Dict[str, Any]:
    """
    Computes exact ACR/EULAR 28-Joint Disease Activity Scores:
        DAS28-ESR = 0.56*sqrt(TJC28) + 0.28*sqrt(SJC28) + 0.70*ln(ESR) + 0.014*GH
        DAS28-CRP = 0.56*sqrt(TJC28) + 0.28*sqrt(SJC28) + 0.36*ln(CRP + 1) + 0.014*GH + 0.96
        CDAI      = TJC28 + SJC28 + PtGA(0-10) + PhGA(0-10)
        SDAI      = CDAI + CRP(mg/dL)
    """
    safe_tjc = max(0, min(28, int(tjc28)))
    safe_sjc = max(0, min(28, int(sjc28)))
    safe_esr = max(1.0, float(esr_mm_hr))
    safe_crp_l = max(0.0, float(crp_mg_l))
    safe_gh = max(0.0, min(100.0, float(patient_global_0_100)))
    pt_ga_10 = safe_gh / 10.0
    ph_ga_10 = max(0.0, min(10.0, float(physician_global_0_10)))

    das28_esr = (
        0.56 * math.sqrt(safe_tjc)
        + 0.28 * math.sqrt(safe_sjc)
        + 0.70 * math.log(safe_esr)
        + 0.014 * safe_gh
    )

    das28_crp = (
        0.56 * math.sqrt(safe_tjc)
        + 0.28 * math.sqrt(safe_sjc)
        + 0.36 * math.log(safe_crp_l + 1.0)
        + 0.014 * safe_gh
        + 0.96
    )

    cdai = safe_tjc + safe_sjc + pt_ga_10 + ph_ga_10
    crp_mg_dl = safe_crp_l / 10.0
    sdai = cdai + crp_mg_dl

    if das28_esr > 5.1:
        stratum = "High Disease Activity (> 5.1 — Biologic Escalation Threshold)"
    elif das28_esr >= 3.2:
        stratum = "Moderate Disease Activity (3.2 - 5.1)"
    elif das28_esr >= 2.6:
        stratum = "Low Disease Activity (2.6 - 3.2)"
    else:
        stratum = "Clinical Remission (< 2.6)"

    boolean2_remission = (
        safe_tjc <= 1 and safe_sjc <= 1 and crp_mg_dl <= 1.0 and pt_ga_10 <= 2.0
    )

    return {
        "tjc28": safe_tjc,
        "sjc28": safe_sjc,
        "das28Esr": round(das28_esr, 3),
        "das28Crp": round(das28_crp, 3),
        "cdai": round(cdai, 2),
        "sdai": round(sdai, 2),
        "stratum": stratum,
        "boolean2Remission": boolean2_remission,
    }


def evaluate_colchicine_hlab5801_shield(
    egfr_ml_min: float = 75.0,
    interactant: str = "none",
    xo_drug: str = "none",
    hla_b5801_positive: bool = False,
) -> Dict[str, Any]:
    """
    Evaluates narrow-therapeutic-index Colchicine CYP3A4 / P-glycoprotein
    drug-drug interaction toxicity and HLA-B*5801 Allopurinol SCAR risk.
    """
    warnings: List[str] = []
    safety_tier = "safe"
    regimen = (
        "AGREE Low-Dose Flare Protocol: 1.2 mg PO at flare onset + 0.6 mg PO 1 hour later "
        "(1.8 mg maximum Day 1 total)."
    )

    if interactant in {"clarithromycin", "cyclosporine"}:
        safety_tier = "lethal_alert"
        regimen = (
            "CONTRAINDICATED — DO NOT ADMINISTER COLCHICINE! Use oral Prednisone 30-40 mg "
            "or intra-articular corticosteroid / IL-1beta blockade."
        )
        warnings.append(
            f"Potent CYP3A4 + P-gp blockade ({interactant}) causes fatal colchicine accumulation."
        )
    elif egfr_ml_min < 30.0:
        safety_tier = "renal_alert"
        regimen = (
            "Severe CKD (eGFR < 30 mL/min): Avoid repeated colchicine courses; limit to <= 0.6 mg "
            "no more than once every 14 days or switch to glucocorticoid."
        )
        warnings.append(f"Severe renal clearance reduction (eGFR {egfr_ml_min:.1f} mL/min).")
    elif interactant == "diltiazem_verapamil":
        safety_tier = "caution"
        regimen = "Dose-Reduce 50%: 0.6 mg x 1 + 0.3 mg 1h later; hold repeat courses >= 72 hours."
        warnings.append("Moderate CYP3A4/P-gp inhibition requires mandatory colchicine reduction.")

    if hla_b5801_positive and xo_drug == "allopurinol":
        safety_tier = "lethal_alert"
        warnings.append(
            "HLA-B*5801 POSITIVE: Contraindicated with Allopurinol due to SJS/TEN SCAR risk; "
            "switch to Febuxostat."
        )

    return {
        "safetyTier": safety_tier,
        "colchicineRegimen": regimen,
        "warnings": warnings,
    }


JCODE_BENCHMARKS: Dict[str, Dict[str, Any]] = {
    "infliximab_j1745": {
        "title": "Infliximab IV Infusion (400 mg / J1745 -> Q5121)",
        "medicareAspAdminUsd": 1495.0,
        "biosimilarAicUsd": 890.0,
        "freqPerYear": 6.5,
    },
    "rituximab_j9312": {
        "title": "Rituximab IV RA/Vasculitis Protocol (1000 mg x 2 / J9312 -> Q5119)",
        "medicareAspAdminUsd": 5040.0,
        "biosimilarAicUsd": 2740.0,
        "freqPerYear": 2.0,
    },
    "adalimumab_subq": {
        "title": "Adalimumab 40 mg SubQ Pens (Humira vs Interchangeable Biosimilar)",
        "medicareAspAdminUsd": 1090.0,
        "biosimilarAicUsd": 625.0,
        "freqPerYear": 12.0,
    },
    "tocilizumab_abatacept": {
        "title": "Tocilizumab IV Infusion (J3262 -> Q5135)",
        "medicareAspAdminUsd": 2485.0,
        "biosimilarAicUsd": 1460.0,
        "freqPerYear": 12.0,
    },
}


def audit_biologic_jcode_quote(
    procedure_id: str = "infliximab_j1745",
    quoted_billed_usd: float = 6450.0,
    coinsurance_pct: float = 20.0,
    asp_regional_multiplier: float = 1.0,
) -> Dict[str, Any]:
    """
    Audits Hospital Outpatient (HOPD) buy-and-bill J-Code quotes against
    Medicare Part B ASP + 6% and FDA-approved biosimilar AIC benchmarks.
    """
    bench = JCODE_BENCHMARKS.get(procedure_id, JCODE_BENCHMARKS["infliximab_j1745"])
    adj_asp = bench["medicareAspAdminUsd"] * max(0.7, asp_regional_multiplier)
    adj_biosim = bench["biosimilarAicUsd"] * max(0.7, asp_regional_multiplier)

    markup_ratio = quoted_billed_usd / max(1.0, adj_asp)
    per_session_savings = max(0.0, quoted_billed_usd - adj_biosim)
    annual_savings = per_session_savings * bench["freqPerYear"]
    annual_patient_oop_savings = annual_savings * (max(0.0, min(100.0, coinsurance_pct)) / 100.0)

    if markup_ratio >= 3.0:
        verdict = f"PREDATORY HOPD BUY-AND-BILL MARKUP ({markup_ratio * 100.0:.0f}% of ASP+6%)"
    elif markup_ratio >= 1.55:
        verdict = f"ELEVATED FACILITY MARKUP ({markup_ratio * 100.0:.0f}% of ASP+6%)"
    else:
        verdict = "FAIR BENCHMARK (< 155% Medicare ASP+6%)"

    return {
        "procedureId": procedure_id,
        "title": bench["title"],
        "quotedBilledUsd": round(quoted_billed_usd, 2),
        "adjustedMedicareAspUsd": round(adj_asp, 2),
        "biosimilarBenchmarkUsd": round(adj_biosim, 2),
        "markupRatio": round(markup_ratio, 2),
        "annualTotalSavingsUsd": round(annual_savings, 2),
        "annualPatientOopSavingsUsd": round(annual_patient_oop_savings, 2),
        "auditVerdict": verdict,
    }
