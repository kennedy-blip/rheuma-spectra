/**
 * MODULE 5 ENGINE: Axial Spondyloarthritis (3-Axis IMU Modified Schober Lumbar Inclinometer,
 * BASDAI & ASDAS-CRP Calculators), Quantitative Bayesian Autoimmune Serology Decoder,
 * and Biologic Infusion (HCPCS J-Code Buy-and-Bill vs. Biosimilar Parity) Quote Auditor.
 * Pure ES2024 JavaScript (0.0% TypeScript).
 */

export const SPINE_AXSPA_PRESETS = Object.freeze([
  {
    id: 'healthy_lumbar_mobility',
    title: 'Healthy Lumbar Flexion Baseline (>55° Arc / Schober +6.2 cm)',
    thoracolumbarStandDeg: 6,
    sacralStandDeg: 4,
    thoracolumbarFlexDeg: 94,
    sacralFlexDeg: 34,
    backPain: 1.0,
    morningStiffnessSeverity: 1.0,
    morningStiffnessDurationScore: 0.5,
    patientGlobal: 1.0,
    peripheralJointPain: 0.5,
    enthesitisScore: 0.5,
    fatigueScore: 1.5,
    crpMgL: 1.2
  },
  {
    id: 'early_nraxspa_inflammatory',
    title: 'Active nr-axSpA (HLA-B27+, SI Joint Bone Marrow Edema, ASDAS 2.9)',
    thoracolumbarStandDeg: 8,
    sacralStandDeg: 5,
    thoracolumbarFlexDeg: 78,
    sacralFlexDeg: 39,
    backPain: 6.8,
    morningStiffnessSeverity: 7.2,
    morningStiffnessDurationScore: 6.5,
    patientGlobal: 6.5,
    peripheralJointPain: 3.8,
    enthesitisScore: 5.5,
    fatigueScore: 6.8,
    crpMgL: 16.4
  },
  {
    id: 'bamboo_spine_ankylosing',
    title: 'Advanced Radiographic Ankylosing Spondylitis (Syndesmophyte Fusion, Δθ = 16°)',
    thoracolumbarStandDeg: 14,
    sacralStandDeg: 6,
    thoracolumbarFlexDeg: 58,
    sacralFlexDeg: 34,
    backPain: 8.2,
    morningStiffnessSeverity: 8.6,
    morningStiffnessDurationScore: 8.5,
    patientGlobal: 8.0,
    peripheralJointPain: 5.4,
    enthesitisScore: 7.4,
    fatigueScore: 8.2,
    crpMgL: 38.0
  }
]);

/**
 * Computes Dual-Point IMU Modified Schober Lumbar Flexion Angle & distraction equivalent,
 * plus exact BASDAI (0–10) and ASDAS-CRP disease activity scores.
 *
 *   Δθ_lumbar = (θ_TL,flex - θ_S1,flex) - (θ_TL,stand - θ_S1,stand)
 *   ASDAS-CRP = 0.121*BackPain + 0.058*Duration + 0.110*PtGlobal + 0.073*Peripheral + 0.579*ln(CRP + 1)
 *   BASDAI    = 0.2 * (Fatigue + BackPain + Peripheral + Enthesitis + 0.5*(StiffSeverity + StiffDuration))
 */
