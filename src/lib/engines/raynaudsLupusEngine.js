/**
 * MODULE 3 ENGINE: Proximal-to-Distal Phalangeal CIELAB Raynaud's Triphasic Vasospasm Scanner,
 * Hagen-Poiseuille Digital Arteriolar Hemodynamics (Q ∝ r^4) & Rewarming Solver,
 * and 2019 EULAR/ACR Systemic Lupus Erythematosus (SLE) Weighted Classification Matrix.
 * Pure ES2024 JavaScript (0.0% TypeScript).
 */

export const RAYNAUDS_PHANTOM_PRESETS = Object.freeze([
  {
    id: 'normothermic_baseline',
    phaseIndex: 0,
    title: 'Normothermic Digital Perfusion Baseline',
    subtitle: 'Uniform palmar-to-distal oxygenation (r = 450 µm, T_finger = 33.2°C)',
    arterioleRadiusUm: 450,
    tempAmbientC: 22.0,
    tempFingerC: 33.2,
    tauRewarmMin: 4.2,
    zonesRgb: [
      { zone: 0, label: 'Zone 0: Metacarpal Palm', r: 214, g: 148, b: 128 },
      { zone: 1, label: 'Zone 1: Proximal Phalanx', r: 216, g: 146, b: 126 },
      { zone: 2, label: 'Zone 2: Middle Phalanx', r: 219, g: 142, b: 124 },
      { zone: 3, label: 'Zone 3: Distal Pulp', r: 223, g: 138, b: 122 }
    ]
  },
  {
    id: 'phase1_acute_pallor',
    phaseIndex: 1,
    title: "Phase 1 Raynaud's Acute Ischemic Pallor",
    subtitle: "'Dead-White' demarcated distal vasospasm (r = 185 µm -> 97.1% flow drop!)",
    arterioleRadiusUm: 185,
    tempAmbientC: 12.0,
    tempFingerC: 20.4,
    tauRewarmMin: 6.8,
    zonesRgb: [
      { zone: 0, label: 'Zone 0: Metacarpal Palm', r: 212, g: 147, b: 127 },
      { zone: 1, label: 'Zone 1: Proximal Phalanx', r: 218, g: 162, b: 144 },
      { zone: 2, label: 'Zone 2: Middle Phalanx', r: 238, g: 229, b: 215 },
      { zone: 3, label: 'Zone 3: Distal Pulp', r: 245, g: 240, b: 228 }
    ]
  },
  {
    id: 'phase2_venous_cyanosis',
    phaseIndex: 2,
    title: "Phase 2 Raynaud's Deoxygenated Venous Cyanosis",
    subtitle: "'Violaceous Blue' capillary stasis & elevated deoxy-hemoglobin (b* < -2.5)",
    arterioleRadiusUm: 225,
    tempAmbientC: 14.0,
    tempFingerC: 21.8,
    tauRewarmMin: 9.5,
    zonesRgb: [
      { zone: 0, label: 'Zone 0: Metacarpal Palm', r: 210, g: 145, b: 126 },
      { zone: 1, label: 'Zone 1: Proximal Phalanx', r: 178, g: 132, b: 148 },
      { zone: 2, label: 'Zone 2: Middle Phalanx', r: 118, g: 105, b: 158 },
      { zone: 3, label: 'Zone 3: Distal Pulp', r: 96, g: 92, b: 162 }
    ]
  },
  {
    id: 'phase3_reactive_rubor',
    phaseIndex: 3,
    title: "Phase 3 Raynaud's Reactive Hyperemia Reperfusion",
    subtitle: "'Fiery Red Rubor' endothelial NO surge (r = 560 µm -> 240% hyperemic flow)",
    arterioleRadiusUm: 560,
    tempAmbientC: 23.0,
    tempFingerC: 35.6,
    tauRewarmMin: 5.4,
    zonesRgb: [
      { zone: 0, label: 'Zone 0: Metacarpal Palm', r: 214, g: 148, b: 128 },
      { zone: 1, label: 'Zone 1: Proximal Phalanx', r: 228, g: 116, b: 108 },
      { zone: 2, label: 'Zone 2: Middle Phalanx', r: 242, g: 72, b: 74 },
      { zone: 3, label: 'Zone 3: Distal Pulp', r: 248, g: 54, b: 58 }
    ]
  },
  {
    id: 'ssc_crest_megacapillaries',
    phaseIndex: 4,
    title: 'Systemic Sclerosis (CREST) Megacapillaries + Fixed Intimal Hyperplasia',
    subtitle: 'Secondary Raynaud’s: τ_rewarm = 24.5 min (>18 min) + nailfold avascular dropout',
    arterioleRadiusUm: 195,
    tempAmbientC: 16.0,
    tempFingerC: 22.1,
    tauRewarmMin: 24.5,
    zonesRgb: [
      { zone: 0, label: 'Zone 0: Metacarpal Palm', r: 206, g: 142, b: 125 },
      { zone: 1, label: 'Zone 1: Proximal Phalanx', r: 166, g: 128, b: 142 },
      { zone: 2, label: 'Zone 2: Middle Phalanx', r: 132, g: 112, b: 152 },
      { zone: 3, label: 'Zone 3: Distal Pulp', r: 118, g: 104, b: 150 }
    ]
  }
]);

