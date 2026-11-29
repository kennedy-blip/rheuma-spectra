<script>
  import { createEventDispatcher, onDestroy, onMount } from 'svelte';
  import {
    CLINICAL_VAG_PRESETS,
    synthesizeVagSweep,
    analyzeVagSignal
  } from '$lib/engines/vibroArthrographyEngine.js';
  import { RHEUMA_STORES, saveDiagnosticRecord } from '$lib/db/indexedDbRheumaVault.js';

  export let rbacRole = 'patient';

  const dispatch = createEventDispatcher();

  let selectedPresetId = CLINICAL_VAG_PRESETS[1].id;
  let sweepData = synthesizeVagSweep(selectedPresetId);

  // WOMAC subscales (Pain 0-20, Stiffness 0-8, Function 0-68 -> Total 0-96)
  let womacPain = sweepData.preset.defaultWomac.pain;
  let womacStiffness = sweepData.preset.defaultWomac.stiffness;
  let womacFunction = sweepData.preset.defaultWomac.functionScore;

  // Pro MD threshold overrides
  let ffThresholdOverride = 1.65;
  let entropyThresholdOverride = 0.72;

  let analysis = analyzeVagSignal(sweepData.signal, sweepData.anglesDeg, {
    womacPain,
    womacStiffness,
    womacFunction,
    ffThresholdOverride,
    entropyThresholdOverride
  });

  // Live microphone + IMU capture vs 60 FPS animated sweep cursor
  let waterfallCanvas;
  let polarCanvas;
  let animFrameId = null;
  let cursorSampleIndex = 0;
  let isLiveMicActive = false;
  let audioCtx = null;
  let analyserNode = null;
  let micStream = null;
  let liveFlexionDeg = 28;
  let saveBanner = '';

  function recomputeAnalysis() {
    analysis = analyzeVagSignal(sweepData.signal, sweepData.anglesDeg, {
      womacPain,
      womacStiffness,
      womacFunction,
      ffThresholdOverride,
      entropyThresholdOverride
    });
    dispatch('vagTelemetry', {
      frictionNormalized: Math.min(1.0, analysis.rmsAmplitude * 2.6),
      klGradeNumeric: analysis.klGradeNumeric,
      formFactor: analysis.formFactor
    });
  }

  function applyPreset(presetId) {
    stopLiveMic();
    selectedPresetId = presetId;
    sweepData = synthesizeVagSweep(presetId, { seed: Date.now() & 0xffff });
    womacPain = sweepData.preset.defaultWomac.pain;
    womacStiffness = sweepData.preset.defaultWomac.stiffness;
    womacFunction = sweepData.preset.defaultWomac.functionScore;
    cursorSampleIndex = 0;
    recomputeAnalysis();
  }

  async function toggleLiveMicSweep() {
    if (isLiveMicActive) {
      stopLiveMic();
      return;
    }
    try {
      micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        }
      });
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const src = audioCtx.createMediaStreamSource(micStream);
      analyserNode = audioCtx.createAnalyser();
      analyserNode.fftSize = 2048;
      src.connect(analyserNode);
      isLiveMicActive = true;
    } catch {
      saveBanner = 'Unprocessed microphone unavailable in sandbox — running 60 FPS Clinical Specimen Sweep.';
      isLiveMicActive = false;
    }
  }

  function stopLiveMic() {
    isLiveMicActive = false;
    if (micStream) {
      micStream.getTracks().forEach((t) => t.stop());
      micStream = null;
    }
    if (audioCtx) {
      audioCtx.close().catch(() => {});
      audioCtx = null;
    }
  }

  async function saveVagLogToVault() {
    await saveDiagnosticRecord(RHEUMA_STORES.VAG_LOGS, {
      presetName: sweepData.preset.title,
      klGradeNumeric: analysis.klGradeNumeric,
      klGradeLabel: analysis.klGradeLabel,
      formFactor: analysis.formFactor,
      spectralEntropy: analysis.spectralEntropy,
      estimatedFrictionMu: analysis.estimatedFrictionMu,
      womacScore: analysis.womac.total
    });
    saveBanner = `Saved ${analysis.klGradeLabel} (FF=${analysis.formFactor.toFixed(2)}) to IndexedDB vault.`;
    dispatch('vaultSaved');
  }

  function renderWaterfallAndWaveform() {
    if (!waterfallCanvas) return;
    const ctx = waterfallCanvas.getContext('2d');
    const w = waterfallCanvas.width;
    const h = waterfallCanvas.height;

    // If live mic is active, pull real PCM samples into rolling signal buffer
    if (isLiveMicActive && analyserNode) {
      const floatBuf = new Float32Array(sweepData.signal.length);
      analyserNode.getFloatTimeDomainData(floatBuf);
      for (let i = 0; i < floatBuf.length; i++) {
        sweepData.signal[i] = floatBuf[i] * 2.4;
        sweepData.anglesDeg[i] = liveFlexionDeg;
      }
      recomputeAnalysis();
    }

    ctx.fillStyle = '#060c17';
    ctx.fillRect(0, 0, w, h);

    // Top half: 20 Hz - 2,500 Hz PSD Spectral Waterfall Bars
    const specH = h * 0.46;
    const bins = analysis.spectrumBins;
    const barW = w / bins.length;
    for (let i = 0; i < bins.length; i++) {
      const p = Math.min(1.0, bins[i].powerNormalized * 16.0);
      const barHeight = Math.max(3, p * (specH - 18));
      const r = Math.round(16 + 228 * p);
      const g = Math.round(185 - 80 * p);
      const b = Math.round(212 - 120 * p);
      ctx.fillStyle = `rgba(${r},${g},${b},0.88)`;
      ctx.fillRect(i * barW + 1, specH - barHeight, Math.max(1.5, barW - 2), barHeight);
    }

    ctx.fillStyle = 'rgba(148,163,184,0.82)';
    ctx.font = '11px monospace';
    ctx.fillText('PSD SPECTRUM (20 Hz — 2,500 Hz CONTACT VAG)', 10, 15);

    // Divider
    ctx.strokeStyle = 'rgba(148,163,184,0.22)';
    ctx.beginPath();
    ctx.moveTo(0, specH + 4);
    ctx.lineTo(w, specH + 4);
    ctx.stroke();

    // Bottom half: Time-domain VAG Acoustic Waveform + Flexion Angle Curve
    const waveTop = specH + 10;
    const waveH = h - waveTop - 8;
    const midY = waveTop + waveH * 0.52;

    const sig = sweepData.signal;
    ctx.strokeStyle = '#06b6d4';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    for (let x = 0; x < w; x++) {
      const idx = Math.floor((x / w) * sig.length);
      const y = midY - sig[idx] * (waveH * 0.42);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Overlay IMU Flexion Angle trajectory (0° -> 95° -> 0°)
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    for (let x = 0; x < w; x++) {
      const idx = Math.floor((x / w) * sweepData.anglesDeg.length);
      const ang = sweepData.anglesDeg[idx];
      const y = waveTop + waveH - (ang / 105.0) * (waveH - 12);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Animated real-time sweep playhead
    cursorSampleIndex = (cursorSampleIndex + 10) % sig.length;
    const playX = (cursorSampleIndex / sig.length) * w;
    const currentTheta = sweepData.anglesDeg[cursorSampleIndex] || 0;

    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(playX, waveTop);
    ctx.lineTo(playX, h);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.fillText(`θ(t) = ${currentTheta.toFixed(1)}° Flexion`, Math.min(w - 145, playX + 6), waveTop + 14);
  }

  function renderPolarFrictionRadar() {
    if (!polarCanvas) return;
    const ctx = polarCanvas.getContext('2d');
    const w = polarCanvas.width;
    const h = polarCanvas.height;
    const cx = w * 0.5;
    const cy = h * 0.56;
    const maxR = Math.min(w, h) * 0.39;

    ctx.fillStyle = '#060c17';
    ctx.fillRect(0, 0, w, h);

    // Concentric friction rings
    for (const frac of [0.25, 0.5, 0.75, 1.0]) {
      ctx.strokeStyle = 'rgba(148,163,184,0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, maxR * frac, Math.PI, 2 * Math.PI * 1.08);
      ctx.stroke();
    }

    // Highlight anatomical angular sectors (15-35° PF, 35-65° Mid, 65-95° Deep TF)
    const angleToRad = (deg) => Math.PI + (deg / 100.0) * Math.PI;
    const sectors = [
      { a0: 15, a1: 35, color: 'rgba(6, 182, 212, 0.12)', label: '15–35° PF' },
      { a0: 35, a1: 65, color: 'rgba(16, 185, 129, 0.11)', label: '35–65° Trochlear' },
      { a0: 65, a1: 95, color: 'rgba(244, 63, 94, 0.12)', label: '65–95° Deep TF' }
    ];
    for (const s of sectors) {
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, maxR, angleToRad(s.a0), angleToRad(s.a1));
      ctx.closePath();
      ctx.fill();
    }

    // Plot E_VAG(theta) polar friction envelope
    const prof = analysis.polarProfile;
    ctx.beginPath();
    for (let i = 0; i < prof.length; i++) {
      const rad = angleToRad(prof[i].angleDeg);
      const normE = Math.min(1.0, prof[i].rmsEnergy * 2.3 + 0.08);
      const r = normE * maxR;
      const px = cx + Math.cos(rad) * r;
      const py = cy + Math.sin(rad) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = analysis.klGradeNumeric >= 3 ? '#f43f5e' : '#06b6d4';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.lineTo(cx, cy);
    ctx.closePath();
    ctx.fillStyle =
      analysis.klGradeNumeric >= 3 ? 'rgba(244, 63, 94, 0.25)' : 'rgba(6, 182, 212, 0.22)';
    ctx.fill();

    // Current live knee goniometer ray
    const curTheta = sweepData.anglesDeg[cursorSampleIndex] || 0;
    const curRad = angleToRad(curTheta);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(curRad) * maxR, cy + Math.sin(curRad) * maxR);
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '11px monospace';
    ctx.fillText('0° Ext', cx - maxR - 14, cy + 16);
    ctx.fillText('50° Mid', cx - 22, cy - maxR - 8);
    ctx.fillText('100° Deep Flex', cx + maxR - 58, cy + 16);
  }

  function tickLoop() {
    renderWaterfallAndWaveform();
    renderPolarFrictionRadar();
    animFrameId = requestAnimationFrame(tickLoop);
  }

  onMount(() => {
    recomputeAnalysis();
    animFrameId = requestAnimationFrame(tickLoop);
  });

  onDestroy(() => {
    if (animFrameId) cancelAnimationFrame(animFrameId);
    stopLiveMic();
  });
</script>

<section class="module-wrap">
  <div class="glass-card">
    <div class="top-row">
      <div>
        <span class="section-eyebrow">MODULE 1 · ACOUSTIC JOINT TRIBOLOGY &amp; OSTEOARTHRITIS LAB</span>
        <h1 class="module-title">
          48 kHz Vibroarthrography (VAG) Stethoscope &amp; Polar Kellgren-Lawrence (KL 0–IV) Mapper
        </h1>
        <p class="module-subtitle">
          Fuses contact patellar/condylar acoustic emissions (20–2,500 Hz) with 3-axis IMU flexion-extension gating
          to compute Rangayyan Form Factor (<span class="mono">FF = M_x&#775; / M_x</span>), Shannon Spectral Entropy, and compartmental cartilage wear.
        </p>
      </div>
      <div class="action-cluster">
        <button type="button" class="action-btn {isLiveMicActive ? 'coral' : ''}" on:click={toggleLiveMicSweep}>
          {isLiveMicActive ? '⏹ Stop Live Mic VAG' : '🎙️ Live 48kHz Mic Capture'}
        </button>
        <button type="button" class="action-btn" on:click={saveVagLogToVault}>
          💾 Log to Vault
        </button>
      </div>
    </div>

    <!-- 5 Built-In 1-Tap Clinical VAG Specimen Simulators -->
    <div class="preset-strip" role="group" aria-label="1-Tap Clinical VAG Presets">
      {#each CLINICAL_VAG_PRESETS as p}
        <button
          type="button"
          class="preset-btn {selectedPresetId === p.id ? 'active' : ''}"
          on:click={() => applyPreset(p.id)}
        >
          <span>⚡ {p.title}</span>
        </button>
      {/each}
    </div>

    {#if saveBanner}
      <div class="save-toast mono">{saveBanner}</div>
    {/if}

    <div class="grid-4" style="margin-bottom: 1rem;">
      <div class="metric-kpi">
        <div class="kpi-label">Acoustic KL Equivalent</div>
        <div class="kpi-value mono" style="color: {analysis.klGradeNumeric >= 3 ? 'var(--accent-coral)' : analysis.klGradeNumeric >= 1 ? 'var(--accent-amber)' : 'var(--accent-emerald)'};">
          KL Grade {analysis.klGradeNumeric}
        </div>
        <div class="kpi-sub">{analysis.compartmentLocalization}</div>
      </div>

      <div class="metric-kpi">
        <div class="kpi-label">Rangayyan Form Factor (FF)</div>
        <div class="kpi-value mono">{analysis.formFactor.toFixed(3)}</div>
        <div class="kpi-sub">Mobility M_x = {analysis.mobilityMx.toFixed(3)} · Crest {analysis.crestFactor.toFixed(1)}</div>
      </div>

      <div class="metric-kpi">
        <div class="kpi-label">Shannon Entropy (H_s)</div>
        <div class="kpi-value mono">{analysis.spectralEntropy.toFixed(3)}</div>
        <div class="kpi-sub">Est. Friction μ ≈ {analysis.estimatedFrictionMu.toFixed(4)}</div>
      </div>

      <div class="metric-kpi">
        <div class="kpi-label">WOMAC Osteoarthritis Index</div>
        <div class="kpi-value mono">{analysis.womac.total} / 96</div>
        <div class="kpi-sub">{analysis.womac.normalizedPct.toFixed(1)}% Functional Burden</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="canvas-panel">
        <div class="panel-head mono">
          <span>20–2,500 Hz PSD SPECTROGRAM &amp; VAG WAVEFORM</span>
          <span class="badge cyan">4.0s Sweep (0°→95°→0°)</span>
        </div>
        <canvas bind:this={waterfallCanvas} width="540" height="255" class="scope-canvas"></canvas>
      </div>

      <div class="canvas-panel">
        <div class="panel-head mono">
          <span>POLAR ANGULAR FRICTION RADAR E_VAG(θ)</span>
          <span class="badge {analysis.klGradeNumeric >= 3 ? 'coral' : 'emerald'}">{analysis.klGradeLabel}</span>
        </div>
        <canvas bind:this={polarCanvas} width="540" height="255" class="scope-canvas"></canvas>
      </div>
    </div>

    <div class="grid-2" style="margin-top: 1rem;">
      <!-- Angular Sector Energy Partitioning -->
      <div class="sub-card">
        <h3 class="sub-title">Angular Sector Tribology Partitioning</h3>
        <div class="sector-bars">
          <div class="sector-item">
            <div class="sec-row mono">
              <span>15°–35° Patellofemoral Engagement</span>
              <span>{analysis.sectorPartition.patellofemoral15to35Pct.toFixed(1)}%</span>
            </div>
            <div class="bar-bg">
              <div class="bar-fill cyan" style="width: {analysis.sectorPartition.patellofemoral15to35Pct}%;"></div>
            </div>
          </div>

          <div class="sector-item">
            <div class="sec-row mono">
              <span>35°–65° Mid-Trochlear Condylar Glide</span>
              <span>{analysis.sectorPartition.midTrochlear35to65Pct.toFixed(1)}%</span>
            </div>
            <div class="bar-bg">
              <div class="bar-fill emerald" style="width: {analysis.sectorPartition.midTrochlear35to65Pct}%;"></div>
            </div>
          </div>

          <div class="sector-item">
            <div class="sec-row mono">
              <span>65°–95° Deep Tibiofemoral Compression</span>
              <span>{analysis.sectorPartition.deepTibiofemoral65to95Pct.toFixed(1)}%</span>
            </div>
            <div class="bar-bg">
              <div class="bar-fill coral" style="width: {analysis.sectorPartition.deepTibiofemoral65to95Pct}%;"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- WOMAC + Pro MD Rangayyan Threshold Overrides -->
      <div class="sub-card">
        <h3 class="sub-title">WOMAC Clinical Subscales &amp; IMU Gate</h3>
        <div class="slider-stack">
          <label class="slider-row">
            <span>WOMAC Pain (0–20): <strong class="mono">{womacPain}</strong></span>
            <input type="range" min="0" max="20" bind:value={womacPain} on:input={recomputeAnalysis} />
          </label>
          <label class="slider-row">
            <span>WOMAC Morning Stiffness (0–8): <strong class="mono">{womacStiffness}</strong></span>
            <input type="range" min="0" max="8" bind:value={womacStiffness} on:input={recomputeAnalysis} />
          </label>
          <label class="slider-row">
            <span>WOMAC Physical Function (0–68): <strong class="mono">{womacFunction}</strong></span>
            <input type="range" min="0" max="68" bind:value={womacFunction} on:input={recomputeAnalysis} />
          </label>

          {#if isLiveMicActive}
            <label class="slider-row">
              <span>Manual/IMU Knee Flexion Gate θ: <strong class="mono">{liveFlexionDeg}°</strong></span>
              <input type="range" min="0" max="105" bind:value={liveFlexionDeg} />
            </label>
          {/if}

          {#if rbacRole === 'pro_md' || rbacRole === 'architect'}
            <div class="pro-box mono">
              <div class="pro-tag">PRO MD TRIBOLOGY THRESHOLD OVERRIDES</div>
              <label class="slider-row">
                <span>Form Factor Alert Cutoff: <strong>{ffThresholdOverride.toFixed(2)}</strong></span>
                <input type="range" min="1.1" max="3.0" step="0.05" bind:value={ffThresholdOverride} on:input={recomputeAnalysis} />
              </label>
              <label class="slider-row">
                <span>Wavelet/Shannon Entropy Cutoff: <strong>{entropyThresholdOverride.toFixed(2)}</strong></span>
                <input type="range" min="0.4" max="0.95" step="0.02" bind:value={entropyThresholdOverride} on:input={recomputeAnalysis} />
              </label>
            </div>
          {/if}
        </div>
      </div>
    </div>
  </div>
</section>

<style>
  .top-row {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
  }

  .action-cluster {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .save-toast {
    margin-bottom: 0.85rem;
    padding: 0.52rem 0.8rem;
    border-radius: 10px;
    font-size: 0.74rem;
    background: rgba(16, 185, 129, 0.15);
    border: 1px solid rgba(16, 185, 129, 0.4);
    color: var(--accent-emerald);
  }

  .canvas-panel,
  .sub-card {
    background: var(--surface-input);
    border: 1px solid var(--border-glass);
    border-radius: 15px;
    padding: 0.8rem;
  }

  .panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    font-size: 0.70rem;
    margin-bottom: 0.55rem;
    color: var(--text-secondary);
  }

  .scope-canvas {
    width: 100%;
    height: auto;
    border-radius: 10px;
    display: block;
    border: 1px solid rgba(148, 163, 184, 0.16);
  }

  .sub-title {
    margin: 0 0 0.7rem;
    font-size: 0.88rem;
    font-weight: 700;
  }

  .sector-bars {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .sec-row {
    display: flex;
    justify-content: space-between;
    font-size: 0.74rem;
    margin-bottom: 0.28rem;
  }

  .bar-bg {
    height: 9px;
    border-radius: 999px;
    background: rgba(148, 163, 184, 0.14);
    overflow: hidden;
  }

  .bar-fill {
    height: 100%;
    border-radius: 999px;
    transition: width 0.25s ease;
  }

  .bar-fill.cyan {
    background: var(--accent-cyan);
  }
  .bar-fill.emerald {
    background: var(--accent-emerald);
  }
  .bar-fill.coral {
    background: var(--accent-coral);
  }

  .slider-stack {
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
    font-size: 0.77rem;
  }

  .slider-row {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  .pro-box {
    margin-top: 0.45rem;
    padding: 0.65rem;
    border-radius: 10px;
    border: 1px dashed rgba(6, 182, 212, 0.45);
    background: rgba(6, 182, 212, 0.07);
  }

  .pro-tag {
    font-size: 0.66rem;
    color: var(--accent-cyan);
    font-weight: 700;
    margin-bottom: 0.35rem;
  }
</style>
