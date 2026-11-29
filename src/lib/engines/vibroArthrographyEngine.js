/**
 * MODULE 1 ENGINE: Acoustic Joint Vibroarthrography (VAG) Stethoscope,
 * Angular-Gated Patellofemoral Friction Mapper & Kellgren-Lawrence (KL Grade 0-IV) Classifier.
 * Pure ES2024 JavaScript (0.0% TypeScript).
 */

export const CLINICAL_VAG_PRESETS = Object.freeze([
  {
    id: 'kl0_healthy_hyaline',
    title: 'Healthy Hyaline Cartilage Baseline',
    subtitle: 'KL Grade 0 (μ ≈ 0.002 boundary lubrication, silent glide)',
    frictionMu: 0.0022,
    baseNoiseAmp: 0.022,
    pfEngagementAmp: 0.015,
    midTrochlearAmp: 0.014,
    deepTibiofemoralAmp: 0.016,
    meniscalClickAngleDeg: null,
    meniscalClickAmp: 0.0,
    sawtoothEburnation: 0.0,
    carrierFreqHz: 95,
    defaultWomac: { pain: 1, stiffness: 0, functionScore: 3 }
  },
  {
    id: 'kl1_chondromalacia_patellae',
    title: 'Chondromalacia Patellae Early Fibrillation',
    subtitle: 'KL Grade I (15°–35° patellofemoral engagement crepitus)',
    frictionMu: 0.014,
    baseNoiseAmp: 0.055,
    pfEngagementAmp: 0.42,
    midTrochlearAmp: 0.11,
    deepTibiofemoralAmp: 0.08,
    meniscalClickAngleDeg: null,
    meniscalClickAmp: 0.0,
    sawtoothEburnation: 0.08,
    carrierFreqHz: 265,
    defaultWomac: { pain: 5, stiffness: 2, functionScore: 16 }
  },
  {
    id: 'meniscal_catch_click_42',
    title: 'Degenerative Meniscal Tear',
    subtitle: 'High-Amplitude 42° Posterior Horn Catch-Click Impulse',
    frictionMu: 0.019,
    baseNoiseAmp: 0.06,
    pfEngagementAmp: 0.12,
    midTrochlearAmp: 0.34,
    deepTibiofemoralAmp: 0.19,
    meniscalClickAngleDeg: 42.0,
    meniscalClickAmp: 0.92,
    sawtoothEburnation: 0.12,
    carrierFreqHz: 520,
    defaultWomac: { pain: 9, stiffness: 3, functionScore: 27 }
  },
  {
    id: 'kl2_3_moderate_oa_grinding',
    title: 'Moderate Osteoarthritis Cartilage Thinning',
    subtitle: 'KL Grade II–III (35°–85° coarse trochlear & condylar grinding)',
    frictionMu: 0.048,
    baseNoiseAmp: 0.12,
    pfEngagementAmp: 0.38,
    midTrochlearAmp: 0.62,
    deepTibiofemoralAmp: 0.58,
    meniscalClickAngleDeg: 58.0,
    meniscalClickAmp: 0.35,
    sawtoothEburnation: 0.45,
    carrierFreqHz: 410,
    defaultWomac: { pain: 12, stiffness: 5, functionScore: 39 }
  },
  {
    id: 'kl4_subchondral_eburnation',
    title: 'Severe Subchondral Bone-on-Bone Eburnation',
    subtitle: 'KL Grade IV (Continuous broadband 80–1,850 Hz sawtooth friction)',
    frictionMu: 0.135,
    baseNoiseAmp: 0.26,
    pfEngagementAmp: 0.74,
    midTrochlearAmp: 0.88,
    deepTibiofemoralAmp: 0.96,
    meniscalClickAngleDeg: 33.0,
    meniscalClickAmp: 0.48,
    sawtoothEburnation: 0.94,
    carrierFreqHz: 780,
    defaultWomac: { pain: 17, stiffness: 7, functionScore: 56 }
  }
]);

/**
 * Deterministic PRNG so clinical simulator waveforms are reproducible and verifiable
 */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Synthesizes a 4-second 0° -> 95° -> 0° flexion-extension VAG sweep
 * sampled at effective analysis rate (4,096 samples over 4.0 s -> fs = 1024 Hz,
 * representing decimated 48 kHz UNPROCESSED contact stethoscope envelope up to 2,500 Hz).
 */