export function computeSchoberBasdaiAsdas({
  thoracolumbarStandDeg = 6,
  sacralStandDeg = 4,
  thoracolumbarFlexDeg = 92,
  sacralFlexDeg = 34,
  backPain = 2.0,
  morningStiffnessSeverity = 2.0,
  morningStiffnessDurationScore = 2.0,
  patientGlobal = 2.0,
  peripheralJointPain = 1.0,
  enthesitisScore = 1.5,
  fatigueScore = 2.5,
  crpMgL = 2.5
}) {
  const standLordosisDiff = thoracolumbarStandDeg - sacralStandDeg;
  const flexKyphosisDiff = thoracolumbarFlexDeg - sacralFlexDeg;
  const trueLumbarFlexionDeg = Math.max(0, flexKyphosisDiff - standLordosisDiff);

  // Biomechanical skin-distraction mapping over 15 cm Modified Schober baseline (10 cm sup + 5 cm inf)
  const estimatedSchoberCm = Math.max(0.4, Math.min(8.5, trueLumbarFlexionDeg * 0.104));
  const schoberRestricted = estimatedSchoberCm < 5.0 || trueLumbarFlexionDeg < 48.0;

  const safeCrp = Math.max(2.0, Number(crpMgL) || 2.0); // ASDAS convention floors CRP at 2 mg/L when lower
  const asdasCrp =
    0.121 * backPain +
    0.058 * morningStiffnessDurationScore +
    0.110 * patientGlobal +
    0.073 * peripheralJointPain +
    0.579 * Math.log(safeCrp + 1.0);

  const stiffMean = 0.5 * (morningStiffnessSeverity + morningStiffnessDurationScore);
  const basdai =
    0.2 * (fatigueScore + backPain + peripheralJointPain + enthesitisScore + stiffMean);

  let asdasStratum = 'Inactive Disease (< 1.3)';
  let asdasSeverity = 'inactive';
  if (asdasCrp > 3.5) {
    asdasStratum = 'Very High Disease Activity (> 3.5 — TNF-i / IL-17i Indicated)';
    asdasSeverity = 'very_high';
  } else if (asdasCrp >= 2.1) {
    asdasStratum = 'High Disease Activity (2.1 – 3.5 — Biologic Candidate)';
    asdasSeverity = 'high';
  } else if (asdasCrp >= 1.3) {
    asdasStratum = 'Low Disease Activity (1.3 – 2.1)';
    asdasSeverity = 'low';
  }

  return {
    trueLumbarFlexionDeg,
    hipPelvicContributionDeg: Math.max(0, sacralFlexDeg - sacralStandDeg),
    estimatedSchoberCm,
    schoberRestricted,
    asdasCrp,
    basdai,
    asdasStratum,
    asdasSeverity
  };
}

/**
 * Quantitative Bayesian Autoimmune Serology Pattern & Titer Decoder
 */
