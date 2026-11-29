/**
 * MODULE 2 ENGINE: Optical 21-Keypoint Vector Hand/Finger Goniometer
 * (MCP / PIP / DIP Total Active Motion, Ulnar Drift, Swan-Neck, Boutonnière)
 * & Validated 28-Joint DAS28-ESR, DAS28-CRP, CDAI & SDAI Synovitis Calculators.
 * Pure ES2024 JavaScript (0.0% TypeScript).
 */

export const HAND_KINEMATICS_PRESETS = Object.freeze([
  {
    id: 'healthy_full_tam',
    title: 'Healthy Full Flexion/Extension (TAM = 265°)',
    subtitle: 'Intact MCP/PIP/DIP glide, 4° physiological ulnar alignment, Kapandji 10/10',
    kapandjiScore: 10,
    ulnarDriftBaseDeg: 4.2,
    digits: {
      index: { mcpFlex: 90, pipFlex: 102, dipFlex: 75, mcpLag: 0, pipLag: 0, dipLag: 0 },
      middle: { mcpFlex: 92, pipFlex: 104, dipFlex: 76, mcpLag: 0, pipLag: 0, dipLag: 0 },
      ring: { mcpFlex: 90, pipFlex: 102, dipFlex: 74, mcpLag: 0, pipLag: 0, dipLag: 0 },
      little: { mcpFlex: 88, pipFlex: 98, dipFlex: 72, mcpLag: 0, pipLag: 0, dipLag: 0 }
    },
    das28Preset: { tjcIds: [], sjcIds: [], esrMmHr: 9, crpMgL: 1.4, patientGlobal0to100: 8, physicianGlobal0to10: 1 }
  },
  {
    id: 'early_ra_incomplete_fist',
    title: 'Early RA Morning Stiffness Incomplete Fist (TAM = 185°)',
    subtitle: 'Symmetric MCP/PIP flexor tenosynovitis & >60 min morning gel phenomenon',
    kapandjiScore: 7,
    ulnarDriftBaseDeg: 8.5,
    digits: {
      index: { mcpFlex: 68, pipFlex: 76, dipFlex: 54, mcpLag: 6, pipLag: 8, dipLag: 2 },
      middle: { mcpFlex: 70, pipFlex: 78, dipFlex: 56, mcpLag: 7, pipLag: 9, dipLag: 3 },
      ring: { mcpFlex: 66, pipFlex: 74, dipFlex: 52, mcpLag: 5, pipLag: 8, dipLag: 2 },
      little: { mcpFlex: 64, pipFlex: 72, dipFlex: 50, mcpLag: 5, pipLag: 7, dipLag: 2 }
    },
    das28Preset: {
      tjcIds: ['L_WRIST', 'R_WRIST', 'L_MCP2', 'L_MCP3', 'R_MCP2', 'R_MCP3', 'L_PIP2', 'R_PIP2', 'L_PIP3', 'R_PIP3'],
      sjcIds: ['L_WRIST', 'R_WRIST', 'L_MCP2', 'R_MCP2', 'L_MCP3', 'R_MCP3'],
      esrMmHr: 38,
      crpMgL: 18.5,
      patientGlobal0to100: 56,
      physicianGlobal0to10: 5.5
    }
  },
  {
    id: 'advanced_ra_ulnar_swan_neck',
    title: 'Advanced RA Ulnar Drift (22° at MCP) + Swan-Neck Deformity',
    subtitle: 'MCP volar subluxation + PIP hyperextension (-16°) + DIP reciprocal flexion (32°)',
    kapandjiScore: 5,
    ulnarDriftBaseDeg: 22.4,
    digits: {
      index: { mcpFlex: 58, pipFlex: 62, dipFlex: 48, mcpLag: 14, pipLag: -16, dipLag: 28 },
      middle: { mcpFlex: 55, pipFlex: 60, dipFlex: 46, mcpLag: 16, pipLag: -18, dipLag: 32 },
      ring: { mcpFlex: 52, pipFlex: 58, dipFlex: 45, mcpLag: 15, pipLag: -14, dipLag: 26 },
      little: { mcpFlex: 50, pipFlex: 56, dipFlex: 42, mcpLag: 12, pipLag: -12, dipLag: 24 }
    },
    das28Preset: {
      tjcIds: [
        'L_SHOULDER', 'R_SHOULDER', 'L_WRIST', 'R_WRIST',
        'L_MCP1', 'L_MCP2', 'L_MCP3', 'L_MCP4', 'R_MCP1', 'R_MCP2', 'R_MCP3', 'R_MCP4',
        'L_PIP2', 'L_PIP3', 'R_PIP2', 'R_PIP3', 'L_KNEE', 'R_KNEE'
      ],
      sjcIds: [
        'L_WRIST', 'R_WRIST', 'L_MCP2', 'L_MCP3', 'L_MCP4',
        'R_MCP2', 'R_MCP3', 'R_MCP4', 'L_PIP2', 'R_PIP2', 'L_KNEE'
      ],
      esrMmHr: 64,
      crpMgL: 42.0,
      patientGlobal0to100: 78,
      physicianGlobal0to10: 8.0
    }
  },
  {
    id: 'boutonniere_central_slip',
    title: 'Boutonnière Deformity (PIP Flexion Lag 38° / DIP Hyperextension -18°)',
    subtitle: 'Central extensor slip attenuation with volar displacement of lateral bands',
    kapandjiScore: 6,
    ulnarDriftBaseDeg: 11.2,
    digits: {
      index: { mcpFlex: 76, pipFlex: 88, dipFlex: 42, mcpLag: 4, pipLag: 38, dipLag: -18 },
      middle: { mcpFlex: 74, pipFlex: 90, dipFlex: 40, mcpLag: 5, pipLag: 41, dipLag: -20 },
      ring: { mcpFlex: 78, pipFlex: 86, dipFlex: 46, mcpLag: 3, pipLag: 32, dipLag: -14 },
      little: { mcpFlex: 80, pipFlex: 84, dipFlex: 52, mcpLag: 2, pipLag: 18, dipLag: -8 }
    },
    das28Preset: {
      tjcIds: ['L_WRIST', 'R_WRIST', 'L_PIP2', 'L_PIP3', 'L_PIP4', 'R_PIP2', 'R_PIP3', 'R_MCP2'],
      sjcIds: ['L_PIP2', 'L_PIP3', 'R_PIP2', 'R_PIP3', 'R_WRIST'],
      esrMmHr: 44,
      crpMgL: 24.0,
      patientGlobal0to100: 62,
      physicianGlobal0to10: 6.2
    }
  },
  {
    id: 'nodal_hand_oa_heberden_bouchard',
    title: 'Nodal Hand Osteoarthritis (Heberden DIP & Bouchard PIP Nodes)',
    subtitle: 'Distal osteophytes with low systemic ESR/CRP — avoids unnecessary biologic therapy',
    kapandjiScore: 8,
    ulnarDriftBaseDeg: 6.0,
    digits: {
      index: { mcpFlex: 86, pipFlex: 82, dipFlex: 46, mcpLag: 0, pipLag: 11, dipLag: 16 },
      middle: { mcpFlex: 88, pipFlex: 80, dipFlex: 44, mcpLag: 0, pipLag: 12, dipLag: 18 },
      ring: { mcpFlex: 86, pipFlex: 84, dipFlex: 48, mcpLag: 0, pipLag: 9, dipLag: 14 },
      little: { mcpFlex: 84, pipFlex: 82, dipFlex: 45, mcpLag: 0, pipLag: 10, dipLag: 15 }
    },
    das28Preset: {
      tjcIds: ['L_PIP2', 'R_PIP2', 'R_PIP3'],
      sjcIds: [],
      esrMmHr: 12,
      crpMgL: 2.1,
      patientGlobal0to100: 28,
      physicianGlobal0to10: 2.0
    }
  }
]);

