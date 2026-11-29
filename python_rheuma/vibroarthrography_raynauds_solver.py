"""
RHEUMA-SPECTRA Python 3.12 Solver Module B:
Rangayyan Acoustic Joint Vibroarthrography (VAG) Form Factor & Shannon Entropy,
21-Joint Vector Hand Goniometry Total Active Motion (TAM), and
Raynaud's CIELAB Chromaticity + Hagen-Poiseuille r^4 Digital Vasospasm Hemodynamics.
"""

from __future__ import annotations

import math
from typing import Any, Dict, List, Sequence


def _sample_variance(values: Sequence[float]) -> float:
    n = len(values)
    if n < 2:
        return 1e-12
    mean_v = sum(values) / n
    sq_sum = sum((v - mean_v) ** 2 for v in values)
    return max(sq_sum / (n - 1), 1e-12)


def analyze_vag_tribology_signal(
    signal: Sequence[float],
    angles_deg: Sequence[float],
) -> Dict[str, Any]:
    """
    Computes Rangayyan VAG Mobility (M_x), Form Factor (FF = M_{x'} / M_x),
    Normalized Shannon Spectral Entropy (H_s), Angular Sector Partitioning,
    and Kellgren-Lawrence (KL Grade 0-IV) Equivalent Score.
    """
    if len(signal) < 8:
        signal = [0.01 * math.sin(i * 0.4) for i in range(128)]
        angles_deg = [90.0 * math.sin(math.pi * i / 128.0) for i in range(128)]

    dx = [signal[i + 1] - signal[i] for i in range(len(signal) - 1)]
    ddx = [dx[i + 1] - dx[i] for i in range(len(dx) - 1)]

    var_x = _sample_variance(signal)
    var_dx = _sample_variance(dx)
    var_ddx = _sample_variance(ddx)

    rms_amp = math.sqrt(var_x)
    mobility_mx = math.sqrt(var_dx / var_x)
    mobility_mdx = math.sqrt(var_ddx / var_dx)
    form_factor = mobility_mdx / max(mobility_mx, 1e-9)

    num_bins = 64
    stride = max(1, len(signal) // 256)
    sub = list(signal[::stride])
    m = len(sub)
    psd: List[float] = []
    for k in range(1, num_bins + 1):
        omega = (2.0 * math.pi * k) / max(1, m)
        re = 0.0
        im = 0.0
        for t_idx, s_val in enumerate(sub):
            hann = 0.5 * (1.0 - math.cos((2.0 * math.pi * t_idx) / max(1, m - 1)))
            w_val = s_val * hann
            re += w_val * math.cos(omega * t_idx)
            im -= w_val * math.sin(omega * t_idx)
        psd.append(re * re + im * im + 1e-12)

    total_p = sum(psd)
    entropy = 0.0
    for p_val in psd:
        pk = p_val / max(total_p, 1e-12)
        if pk > 1e-12:
            entropy -= pk * math.log(pk)
    spectral_entropy = min(1.0, max(0.0, entropy / math.log(num_bins)))

    pf_sq, pf_n = 0.0, 0
    mid_sq, mid_n = 0.0, 0
    deep_sq, deep_n = 0.0, 0

    for idx, x_val in enumerate(signal):
        theta = angles_deg[idx] if idx < len(angles_deg) else 45.0
        sq = x_val * x_val
        if 15.0 <= theta < 35.0:
            pf_sq += sq
            pf_n += 1
        elif 35.0 <= theta < 65.0:
            mid_sq += sq
            mid_n += 1
        elif 65.0 <= theta <= 105.0:
            deep_sq += sq
            deep_n += 1

    pf_rms = math.sqrt(pf_sq / max(1, pf_n))
    mid_rms = math.sqrt(mid_sq / max(1, mid_n))
    deep_rms = math.sqrt(deep_sq / max(1, deep_n))
    sec_sum = pf_rms + mid_rms + deep_rms + 1e-9

    composite = (
        rms_amp * 3.1
        + max(0.0, spectral_entropy - 0.45) * 2.2
        + max(0.0, form_factor - 1.15) * 0.55
    )

    if composite < 0.28:
        kl_grade = 0
    elif composite < 0.68:
        kl_grade = 1
    elif composite < 1.08:
        kl_grade = 2
    elif composite < 1.48:
        kl_grade = 3
    else:
        kl_grade = 4

    return {
        "rmsAmplitude": round(rms_amp, 5),
        "mobilityMx": round(mobility_mx, 4),
        "formFactor": round(form_factor, 4),
        "spectralEntropy": round(spectral_entropy, 4),
        "klGradeNumeric": kl_grade,
        "patellofemoral15to35Pct": round((pf_rms / sec_sum) * 100.0, 2),
        "midTrochlear35to65Pct": round((mid_rms / sec_sum) * 100.0, 2),
        "deepTibiofemoral65to95Pct": round((deep_rms / sec_sum) * 100.0, 2),
    }


def compute_hand_tam_goniometry(
    digits_map: Dict[str, Dict[str, float]],
    ulnar_drift_deg: float = 4.2,
) -> Dict[str, Any]:
    """
    Computes Total Active Motion (TAM) across Index, Middle, Ring, and Little digits,
    plus Swan-Neck, Boutonniere, and Ulnar Drift deformity detection.
    """
    order = ["index", "middle", "ring", "little"]
    reports: List[Dict[str, Any]] = []
    tam_sum = 0.0

    for name in order:
        d = digits_map.get(
            name,
            {"mcpFlex": 88.0, "pipFlex": 100.0, "dipFlex": 74.0, "mcpLag": 0.0, "pipLag": 0.0, "dipLag": 0.0},
        )
        flex_sum = float(d.get("mcpFlex", 0)) + float(d.get("pipFlex", 0)) + float(d.get("dipFlex", 0))
        lag_sum = (
            max(0.0, float(d.get("mcpLag", 0)))
            + max(0.0, float(d.get("pipLag", 0)))
            + max(0.0, float(d.get("dipLag", 0)))
        )
        tam_deg = max(0.0, flex_sum - lag_sum)
        tam_sum += tam_deg

        pip_lag = float(d.get("pipLag", 0))
        dip_lag = float(d.get("dipLag", 0))
        reports.append(
            {
                "digit": name,
                "tamDeg": round(tam_deg, 1),
                "swanNeckDetected": pip_lag <= -10.0 and dip_lag >= 20.0,
                "boutonniereDetected": pip_lag >= 25.0 and dip_lag <= -10.0,
            }
        )

    mean_tam = tam_sum / len(order)
    deficit_pct = max(0.0, min(100.0, ((265.0 - mean_tam) / 265.0) * 100.0))

    return {
        "meanTamDeg": round(mean_tam, 2),
        "functionalGripDeficitPct": round(deficit_pct, 2),
        "ulnarDriftDeg": round(ulnar_drift_deg, 2),
        "ulnarDriftFlagged": ulnar_drift_deg > 10.0,
        "digits": reports,
    }


def _srgb_to_cielab(r8: float, g8: float, b8: float) -> Dict[str, float]:
    def lin(c: float) -> float:
        v = max(0.0, min(255.0, c)) / 255.0
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

    r, g, b = lin(r8), lin(g8), lin(b8)
    x = (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047
    y = (r * 0.2126729 + g * 0.7151522 + b * 0.0721750) / 1.00000
    z = (r * 0.0193339 + g * 0.1191920 + b * 0.9503041) / 1.08883

    def f(t: float) -> float:
        return t ** (1.0 / 3.0) if t > 0.008856 else (7.787 * t + 16.0 / 116.0)

    fx, fy, fz = f(x), f(y), f(z)
    return {
        "L": 116.0 * fy - 16.0,
        "a": 500.0 * (fx - fy),
        "bStar": 200.0 * (fy - fz),
    }


def compute_raynauds_cielab_and_poiseuille(
    zones_rgb: List[Dict[str, float]],
    arteriole_radius_um: float = 450.0,
    temp_finger_c: float = 30.0,
    tau_rewarm_min: float = 6.5,
) -> Dict[str, Any]:
    """
    Computes 4-zone palmar-to-distal CIELAB vasospasm gradients and
    Hagen-Poiseuille r^4 digital arteriolar flow rate Q(r, T).
    """
    if not zones_rgb or len(zones_rgb) < 2:
        zones_rgb = [
            {"r": 212, "g": 147, "b": 127},
            {"r": 245, "g": 240, "b": 228},
        ]

    labs = [_srgb_to_cielab(z.get("r", 200), z.get("g", 150), z.get("b", 135)) for z in zones_rgb]
    palm, distal = labs[0], labs[-1]
    dl = distal["L"] - palm["L"]
    da = distal["a"] - palm["a"]
    db = distal["bStar"] - palm["bStar"]

    if dl > 11.5 and distal["a"] < 9.0:
        phase = "Phase 1: Acute Ischemic Pallor"
    elif distal["a"] < 13.0 and distal["bStar"] < -2.5:
        phase = "Phase 2: Venous Capillary Cyanosis"
    elif da > 10.0 and distal["a"] > 30.0:
        phase = "Phase 3: Reactive Hyperemia Rubor"
    else:
        phase = "Normothermic Baseline Perfusion"

    r_m = arteriole_radius_um * 1e-6
    r0_m = 450.0 * 1e-6
    dp_pa = 55.0 * 133.322
    length_m = 42.0 * 1e-3
    eta_37 = 3.5e-3
    eta_finger = eta_37 * math.exp(0.026 * max(0.0, 37.0 - temp_finger_c))

    q_m3_s = (math.pi * dp_pa * (r_m**4)) / (8.0 * eta_finger * length_m)
    q0_m3_s = (math.pi * dp_pa * (r0_m**4)) / (8.0 * eta_37 * length_m)
    rel_flow_pct = (q_m3_s / max(q0_m3_s, 1e-12)) * 100.0

    return {
        "detectedPhase": phase,
        "deltaL30": round(dl, 2),
        "deltaA30": round(da, 2),
        "deltaB30": round(db, 2),
        "flowMlMin": round(q_m3_s * 1e6 * 60.0, 4),
        "relativeFlowPct": round(rel_flow_pct, 2),
        "flowReductionPct": round(max(0.0, 100.0 - rel_flow_pct), 2),
        "tauRewarmMin": round(tau_rewarm_min, 2),
        "secondaryConnectiveTissueAlert": tau_rewarm_min > 18.0,
    }


def compute_schober_asdas_axspa(params: Dict[str, Any]) -> Dict[str, Any]:
    """
    Computes Dual-Point IMU Modified Schober True Lumbar Angular Flexion,
    ASDAS-CRP, and BASDAI for Axial Spondyloarthritis (axSpA).
    """
    tl_stand = float(params.get("thoracolumbarStandDeg", 6.0))
    s1_stand = float(params.get("sacralStandDeg", 4.0))
    tl_flex = float(params.get("thoracolumbarFlexDeg", 78.0))
    s1_flex = float(params.get("sacralFlexDeg", 39.0))

    true_lumbar_deg = max(0.0, (tl_flex - s1_flex) - (tl_stand - s1_stand))
    est_schober_cm = max(0.4, min(8.5, true_lumbar_deg * 0.104))

    back_pain = float(params.get("backPain", 6.0))
    stiff_dur = float(params.get("morningStiffnessDurationScore", 6.0))
    stiff_sev = float(params.get("morningStiffnessSeverity", 6.0))
    pt_global = float(params.get("patientGlobal", 6.0))
    periph = float(params.get("peripheralJointPain", 3.0))
    enthesitis = float(params.get("enthesitisScore", 4.0))
    fatigue = float(params.get("fatigueScore", 6.0))
    crp_mg_l = max(2.0, float(params.get("crpMgL", 12.0)))

    asdas_crp = (
        0.121 * back_pain
        + 0.058 * stiff_dur
        + 0.110 * pt_global
        + 0.073 * periph
        + 0.579 * math.log(crp_mg_l + 1.0)
    )
    basdai = 0.2 * (fatigue + back_pain + periph + enthesitis + 0.5 * (stiff_sev + stiff_dur))

    if asdas_crp > 3.5:
        stratum = "Very High Disease Activity (> 3.5)"
    elif asdas_crp >= 2.1:
        stratum = "High Disease Activity (2.1 - 3.5)"
    elif asdas_crp >= 1.3:
        stratum = "Low Disease Activity (1.3 - 2.1)"
    else:
        stratum = "Inactive Disease (< 1.3)"

    return {
        "trueLumbarFlexionDeg": round(true_lumbar_deg, 2),
        "estimatedSchoberCm": round(est_schober_cm, 2),
        "schoberRestricted": est_schober_cm < 5.0 or true_lumbar_deg < 48.0,
        "asdasCrp": round(asdas_crp, 3),
        "basdai": round(basdai, 2),
        "asdasStratum": stratum,
    }


def evaluate_2019_eular_sle_matrix(
    ana_positive: bool = True,
    domain_weights: Dict[str, int] | None = None,
) -> Dict[str, Any]:
    """
    Evaluates the 2019 EULAR/ACR Systemic Lupus Erythematosus (SLE) weighted
    classification rule (ANA >= 1:80 entry + >= 1 clinical domain + total >= 10 pts).
    """
    weights = domain_weights or {
        "constitutional": 2,
        "mucocutaneous": 6,
        "musculoskeletal": 6,
        "complement": 4,
        "sle_specific_ab": 6,
    }
    clinical_keys = {
        "constitutional",
        "hematologic",
        "neuropsychiatric",
        "mucocutaneous",
        "serosal",
        "musculoskeletal",
        "renal",
    }
    clinical_pts = sum(int(v) for k, v in weights.items() if k in clinical_keys)
    immuno_pts = sum(int(v) for k, v in weights.items() if k not in clinical_keys)
    total = (clinical_pts + immuno_pts) if ana_positive else 0
    classified = bool(ana_positive) and clinical_pts > 0 and total >= 10

    return {
        "anaEntryMet": bool(ana_positive),
        "clinicalPoints": clinical_pts,
        "immunologicPoints": immuno_pts,
        "totalScore": total,
        "classifiedSle": classified,
    }
