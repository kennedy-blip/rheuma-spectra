<script>
  import { createEventDispatcher, onMount } from 'svelte';
  import {
    HAND_KINEMATICS_PRESETS,
    CANONICAL_DAS28_JOINTS,
    build21KeypointSkeleton,
    evaluateHandGoniometry,
    computeDas28AndCdai
  } from '$lib/engines/handGoniometerDas28Engine.js';
  import { RHEUMA_STORES, saveDiagnosticRecord } from '$lib/db/indexedDbRheumaVault.js';

  const dispatch = createEventDispatcher();

  let selectedPresetId = HAND_KINEMATICS_PRESETS[1].id;
  let ulnarDriftDeg = 8.5;
  let kapandjiScore = 7;

  // Deep clone digit angles so interactive sliders mutate cleanly
  let digitsState = structuredClone(HAND_KINEMATICS_PRESETS[1].digits);
  let activeEditDigit = 'index';

  // 28-Joint Homunculus state map: 0 = Normal, 1 = Tender Only [TJC], 2 = Swollen Only [SJC], 3 = Both Tender & Swollen
  let jointStates = {};
  let esrMmHr = 38;
  let crpMgL = 18.5;
  let patientGlobal0to100 = 56;
  let physicianGlobal0to10 = 5.5;
  let saveBanner = '';

  const boneEdges = [
    [0, 1], [1, 2], [2, 3], [3, 4],
    [0, 5], [5, 6], [6, 7], [7, 8],
    [0, 9], [9, 10], [10, 11], [11, 12],
    [0, 13], [13, 14], [14, 15], [15, 16],
    [0, 17], [17, 18], [18, 19], [19, 20],
    [5, 9], [9, 13], [13, 17]
  ];

  function applyPreset(presetId) {
    const p = HAND_KINEMATICS_PRESETS.find((item) => item.id === presetId) || HAND_KINEMATICS_PRESETS[0];
    selectedPresetId = p.id;
    ulnarDriftDeg = p.ulnarDriftBaseDeg;
    kapandjiScore = p.kapandjiScore;
    digitsState = structuredClone(p.digits);

    const nextJoints = {};
    for (const j of CANONICAL_DAS28_JOINTS) {
      const isT = p.das28Preset.tjcIds.includes(j.id);
      const isS = p.das28Preset.sjcIds.includes(j.id);
      nextJoints[j.id] = isT && isS ? 3 : isS ? 2 : isT ? 1 : 0;
    }
    jointStates = nextJoints;
    esrMmHr = p.das28Preset.esrMmHr;
    crpMgL = p.das28Preset.crpMgL;
    patientGlobal0to100 = p.das28Preset.patientGlobal0to100;
    physicianGlobal0to10 = p.das28Preset.physicianGlobal0to10;
  }

  function cycleHomunculusJoint(jointId) {
    const cur = jointStates[jointId] || 0;
    jointStates = {
      ...jointStates,
      [jointId]: (cur + 1) % 4
    };
  }

  $: skeleton = build21KeypointSkeleton(digitsState, ulnarDriftDeg);
  $: goniometry = evaluateHandGoniometry(digitsState, ulnarDriftDeg, kapandjiScore);

  $: tjcCount = CANONICAL_DAS28_JOINTS.reduce((acc, j) => {
    const st = jointStates[j.id] || 0;
    return acc + (st === 1 || st === 3 ? 1 : 0);
  }, 0);

  $: sjcCount = CANONICAL_DAS28_JOINTS.reduce((acc, j) => {
    const st = jointStates[j.id] || 0;
    return acc + (st === 2 || st === 3 ? 1 : 0);
  }, 0);

  $: das28Result = computeDas28AndCdai({
    tjc28: tjcCount,
    sjc28: sjcCount,
    esrMmHr,
    crpMgL,
    patientGlobal0to100,
    physicianGlobal0to10
  });

  $: {
    dispatch('das28Telemetry', {
      das28Esr: das28Result.das28Esr,
      das28Crp: das28Result.das28Crp,
      meanTamDeg: goniometry.meanTamDeg
    });
  }

  async function saveAssessmentToVault() {
    await saveDiagnosticRecord(RHEUMA_STORES.HAND_DAS28, {
      presetName: selectedPresetId,
      das28Esr: das28Result.das28Esr,
      das28Crp: das28Result.das28Crp,
      cdai: das28Result.cdai,
      sdai: das28Result.sdai,
      tjc28: das28Result.tjc28,
      sjc28: das28Result.sjc28,
      meanTamDeg: goniometry.meanTamDeg,
      ulnarDriftDeg: goniometry.ulnarDriftDeg
    });
    saveBanner = `Saved DAS28-ESR ${das28Result.das28Esr.toFixed(2)} & Hand TAM ${goniometry.meanTamDeg.toFixed(0)}° to IndexedDB.`;
    dispatch('vaultSaved');
  }

  function jointFillColor(st) {
    if (st === 3) return '#f43f5e'; // Both Tender & Swollen
    if (st === 2) return '#f59e0b'; // Swollen Only
    if (st === 1) return '#06b6d4'; // Tender Only
    return 'rgba(148, 163, 184, 0.28)';
  }

  onMount(() => {
    applyPreset(selectedPresetId);
  });