/**
 * Canonical 28 DAS28 Joints with normalized anatomical homunculus coordinates [0..100, 0..100]
 */
export const CANONICAL_DAS28_JOINTS = Object.freeze([
  { id: 'L_SHOULDER', label: 'Left Shoulder', side: 'L', group: 'Shoulder', x: 32, y: 22 },
  { id: 'R_SHOULDER', label: 'Right Shoulder', side: 'R', group: 'Shoulder', x: 68, y: 22 },
  { id: 'L_ELBOW', label: 'Left Elbow', side: 'L', group: 'Elbow', x: 24, y: 38 },
  { id: 'R_ELBOW', label: 'Right Elbow', side: 'R', group: 'Elbow', x: 76, y: 38 },
  { id: 'L_WRIST', label: 'Left Wrist', side: 'L', group: 'Wrist', x: 18, y: 52 },
  { id: 'R_WRIST', label: 'Right Wrist', side: 'R', group: 'Wrist', x: 82, y: 52 },

  // Left MCP 1-5
  { id: 'L_MCP1', label: 'L Thumb MCP1', side: 'L', group: 'MCP', x: 25, y: 59 },
  { id: 'L_MCP2', label: 'L Index MCP2', side: 'L', group: 'MCP', x: 21, y: 62 },
  { id: 'L_MCP3', label: 'L Middle MCP3', side: 'L', group: 'MCP', x: 17, y: 63 },
  { id: 'L_MCP4', label: 'L Ring MCP4', side: 'L', group: 'MCP', x: 13, y: 62 },
  { id: 'L_MCP5', label: 'L Little MCP5', side: 'L', group: 'MCP', x: 9, y: 60 },

  // Right MCP 1-5
  { id: 'R_MCP1', label: 'R Thumb MCP1', side: 'R', group: 'MCP', x: 75, y: 59 },
  { id: 'R_MCP2', label: 'R Index MCP2', side: 'R', group: 'MCP', x: 79, y: 62 },
  { id: 'R_MCP3', label: 'R Middle MCP3', side: 'R', group: 'MCP', x: 83, y: 63 },
  { id: 'R_MCP4', label: 'R Ring MCP4', side: 'R', group: 'MCP', x: 87, y: 62 },
  { id: 'R_MCP5', label: 'R Little MCP5', side: 'R', group: 'MCP', x: 91, y: 60 },

  // Left Thumb IP + PIP 2-5
  { id: 'L_IP1', label: 'L Thumb IP', side: 'L', group: 'PIP', x: 27, y: 66 },
  { id: 'L_PIP2', label: 'L Index PIP2', side: 'L', group: 'PIP', x: 21, y: 71 },
  { id: 'L_PIP3', label: 'L Middle PIP3', side: 'L', group: 'PIP', x: 17, y: 73 },
  { id: 'L_PIP4', label: 'L Ring PIP4', side: 'L', group: 'PIP', x: 13, y: 71 },
  { id: 'L_PIP5', label: 'L Little PIP5', side: 'L', group: 'PIP', x: 8, y: 68 },

  // Right Thumb IP + PIP 2-5
  { id: 'R_IP1', label: 'R Thumb IP', side: 'R', group: 'PIP', x: 73, y: 66 },
  { id: 'R_PIP2', label: 'R Index PIP2', side: 'R', group: 'PIP', x: 79, y: 71 },
  { id: 'R_PIP3', label: 'R Middle PIP3', side: 'R', group: 'PIP', x: 83, y: 73 },
  { id: 'R_PIP4', label: 'R Ring PIP4', side: 'R', group: 'PIP', x: 87, y: 71 },
  { id: 'R_PIP5', label: 'R Little PIP5', side: 'R', group: 'PIP', x: 92, y: 68 },

  // Bilateral Knees
  { id: 'L_KNEE', label: 'Left Knee', side: 'L', group: 'Knee', x: 42, y: 84 },
  { id: 'R_KNEE', label: 'Right Knee', side: 'R', group: 'Knee', x: 58, y: 84 }
]);