export function synthesizeVagSweep(presetId, options = {}) {
  const preset =
    CLINICAL_VAG_PRESETS.find((p) => p.id === presetId) || CLINICAL_VAG_PRESETS[0];
  const sampleCount = options.sampleCount || 2048;
  const durationSec = options.durationSec || 4.0;
  const fs = sampleCount / durationSec;
  const rand = mulberry32(options.seed ?? 31072026);

  const signal = new Float64Array(sampleCount);
  const anglesDeg = new Float64Array(sampleCount);

  for (let i = 0; i < sampleCount; i++) {
    const t = (i / sampleCount) * durationSec;
    // Smooth 0° -> 95° -> 0° seated knee flexion-extension cycle
    const theta = 95.0 * Math.pow(Math.sin((Math.PI * t) / durationSec), 1.08);
    anglesDeg[i] = theta;

    // Angular sector envelopes
    const pfEnv = Math.exp(-Math.pow((theta - 25.0) / 9.5, 2.0));
    const midEnv = Math.exp(-Math.pow((theta - 50.0) / 14.0, 2.0));
    const deepEnv = Math.exp(-Math.pow((theta - 80.0) / 13.5, 2.0));

    const white = (rand() * 2.0 - 1.0) + 0.5 * (rand() * 2.0 - 1.0);
    const f1 = Math.sin(2.0 * Math.PI * preset.carrierFreqHz * t + 0.4 * white);
    const f2 = Math.sin(2.0 * Math.PI * (preset.carrierFreqHz * 1.83) * t);

    // Sawtooth stick-slip eburnation harmonics for degenerated subchondral bone
    const sawPhase = (t * (preset.carrierFreqHz * 0.42)) % 1.0;
    const sawStickSlip = (2.0 * sawPhase - 1.0) * preset.sawtoothEburnation;

    let sample =
      preset.baseNoiseAmp * 0.35 * white +
      preset.pfEngagementAmp * pfEnv * (0.65 * f1 + 0.35 * white) +
      preset.midTrochlearAmp * midEnv * (0.5 * f1 + 0.3 * f2 + 0.4 * white) +
      preset.deepTibiofemoralAmp * deepEnv * (0.45 * f2 + 0.55 * sawStickSlip + 0.35 * white);

    // Transient high-crest-factor meniscal tear click at target angle
    if (preset.meniscalClickAngleDeg !== null) {
      const clickDist = Math.abs(theta - preset.meniscalClickAngleDeg);
      if (clickDist < 2.4) {
        const clickEnv = Math.exp(-Math.pow(clickDist / 0.72, 2.0));
        sample +=
          preset.meniscalClickAmp *
          clickEnv *
          Math.sin(2.0 * Math.PI * 640.0 * t) *
          (1.0 + 0.3 * white);
      }
    }

    signal[i] = Math.max(-1.6, Math.min(1.6, sample));
  }

  return {
    preset,
    signal,
    anglesDeg,
    sampleRateHz: fs,
    durationSec
  };
}

function varianceOf(arr) {
  const n = arr.length;
  if (n < 2) return 1e-12;
  let mean = 0.0;
  for (let i = 0; i < n; i++) mean += arr[i];
  mean /= n;
  let sumSq = 0.0;
  for (let i = 0; i < n; i++) {
    const d = arr[i] - mean;
    sumSq += d * d;
  }
  return Math.max(sumSq / (n - 1), 1e-12);
}

/**
 * Computes Rangayyan Vibroarthrographic Mobility (M_x), Form Factor (FF),
 * Normalized Shannon Spectral Entropy (H_s), Angular Sector Energies,
 * and Acoustic Kellgren-Lawrence (KL Grade 0–IV) Equivalent.
 *
 * Formulas:
 *   M_x = sqrt( Var(x') / Var(x) )
 *   FF  = M_{x'} / M_x = sqrt( Var(x'') * Var(x) ) / Var(x')
 *   H_s = - (1 / ln(N_f)) * sum_k P_k * ln(P_k)
 */
