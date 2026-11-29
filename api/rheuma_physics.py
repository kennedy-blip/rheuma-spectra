"""
RHEUMA-SPECTRA Vercel Python 3.12 Serverless Function (`/api/rheuma_physics`)
Provides deterministic polyglot execution and latency benchmarking alongside
the pure ES2024 client engines.
"""

from __future__ import annotations

import json
import os
import sys
import time
from http.server import BaseHTTPRequestHandler
from typing import Any, Dict

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from python_rheuma.urate_thermodynamics_das28 import (  # noqa: E402
    audit_biologic_jcode_quote,
    compute_das28_cdai_scores,
    compute_msu_solubility_thermodynamics,
    evaluate_colchicine_hlab5801_shield,
    simulate_xanthine_oxidase_purine_pk,
)
from python_rheuma.vibroarthrography_raynauds_solver import (  # noqa: E402
    analyze_vag_tribology_signal,
    compute_hand_tam_goniometry,
    compute_raynauds_cielab_and_poiseuille,
    compute_schober_asdas_axspa,
    evaluate_2019_eular_sle_matrix,
)


class handler(BaseHTTPRequestHandler):
    """Vercel Python Serverless HTTP Handler."""

    def _send_json(self, status_code: int, payload: Dict[str, Any]) -> None:
        raw = json.dumps(payload).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(raw)

    def do_OPTIONS(self) -> None:  # noqa: N802
        self._send_json(200, {"ok": True})

    def do_GET(self) -> None:  # noqa: N802
        t0 = time.perf_counter()
        sample_msu = compute_msu_solubility_thermodynamics(6.8, 30.5, 140.0, 7.35)
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        self._send_json(
            200,
            {
                "status": "online",
                "runtime": f"Python {sys.version.split()[0]}",
                "service": "rheuma-spectra-physics-v31",
                "computeLatencyMs": round(elapsed_ms, 3),
                "samplePodagraCheck": sample_msu,
            },
        )

    def do_POST(self) -> None:  # noqa: N802
        t0 = time.perf_counter()
        length = int(self.headers.get("Content-Length", "0") or "0")
        body_bytes = self.rfile.read(length) if length > 0 else b"{}"
        try:
            payload = json.loads(body_bytes.decode("utf-8"))
        except json.JSONDecodeError:
            self._send_json(400, {"error": "Invalid JSON body"})
            return

        action = payload.get("action", "benchmark_suite")
        result: Dict[str, Any]

        if action == "msu_solubility":
            result = compute_msu_solubility_thermodynamics(
                serum_urate_mg_dl=float(payload.get("serumUrateMgDl", 6.8)),
                joint_temp_c=float(payload.get("jointTempC", 30.5)),
                synovial_sodium_meq_l=float(payload.get("synovialSodiumMeqL", 140.0)),
                synovial_ph=float(payload.get("synovialPh", 7.4)),
                enthalpy_diss_kj_mol=float(payload.get("enthalpyDissKjMol", 32.8)),
            )
        elif action == "xo_purine_pk":
            result = simulate_xanthine_oxidase_purine_pk(
                purine_load_mg_day=float(payload.get("purineLoadMgDay", 550.0)),
                fructose_load_g_day=float(payload.get("fructoseLoadGDay", 35.0)),
                xo_drug=str(payload.get("xoDrug", "none")),
                xo_dose_mg=float(payload.get("xoDoseMg", 0.0)),
                egfr_ml_min=float(payload.get("egfrMlMin", 75.0)),
            )
        elif action == "das28_cdai":
            result = compute_das28_cdai_scores(
                tjc28=int(payload.get("tjc28", 4)),
                sjc28=int(payload.get("sjc28", 2)),
                esr_mm_hr=float(payload.get("esrMmHr", 28.0)),
                crp_mg_l=float(payload.get("crpMgL", 12.0)),
                patient_global_0_100=float(payload.get("patientGlobal0to100", 45.0)),
                physician_global_0_10=float(payload.get("physicianGlobal0to10", 4.0)),
            )
        elif action == "vag_tribology":
            result = analyze_vag_tribology_signal(
                signal=payload.get("signal", []),
                angles_deg=payload.get("anglesDeg", []),
            )
        elif action == "raynauds_vasospasm":
            result = compute_raynauds_cielab_and_poiseuille(
                zones_rgb=payload.get("zonesRgb", []),
                arteriole_radius_um=float(payload.get("arterioleRadiusUm", 220.0)),
                temp_finger_c=float(payload.get("tempFingerC", 21.5)),
                tau_rewarm_min=float(payload.get("tauRewarmMin", 8.5)),
            )
        elif action == "hand_tam":
            result = compute_hand_tam_goniometry(
                digits_map=payload.get("digits", {}),
                ulnar_drift_deg=float(payload.get("ulnarDriftDeg", 8.0)),
            )
        elif action == "schober_asdas":
            result = compute_schober_asdas_axspa(payload)
        elif action == "eular_sle_2019":
            result = evaluate_2019_eular_sle_matrix(
                ana_positive=bool(payload.get("anaPositive1to80", True)),
                domain_weights=payload.get("domainWeights", {}),
            )
        elif action == "colchicine_shield":
            result = evaluate_colchicine_hlab5801_shield(
                egfr_ml_min=float(payload.get("egfrMlMin", 75.0)),
                interactant=str(payload.get("interactant", "none")),
                xo_drug=str(payload.get("xoDrug", "none")),
                hla_b5801_positive=bool(payload.get("hlaB5801Positive", False)),
            )
        elif action == "jcode_audit":
            result = audit_biologic_jcode_quote(
                procedure_id=str(payload.get("procedureId", "infliximab_j1745")),
                quoted_billed_usd=float(payload.get("quotedBilledUsd", 6450.0)),
                coinsurance_pct=float(payload.get("patientCoinsurancePct", 20.0)),
                asp_regional_multiplier=float(payload.get("aspRegionalMultiplier", 1.0)),
            )
        elif action == "sync_heartbeat":
            result = {
                "acknowledgedMutations": int(payload.get("mutationCount", 0)),
                "vaultState": "SYNCHRONIZED",
            }
        else:
            result = {
                "msu": compute_msu_solubility_thermodynamics(8.2, 30.0),
                "das28": compute_das28_cdai_scores(8, 5, 42.0, 19.5, 62.0, 6.0),
                "vag": analyze_vag_tribology_signal([], []),
            }

        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        self._send_json(
            200,
            {
                "ok": True,
                "action": action,
                "pythonRuntime": sys.version.split()[0],
                "computeLatencyMs": round(elapsed_ms, 3),
                "result": result,
            },
        )