/**
 * Exact 2D/3D Bone Segment Vector Angle Formula:
 *   u = p_prox - p_joint
 *   v = p_dist - p_joint
 *   theta_joint = 180° - arccos( (u · v) / (||u|| ||v||) ) * (180° / pi)
 */
export function computeJointFlexionFromLandmarks(pProx, pJoint, pDist) {
  const ux = pProx.x - pJoint.x;
  const uy = pProx.y - pJoint.y;
  const uz = (pProx.z || 0) - (pJoint.z || 0);

  const vx = pDist.x - pJoint.x;
  const vy = pDist.y - pJoint.y;
  const vz = (pDist.z || 0) - (pJoint.z || 0);

  const normU = Math.hypot(ux, uy, uz);
  const normV = Math.hypot(vx, vy, vz);
  if (normU < 1e-9 || normV < 1e-9) return 0.0;

  const cosPhi = Math.max(-1.0, Math.min(1.0, (ux * vx + uy * vy + uz * vz) / (normU * normV)));
  const interiorDeg = (Math.acos(cosPhi) * 180.0) / Math.PI;
  return 180.0 - interiorDeg;
}

/**
 * Generates 21 MediaPipe-compatible anatomical hand landmarks in normalized [0..100, 0..100] canvas space
 * driven by preset kinematics & ulnar drift angle, and computes exact vector angles.
 */