/**
 * Exact sRGB (D65) -> CIE XYZ -> CIELAB (L*, a*, b*) Colorimetric Conversion
 */
export function srgbToCielab(r8, g8, b8) {
  const lin = (c) => {
    const v = Math.max(0, Math.min(255, c)) / 255.0;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };

  const r = lin(r8);
  const g = lin(g8);
  const b = lin(b8);

  // sRGB D65 matrix
  const x = (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047;
  const y = (r * 0.2126729 + g * 0.7151522 + b * 0.0721750) / 1.00000;
  const z = (r * 0.0193339 + g * 0.1191920 + b * 0.9503041) / 1.08883;

  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16.0 / 116.0);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  const L = 116.0 * fy - 16.0;
  const a = 500.0 * (fx - fy);
  const bStar = 200.0 * (fy - fz);

  return { L, a, b: bStar };
}

/**
 * Evaluates 4-zone proximal-to-distal CIELAB chromatic demarcation gradient
 * and classifies Triphasic Raynaud's vasospasm state.
 */
export function evaluatePhalangealVasospasm(zonesRgb) {
  const zoneLabs = zonesRgb.map((z) => {
    const lab = srgbToCielab(z.r, z.g, z.b);
    return {
      ...z,
      L: lab.L,
      a: lab.a,
      bStar: lab.b
    };
  });

  const palm = zoneLabs[0];
  const distal = zoneLabs[zoneLabs.length - 1];

  const deltaL30 = distal.L - palm.L;
  const deltaA30 = distal.a - palm.a;
  const deltaB30 = distal.bStar - palm.bStar;
  const deltaETotal = Math.hypot(deltaL30, deltaA30, deltaB30);

  let detectedPhase = 'Normothermic Baseline Perfusion';
  let phaseSeverity = 'normal';
  let clinicalInterpretation =
    'Intact proximal-to-distal palmar arch perfusion without sharp phalangeal demarcation.';

  if (deltaL30 > 11.5 && distal.a < 9.0) {
    detectedPhase = 'Phase 1: Acute Ischemic Pallor (Arteriolar Spasm)';
    phaseSeverity = 'pallor';
    clinicalInterpretation =
      'Sharp distal pallor boundary detected (ΔL* > +11.5, distal a* < 9.0): complete digital α2-adrenergic arteriolar closure.';
  } else if (distal.a < 13.0 && distal.bStar < -2.5) {
    detectedPhase = 'Phase 2: Venous Capillary Cyanosis (Deoxy-Hb Stasis)';
    phaseSeverity = 'cyanosis';
    clinicalInterpretation =
      'Violaceous blue shift detected (distal a* < 13.0, b* < -2.5): post-ischemic venular pooling and oxygen extraction.';
  } else if (deltaA30 > 10.0 && distal.a > 30.0) {
    detectedPhase = 'Phase 3: Reactive Hyperemia Rubor (NO Reperfusion Surge)';
    phaseSeverity = 'rubor';
    clinicalInterpretation =
      'Marked erythematous reperfusion surge (Δa* > +10.0, distal a* > 30.0): vasodilatory nitric oxide & prostacyclin washout.';
  } else if (deltaETotal > 12.0) {
    detectedPhase = 'Borderline Acrocyanosis / Mixed Microvascular Shift';
    phaseSeverity = 'borderline';
    clinicalInterpretation =
      'Moderate proximal-to-distal ΔE*ab chromatic shift; correlate with nailfold capillaroscopy and ANA/centromere serology.';
  }

  return {
    zoneLabs,
    deltaL30,
    deltaA30,
    deltaB30,
    deltaETotal,
    detectedPhase,
    phaseSeverity,
    clinicalInterpretation
  };
}

