<script>
  import { createEventDispatcher, onDestroy, onMount } from 'svelte';
  import raynaudsFragShaderSrc from '../../../shaders/raynauds_goniometer_chroma_lens.glsl?raw';
  import {
    RAYNAUDS_PHANTOM_PRESETS,
    VASODILATOR_PROTOCOLS,
    EULAR_ACR_2019_SLE_DOMAINS,
    evaluatePhalangealVasospasm,
    computePoiseuilleDigitalPerfusion,
    evaluate2019EularSleCriteria
  } from '$lib/engines/raynaudsLupusEngine.js';
  import { RHEUMA_STORES, saveDiagnosticRecord } from '$lib/db/indexedDbRheumaVault.js';

  const dispatch = createEventDispatcher();

  let selectedPresetId = RAYNAUDS_PHANTOM_PRESETS[1].id;
  let currentPreset = RAYNAUDS_PHANTOM_PRESETS[1];

  let arterioleRadiusUm = currentPreset.arterioleRadiusUm;
  let tempFingerC = currentPreset.tempFingerC;
  let tempAmbientC = currentPreset.tempAmbientC;
  let tauRewarmMin = currentPreset.tauRewarmMin;
  let vasodilatorId = 'none';
  let showGoniometerOverlay = true;
  let magnifierPos = { x: 0.48, y: 0.78 };

  // 2019 EULAR/ACR SLE Classifier state
  let anaPositive1to80 = true;
  let sleSelections = {
    constitutional: 'fever',
    hematologic: 'none',
    neuropsychiatric: 'none',
    mucocutaneous: 'acute_malar',
    serosal: 'none',
    musculoskeletal: 'joint_synovitis',
    renal: 'none',
    antiphospholipid: 'none',
    complement: 'low_both',
    sle_specific_ab: 'dsdna_or_sm'
  };

  let glCanvas;
  let gl = null;
  let glProgram = null;
  let uniformLocs = {};
  let rafId = null;
  let startTime = 0;
  let saveBanner = '';

  function applyPreset(presetId) {
    const p =
      RAYNAUDS_PHANTOM_PRESETS.find((item) => item.id === presetId) || RAYNAUDS_PHANTOM_PRESETS[0];
    selectedPresetId = p.id;
    currentPreset = p;
    arterioleRadiusUm = p.arterioleRadiusUm;
    tempFingerC = p.tempFingerC;
    tempAmbientC = p.tempAmbientC;
    tauRewarmMin = p.tauRewarmMin;
  }

  $: vasospasm = evaluatePhalangealVasospasm(currentPreset.zonesRgb);
  $: poiseuille = computePoiseuilleDigitalPerfusion({
    arterioleRadiusUm,
    tempFingerC,
    tempAmbientC,
    tauRewarmMin,
    vasodilatorId
  });
  $: sleResult = evaluate2019EularSleCriteria(anaPositive1to80, sleSelections);

  function handleLensPointerMove(e) {
    if (!glCanvas) return;
    const rect = glCanvas.getBoundingClientRect();
    const nx = Math.max(0.1, Math.min(0.9, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.1, Math.min(0.9, 1.0 - (e.clientY - rect.top) / rect.height));
    magnifierPos = { x: nx, y: ny };
  }

  function initWebGl2Lens() {
    if (!glCanvas) return;
    gl = glCanvas.getContext('webgl2', { antialias: true, premultipliedAlpha: false });
    if (!gl) return;

    const vertSrc = `#version 300 es
      in vec2 a_pos;
      void main() {
        gl_Position = vec4(a_pos, 0.0, 1.0);
      }
    `;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, vertSrc);
    const fs = compile(gl.FRAGMENT_SHADER, raynaudsFragShaderSrc);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

    glProgram = prog;
    gl.useProgram(glProgram);

    const quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(glProgram, 'a_pos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    uniformLocs = {
      u_resolution: gl.getUniformLocation(glProgram, 'u_resolution'),
      u_time: gl.getUniformLocation(glProgram, 'u_time'),
      u_phaseMode: gl.getUniformLocation(glProgram, 'u_phaseMode'),
      u_arterioleRadiusRatio: gl.getUniformLocation(glProgram, 'u_arterioleRadiusRatio'),
      u_tempFingerC: gl.getUniformLocation(glProgram, 'u_tempFingerC'),
      u_magnifierPos: gl.getUniformLocation(glProgram, 'u_magnifierPos'),
      u_showGoniometer: gl.getUniformLocation(glProgram, 'u_showGoniometer')
    };

    startTime = performance.now();
    renderShaderFrame();
  }

  function renderShaderFrame() {
    if (gl && glProgram && glCanvas) {
      gl.viewport(0, 0, glCanvas.width, glCanvas.height);
      gl.useProgram(glProgram);
      const tSec = (performance.now() - startTime) * 0.001;

      gl.uniform2f(uniformLocs.u_resolution, glCanvas.width, glCanvas.height);
      gl.uniform1f(uniformLocs.u_time, tSec);
      gl.uniform1i(uniformLocs.u_phaseMode, currentPreset.phaseIndex);
      gl.uniform1f(uniformLocs.u_arterioleRadiusRatio, poiseuille.radiusRatio);
      gl.uniform1f(uniformLocs.u_tempFingerC, tempFingerC);
      gl.uniform2f(uniformLocs.u_magnifierPos, magnifierPos.x, magnifierPos.y);
      gl.uniform1f(uniformLocs.u_showGoniometer, showGoniometerOverlay ? 1.0 : 0.0);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    rafId = requestAnimationFrame(renderShaderFrame);
  }

  async function saveRaynaudsScan() {
    await saveDiagnosticRecord(RHEUMA_STORES.RAYNAUDS_LUPUS, {
      detectedPhase: vasospasm.detectedPhase,
      deltaL30: vasospasm.deltaL30,
      deltaA30: vasospasm.deltaA30,
      relativeFlowPct: poiseuille.relativeFlowPct,
      tauRewarmMin: poiseuille.effectiveTauMin,
      sleTotalScore: sleResult.totalScore,
      classifiedSle: sleResult.classifiedSle
    });
    saveBanner = `Saved ${vasospasm.detectedPhase} & EULAR/ACR SLE (${sleResult.totalScore} pts) to IndexedDB.`;
    dispatch('vaultSaved');
  }

  onMount(() => {
    initWebGl2Lens();
  });

  onDestroy(() => {
    if (rafId) cancelAnimationFrame(rafId);
  });
</script>

<section class="module-wrap">
  <div class="glass-card">
    <div class="top-row">
      <div>
        <span class="section-eyebrow">MODULE 3 · MICROVASCULAR VASOSPASM &amp; SYSTEMIC LUPUS LAB</span>
        <h1 class="module-title">
          60 FPS WebGL2 Raynaud's Triphasic Scanner, Hagen-Poiseuille (<span class="mono">Q ∝ r⁴</span>) Lab &amp; 2019 EULAR/ACR SLE Classifier
        </h1>
        <p class="module-subtitle">
          Quantifies proximal-to-distal phalangeal CIELAB demarcation (<span class="mono">ΔL*, Δa*, Δb*</span>), interactive nailfold capillaroscopy, arteriolar fourth-power hemodynamics, and weighted SLE classification.
        </p>
      </div>
      <button type="button" class="action-btn" on:click={saveRaynaudsScan}>
        💾 Save Perfusion &amp; SLE
      </button>
    </div>

    <div class="preset-strip" role="group" aria-label="Raynaud's & Connective Tissue Phantoms">
      {#each RAYNAUDS_PHANTOM_PRESETS as p}
        <button
          type="button"
          class="preset-btn {selectedPresetId === p.id ? 'active' : ''}"
          on:click={() => applyPreset(p.id)}
        >
          <span>🔬 {p.title}</span>
        </button>
      {/each}
    </div>

    {#if saveBanner}
      <div class="save-toast mono">{saveBanner}</div>
    {/if}

    <div class="grid-4" style="margin-bottom: 1rem;">
      <div class="metric-kpi">
        <div class="kpi-label">CIELAB Vasospasm Phase</div>
        <div class="kpi-value mono" style="font-size:1.0rem; color: var(--accent-cyan);">
          {vasospasm.detectedPhase.split(':')[0]}
        </div>
        <div class="kpi-sub">ΔL* {vasospasm.deltaL30 >= 0 ? '+' : ''}{vasospasm.deltaL30.toFixed(1)} · Δa* {vasospasm.deltaA30 >= 0 ? '+' : ''}{vasospasm.deltaA30.toFixed(1)}</div>
      </div>

      <div class="metric-kpi">
        <div class="kpi-label">Poiseuille Digital Flow (r⁴)</div>
        <div class="kpi-value mono" style="color: {poiseuille.relativeFlowPct < 25 ? 'var(--accent-coral)' : 'var(--accent-emerald)'};">
          {poiseuille.relativeFlowPct.toFixed(1)}%
        </div>
        <div class="kpi-sub">Q = {poiseuille.flowMlMin.toFixed(2)} mL/min (−{poiseuille.flowReductionPct.toFixed(1)}% drop)</div>
      </div>

      <div class="metric-kpi">
        <div class="kpi-label">Rewarming Constant (τ_rewarm)</div>
        <div class="kpi-value mono" style="color: {poiseuille.effectiveTauMin > 18 ? 'var(--accent-coral)' : 'var(--accent-amber)'};">
          {poiseuille.effectiveTauMin.toFixed(1)} min
        </div>
        <div class="kpi-sub">Viscosity η(T) = {poiseuille.bloodViscosityMpaS.toFixed(2)} mPa·s</div>
      </div>

      <div class="metric-kpi">
        <div class="kpi-label">2019 EULAR/ACR SLE Score</div>
        <div class="kpi-value mono" style="color: {sleResult.classifiedSle ? 'var(--accent-coral)' : 'var(--accent-emerald)'};">
          {sleResult.totalScore} pts
        </div>
        <div class="kpi-sub">{sleResult.classifiedSle ? 'SLE CLASSIFIED (≥ 10 pts)' : 'Below SLE Threshold (< 10)'}</div>
      </div>
    </div>

    <div class="grid-2">
      <!-- Left: 60 FPS WebGL2 Optical Chromaticity & Nailfold Magnifier -->
      <div class="panel-box">
        <div class="panel-head mono">
          <span>60 FPS WEBGL2 CHROMA LENS + NAILFOLD MAGNIFIER (DRAG/HOVER)</span>
          <label class="toggle-inline">
            <input type="checkbox" bind:checked={showGoniometerOverlay} />
            <span>21-Joint Vectors</span>
          </label>
        </div>

        <canvas
          bind:this={glCanvas}
          width="520"
          height="300"
          class="shader-canvas"
          on:pointermove={handleLensPointerMove}
        ></canvas>

        <div class="zones-strip mono">
          {#each vasospasm.zoneLabs as z}
            <div class="zone-chip">
              <span class="swatch" style="background: rgb({z.r},{z.g},{z.b});"></span>
              <div>
                <div class="z-name">Z{z.zone}</div>
                <div class="z-lab">L*{z.L.toFixed(0)} a*{z.a.toFixed(0)} b*{z.bStar.toFixed(0)}</div>
              </div>
            </div>
          {/each}
        </div>

        <div class="interp-note mono">{vasospasm.clinicalInterpretation}</div>
      </div>

      <!-- Right: Hagen-Poiseuille r^4 Hemodynamics & Rewarming Curve -->
      <div class="panel-box">
        <div class="panel-head mono">
          <span>HAGEN-POISEUILLE ARTERIOLAR HEMODYNAMICS &amp; REWARMING</span>
          <span class="badge {poiseuille.effectiveTauMin > 18 ? 'coral' : 'emerald'}">
            {poiseuille.effectiveTauMin > 18 ? 'SECONDARY SSc ALERT' : 'PRIMARY VASOSPASM'}
          </span>
        </div>

        <div class="sliders-box">
          <label class="slider-row">
            <span>Digital Proper Arteriole Radius r: <strong class="mono">{arterioleRadiusUm} µm</strong> (Baseline 450 µm)</span>
            <input type="range" min="120" max="620" step="5" bind:value={arterioleRadiusUm} />
          </label>
          <label class="slider-row">
            <span>Distal Finger Skin Temperature T_finger: <strong class="mono">{tempFingerC.toFixed(1)}°C</strong></span>
            <input type="range" min="16" max="37" step="0.2" bind:value={tempFingerC} />
          </label>
          <label class="slider-row">
            <span>Baseline Rewarming Time-Constant τ_rewarm: <strong class="mono">{tauRewarmMin.toFixed(1)} min</strong></span>
            <input type="range" min="3" max="32" step="0.5" bind:value={tauRewarmMin} />
          </label>
          <div class="row-select">
            <span class="mono">Pharmacologic Vasodilator Challenge:</span>
            <select bind:value={vasodilatorId}>
              {#each VASODILATOR_PROTOCOLS as vp}
                <option value={vp.id}>{vp.label}</option>
              {/each}
            </select>
          </div>
        </div>

        <!-- SVG 30-Minute Thermal Rewarming Curve -->
        <svg viewBox="0 0 360 125" class="rewarm-svg" role="img" aria-label="30-Minute Finger Rewarming Trajectory">
          <line x1="34" y1="15" x2="345" y2="15" stroke="rgba(16,185,129,0.35)" stroke-dasharray="3 3" />
          <text x="38" y="13" fill="#10b981" font-size="8" font-family="monospace">Core Normothermia 36.6°C</text>

          <polyline
            fill="none"
            stroke="#06b6d4"
            stroke-width="2.4"
            points={poiseuille.rewarmingCurve
              .map((pt) => {
                const x = 34 + (pt.minute / 30.0) * 310;
                const y = 108 - ((pt.tempC - 12.0) / 26.0) * 90;
                return `${x.toFixed(1)},${y.toFixed(1)}`;
              })
              .join(' ')}
          />
          <text x="36" y="119" fill="#94a3b8" font-size="8.5" font-family="monospace">0 min Cold Challenge</text>
          <text x="272" y="119" fill="#94a3b8" font-size="8.5" font-family="monospace">30 min Recovery</text>
        </svg>

        <div class="interp-note mono">{poiseuille.etiologyFlag}</div>
      </div>
    </div>

    <!-- Bottom Full-Width: 2019 EULAR/ACR SLE Weighted Classification Matrix -->
    <div class="sle-card">
      <div class="sle-head">
        <div>
          <h3 class="sub-title">2019 EULAR/ACR Systemic Lupus Erythematosus (SLE) Weighted Classification Matrix</h3>
          <div class="sle-sub mono">{sleResult.sensitivitySpecNote}</div>
        </div>
        <label class="ana-gate mono">
          <input type="checkbox" bind:checked={anaPositive1to80} />
          <span>Entry Criterion: ANA ≥ 1:80 on HEp-2 Cells</span>
        </label>
      </div>

      <div class="sle-domains-grid">
        {#each EULAR_ACR_2019_SLE_DOMAINS as dom}
          <div class="sle-domain-item">
            <div class="dom-label">
              <span>{dom.domainTitle}</span>
              <span class="badge {dom.category === 'Immunologic' ? 'cyan' : 'emerald'}">{dom.category}</span>
            </div>
            <select bind:value={sleSelections[dom.domainId]}>
              {#each dom.options as opt}
                <option value={opt.id}>{opt.label} (+{opt.weight} pts)</option>
              {/each}
            </select>
          </div>
        {/each}
      </div>
    </div>
  </div>
</section>

<style>
  .top-row,
  .sle-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
  }

  .save-toast {
    margin-bottom: 0.85rem;
    padding: 0.5rem 0.8rem;
    border-radius: 10px;
    font-size: 0.74rem;
    background: rgba(16, 185, 129, 0.16);
    border: 1px solid rgba(16, 185, 129, 0.42);
    color: var(--accent-emerald);
  }

  .panel-box,
  .sle-card {
    background: var(--surface-input);
    border: 1px solid var(--border-glass);
    border-radius: 15px;
    padding: 0.85rem;
  }

  .sle-card {
    margin-top: 1rem;
  }

  .panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    font-size: 0.69rem;
    color: var(--text-secondary);
    margin-bottom: 0.55rem;
  }

  .toggle-inline,
  .ana-gate {
    display: inline-flex;
    align-items: center;
    gap: 0.38rem;
    cursor: pointer;
    font-size: 0.74rem;
  }

  .shader-canvas {
    width: 100%;
    height: auto;
    border-radius: 11px;
    display: block;
    cursor: crosshair;
    border: 1px solid rgba(6, 182, 212, 0.3);
  }

  .zones-strip {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.4rem;
    margin-top: 0.55rem;
  }

  .zone-chip {
    display: flex;
    align-items: center;
    gap: 0.38rem;
    padding: 0.32rem 0.45rem;
    border-radius: 8px;
    background: rgba(148, 163, 184, 0.08);
    font-size: 0.66rem;
  }

  .swatch {
    width: 14px;
    height: 14px;
    border-radius: 4px;
    border: 1px solid rgba(255, 255, 255, 0.35);
    flex-shrink: 0;
  }

  .z-name {
    font-weight: 700;
  }

  .z-lab {
    color: var(--text-secondary);
    font-size: 0.61rem;
  }

  .interp-note {
    margin-top: 0.55rem;
    padding: 0.5rem 0.68rem;
    border-radius: 9px;
    font-size: 0.71rem;
    background: rgba(6, 182, 212, 0.09);
    border: 1px solid rgba(6, 182, 212, 0.26);
  }

  .sliders-box {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    font-size: 0.75rem;
  }

  .slider-row {
    display: flex;
    flex-direction: column;
    gap: 0.16rem;
  }

  .row-select {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    margin-top: 0.2rem;
  }

  .rewarm-svg {
    width: 100%;
    height: auto;
    margin-top: 0.65rem;
    background: #060c17;
    border-radius: 10px;
    border: 1px solid rgba(148, 163, 184, 0.16);
  }

  .sub-title {
    margin: 0;
    font-size: 0.92rem;
  }

  .sle-sub {
    font-size: 0.69rem;
    color: var(--text-secondary);
    margin-top: 0.15rem;
  }

  .sle-domains-grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 0.6rem;
    margin-top: 0.75rem;
  }

  @media (max-width: 1100px) {
    .sle-domains-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .zones-strip {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  .sle-domain-item {
    display: flex;
    flex-direction: column;
    gap: 0.32rem;
    padding: 0.5rem;
    border-radius: 10px;
    background: rgba(148, 163, 184, 0.06);
  }

  .dom-label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.71rem;
    font-weight: 650;
  }

  .sle-domain-item select {
    width: 100%;
    font-size: 0.71rem;
  }
</style>
