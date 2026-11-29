<script>
  import { createEventDispatcher } from 'svelte';
  import {
    GOUT_CLINICAL_SCENARIOS,
    COLCHICINE_INTERACTANTS,
    computeMsuSolubilityAndNucleation,
    simulatePurineXanthineOxidasePk,
    evaluateColchicineAndPharmacogenomicShield
  } from '$lib/engines/goutUrateThermodynamicsEngine.js';
  import { RHEUMA_STORES, saveDiagnosticRecord } from '$lib/db/indexedDbRheumaVault.js';

  export let rbacRole = 'patient';

  const dispatch = createEventDispatcher();

  let selectedScenarioId = GOUT_CLINICAL_SCENARIOS[0].id;
  let serumUrateMgDl = 8.4;
  let jointTempC = 30.0;
  let synovialSodiumMeqL = 142;
  let synovialPh = 7.25;
  let enthalpyDissKjMol = 32.8; // Pro MD override

  let purineLoadMgDay = 680;
  let fructoseLoadGDay = 45;
  let xoDrug = 'none';
  let xoDoseMg = 0;
  let egfrMlMin = 76;
  let kiOxypurinolUmOverride = 1.8; // Pro MD override

  let hlaB5801Positive = false;
  let interactant = 'none';

  // 2015 ACR/EULAR Gout Classification interactive quick checks
  let podagraMtp1 = true;
  let timeToMaxPainUnder24h = true;
  let ultrasoundDoubleContour = true;
  let tophusPresent = false;
  let saveBanner = '';

  function applyScenario(scenarioId) {
    const sc =
      GOUT_CLINICAL_SCENARIOS.find((s) => s.id === scenarioId) || GOUT_CLINICAL_SCENARIOS[0];
    selectedScenarioId = sc.id;
    serumUrateMgDl = sc.serumUrateMgDl;
    jointTempC = sc.jointTempC;
    synovialSodiumMeqL = sc.synovialSodiumMeqL;
    synovialPh = sc.synovialPh;
    purineLoadMgDay = sc.purineLoadMgDay;
    fructoseLoadGDay = sc.fructoseLoadGDay;
    xoDrug = sc.xoDrug;
    xoDoseMg = sc.xoDoseMg;
    egfrMlMin = sc.egfrMlMin;
    hlaB5801Positive = sc.hlaB5801Positive;
    interactant = sc.interactant;
  }

  function applyPredictedSuaToJointSolver() {
    serumUrateMgDl = Number(xoPkResult.predictedSteadyStateSua.toFixed(1));
  }

  $: msuThermo = computeMsuSolubilityAndNucleation({
    serumUrateMgDl,
    jointTempC,
    synovialSodiumMeqL,
    synovialPh,
    enthalpyDissKjMol
  });

  $: xoPkResult = simulatePurineXanthineOxidasePk({
    purineLoadMgDay,
    fructoseLoadGDay,
    xoDrug,
    xoDoseMg,
    egfrMlMin,
    kiOxypurinolUmOverride
  });

  $: safetyShield = evaluateColchicineAndPharmacogenomicShield({
    egfrMlMin,
    interactant,
    xoDrug,
    hlaB5801Positive
  });

  // 2015 ACR/EULAR Gout Classification Score (>= 8 classifies Gout)
  $: acrGoutScore =
    (podagraMtp1 ? 2 : 0) +
    (timeToMaxPainUnder24h ? 1 : 0) +
    (tophusPresent ? 4 : 0) +
    (ultrasoundDoubleContour ? 4 : 0) +
    (serumUrateMgDl >= 10.0 ? 4 : serumUrateMgDl >= 8.0 ? 3 : serumUrateMgDl >= 6.0 ? 2 : serumUrateMgDl < 4.0 ? -4 : 0);

  $: {
    dispatch('urateTelemetry', {
      betaJoint: msuThermo.betaJoint,
      serumUrateMgDl
    });
  }

  async function saveGoutSimulation() {
    await saveDiagnosticRecord(RHEUMA_STORES.GOUT_URATE, {
      presetName: selectedScenarioId,
      serumUrateMgDl,
      jointTempC,
      solubilityJointMgDl: msuThermo.solubilityJointMgDl,
      betaSupersaturation: msuThermo.betaJoint,
      xoDrug,
      xoDoseMg,
      acrGoutScore
    });
    saveBanner = `Saved MSU Simulation (sUA ${serumUrateMgDl.toFixed(1)} mg/dL, β=${msuThermo.betaJoint.toFixed(2)}x @ ${jointTempC.toFixed(1)}°C) to IndexedDB.`;
    dispatch('vaultSaved');
  }

  // SVG Phase Diagram Coordinate Helpers (Temp 26..39 -> X 40..460, Urate 2..13 -> Y 195..18)
  const tempToX = (t) => 42 + ((t - 26.0) / 13.0) * 425;
  const suaToY = (u) => 195 - ((Math.min(13.0, Math.max(2.0, u)) - 2.0) / 11.0) * 175;