export function decodeAutoimmuneSerologyPanel({
  anaTiterDenominator = 80, // 0 = Negative, 40, 80, 160, 320, 640, 1280, 2560
  iifPattern = 'homogeneous', // homogeneous | speckled | nucleolar | centromere | dense_fine_speckled
  rfIuMl = 12,
  antiCcpUMl = 8,
  hlaB27 = false,
  antiDsDna = false,
  antiSmith = false,
  antiRoSsa = false,
  antiScl70 = false,
  antiJo1 = false,
  lowComplement = false
}) {
  const anaLogFactor =
    anaTiterDenominator >= 80 ? Math.min(1.0, Math.log2(anaTiterDenominator / 40) / 6.0) : 0.0;

  // Compute normalized diagnostic affinity scores [0..99%] across major systemic autoimmune phenotypes
  let sleScore = anaLogFactor * 38;
  if (iifPattern === 'homogeneous') sleScore += 14;
  if (antiDsDna) sleScore += 28;
  if (antiSmith) sleScore += 32;
  if (lowComplement) sleScore += 14;
  if (iifPattern === 'dense_fine_speckled' && !antiDsDna && !antiSmith) sleScore -= 22; // DFS70 negative predictor!

  let raScore = 6;
  if (rfIuMl > 15) raScore += Math.min(28, (rfIuMl / 120) * 28);
  if (antiCcpUMl > 20) raScore += Math.min(58, 34 + (antiCcpUMl / 200) * 24); // ~96% specificity

  let sscScore = anaLogFactor * 22;
  if (iifPattern === 'centromere') sscScore += 56; // Limited cutaneous CREST
  if (iifPattern === 'nucleolar') sscScore += 36;
  if (antiScl70) sscScore += 52; // Diffuse SSc + ILD alert

  let sjogrensScore = anaLogFactor * 20;
  if (iifPattern === 'speckled') sjogrensScore += 18;
  if (antiRoSsa) sjogrensScore += 48;
  if (rfIuMl > 20) sjogrensScore += 10;

  let myositisScore = 4;
  if (antiJo1) myositisScore += 78; // Antisynthetase syndrome

  let axSpaScore = hlaB27 ? 74 : 8;

  const clampPct = (v) => Math.round(Math.max(2, Math.min(98, v)));
  const profiles = [
    {
      condition: 'Rheumatoid Arthritis (Seropositive Erosive Risk)',
      probabilityPct: clampPct(raScore),
      keyDriver:
        antiCcpUMl > 20
          ? `High-Specificity Anti-CCP (${antiCcpUMl} U/mL) + RF (${rfIuMl} IU/mL)`
          : 'Low/Negative citrullinated peptide reactivity'
    },
    {
      condition: 'Systemic Lupus Erythematosus (SLE)',
      probabilityPct: clampPct(sleScore),
      keyDriver:
        antiSmith || antiDsDna
          ? 'SLE-Specific Anti-dsDNA / Anti-Smith + Complement Consumption'
          : `ANA 1:${anaTiterDenominator || 'Neg'} (${iifPattern} HEp-2 IIF)`
    },
    {
      condition: 'Systemic Sclerosis (CREST / Diffuse Scleroderma)',
      probabilityPct: clampPct(sscScore),
      keyDriver:
        iifPattern === 'centromere'
          ? 'Anti-Centromere Pattern -> Limited SSc + Pulmonary Hypertension Screen'
          : antiScl70
            ? 'Anti-Topoisomerase I (Scl-70) -> Diffuse SSc + HRCT Lung Screen'
            : 'Baseline nucleolar/centromere surveillance'
    },
    {
      condition: "Sjögren's Disease /Sicca Autoimmunity",
      probabilityPct: clampPct(sjogrensScore),
      keyDriver: antiRoSsa ? 'Positive Anti-Ro/SSA-52/60' : 'Speckled nuclear surveillance'
    },
    {
      condition: 'Axial Spondyloarthritis (axSpA / Reactive)',
      probabilityPct: clampPct(axSpaScore),
      keyDriver: hlaB27 ? 'HLA-B27 Class I MHC Positive (LR+ ~ 9.0)' : 'HLA-B27 Negative'
    },
    {
      condition: 'Antisynthetase / Inflammatory Myopathy',
      probabilityPct: clampPct(myositisScore),
      keyDriver: antiJo1 ? 'Anti-Jo-1 Histidyl-tRNA Synthetase -> ILD + Mechanic Hands' : 'Anti-Jo-1 Negative'
    }
  ].sort((a, b) => b.probabilityPct - a.probabilityPct);

  return {
    profiles,
    topPhenotype: profiles[0],
    dfs70Reassurance:
      iifPattern === 'dense_fine_speckled' && !antiDsDna && !antiSmith && !antiScl70
        ? 'Isolated Dense Fine Speckled (DFS70 / LEDGF) pattern without ENA antibodies argues AGAINST systemic autoimmune rheumatic disease.'
        : null
  };
}

/**
 * Biologic Infusion (HCPCS J-Code Buy-and-Bill vs. White-Bagging / AIC) & Biosimilar Parity Catalog
 */
