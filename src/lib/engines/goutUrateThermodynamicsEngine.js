/**
 * MODULE 4 ENGINE: Gout Monosodium Urate (MSU) Van 't Hoff Temperature-Dependent
 * Crystallization Thermodynamics, Dietary Purine / Fructose -> Xanthine Oxidase PK Solver,
 * 2015 ACR/EULAR Gout Classification & Colchicine Narrow-Therapeutic-Index Toxicity Shield.
 * Pure ES2024 JavaScript (0.0% TypeScript).
 */

export const GOUT_CLINICAL_SCENARIOS = Object.freeze([
  {
    id: 'nocturnal_podagra_3am',
    title: 'Nocturnal 1st MTP Podagra Flare (sUA 8.4 mg/dL, Toe Temp 30.0°C)',
    subtitle: '3:00 AM acute gouty arthritis: β_MSU = 1.66x supersaturated in cool hallux',
    serumUrateMgDl: 8.4,
    jointTempC: 30.0,
    synovialSodiumMeqL: 142,
    synovialPh: 7.25,
    purineLoadMgDay: 680,
    fructoseLoadGDay: 45,
    xoDrug: 'none',
    xoDoseMg: 0,
    egfrMlMin: 76,
    hlaB5801Positive: false,
    interactant: 'none'
  },
  {
    id: 'steak_ipa_fructose_storm',
    title: 'Ribeye Steak + Craft IPA Beer + HFCS Soda Purine-Lactate Storm',
    subtitle: 'Hypoxanthine surge + hepatic KHK ATP depletion + lactate URAT1 antiport block',
    serumUrateMgDl: 9.6,
    jointTempC: 30.5,
    synovialSodiumMeqL: 145,
    synovialPh: 7.12,
    purineLoadMgDay: 1250,
    fructoseLoadGDay: 95,
    xoDrug: 'none',
    xoDoseMg: 0,
    egfrMlMin: 82,
    hlaB5801Positive: false,
    interactant: 'none'
  },
  {
    id: 'allopurinol_titration_shield',
    title: 'Allopurinol Titration (100 -> 300 mg/d) + Prophylactic Colchicine Shield',
    subtitle: 'Treat-to-Target sUA < 6.0 mg/dL with 0.6 mg daily flare-mobilization prophylaxis',
    serumUrateMgDl: 5.6,
    jointTempC: 31.0,
    synovialSodiumMeqL: 140,
    synovialPh: 7.40,
    purineLoadMgDay: 420,
    fructoseLoadGDay: 18,
    xoDrug: 'allopurinol',
    xoDoseMg: 300,
    egfrMlMin: 68,
    hlaB5801Positive: false,
    interactant: 'none'
  },
  {
    id: 'tophaceous_dissolution_febuxostat',
    title: 'Tophaceous Gout Dissolution Protocol (Febuxostat 80 mg -> sUA < 5.0 mg/dL)',
    subtitle: 'Non-purine selective XO inhibition drives β_MSU < 0.85 so existing tophi dissolve',
    serumUrateMgDl: 4.1,
    jointTempC: 31.5,
    synovialSodiumMeqL: 140,
    synovialPh: 7.42,
    purineLoadMgDay: 380,
    fructoseLoadGDay: 12,
    xoDrug: 'febuxostat',
    xoDoseMg: 80,
    egfrMlMin: 48,
    hlaB5801Positive: false,
    interactant: 'none'
  },
  {
    id: 'hlab5801_scar_alert',
    title: 'HLA-B*5801 Positive Patient + Clarithromycin CYP3A4 Toxicity Trap',
    subtitle: 'CRITICAL SAFETY ALERT: Allopurinol SCAR/SJS-TEN risk + lethal colchicine block',
    serumUrateMgDl: 7.9,
    jointTempC: 30.5,
    synovialSodiumMeqL: 141,
    synovialPh: 7.32,
    purineLoadMgDay: 540,
    fructoseLoadGDay: 30,
    xoDrug: 'allopurinol',
    xoDoseMg: 300,
    egfrMlMin: 26,
    hlaB5801Positive: true,
    interactant: 'clarithromycin'
  }
]);