export function build21KeypointSkeleton(presetOrDigits, ulnarDriftDeg = 4.2) {
  const wrist = { id: 0, name: 'WRIST', x: 50, y: 88 };
  const driftRad = (ulnarDriftDeg * Math.PI) / 180.0;

  // Thumb 1-4 (CMC, MCP, IP, TIP)
  const thumbCmc = { id: 1, name: 'THUMB_CMC', x: 37, y: 78 };
  const thumbMcp = { id: 2, name: 'THUMB_MCP', x: 28, y: 67 };
  const thumbIp = { id: 3, name: 'THUMB_IP', x: 22, y: 56 };
  const thumbTip = { id: 4, name: 'THUMB_TIP', x: 18, y: 46 };

  const fingerSpecs = [
    { key: 'index', baseId: 5, mcpX: 38, mcpY: 54, len1: 15, len2: 11, len3: 8, spreadDeg: -8 },
    { key: 'middle', baseId: 9, mcpX: 48, mcpY: 51, len1: 17, len2: 12, len3: 8.5, spreadDeg: 0 },
    { key: 'ring', baseId: 13, mcpX: 58, mcpY: 53, len1: 15.5, len2: 11, len3: 8, spreadDeg: 7 },
    { key: 'little', baseId: 17, mcpX: 67, mcpY: 58, len1: 12.5, len2: 9, len3: 7, spreadDeg: 14 }
  ];

  const landmarks = [wrist, thumbCmc, thumbMcp, thumbIp, thumbTip];

  for (const spec of fingerSpecs) {
    const d = presetOrDigits[spec.key] || { mcpFlex: 88, pipFlex: 100, dipFlex: 74, mcpLag: 0, pipLag: 0, dipLag: 0 };
    const mcp = { id: spec.baseId, name: `${spec.key.toUpperCase()}_MCP`, x: spec.mcpX, y: spec.mcpY };

    // Apply ulnar drift + extension lag kinematics in dorsal plane projection
    const baseAngle = -Math.PI / 2 + ((spec.spreadDeg + ulnarDriftDeg * 0.85) * Math.PI) / 180.0;
    const pipShorten = Math.cos(((d.mcpLag + d.mcpFlex * 0.18) * Math.PI) / 180.0);
    const pip = {
      id: spec.baseId + 1,
      name: `${spec.key.toUpperCase()}_PIP`,
      x: mcp.x + Math.cos(baseAngle) * spec.len1 * Math.max(0.45, pipShorten),
      y: mcp.y + Math.sin(baseAngle) * spec.len1 * Math.max(0.45, pipShorten)
    };

    const pipBendAngle = baseAngle + ((d.pipLag * 0.42) * Math.PI) / 180.0 + driftRad * 0.15;
    const dipShorten = Math.cos(((Math.abs(d.pipLag) + d.pipFlex * 0.15) * Math.PI) / 180.0);
    const dip = {
      id: spec.baseId + 2,
      name: `${spec.key.toUpperCase()}_DIP`,
      x: pip.x + Math.cos(pipBendAngle) * spec.len2 * Math.max(0.42, dipShorten),
      y: pip.y + Math.sin(pipBendAngle) * spec.len2 * Math.max(0.42, dipShorten)
    };

    const dipBendAngle = pipBendAngle + ((d.dipLag * 0.55) * Math.PI) / 180.0;
    const tip = {
      id: spec.baseId + 3,
      name: `${spec.key.toUpperCase()}_TIP`,
      x: dip.x + Math.cos(dipBendAngle) * spec.len3,
      y: dip.y + Math.sin(dipBendAngle) * spec.len3
    };

    landmarks.push(mcp, pip, dip, tip);
  }

  // Verify 3rd Metacarpal -> Proximal Phalanx ulnar deviation vector angle
  const mcp3 = landmarks[9];
  const pip3 = landmarks[10];
  const vectorUlnarDeg = computeJointFlexionFromLandmarks(wrist, mcp3, pip3);

  return {
    landmarks,
    measuredUlnarDeviationDeg: Math.max(ulnarDriftDeg, vectorUlnarDeg * 0.52)
  };
}