export const BIOLOGIC_JCODE_CATALOG = Object.freeze([
  {
    id: 'infliximab_j1745',
    title: 'Infliximab IV Infusion (400 mg / 40 units)',
    referenceBrand: 'Remicade (J1745) + CPT 96413 Chair',
    biosimilarOption: 'Inflectra / Renflexis / Avsola (Q5103 / Q5104 / Q5121)',
    hcpcsCode: 'J1745 -> Q5121',
    medicareAspPlus6Usd: 1180,
    biosimilarAicTotalUsd: 890,
    typicalHopdBilledUsd: 6450,
    infusionAdminCptUsd: 315,
    frequencyPerYear: 6.5,
    clinicalNote:
      'Hospital Outpatient (HOPD) buy-and-bill routinely marks up reference J1745 by 420%–550%. Moving to an Ambulatory Infusion Center (AIC) with an FDA-approved infliximab biosimilar slashes cost >84%.'
  },
  {
    id: 'rituximab_j9312',
    title: 'Rituximab IV RA / ANCA-Vasculitis Protocol (1,000 mg x 2)',
    referenceBrand: 'Rituxan (J9312 — 100 units per infusion)',
    biosimilarOption: 'Truxima / Ruxience / Riabni (Q5115 / Q5119 / Q5123)',
    hcpcsCode: 'J9312 -> Q5119',
    medicareAspPlus6Usd: 4620,
    biosimilarAicTotalUsd: 2740,
    typicalHopdBilledUsd: 16800,
    infusionAdminCptUsd: 420,
    frequencyPerYear: 2.0,
    clinicalNote:
      'B-cell depleting CD20 therapy shows full ACR50 & ANCA remission equivalence across FDA biosimilars (Ruxience/Truxima) without hospital facility-fee inflation.'
  },
  {
    id: 'adalimumab_subq',
    title: 'Adalimumab 40 mg SubQ Auto-Injector (Monthly / 2 Pens)',
    referenceBrand: 'Reference Humira Pen (NDC PBM Rebate Wall)',
    biosimilarOption: 'FDA Interchangeable Hadlima / Hyrimoz / Yusimry',
    hcpcsCode: 'SubQ Specialty / NDC Parity',
    medicareAspPlus6Usd: 1090,
    biosimilarAicTotalUsd: 625,
    typicalHopdBilledUsd: 7180,
    infusionAdminCptUsd: 0,
    frequencyPerYear: 12.0,
    clinicalNote:
      'Low-WAC / Cost-Plus FDA interchangeable adalimumab biosimilars ($550–$995/mo) eliminate $7,180/mo reference list-price coinsurance & copay-accumulator traps.'
  },
  {
    id: 'tocilizumab_abatacept',
    title: 'Tocilizumab (J3262) / Abatacept (J0129) Monthly IV Infusion',
    referenceBrand: 'Actemra IV 560 mg (J3262) +HOPD Facility Fee',
    biosimilarOption: 'Tofidence / Tyenne (Q5133 / Q5135 IL-6R Biosimilar)',
    hcpcsCode: 'J3262 -> Q5135',
    medicareAspPlus6Usd: 2190,
    biosimilarAicTotalUsd: 1460,
    typicalHopdBilledUsd: 8950,
    infusionAdminCptUsd: 295,
    frequencyPerYear: 12.0,
    clinicalNote:
      'FDA-approved tocilizumab IV/SC biosimilars (Tofidence/Tyenne) + free-standing rheumatology suite administration cut annual out-of-pocket exposure.'
  },
  {
    id: 'us_arthrocentesis_ha',
    title: 'Ultrasound-Guided Knee Arthrocentesis + Viscosupplementation',
    referenceBrand: 'HOPD CPT 20611 + High-Markup J7325 Hyaluronan',
    biosimilarOption: 'In-Office Rheumatology US-Guided CPT 20611 + ASP Drug',
    hcpcsCode: 'CPT 20611 + J7325',
    medicareAspPlus6Usd: 495,
    biosimilarAicTotalUsd: 460,
    typicalHopdBilledUsd: 2840,
    infusionAdminCptUsd: 112,
    frequencyPerYear: 2.0,
    clinicalNote:
      'Hospital outpatient operating-room/facility surcharges turn a 10-minute ultrasound-guided joint injection into a $2,800 bill; office-based rheumatology eliminates the facility fee.'
  },
  {
    id: 'autoimmune_panel_vectra',
    title: 'Comprehensive Autoimmune Serology / Multi-Biomarker Panel',
    referenceBrand: 'Out-of-Network Proprietary Hospital Send-Out Bundle',
    biosimilarOption: 'Contracted Reference Lab CPT-Itemized Cascade (86039 + 86200)',
    hcpcsCode: 'CPT 86039 / 86200 / 81490',
    medicareAspPlus6Usd: 210,
    biosimilarAicTotalUsd: 165,
    typicalHopdBilledUsd: 1950,
    infusionAdminCptUsd: 0,
    frequencyPerYear: 2.0,
    clinicalNote:
      'Ordering reflex ANA IIF -> targeted ENA + CCP + hs-CRP instead of unbundled hospital send-out panels prevents surprise balance-billing.'
  }
]);