</script>

<section class="module-wrap">
  <div class="glass-card">
    <div class="top-row">
      <div>
        <span class="section-eyebrow">MODULE 4 · URATE CRYSTALLIZATION THERMODYNAMICS &amp; PHARMACOGENOMICS</span>
        <h1 class="module-title">
          Van 't Hoff Monosodium Urate (MSU) Solubility Phase Lab, Xanthine Oxidase PK &amp; Colchicine Safety Shield
        </h1>
        <p class="module-subtitle">
          Demonstrates why "borderline" serum urate (<span class="mono">6.2 mg/dL</span>) remains soluble at <span class="mono">37°C</span> core yet precipitates violently in a <span class="mono">30°C</span> big toe at 3:00 AM, while modeling Allopurinol/Febuxostat titration and CYP3A4/HLA-B*5801 toxicity traps.
        </p>
      </div>
      <button type="button" class="action-btn" on:click={saveGoutSimulation}>
        💾 Save Urate Log
      </button>
    </div>

    <div class="preset-strip" role="group" aria-label="1-Tap Clinical Gout Scenarios">
      {#each GOUT_CLINICAL_SCENARIOS as sc}
        <button
          type="button"
          class="preset-btn {selectedScenarioId === sc.id ? 'active' : ''}"
          on:click={() => applyScenario(sc.id)}
        >
          <span>💎 {sc.title}</span>
        </button>
      {/each}
    </div>

    {#if saveBanner}
      <div class="save-toast mono">{saveBanner}</div>
    {/if}

    <div class="grid-4" style="margin-bottom: 1rem;">
      <div class="metric-kpi">
        <div class="kpi-label">Joint Solubility S_MSU(T)</div>
        <div class="kpi-value mono">{msuThermo.solubilityJointMgDl.toFixed(2)} mg/dL</div>
        <div class="kpi-sub">At {jointTempC.toFixed(1)}°C (vs 6.80 at 37°C Core)</div>
      </div>

      <div class="metric-kpi">
        <div class="kpi-label">Supersaturation Ratio β_MSU</div>
        <div class="kpi-value mono" style="color: {msuThermo.betaJoint > 1.0 ? 'var(--accent-coral)' : msuThermo.betaJoint < 0.85 ? 'var(--accent-emerald)' : 'var(--accent-amber)'};">
          {msuThermo.betaJoint.toFixed(2)}x
        </div>
        <div class="kpi-sub">{msuThermo.zoneStatus.split('(')[0]}</div>
      </div>

      <div class="metric-kpi">
        <div class="kpi-label">XO Predicted Steady sUA</div>
        <div class="kpi-value mono" style="color: {xoPkResult.predictedSteadyStateSua < 6.0 ? 'var(--accent-emerald)' : 'var(--accent-amber)'};">
          {xoPkResult.predictedSteadyStateSua.toFixed(2)} mg/dL
        </div>
        <div class="kpi-sub">XO Inhibition: {xoPkResult.xoInhibitionPct.toFixed(0)}%</div>
      </div>

      <div class="metric-kpi">
        <div class="kpi-label">2015 ACR/EULAR Gout Score</div>
        <div class="kpi-value mono" style="color: {acrGoutScore >= 8 ? 'var(--accent-coral)' : 'var(--accent-cyan)'};">
          {acrGoutScore} pts
        </div>
        <div class="kpi-sub">{acrGoutScore >= 8 ? 'GOUT CLASSIFIED (≥ 8 pts)' : 'Indeterminate (< 8 pts)'}</div>
      </div>
    </div>

    <div class="grid-2">
      <!-- Left: Van 't Hoff Temperature Solubility Phase Diagram -->
      <div class="panel-box">
        <div class="panel-head mono">
          <span>VAN 'T HOFF MSU SOLUBILITY PHASE DIAGRAM (26°C — 39°C)</span>
          <span class="badge {msuThermo.zoneClass === 'dissolution' ? 'emerald' : msuThermo.zoneClass === 'supersaturated' ? 'coral' : 'amber'}">
            {msuThermo.zoneClass.toUpperCase()}
          </span>
        </div>

        <svg viewBox="0 0 485 220" class="phase-svg" role="img" aria-label="MSU Solubility vs Temperature Phase Diagram">
          <!-- Saturation Curve Polygon Fill (Supersaturated Nucleation Zone Above Curve) -->
          <polygon
            fill="rgba(244, 63, 94, 0.13)"
            points={`42,18 ${msuThermo.phaseCurve
              .map((p) => `${tempToX(p.tempC).toFixed(1)},${suaToY(p.solubilityMgDl).toFixed(1)}`)
              .join(' ')} 467,18`}
          />

          <!-- Dissolution Zone Fill (Below 0.85 * S_MSU) -->
          <polygon
            fill="rgba(16, 185, 129, 0.12)"
            points={`42,195 ${msuThermo.phaseCurve
              .map((p) => `${tempToX(p.tempC).toFixed(1)},${suaToY(p.dissolutionCeilingMgDl).toFixed(1)}`)
              .join(' ')} 467,195`}
          />

          <!-- Saturation Limit S_MSU(T) Curve -->
          <polyline
            fill="none"
            stroke="#f43f5e"
            stroke-width="2.4"
            points={msuThermo.phaseCurve
              .map((p) => `${tempToX(p.tempC).toFixed(1)},${suaToY(p.solubilityMgDl).toFixed(1)}`)
              .join(' ')}
          />

          <!-- Crystal Dissolution Target Ceiling (0.85 * S_MSU) -->
          <polyline
            fill="none"
            stroke="#10b981"
            stroke-width="1.6"
            stroke-dasharray="4 3"
            points={msuThermo.phaseCurve
              .map((p) => `${tempToX(p.tempC).toFixed(1)},${suaToY(p.dissolutionCeilingMgDl).toFixed(1)}`)
              .join(' ')}
          />

          <!-- Anatomical Temperature Landmarks: 30°C Hallux, 33.5°C Knee, 37°C Core -->
          {#each [{ t: 30.0, lbl: '30°C 1st MTP Toe' }, { t: 33.5, lbl: '33.5°C Knee' }, { t: 37.0, lbl: '37°C Core' }] as mark}
            <line x1={tempToX(mark.t)} y1="18" x2={tempToX(mark.t)} y2="195" stroke="rgba(148,163,184,0.25)" stroke-dasharray="2 3" />
            <text x={tempToX(mark.t) - 24} y="210" fill="#94a3b8" font-size="8.5" font-family="monospace">{mark.lbl}</text>
          {/each}

          <!-- Live Patient Operating Point (jointTempC, serumUrateMgDl) -->
          <circle
            cx={tempToX(jointTempC)}
            cy={suaToY(serumUrateMgDl)}
            r="6.2"
            fill={msuThermo.betaJoint > 1.0 ? '#f43f5e' : '#10b981'}
            stroke="#ffffff"
            stroke-width="1.8"
          />
          <text
            x={Math.min(355, tempToX(jointTempC) + 9)}
            y={Math.max(28, suaToY(serumUrateMgDl) - 6)}
            fill="#f8fafc"
            font-size="9.5"
            font-family="monospace"
          >
            Patient ({jointTempC.toFixed(1)}°C, {serumUrateMgDl.toFixed(1)} mg/dL)
          </text>

          <text x="48" y="32" fill="#fb7185" font-size="9" font-family="monospace">SUPERSATURATED MSU NUCLEATION ZONE (β &gt; 1.0)</text>
          <text x="235" y="187" fill="#34d399" font-size="9" font-family="monospace">TOPHUS DISSOLUTION ZONE (β &lt; 0.85)</text>
        </svg>

        <div class="thermo-callout mono">{msuThermo.clinicalExplanation}</div>

        <div class="sliders-stack">
          <label class="slider-row">
            <span>Serum Uric Acid [sUA]: <strong class="mono">{serumUrateMgDl.toFixed(1)} mg/dL</strong></span>
            <input type="range" min="2.5" max="12.8" step="0.1" bind:value={serumUrateMgDl} />
          </label>
          <label class="slider-row">
            <span>Intra-Articular Joint Temperature T_joint: <strong class="mono">{jointTempC.toFixed(1)}°C</strong></span>
            <input type="range" min="26.0" max="39.0" step="0.5" bind:value={jointTempC} />
          </label>
          <div class="grid-2-tight">
            <label class="slider-row">
              <span>Synovial [Na⁺]: <strong class="mono">{synovialSodiumMeqL} mEq/L</strong></span>
              <input type="range" min="128" max="155" bind:value={synovialSodiumMeqL} />
            </label>
            <label class="slider-row">
              <span>Synovial Fluid pH: <strong class="mono">{synovialPh.toFixed(2)}</strong></span>
              <input type="range" min="6.70" max="7.65" step="0.05" bind:value={synovialPh} />
            </label>
          </div>

          {#if rbacRole === 'pro_md' || rbacRole === 'architect'}
            <div class="pro-override mono">
              <span>PRO MD Van 't Hoff ΔH_diss Override: <strong>{enthalpyDissKjMol.toFixed(1)} kJ/mol</strong></span>
              <input type="range" min="20.0" max="46.0" step="0.4" bind:value={enthalpyDissKjMol} />
            </div>
          {/if}
        </div>
      </div>

      <!-- Right: Purine/Fructose -> Xanthine Oxidase PK & Colchicine Safety Shield -->
      <div class="panel-box">
        <div class="panel-head mono">
          <span>PURINE + FRUCTOSE → XANTHINE OXIDASE PK &amp; SAFETY SHIELD</span>
          <button type="button" class="preset-btn" on:click={applyPredictedSuaToJointSolver}>
            ⇄ Sync Steady sUA ({xoPkResult.predictedSteadyStateSua.toFixed(1)})
          </button>
        </div>

        <div class="sliders-stack">
          <label class="slider-row">
            <span>Dietary Purine Pool Intake: <strong class="mono">{purineLoadMgDay} mg/day</strong></span>
            <input type="range" min="150" max="1500" step="25" bind:value={purineLoadMgDay} />
          </label>
          <label class="slider-row">
            <span>Free Fructose / Alcohol ATP-Degradation Load: <strong class="mono">{fructoseLoadGDay} g/day</strong></span>
            <input type="range" min="0" max="130" step="5" bind:value={fructoseLoadGDay} />
          </label>

          <div class="grid-2-tight">
            <label class="slider-row">
              <span>Xanthine Oxidase Inhibitor</span>
              <select bind:value={xoDrug} on:change={() => { if (xoDrug === 'allopurinol' && xoDoseMg === 0) xoDoseMg = 300; if (xoDrug === 'febuxostat' && xoDoseMg === 0) xoDoseMg = 80; if (xoDrug === 'none') xoDoseMg = 0; }}>
                <option value="none">Untreated (No ULT)</option>
                <option value="allopurinol">Allopurinol (Purine XO Inhibitor)</option>
                <option value="febuxostat">Febuxostat (Selective Non-Purine XO)</option>
              </select>
            </label>
            <label class="slider-row">
              <span>Daily ULT Dose: <strong class="mono">{xoDoseMg} mg</strong></span>
              <input
                type="range"
                min="0"
                max={xoDrug === 'febuxostat' ? 120 : 800}
                step={xoDrug === 'febuxostat' ? 20 : 50}
                bind:value={xoDoseMg}
              />
            </label>
          </div>

          <label class="slider-row">
            <span>Renal Function eGFR (URAT1/GLUT9 Clearance): <strong class="mono">{egfrMlMin} mL/min</strong></span>
            <input type="range" min="15" max="120" bind:value={egfrMlMin} />
          </label>

          {#if rbacRole === 'pro_md' || rbacRole === 'architect'}
            <div class="pro-override mono">
              <span>PRO MD Oxypurinol K_i Constant: <strong>{kiOxypurinolUmOverride.toFixed(2)} µM</strong></span>
              <input type="range" min="0.5" max="4.5" step="0.1" bind:value={kiOxypurinolUmOverride} />
            </div>
          {/if}
        </div>

        <!-- Colchicine & HLA-B*5801 Toxicity Shield -->
        <div class="shield-box {safetyShield.safetyTier}">
          <div class="shield-head mono">
            <strong>COLCHICINE CYP3A4 / P-gp &amp; HLA-B*5801 SAFETY SHIELD</strong>
            <label class="hla-check">
              <input type="checkbox" bind:checked={hlaB5801Positive} />
              <span>HLA-B*5801+ Allele</span>
            </label>
          </div>

          <div class="interact-select">
            <span class="mono" style="font-size:0.72rem;">Co-Prescribed Medication Check:</span>
            <select bind:value={interactant}>
              {#each COLCHICINE_INTERACTANTS as item}
                <option value={item.id}>{item.label}</option>
              {/each}
            </select>
          </div>

          <p class="regimen-text mono">{safetyShield.colchicineRegimen}</p>

          {#each safetyShield.warnings as w}
            <div class="warning-pill mono">⚠️ {w}</div>
          {/each}
        </div>

        <!-- Quick 2015 ACR/EULAR Gout Criteria Toggles -->
        <div class="gout-checks mono">
          <label><input type="checkbox" bind:checked={podagraMtp1} /> 1st MTP Podagra (+2)</label>
          <label><input type="checkbox" bind:checked={timeToMaxPainUnder24h} /> Peak &lt;24h (+1)</label>
          <label><input type="checkbox" bind:checked={ultrasoundDoubleContour} /> US Double-Contour (+4)</label>
          <label><input type="checkbox" bind:checked={tophusPresent} /> Draining/Chalky Tophus (+4)</label>
        </div>
      </div>
    </div>
  </div>
</section>

<style>
  .top-row {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-start;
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

  .panel-box {
    background: var(--surface-input);
    border: 1px solid var(--border-glass);
    border-radius: 15px;
    padding: 0.85rem;
  }

  .panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    font-size: 0.69rem;
    color: var(--text-secondary);
    margin-bottom: 0.5rem;
  }

  .phase-svg {
    width: 100%;
    height: auto;
    background: #060c17;
    border-radius: 11px;
    border: 1px solid rgba(148, 163, 184, 0.18);
    display: block;
  }

  .thermo-callout {
    margin: 0.55rem 0;
    padding: 0.52rem 0.7rem;
    border-radius: 9px;
    font-size: 0.72rem;
    background: rgba(6, 182, 212, 0.1);
    border: 1px solid rgba(6, 182, 212, 0.3);
  }

  .sliders-stack {
    display: flex;
    flex-direction: column;
    gap: 0.48rem;
    font-size: 0.75rem;
  }

  .slider-row {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
  }

  .grid-2-tight {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.55rem;
  }

  .pro-override {
    padding: 0.45rem 0.6rem;
    border-radius: 9px;
    border: 1px dashed rgba(6, 182, 212, 0.45);
    background: rgba(6, 182, 212, 0.07);
    font-size: 0.71rem;
  }

  .shield-box {
    margin-top: 0.7rem;
    padding: 0.7rem;
    border-radius: 12px;
    border: 1px solid rgba(16, 185, 129, 0.4);
    background: rgba(16, 185, 129, 0.08);
  }

  .shield-box.lethal_alert,
  .shield-box.renal_alert {
    border-color: rgba(244, 63, 94, 0.68);
    background: rgba(244, 63, 94, 0.14);
  }

  .shield-box.caution {
    border-color: rgba(245, 158, 11, 0.55);
    background: rgba(245, 158, 11, 0.11);
  }

  .shield-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
    font-size: 0.72rem;
  }

  .hla-check {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    cursor: pointer;
  }

  .interact-select {
    display: flex;
    flex-direction: column;
    gap: 0.22rem;
    margin: 0.45rem 0;
  }

  .regimen-text {
    margin: 0.35rem 0;
    font-size: 0.72rem;
    line-height: 1.4;
  }

  .warning-pill {
    margin-top: 0.35rem;
    padding: 0.4rem 0.55rem;
    border-radius: 8px;
    background: rgba(244, 63, 94, 0.22);
    font-size: 0.70rem;
    font-weight: 650;
  }

  .gout-checks {
    display: flex;
    flex-wrap: wrap;
    gap: 0.65rem;
    margin-top: 0.65rem;
    font-size: 0.70rem;
    color: var(--text-secondary);
  }

  .gout-checks label {
    display: inline-flex;
    align-items: center;
    gap: 0.28rem;
    cursor: pointer;
  }
</style>