export const VASODILATOR_PROTOCOLS = Object.freeze([
  { id: 'none', label: 'Untreated Cold Challenge Baseline', radiusMultiplier: 1.0, tauMultiplier: 1.0 },
  { id: 'nifedipine_ccb', label: 'Nifedipine ER 30 mg (L-Type Ca²⁺ Blocker)', radiusMultiplier: 1.28, tauMultiplier: 0.68 },
  { id: 'sildenafil_pde5', label: 'Sildenafil 20 mg TID (PDE5-cGMP Pathway)', radiusMultiplier: 1.38, tauMultiplier: 0.56 },
  { id: 'topical_ntg', label: 'Topical Nitroglycerin 2% Interdigital Web', radiusMultiplier: 1.24, tauMultiplier: 0.72 }
]);

/**
 * Hagen-Poiseuille Digital Arteriolar Hemodynamics & Thermal Rewarming Curve:
 *   Q_digital(r, T) = (pi * dP * r^4) / (8 * eta(T) * L)
 *   Blood cold-viscosity rise: eta(T) = eta_37 * exp(0.026 * (37 - T))
 *   Finger rewarming trajectory: T_finger(t) = T_amb + (T_core - T_amb) * (1 - exp(-t / tau_rewarm))
 */
export function computePoiseuilleDigitalPerfusion({
  arterioleRadiusUm = 450,
  baselineRadiusUm = 450,
  deltaPressureMmHg = 55,
  vesselLengthMm = 42,
  tempFingerC = 30.0,
  tempAmbientC = 18.0,
  tempCoreC = 36.6,
  tauRewarmMin = 6.5,
  vasodilatorId = 'none'
}) {
  const drug = VASODILATOR_PROTOCOLS.find((d) => d.id === vasodilatorId) || VASODILATOR_PROTOCOLS[0];
  const effectiveRadiusUm = Math.min(680, arterioleRadiusUm * drug.radiusMultiplier);
  const effectiveTauMin = Math.max(2.2, tauRewarmMin * drug.tauMultiplier);

  // Convert units to SI for physical volumetric flow (mL/min per proper digital artery)
  const rMeters = effectiveRadiusUm * 1e-6;
  const r0Meters = baselineRadiusUm * 1e-6;
  const dPPascals = deltaPressureMmHg * 133.322;
  const lengthMeters = vesselLengthMm * 1e-3;

  // Whole-blood viscosity at 37°C ~ 3.5e-3 Pa·s, increasing exponentially as digits cool
  const eta37 = 3.5e-3;
  const etaFinger = eta37 * Math.exp(0.026 * Math.max(0, 37.0 - tempFingerC));

  const qMeters3PerSec =
    (Math.PI * dPPascals * Math.pow(rMeters, 4)) / (8.0 * etaFinger * lengthMeters);
  const qBaselineMeters3PerSec =
    (Math.PI * dPPascals * Math.pow(r0Meters, 4)) / (8.0 * eta37 * lengthMeters);

  const flowMlMin = qMeters3PerSec * 1e6 * 60.0;
  const baselineFlowMlMin = qBaselineMeters3PerSec * 1e6 * 60.0;
  const relativeFlowPct = (flowMlMin / Math.max(baselineFlowMlMin, 1e-9)) * 100.0;
  const flowReductionPct = Math.max(0, 100.0 - relativeFlowPct);

  // Generate 30-minute rewarming curve every 2 minutes
  const rewarmingCurve = [];
  for (let tMin = 0; tMin <= 30; tMin += 2) {
    const tC = tempAmbientC + (tempCoreC - tempAmbientC) * (1.0 - Math.exp(-tMin / effectiveTauMin));
    rewarmingCurve.push({ minute: tMin, tempC: tC });
  }

  let etiologyFlag = 'Primary Raynaud’s Pattern (Functional Vasospasm, τ < 8 min)';
  if (effectiveTauMin > 18.0) {
    etiologyFlag =
      'Secondary Connective-Tissue Alert (τ > 18 min): Fixed Intimal Hyperplasia — Screen SSc / SLE / MCTD';
  } else if (effectiveTauMin >= 8.0) {
    etiologyFlag = 'Delayed Rewarming (8–18 min): Intermediate Microvascular Recovery';
  }

  return {
    effectiveRadiusUm,
    radiusRatio: effectiveRadiusUm / baselineRadiusUm,
    bloodViscosityMpaS: etaFinger * 1000.0,
    flowMlMin,
    baselineFlowMlMin,
    relativeFlowPct,
    flowReductionPct,
    effectiveTauMin,
    rewarmingCurve,
    etiologyFlag,
    drugApplied: drug
  };
}