export function analyzeVagSignal(signal, anglesDeg, options = {}) {
  const n = signal.length;
  const dx = new Float64Array(Math.max(1, n - 1));
  for (let i = 0; i < n - 1; i++) {
    dx[i] = signal[i + 1] - signal[i];
  }

  const ddx = new Float64Array(Math.max(1, dx.length - 1));
  for (let i = 0; i < dx.length - 1; i++) {
    ddx[i] = dx[i + 1] - dx[i];
  }

  const varX = varianceOf(signal);
  const varDx = varianceOf(dx);
  const varDdx = varianceOf(ddx);

  const rmsAmplitude = Math.sqrt(varX);
  const mobilityMx = Math.sqrt(varDx / varX);
  const mobilityMdx = Math.sqrt(varDdx / varDx);
  const formFactor = mobilityMdx / Math.max(mobilityMx, 1e-9);

  // Compute 64-bin power spectral density over 20 Hz - 2,500 Hz equivalent band
  const numFreqBins = 64;
  const stride = Math.max(1, Math.floor(n / 256));
  const subSamples = [];
  for (let i = 0; i < n; i += stride) {
    subSamples.push(signal[i]);
  }
  const m = subSamples.length;
  const psd = new Float64Array(numFreqBins);
  let totalPower = 0.0;

  for (let k = 1; k <= numFreqBins; k++) {
    let re = 0.0;
    let im = 0.0;
    const omega = (2.0 * Math.PI * k) / m;
    for (let t = 0; t < m; t++) {
      // Hann window
      const w = 0.5 * (1.0 - Math.cos((2.0 * Math.PI * t) / Math.max(1, m - 1)));
      const s = subSamples[t] * w;
      re += s * Math.cos(omega * t);
      im -= s * Math.sin(omega * t);
    }
    const p = re * re + im * im + 1e-12;
    psd[k - 1] = p;
    totalPower += p;
  }

  let entropySum = 0.0;
  const spectrumBins = [];
  for (let k = 0; k < numFreqBins; k++) {
    const pk = psd[k] / Math.max(totalPower, 1e-12);
    if (pk > 1e-12) {
      entropySum -= pk * Math.log(pk);
    }
    spectrumBins.push({
      freqHz: Math.round(25 + (k / (numFreqBins - 1)) * 2475),
      powerNormalized: pk,
      db: 10.0 * Math.log10(pk + 1e-6)
    });
  }
  const spectralEntropy = Math.min(1.0, Math.max(0.0, entropySum / Math.log(numFreqBins)));

  // Angular Sector Energy Partitioning & 36-bin Polar Friction Radar (0° -> 105°)
  let pfEnergySum = 0.0;
  let pfCount = 0;
  let midEnergySum = 0.0;
  let midCount = 0;
  let deepEnergySum = 0.0;
  let deepCount = 0;

  const polarBinCount = 24; // 0° to 100° in ~4.3° increments
  const polarBins = Array.from({ length: polarBinCount }, (_, idx) => ({
    angleDeg: Math.round((idx / (polarBinCount - 1)) * 100),
    energySum: 0,
    peakAbs: 0,
    count: 0
  }));

  for (let i = 0; i < n; i++) {
    const theta = anglesDeg[i] ?? 45.0;
    const sq = signal[i] * signal[i];
    const absVal = Math.abs(signal[i]);

    if (theta >= 15.0 && theta < 35.0) {
      pfEnergySum += sq;
      pfCount++;
    } else if (theta >= 35.0 && theta < 65.0) {
      midEnergySum += sq;
      midCount++;
    } else if (theta >= 65.0 && theta <= 105.0) {
      deepEnergySum += sq;
      deepCount++;
    }

    const binIdx = Math.min(
      polarBinCount - 1,
      Math.max(0, Math.round((theta / 100.0) * (polarBinCount - 1)))
    );
    polarBins[binIdx].energySum += sq;
    polarBins[binIdx].peakAbs = Math.max(polarBins[binIdx].peakAbs, absVal);
    polarBins[binIdx].count++;
  }

  const pfRms = Math.sqrt(pfEnergySum / Math.max(1, pfCount));
  const midRms = Math.sqrt(midEnergySum / Math.max(1, midCount));
  const deepRms = Math.sqrt(deepEnergySum / Math.max(1, deepCount));
  const sectorSum = pfRms + midRms + deepRms + 1e-9;

  const sectorPartition = {
    patellofemoral15to35Pct: (pfRms / sectorSum) * 100,
    midTrochlear35to65Pct: (midRms / sectorSum) * 100,
    deepTibiofemoral65to95Pct: (deepRms / sectorSum) * 100,
    pfRms,
    midRms,
    deepRms
  };

  const polarProfile = polarBins.map((b) => ({
    angleDeg: b.angleDeg,
    rmsEnergy: b.count > 0 ? Math.sqrt(b.energySum / b.count) : 0.01,
    peakAmplitude: b.peakAbs
  }));

  // Crest factor detects sharp meniscal click impulses
  let maxPeak = 0.0;
  let peakAngleDeg = 0.0;
  for (let i = 0; i < n; i++) {
    const a = Math.abs(signal[i]);
    if (a > maxPeak) {
      maxPeak = a;
      peakAngleDeg = anglesDeg[i] ?? 0;
    }
  }
  const crestFactor = maxPeak / Math.max(rmsAmplitude, 1e-6);

  // Pro MD threshold overrides
  const ffThreshold = options.ffThresholdOverride ?? 1.65;
  const entropyThreshold = options.entropyThresholdOverride ?? 0.72;

  // Acoustic Kellgren-Lawrence Grade 0-IV composite tribological index
  const compositeWearScore =
    rmsAmplitude * 3.45 +
    Math.max(0, spectralEntropy - 0.62) * 1.6 +
    Math.max(0, formFactor - 1.28) * 0.5;

  let klGradeNumeric = 0;
  let klGradeLabel = 'KL Grade 0 (Healthy Hyaline)';
  let compartmentLocalization = 'Intact Boundary Lubrication (Lubricin / HA)';
  let estimatedFrictionMu = 0.002 + rmsAmplitude * 0.24;

  if (crestFactor > 9.0 && rmsAmplitude >= 0.04 && rmsAmplitude < 0.22) {
    klGradeNumeric = 2;
    klGradeLabel = 'Focal Meniscal Catch-Click (KL I–II)';
    compartmentLocalization = `Focal Meniscal Impulse near ${peakAngleDeg.toFixed(0)}° Flexion`;
  } else if (rmsAmplitude < 0.035) {
    klGradeNumeric = 0;
    klGradeLabel = 'KL Grade 0 (Normal Hyaline Glide)';
  } else if (rmsAmplitude < 0.11) {
    klGradeNumeric = 1;
    klGradeLabel = 'KL Grade I (Early Chondromalacia Fibrillation)';
  } else if (rmsAmplitude < 0.165) {
    klGradeNumeric = 2;
    klGradeLabel = 'KL Grade II (Definite Osteophyte / Mild Narrowing)';
  } else if (rmsAmplitude < 0.255) {
    klGradeNumeric = 3;
    klGradeLabel = 'KL Grade III (Moderate Cartilage Loss & Crepitus)';
  } else {
    klGradeNumeric = 4;
    klGradeLabel = 'KL Grade IV (Subchondral Bone-on-Bone Eburnation)';
  }

  if (klGradeNumeric >= 1 && !(crestFactor > 9.0 && rmsAmplitude >= 0.04 && rmsAmplitude < 0.22)) {
    if (sectorPartition.patellofemoral15to35Pct > 46) {
      compartmentLocalization = 'Predominant Patellofemoral Engagement Wear (15°–35°)';
    } else if (sectorPartition.deepTibiofemoral65to95Pct > 42) {
      compartmentLocalization = 'Deep Tibiofemoral / Posterior Condylar Load Wear (65°–95°)';
    } else {
      compartmentLocalization = 'Bicondylar + Trochlear Diffuse Articular Friction';
    }
  }

  const womacPain = options.womacPain ?? Math.min(20, Math.round(klGradeNumeric * 4.2));
  const womacStiffness = options.womacStiffness ?? Math.min(8, Math.round(klGradeNumeric * 1.7));
  const womacFunction = options.womacFunction ?? Math.min(68, Math.round(klGradeNumeric * 13.5));
  const womacTotal = womacPain + womacStiffness + womacFunction;

  return {
    rmsAmplitude,
    mobilityMx,
    formFactor,
    spectralEntropy,
    crestFactor,
    peakAngleDeg,
    estimatedFrictionMu: Math.min(0.22, estimatedFrictionMu),
    sectorPartition,
    polarProfile,
    spectrumBins,
    klGradeNumeric,
    klGradeLabel,
    compartmentLocalization,
    proThresholdFlags: {
      formFactorExceeded: formFactor >= ffThreshold,
      entropyExceeded: spectralEntropy >= entropyThreshold
    },
    womac: {
      pain: womacPain,
      stiffness: womacStiffness,
      functionScore: womacFunction,
      total: womacTotal,
      normalizedPct: (womacTotal / 96.0) * 100.0
    }
  };
}