/**
 * Van 't Hoff Temperature, [Na+], and pH-Dependent Monosodium Urate (MSU) Solubility Engine
 *
 *   S_MSU(T, [Na+], pH) = 6.80 * (140 / [Na+]) * exp(-alpha * (37.0 - T)) * f_acid(pH)
 *
 * Where default alpha = 0.0415 K^-1 (corresponds to molar enthalpy of MSU dissolution ΔH_diss ≈ 32.8 kJ/mol,
 * yielding S_MSU(37°C)=6.80 mg/dL and S_MSU(30°C)=5.08 mg/dL). Pro MD mode allows overriding ΔH_diss.
 */
export function computeMsuSolubilityAndNucleation({
  serumUrateMgDl = 6.2,
  jointTempC = 30.5,
  synovialSodiumMeqL = 140.0,
  synovialPh = 7.4,
  enthalpyDissKjMol = 32.8
}) {
  // Scale exponential temperature slope around canonical 0.0415 at ΔH_diss = 32.8 kJ/mol
  const alphaSlope = 0.0415 * (enthalpyDissKjMol / 32.8);

  // Acidic synovial fluid (lactic acidosis / hypoxia) slightly promotes protonation & nucleation seeding
  const fAcid = 1.0 - Math.max(-0.08, Math.min(0.16, (7.4 - synovialPh) * 0.18));

  const calcSolubilityAtTemp = (tempC) => {
    return (
      6.80 *
      (140.0 / Math.max(115.0, synovialSodiumMeqL)) *
      Math.exp(-alphaSlope * (37.0 - tempC)) *
      fAcid
    );
  };

  const solubilityJointMgDl = calcSolubilityAtTemp(jointTempC);
  const solubilityCore37MgDl = calcSolubilityAtTemp(37.0);
  const solubilityKnee335MgDl = calcSolubilityAtTemp(33.5);
  const solubilityToe30MgDl = calcSolubilityAtTemp(30.0);

  const betaJoint = serumUrateMgDl / Math.max(0.5, solubilityJointMgDl);
  const betaCore37 = serumUrateMgDl / Math.max(0.5, solubilityCore37MgDl);

  // Classical Nucleation Theory: Gibbs Free Energy Barrier ΔG* ∝ γ^3 / (R * T * ln(β))^2
  const tempKelvin = jointTempC + 273.15;
  const gasR = 8.314e-3; // kJ/(mol·K)
  const gammaSurfaceFactor = 18.5; // Scaled interfacial tension factor for physiological kJ/mol barrier
  let deltaGStarKjMol = Infinity;
  let nucleationRateRelative = 0.0;

  if (betaJoint > 1.001) {
    const drivingForce = gasR * tempKelvin * Math.log(betaJoint);
    deltaGStarKjMol = Math.pow(gammaSurfaceFactor, 1.8) / Math.max(1e-4, drivingForce * drivingForce);
    nucleationRateRelative = Math.min(100.0, 100.0 * Math.exp(-deltaGStarKjMol / 42.0));
  }

  let zoneStatus = 'Metastable Equilibrium Zone (0.85 ≤ β ≤ 1.00)';
  let zoneClass = 'metastable';
  let clinicalExplanation =
    'Near thermodynamic saturation boundary; cold exposure or microtrauma can trigger heterogeneous crystal seeding.';

  if (betaJoint < 0.85) {
    zoneStatus = 'Undersaturated Crystal-Dissolution Zone (β < 0.85)';
    zoneClass = 'dissolution';
    clinicalExplanation =
      'Sub-saturation achieved! Existing intra-articular MSU needles and subcutaneous tophi actively dissolve into solution.';
  } else if (betaJoint > 1.0) {
    zoneStatus = 'Supersaturated Podagra Nucleation Zone (β > 1.00)';
    zoneClass = 'supersaturated';
    clinicalExplanation =
      betaCore37 < 1.0
        ? `THERMAL PARADOX EXPLAINED: Patient is undersaturated at 37°C core (β=${betaCore37.toFixed(
            2
          )}) yet ${(betaJoint * 100).toFixed(
            0
          )}% supersaturated in this ${jointTempC.toFixed(1)}°C peripheral joint (S_MSU=${solubilityJointMgDl.toFixed(
            2
          )} mg/dL)!`
        : `Global systemic & peripheral supersaturation (β=${betaJoint.toFixed(
            2
          )}x): spontaneous NLRP3 inflammasome MSU crystal precipitation active.`;
  }

  // Generate temperature phase curve from 26°C to 39°C
  const phaseCurve = [];
  for (let t = 26.0; t <= 39.0; t += 0.5) {
    const sol = calcSolubilityAtTemp(t);
    phaseCurve.push({
      tempC: t,
      solubilityMgDl: sol,
      dissolutionCeilingMgDl: sol * 0.85,
      betaAtTemp: serumUrateMgDl / sol
    });
  }

  return {
    serumUrateMgDl,
    jointTempC,
    solubilityJointMgDl,
    solubilityCore37MgDl,
    solubilityKnee335MgDl,
    solubilityToe30MgDl,
    betaJoint,
    betaCore37,
    deltaGStarKjMol: Number.isFinite(deltaGStarKjMol) ? deltaGStarKjMol : null,
    nucleationRateRelative,
    zoneStatus,
    zoneClass,
    clinicalExplanation,
    phaseCurve
  };
}