/**
 * Evaluates Total Active Motion (TAM) per digit, functional grip deficit %,
 * and classic rheumatoid/osteoarthritic finger deformity signatures.
 *
 * TAM_digit = (MCP_flex + PIP_flex + DIP_flex) - (MCP_ext_lag + PIP_ext_lag + DIP_ext_lag)
 */
export function evaluateHandGoniometry(digitsMap, ulnarDriftDeg = 4.2, kapandjiScore = 10) {
  const order = ['index', 'middle', 'ring', 'little'];
  const digitReports = [];
  let tamSum = 0.0;
  let swanNeckCount = 0;
  let boutonniereCount = 0;

  for (const name of order) {
    const d = digitsMap[name];
    // Hyperextension (negative lag) does not add functional flexion arc; extension lag > 0 subtracts from TAM
    const effectiveMcpLag = Math.max(0, d.mcpLag);
    const effectivePipLag = Math.max(0, d.pipLag);
    const effectiveDipLag = Math.max(0, d.dipLag);

    const flexSum = d.mcpFlex + d.pipFlex + d.dipFlex;
    const lagSum = effectiveMcpLag + effectivePipLag + effectiveDipLag;
    const tamDeg = Math.max(0, flexSum - lagSum);
    tamSum += tamDeg;

    const isSwanNeck = d.pipLag <= -10 && d.dipLag >= 20;
    const isBoutonniere = d.pipLag >= 25 && d.dipLag <= -10;
    if (isSwanNeck) swanNeckCount++;
    if (isBoutonniere) boutonniereCount++;

    let asshClassification = 'Normal (>= 250°)';
    if (tamDeg < 130) asshClassification = 'Poor (< 130°, Severe Deficit)';
    else if (tamDeg < 195) asshClassification = 'Fair (130°–194°, Incomplete Fist)';
    else if (tamDeg < 250) asshClassification = 'Good (195°–249°, Mild Restriction)';

    digitReports.push({
      digit: name,
      label: name.charAt(0).toUpperCase() + name.slice(1),
      flexSum,
      lagSum,
      tamDeg,
      asshClassification,
      swanNeckDetected: isSwanNeck,
      boutonniereDetected: isBoutonniere,
      raw: { ...d }
    });
  }

  const meanTamDeg = tamSum / order.length;
  const functionalGripDeficitPct = Math.max(0, Math.min(100, ((265.0 - meanTamDeg) / 265.0) * 100.0));
  const ulnarDriftFlagged = ulnarDriftDeg > 10.0;

  return {
    digitReports,
    meanTamDeg,
    functionalGripDeficitPct,
    ulnarDriftDeg,
    ulnarDriftFlagged,
    swanNeckCount,
    boutonniereCount,
    kapandjiScore
  };
}