export function auditBiologicInfusionQuote({
  procedureId = 'infliximab_j1745',
  quotedBilledUsd = 6450,
  patientCoinsurancePct = 20,
  copayAccumulatorTrapActive = true,
  aspRegionalMultiplier = 1.0
}) {
  const item =
    BIOLOGIC_JCODE_CATALOG.find((b) => b.id === procedureId) || BIOLOGIC_JCODE_CATALOG[0];

  const adjustedMedicareAspUsd =
    (item.medicareAspPlus6Usd + item.infusionAdminCptUsd) * aspRegionalMultiplier;
  const biosimilarBenchmarkUsd = item.biosimilarAicTotalUsd * aspRegionalMultiplier;

  const markupRatio = quotedBilledUsd / Math.max(1, adjustedMedicareAspUsd);
  const markupOverAspPct = Math.max(0, (markupRatio - 1.0) * 100.0);

  const perSessionSavingsUsd = Math.max(0, quotedBilledUsd - biosimilarBenchmarkUsd);
  const annualTotalSavingsUsd = perSessionSavingsUsd * item.frequencyPerYear;

  const patientOutOfPocketQuotedPerSession = quotedBilledUsd * (patientCoinsurancePct / 100.0);
  const patientOutOfPocketBiosimilarPerSession =
    biosimilarBenchmarkUsd * (patientCoinsurancePct / 100.0);
  const annualPatientOopSavingsUsd =
    Math.max(0, patientOutOfPocketQuotedPerSession - patientOutOfPocketBiosimilarPerSession) *
    item.frequencyPerYear;

  let auditVerdict = 'FAIR BENCHMARK (< 140% Medicare ASP + 6%)';
  let verdictSeverity = 'fair';
  if (markupRatio >= 3.0) {
    auditVerdict = `PREDATORY HOPD BUY-AND-BILL MARKUP (${(markupRatio * 100).toFixed(0)}% of Medicare ASP+6%)`;
    verdictSeverity = 'predatory';
  } else if (markupRatio >= 1.55) {
    auditVerdict = `ELEVATED FACILITY / REFERENCE MARKUP (${(markupRatio * 100).toFixed(0)}% of Medicare ASP+6%)`;
    verdictSeverity = 'elevated';
  }

  const accumulatorAlert = copayAccumulatorTrapActive
    ? 'COPAY ACCUMULATOR / MAXIMIZER TRAP DETECTED: Manufacturer co-pay card funds will NOT credit toward your annual deductible, causing a mid-year "copay cliff". Request a Low-WAC Biosimilar or direct-reimbursement rebate path.'
    : 'Deductible Credit Intact: Assistance applies directly toward Out-of-Pocket Maximum.';

  return {
    item,
    quotedBilledUsd,
    adjustedMedicareAspUsd,
    biosimilarBenchmarkUsd,
    markupRatio,
    markupOverAspPct,
    perSessionSavingsUsd,
    annualTotalSavingsUsd,
    patientOutOfPocketQuotedPerSession,
    patientOutOfPocketBiosimilarPerSession,
    annualPatientOopSavingsUsd,
    auditVerdict,
    verdictSeverity,
    accumulatorAlert
  };
}