/**
 * 2019 EULAR/ACR Systemic Lupus Erythematosus (SLE) Weighted Classification Domains
 * Rule: Entry Criterion (ANA >= 1:80 on HEp-2) required. Within each domain, ONLY the
 * highest-weighted positive criterion counts toward the total score (>= 10 classifies SLE).
 */
export const EULAR_ACR_2019_SLE_DOMAINS = Object.freeze([
  {
    domainId: 'constitutional',
    category: 'Clinical',
    domainTitle: 'Constitutional',
    options: [
      { id: 'none', label: 'Absent', weight: 0 },
      { id: 'fever', label: 'Unexplained Fever (> 38.3°C)', weight: 2 }
    ]
  },
  {
    domainId: 'hematologic',
    category: 'Clinical',
    domainTitle: 'Hematologic',
    options: [
      { id: 'none', label: 'Normal Counts', weight: 0 },
      { id: 'leukopenia', label: 'Leukopenia (< 4,000/mm³)', weight: 3 },
      { id: 'thrombocytopenia', label: 'Thrombocytopenia (< 100,000/mm³)', weight: 4 },
      { id: 'hemolysis', label: 'Autoimmune Hemolysis (Coombs+)', weight: 4 }
    ]
  },
  {
    domainId: 'neuropsychiatric',
    category: 'Clinical',
    domainTitle: 'Neuropsychiatric',
    options: [
      { id: 'none', label: 'Absent', weight: 0 },
      { id: 'delirium', label: 'Delirium', weight: 2 },
      { id: 'psychosis', label: 'Psychosis', weight: 3 },
      { id: 'seizure', label: 'Primary Generalized/Focal Seizure', weight: 5 }
    ]
  },
  {
    domainId: 'mucocutaneous',
    category: 'Clinical',
    domainTitle: 'Mucocutaneous',
    options: [
      { id: 'none', label: 'Absent', weight: 0 },
      { id: 'alopecia_ulcers', label: 'Non-scarring Alopecia OR Oral Ulcers', weight: 2 },
      { id: 'scle_dle', label: 'Subacute Cutaneous OR Discoid Lupus', weight: 4 },
      { id: 'acute_malar', label: 'Acute Cutaneous Lupus (Malar Rash)', weight: 6 }
    ]
  },
  {
    domainId: 'serosal',
    category: 'Clinical',
    domainTitle: 'Serosal',
    options: [
      { id: 'none', label: 'Absent', weight: 0 },
      { id: 'effusion', label: 'Pleural OR Pericardial Effusion', weight: 5 },
      { id: 'pericarditis', label: 'Acute Pericarditis', weight: 6 }
    ]
  },
  {
    domainId: 'musculoskeletal',
    category: 'Clinical',
    domainTitle: 'Musculoskeletal',
    options: [
      { id: 'none', label: 'Absent', weight: 0 },
      { id: 'joint_synovitis', label: 'Joint Involvement (Synovitis >=2 joints)', weight: 6 }
    ]
  },
  {
    domainId: 'renal',
    category: 'Clinical',
    domainTitle: 'Renal (Lupus Nephritis)',
    options: [
      { id: 'none', label: 'Normal Urine / Biopsy', weight: 0 },
      { id: 'proteinuria', label: 'Proteinuria > 0.5 g/24h', weight: 4 },
      { id: 'class_2_5', label: 'Biopsy Class II or V Lupus Nephritis', weight: 8 },
      { id: 'class_3_4', label: 'Biopsy Class III or IV Proliferative LN', weight: 10 }
    ]
  },
  {
    domainId: 'antiphospholipid',
    category: 'Immunologic',
    domainTitle: 'Antiphospholipid Antibodies',
    options: [
      { id: 'none', label: 'Negative', weight: 0 },
      { id: 'apla_pos', label: 'Anti-Cardiolipin / Anti-β2GP1 / Lupus Anticoagulant', weight: 2 }
    ]
  },
  {
    domainId: 'complement',
    category: 'Immunologic',
    domainTitle: 'Complement Proteins',
    options: [
      { id: 'none', label: 'Normal C3 & C4', weight: 0 },
      { id: 'low_c3_or_c4', label: 'Low C3 OR Low C4', weight: 3 },
      { id: 'low_both', label: 'Both Low C3 AND Low C4', weight: 4 }
    ]
  },
  {
    domainId: 'sle_specific_ab',
    category: 'Immunologic',
    domainTitle: 'SLE-Specific Antibodies',
    options: [
      { id: 'none', label: 'Negative', weight: 0 },
      { id: 'dsdna_or_sm', label: 'Anti-dsDNA OR Anti-Smith (Sm) Antibody', weight: 6 }
    ]
  }
]);