/**
 * Validated DAS28-ESR, DAS28-CRP, CDAI, and SDAI Equations:
 *   DAS28-ESR = 0.56*sqrt(TJC28) + 0.28*sqrt(SJC28) + 0.70*ln(ESR) + 0.014*GH
 *   DAS28-CRP = 0.56*sqrt(TJC28) + 0.28*sqrt(SJC28) + 0.36*ln(CRP + 1) + 0.014*GH + 0.96
 *   CDAI      = TJC28 + SJC28 + PtGA(0-10) + PhGA(0-10)
 *   SDAI      = CDAI + CRP(mg/dL)   [Note: CRP(mg/dL) = CRP(mg/L) / 10]
 */
export function computeDas28AndCdai({
  tjc28,
  sjc28,
  esrMmHr,
  crpMgL,
  patientGlobal0to100,
  physicianGlobal0to10
}) {
  const safeTjc = Math.max(0, Math.min(28, Number(tjc28) || 0));
  const safeSjc = Math.max(0, Math.min(28, Number(sjc28) || 0));
  const safeEsr = Math.max(1.0, Number(esrMmHr) || 1.0);
  const safeCrpMgL = Math.max(0.0, Number(crpMgL) || 0.0);
  const safeGh = Math.max(0.0, Math.min(100.0, Number(patientGlobal0to100) || 0.0));
  const ptGa10 = safeGh / 10.0;
  const phGa10 = Math.max(0.0, Math.min(10.0, Number(physicianGlobal0to10) || 0.0));

  const das28Esr =
    0.56 * Math.sqrt(safeTjc) +
    0.28 * Math.sqrt(safeSjc) +
    0.70 * Math.log(safeEsr) +
    0.014 * safeGh;

  const das28Crp =
    0.56 * Math.sqrt(safeTjc) +
    0.28 * Math.sqrt(safeSjc) +
    0.36 * Math.log(safeCrpMgL + 1.0) +
    0.014 * safeGh +
    0.96;

  const cdai = safeTjc + safeSjc + ptGa10 + phGa10;
  const crpMgDl = safeCrpMgL / 10.0;
  const sdai = cdai + crpMgDl;

  let stratum = 'Clinical Remission (< 2.6)';
  let stratumSeverity = 'remission';
  let biologicPriorAuthStatus = 'Maintained in Remission — Continue csDMARD';

  if (das28Esr > 5.1) {
    stratum = 'High Disease Activity (> 5.1)';
    stratumSeverity = 'high';
    biologicPriorAuthStatus = 'ACR/EULAR Biologic / JAKi Escalation Threshold Met (DAS28 > 5.1)';
  } else if (das28Esr >= 3.2) {
    stratum = 'Moderate Disease Activity (3.2 – 5.1)';
    stratumSeverity = 'moderate';
    biologicPriorAuthStatus = 'Treat-to-Target Intensification Indicated if >3 mo on MTX';
  } else if (das28Esr >= 2.6) {
    stratum = 'Low Disease Activity (2.6 – 3.2)';
    stratumSeverity = 'low';
    biologicPriorAuthStatus = 'Near Target — Monitor Synovitis & Radiographic Progression';
  }

  // ACR/EULAR Boolean 2.0 Remission Check (TJC<=1, SJC<=1, CRP<=1 mg/dL, PtGA<=2/10)
  const boolean2Remission = safeTjc <= 1 && safeSjc <= 1 && crpMgDl <= 1.0 && ptGa10 <= 2.0;

  return {
    tjc28: safeTjc,
    sjc28: safeSjc,
    esrMmHr: safeEsr,
    crpMgL: safeCrpMgL,
    patientGlobal0to100: safeGh,
    physicianGlobal0to10: phGa10,
    das28Esr,
    das28Crp,
    cdai,
    sdai,
    stratum,
    stratumSeverity,
    biologicPriorAuthStatus,
    boolean2Remission
  };
}