</script>

<section class="module-wrap">
  <div class="glass-card">
    <div class="top-row">
      <div>
        <span class="section-eyebrow">MODULE 2 · OPTICAL HAND GONIOMETRY &amp; SYNOVITIS ACTIVITY MAPPER</span>
        <h1 class="module-title">
          21-Keypoint Hand Goniometer (MCP/PIP/DIP TAM) &amp; 28-Joint DAS28-ESR / CRP / CDAI Homunculus
        </h1>
        <p class="module-subtitle">
          Quantifies digit Total Active Motion (<span class="mono">TAM = ΣFlex − ΣExtLag</span>), ulnar drift, Swan-Neck/Boutonnière deformities, and non-linear ACR/EULAR 28-joint synovitis scores for biologic prior-authorization.
        </p>
      </div>
      <button type="button" class="action-btn" on:click={saveAssessmentToVault}>
        💾 Save DAS28 &amp; TAM
      </button>
    </div>

    <div class="preset-strip" role="group" aria-label="Hand Kinematics & RA Clinical Presets">
      {#each HAND_KINEMATICS_PRESETS as p}
        <button
          type="button"
          class="preset-btn {selectedPresetId === p.id ? 'active' : ''}"
          on:click={() => applyPreset(p.id)}
        >
          <span>🖐️ {p.title}</span>
        </button>
      {/each}
    </div>

    {#if saveBanner}
      <div class="save-toast mono">{saveBanner}</div>
    {/if}

    <div class="grid-4" style="margin-bottom: 1rem;">
      <div class="metric-kpi">
        <div class="kpi-label">DAS28-ESR / CRP</div>
        <div class="kpi-value mono" style="color: {das28Result.das28Esr > 5.1 ? 'var(--accent-coral)' : das28Result.das28Esr >= 3.2 ? 'var(--accent-amber)' : 'var(--accent-emerald)'};">
          {das28Result.das28Esr.toFixed(2)} <span style="font-size:0.86rem; opacity:0.8;">/ {das28Result.das28Crp.toFixed(2)}</span>
        </div>
        <div class="kpi-sub">{das28Result.stratum}</div>
      </div>

      <div class="metric-kpi">
        <div class="kpi-label">CDAI / SDAI Composite</div>
        <div class="kpi-value mono">{das28Result.cdai.toFixed(1)} / {das28Result.sdai.toFixed(1)}</div>
        <div class="kpi-sub">TJC28: {das28Result.tjc28} · SJC28: {das28Result.sjc28}</div>
      </div>

      <div class="metric-kpi">
        <div class="kpi-label">Mean Digit TAM</div>
        <div class="kpi-value mono" style="color: {goniometry.meanTamDeg < 195 ? 'var(--accent-coral)' : 'var(--accent-cyan)'};">
          {goniometry.meanTamDeg.toFixed(0)}° <span style="font-size:0.8rem;">/ 265°</span>
        </div>
        <div class="kpi-sub">Grip Deficit: {goniometry.functionalGripDeficitPct.toFixed(1)}% · Kapandji {kapandjiScore}/10</div>
      </div>

      <div class="metric-kpi">
        <div class="kpi-label">MCP Ulnar Drift &amp; Deformity</div>
        <div class="kpi-value mono" style="color: {goniometry.ulnarDriftFlagged ? 'var(--accent-amber)' : 'var(--accent-emerald)'};">
          {goniometry.ulnarDriftDeg.toFixed(1)}°
        </div>
        <div class="kpi-sub">
          Swan-Neck: {goniometry.swanNeckCount} · Boutonnière: {goniometry.boutonniereCount}
        </div>
      </div>
    </div>

    <div class="grid-2">
      <!-- Left Column: 21-Keypoint Vector Hand Goniometer -->
      <div class="panel-box">
        <div class="panel-head mono">
          <span>21-KEYPOINT VECTOR HAND GONIOMETER</span>
          <span class="badge {goniometry.ulnarDriftFlagged ? 'amber' : 'emerald'}">
            {goniometry.ulnarDriftFlagged ? 'ULNAR DRIFT > 10°' : 'AXIS ALIGNED'}
          </span>
        </div>

        <svg viewBox="0 0 100 100" class="hand-svg" role="img" aria-label="21-Keypoint Hand Skeleton">
          <!-- Ulnar deviation reference axis from Wrist through 3rd MCP -->
          <line x1="48" y1="88" x2="48" y2="12" stroke="rgba(148,163,184,0.22)" stroke-width="0.5" stroke-dasharray="2 2" />

          {#each boneEdges as [a, b]}
            <line
              x1={skeleton.landmarks[a].x}
              y1={skeleton.landmarks[a].y}
              x2={skeleton.landmarks[b].x}
              y2={skeleton.landmarks[b].y}
              stroke="#06b6d4"
              stroke-width="1.35"
              stroke-linecap="round"
            />
          {/each}

          {#each skeleton.landmarks as pt}
            <circle
              cx={pt.x}
              cy={pt.y}
              r={pt.id === 0 ? 2.4 : 1.65}
              fill={pt.id % 4 === 2 && pt.id > 4 ? '#f59e0b' : '#10b981'}
              stroke="#070d18"
              stroke-width="0.45"
            >
              <title>#{pt.id} {pt.name}</title>
            </circle>
          {/each}
        </svg>

        <div class="digit-table mono">
          {#each goniometry.digitReports as dr}
            <div class="digit-row">
              <strong>{dr.label}</strong>
              <span>TAM {dr.tamDeg.toFixed(0)}°</span>
              <span class="badge {dr.swanNeckDetected || dr.boutonniereDetected ? 'coral' : dr.tamDeg < 220 ? 'amber' : 'emerald'}">
                {dr.swanNeckDetected
                  ? 'Swan-Neck'
                  : dr.boutonniereDetected
                    ? 'Boutonnière'
                    : dr.asshClassification.split(' ')[0]}
              </span>
            </div>
          {/each}
        </div>

        <div class="kinematics-controls">
          <div class="row-inline">
            <span class="mono">Inspect/Adjust Digit:</span>
            <select bind:value={activeEditDigit}>
              <option value="index">Index (2nd Digit)</option>
              <option value="middle">Middle (3rd Digit)</option>
              <option value="ring">Ring (4th Digit)</option>
              <option value="little">Little (5th Digit)</option>
            </select>
          </div>

          <label class="slider-compact">
            <span>MCP Ulnar Drift Angle: <strong class="mono">{ulnarDriftDeg.toFixed(1)}°</strong></span>
            <input type="range" min="0" max="38" step="0.5" bind:value={ulnarDriftDeg} />
          </label>
          <label class="slider-compact">
            <span>{activeEditDigit.toUpperCase()} PIP Flexion Max: <strong class="mono">{digitsState[activeEditDigit].pipFlex}°</strong></span>
            <input type="range" min="25" max="110" bind:value={digitsState[activeEditDigit].pipFlex} />
          </label>
          <label class="slider-compact">
            <span>{activeEditDigit.toUpperCase()} PIP Ext-Lag (− = Hyperext): <strong class="mono">{digitsState[activeEditDigit].pipLag}°</strong></span>
            <input type="range" min="-25" max="55" bind:value={digitsState[activeEditDigit].pipLag} />
          </label>
          <label class="slider-compact">
            <span>{activeEditDigit.toUpperCase()} DIP Ext-Lag (− = Hyperext): <strong class="mono">{digitsState[activeEditDigit].dipLag}°</strong></span>
            <input type="range" min="-25" max="45" bind:value={digitsState[activeEditDigit].dipLag} />
          </label>
        </div>
      </div>

      <!-- Right Column: Interactive 28-Joint DAS28 Synovitis Homunculus -->
      <div class="panel-box">
        <div class="panel-head mono">
          <span>28-JOINT SYNOVITIS HOMUNCULUS (CLICK ANY JOINT TO CYCLE)</span>
          <span class="badge {das28Result.boolean2Remission ? 'emerald' : 'cyan'}">
            {das28Result.boolean2Remission ? 'ACR BOOLEAN 2.0 REMISSION' : 'TAP JOINT: NORM→TJC→SJC→BOTH'}
          </span>
        </div>

        <svg viewBox="0 0 100 96" class="homunculus-svg" role="group" aria-label="28-Joint DAS28 Homunculus">
          <!-- Torso & Limb Guide Silhouette -->
          <circle cx="50" cy="11" r="6.5" fill="none" stroke="rgba(148,163,184,0.32)" stroke-width="0.9" />
          <path
            d="M32 22 L68 22 L62 54 L38 54 Z M32 22 L24 38 L18 52 M68 22 L76 38 L82 52 M43 54 L42 84 M57 54 L58 84"
            fill="none"
            stroke="rgba(148,163,184,0.28)"
            stroke-width="1.1"
          />

          {#each CANONICAL_DAS28_JOINTS as j}
            {@const st = jointStates[j.id] || 0}
            <!-- svelte-ignore a11y-click-events-have-key-events -->
            <!-- svelte-ignore a11y-no-static-element-interactions -->
            <g class="joint-node" on:click={() => cycleHomunculusJoint(j.id)}>
              <circle
                cx={j.x}
                cy={j.y}
                r={j.group === 'MCP' || j.group === 'PIP' ? 2.15 : 3.2}
                fill={jointFillColor(st)}
                stroke="#f8fafc"
                stroke-width={st > 0 ? 0.65 : 0.3}
              >
                <title>{j.label} — {st === 3 ? 'Tender + Swollen' : st === 2 ? 'Swollen' : st === 1 ? 'Tender' : 'Normal'}</title>
              </circle>
            </g>
          {/each}
        </svg>

        <div class="legend-strip mono">
          <span><i class="dot" style="background:rgba(148,163,184,0.4);"></i> Normal</span>
          <span><i class="dot" style="background:#06b6d4;"></i> Tender [TJC]</span>
          <span><i class="dot" style="background:#f59e0b;"></i> Swollen [SJC]</span>
          <span><i class="dot" style="background:#f43f5e;"></i> Tender + Swollen</span>
        </div>

        <div class="das-sliders">
          <label class="slider-compact">
            <span>ESR (Westergren): <strong class="mono">{esrMmHr} mm/hr</strong></span>
            <input type="range" min="1" max="120" bind:value={esrMmHr} />
          </label>
          <label class="slider-compact">
            <span>hs-CRP: <strong class="mono">{crpMgL.toFixed(1)} mg/L ({(crpMgL / 10).toFixed(2)} mg/dL)</strong></span>
            <input type="range" min="0.2" max="95" step="0.2" bind:value={crpMgL} />
          </label>
          <label class="slider-compact">
            <span>Patient Global Assessment (GH 0–100 mm VAS): <strong class="mono">{patientGlobal0to100}</strong></span>
            <input type="range" min="0" max="100" bind:value={patientGlobal0to100} />
          </label>
          <label class="slider-compact">
            <span>Physician Global Assessment (0–10): <strong class="mono">{physicianGlobal0to10.toFixed(1)}</strong></span>
            <input type="range" min="0" max="10" step="0.5" bind:value={physicianGlobal0to10} />
          </label>
        </div>

        <div class="prior-auth-callout mono">
          <strong>Prior-Auth Verdict:</strong> {das28Result.biologicPriorAuthStatus}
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
    flex-wrap: wrap;
    gap: 0.4rem;
    font-size: 0.69rem;
    color: var(--text-secondary);
    margin-bottom: 0.5rem;
  }

  .hand-svg,
  .homunculus-svg {
    width: 100%;
    max-height: 255px;
    background: #060c17;
    border-radius: 11px;
    border: 1px solid rgba(148, 163, 184, 0.16);
    display: block;
  }

  .joint-node {
    cursor: pointer;
    transition: transform 0.12s ease;
  }

  .digit-table {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.4rem;
    margin: 0.6rem 0;
    font-size: 0.72rem;
  }

  .digit-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.35rem 0.55rem;
    border-radius: 8px;
    background: rgba(148, 163, 184, 0.07);
  }

  .kinematics-controls,
  .das-sliders {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    margin-top: 0.55rem;
    font-size: 0.75rem;
  }

  .row-inline {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .slider-compact {
    display: flex;
    flex-direction: column;
    gap: 0.14rem;
  }

  .legend-strip {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0.4rem;
    font-size: 0.68rem;
    margin: 0.5rem 0;
    color: var(--text-secondary);
  }

  .dot {
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    margin-right: 3px;
  }

  .prior-auth-callout {
    margin-top: 0.65rem;
    padding: 0.55rem 0.7rem;
    border-radius: 9px;
    font-size: 0.72rem;
    background: rgba(6, 182, 212, 0.11);
    border: 1px solid rgba(6, 182, 212, 0.32);
  }
</style>