export function evaluate2019EularSleCriteria(anaPositive1to80, selectionsByDomain = {}) {
  let clinicalPoints = 0;
  let immunologicPoints = 0;
  const breakdown = [];

  for (const dom of EULAR_ACR_2019_SLE_DOMAINS) {
    const selectedId = selectionsByDomain[dom.domainId] || 'none';
    const chosen = dom.options.find((o) => o.id === selectedId) || dom.options[0];
    if (dom.category === 'Clinical') {
      clinicalPoints += chosen.weight;
    } else {
      immunologicPoints += chosen.weight;
    }
    breakdown.push({
      domainId: dom.domainId,
      domainTitle: dom.domainTitle,
      category: dom.category,
      selectedLabel: chosen.label,
      weight: chosen.weight
    });
  }

  const rawTotal = clinicalPoints + immunologicPoints;
  const hasAtLeastOneClinical = clinicalPoints > 0;
  const classifiedSle = Boolean(anaPositive1to80) && hasAtLeastOneClinical && rawTotal >= 10;

  return {
    anaEntryMet: Boolean(anaPositive1to80),
    clinicalPoints,
    immunologicPoints,
    totalScore: anaPositive1to80 ? rawTotal : 0,
    unmaskedRawTotal: rawTotal,
    hasAtLeastOneClinical,
    classifiedSle,
    sensitivitySpecNote: '96.1% Sensitivity | 93.4% Specificity (2019 EULAR/ACR Validation Cohort)',
    breakdown
  };
}