/**
 * Dietary Purine + Hepatic KHK Fructose-ATP Surge & Competitive/Non-Competitive
 * Xanthine Oxidase (XO) Pharmacokinetic Steady-State & 24-Hour Trajectory Solver.
 *
 *   d[sUA]/dt = (Vmax_XO * [Purine]) / (Km_XO * (1 + [I]/Ki) + [Purine]) + k_fru*[Fru] - k_renal*[sUA]
 */
export function simulatePurineXanthineOxidasePk({
  purineLoadMgDay = 550,
  fructoseLoadGDay = 35,
  xoDrug = 'none',
  xoDoseMg = 0,
  egfrMlMin = 75,
  kiOxypurinolUmOverride = null
}) {
  const vmaxXo = 0.58; // mg/dL/hr maximal hepatic XO flux
  const kmXo = 380.0; // mg/day equivalent purine pool half-saturation

  // Inhibitor potency ([I]/Ki dimensionless inhibition factor)
  let inhibitionFactor = 0.0;
  const kiScale = kiOxypurinolUmOverride ? 1.8 / Math.max(0.2, kiOxypurinolUmOverride) : 1.0;

  if (xoDrug === 'allopurinol' && xoDoseMg > 0) {
    // Oxypurinol active metabolite competitive/suicide inhibition
    inhibitionFactor = (xoDoseMg / 115.0) * 1.45 * kiScale;
  } else if (xoDrug === 'febuxostat' && xoDoseMg > 0) {
    // High-affinity non-purine XO channel blocker (40 mg ~ 300 mg allopurinol; 80 mg stronger)
    inhibitionFactor = (xoDoseMg / 28.0) * 1.85 * kiScale;
  }

  const effectiveKm = kmXo * (1.0 + inhibitionFactor);
  const xoProductionRate = (vmaxXo * (purineLoadMgDay + 260.0)) / (effectiveKm + purineLoadMgDay + 260.0);

  // Fructose hepatic KHK phosphorylation rapidly depletes intracellular Pi -> AMP deaminase -> Urate surge
  const fructoseSurgeRate = 0.00145 * fructoseLoadGDay;

  // Renal URAT1 / GLUT9 clearance scaled by eGFR
  const renalClearanceK = 0.044 * (0.35 + 0.65 * Math.min(1.25, Math.max(0.15, egfrMlMin / 90.0)));

  const predictedSteadyStateSua = (xoProductionRate + fructoseSurgeRate) / Math.max(0.012, renalClearanceK);

  // 24-hour post-meal & post-dose dynamic curve (Euler integration dt = 0.5 hr)
  const hourlyTrajectory = [];
  let sUA = Math.min(13.5, Math.max(2.8, predictedSteadyStateSua * 0.96));
  for (let hr = 0; hr <= 24; hr += 1) {
    const postprandialPulse =
      hr >= 2 && hr <= 7 ? 1.0 + 0.42 * Math.sin(((hr - 2) / 5.0) * Math.PI) : 0.88;
    const prod = xoProductionRate * postprandialPulse + fructoseSurgeRate * (hr >= 1 && hr <= 5 ? 1.85 : 0.65);
    const elim = renalClearanceK * sUA;
    sUA = Math.max(2.0, Math.min(14.5, sUA + (prod - elim)));
    hourlyTrajectory.push({
      hour: hr,
      sUAMgDl: sUA,
      xoFluxPct: (1.0 / (1.0 + inhibitionFactor)) * 100.0
    });
  }

  return {
    predictedSteadyStateSua,
    xoInhibitionPct: (1.0 - 1.0 / (1.0 + inhibitionFactor)) * 100.0,
    xoProductionRate,
    fructoseSurgeRate,
    renalClearanceK,
    targetBelow6Achieved: predictedSteadyStateSua < 6.0,
    tophusTargetBelow5Achieved: predictedSteadyStateSua < 5.0,
    hourlyTrajectory
  };
}

export const COLCHICINE_INTERACTANTS = Object.freeze([
  { id: 'none', label: 'No CYP3A4 / P-gp Inhibitor Co-Prescribed', riskLevel: 'standard' },
  { id: 'clarithromycin', label: 'Clarithromycin (Strong CYP3A4 + P-gp Inhibitor)', riskLevel: 'contraindicated' },
  { id: 'cyclosporine', label: 'Cyclosporine (Potent P-gp + CYP3A4 Blockade)', riskLevel: 'contraindicated' },
  { id: 'diltiazem_verapamil', label: 'Diltiazem / Verapamil (Moderate CYP3A4 + P-gp)', riskLevel: 'dose_reduce' },
  { id: 'grapefruit_statin', label: 'Grapefruit Juice + High-Dose Atorvastatin (Neuromyopathy Risk)', riskLevel: 'caution' }
]);

/**
 * Evaluates FDA/ACR AGREE-Trial Low-Dose Colchicine Regimen (1.2 mg + 0.6 mg @ +1h = 1.8 mg max)
 * and HLA-B*5801 Allopurinol SCAR Pharmacogenomic Safety Shield.
 */
export function evaluateColchicineAndPharmacogenomicShield({
  egfrMlMin = 75,
  interactant = 'none',
  xoDrug = 'none',
  hlaB5801Positive = false
}) {
  const interObj =
    COLCHICINE_INTERACTANTS.find((c) => c.id === interactant) || COLCHICINE_INTERACTANTS[0];

  const warnings = [];
  let colchicineRegimen =
    'Standard AGREE Low-Dose Flare Protocol: 1.2 mg PO immediately at flare aura, followed by 0.6 mg PO 1 hour later (1.8 mg total Day 1 max).';
  let safetyTier = 'safe';

  if (interObj.riskLevel === 'contraindicated') {
    safetyTier = 'lethal_alert';
    colchicineRegimen =
      'CONTRAINDICATED — DO NOT ADMINISTER COLCHICINE! Switch acute flare management to Prednisone 30–40 mg PO or Intra-articular Corticosteroid / IL-1β blockade (Anakinra).';
    warnings.push(
      `FATAL PANCYTOPENIA / MULTIORGAN TOXICITY RISK: ${interObj.label} elevates intracellular colchicine 300%–700% via P-gp + CYP3A4 arrest.`
    );
  } else if (egfrMlMin < 30) {
    safetyTier = 'renal_alert';
    colchicineRegimen =
      'Severe CKD (eGFR < 30 mL/min): Avoid repeated colchicine courses (max single 0.6 mg dose no more than once every 2 weeks); prefer short-course oral/IA glucocorticoid.';
    warnings.push(
      `Severe Renal Impairment (eGFR ${egfrMlMin} mL/min): Prolonged colchicine half-life (>3x) creates high risk of rhabdomyolysis & bone marrow suppression.`
    );
  } else if (interObj.riskLevel === 'dose_reduce') {
    safetyTier = 'caution';
    colchicineRegimen =
      'Dose-Adjusted Regimen Required: Maximum 0.6 mg x 1 dose + 0.3 mg 1h later; do not repeat for at least 3 days.';
    warnings.push(`Moderate CYP3A4/P-gp Inhibition (${interObj.label}): 50% dose reduction mandated.`);
  } else if (interObj.riskLevel === 'caution') {
    safetyTier = 'caution';
    warnings.push('Additive myotoxicity risk with lipophilic statins / intestinal CYP3A4 inhibition; monitor CK.');
  }

  if (hlaB5801Positive && xoDrug === 'allopurinol') {
    safetyTier = 'lethal_alert';
    warnings.push(
      'PHARMACOGENOMIC BLACK-BOX ALERT (HLA-B*5801 POSITIVE): High risk of fatal Allopurinol Hypersensitivity Syndrome / Stevens-Johnson / TEN! Switch immediately to Febuxostat.'
    );
  }

  return {
    safetyTier,
    colchicineRegimen,
    interactantLabel: interObj.label,
    warnings
  };
}
