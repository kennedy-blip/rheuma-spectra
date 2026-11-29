<script>
  import {
    SPINE_AXSPA_PRESETS,
    BIOLOGIC_JCODE_CATALOG,
    computeSchoberBasdaiAsdas,
    decodeAutoimmuneSerologyPanel,
    auditBiologicInfusionQuote
  } from '$lib/engines/spineSerologyBiologicEngine.js';

  export let rbacRole = 'patient';

  // Section A: Spine Schober IMU + BASDAI / ASDAS-CRP
  let selectedSpinePresetId = SPINE_AXSPA_PRESETS[1].id;
  let thoracolumbarStandDeg = 8;
  let sacralStandDeg = 5;
  let thoracolumbarFlexDeg = 78;
  let sacralFlexDeg = 39;
  let backPain = 6.8;
  let morningStiffnessSeverity = 7.2;
  let morningStiffnessDurationScore = 6.5;
  let patientGlobal = 6.5;
  let peripheralJointPain = 3.8;
  let enthesitisScore = 5.5;
  let fatigueScore = 6.8;
  let crpMgL = 16.4;

  // Section B: Autoimmune Serology Decoder
  let anaTiterDenominator = 320;
  let iifPattern = 'homogeneous';
  let rfIuMl = 64;
  let antiCcpUMl = 145;
  let hlaB27 = true;
  let antiDsDna = false;
  let antiSmith = false;
  let antiRoSsa = false;
  let antiScl70 = false;
  let antiJo1 = false;
  let lowComplement = false;

  // Section C: Biologic Infusion J-Code Quote Auditor
  let procedureId = BIOLOGIC_JCODE_CATALOG[0].id;
  let quotedBilledUsd = BIOLOGIC_JCODE_CATALOG[0].typicalHopdBilledUsd;
  let patientCoinsurancePct = 20;
  let copayAccumulatorTrapActive = true;
  let aspRegionalMultiplier = 1.0; // Pro MD override

  function applySpinePreset(presetId) {
    const p = SPINE_AXSPA_PRESETS.find((s) => s.id === presetId) || SPINE_AXSPA_PRESETS[0];
    selectedSpinePresetId = p.id;
    thoracolumbarStandDeg = p.thoracolumbarStandDeg;
    sacralStandDeg = p.sacralStandDeg;
    thoracolumbarFlexDeg = p.thoracolumbarFlexDeg;
    sacralFlexDeg = p.sacralFlexDeg;
    backPain = p.backPain;
    morningStiffnessSeverity = p.morningStiffnessSeverity;
    morningStiffnessDurationScore = p.morningStiffnessDurationScore;
    patientGlobal = p.patientGlobal;
    peripheralJointPain = p.peripheralJointPain;
    enthesitisScore = p.enthesitisScore;
    fatigueScore = p.fatigueScore;
    crpMgL = p.crpMgL;
  }

  function selectBiologicProcedure(id) {
    procedureId = id;
    const found = BIOLOGIC_JCODE_CATALOG.find((b) => b.id === id);
    if (found) {
      quotedBilledUsd = found.typicalHopdBilledUsd;
    }
  }

  $: spineResult = computeSchoberBasdaiAsdas({
    thoracolumbarStandDeg,
    sacralStandDeg,
    thoracolumbarFlexDeg,
    sacralFlexDeg,
    backPain,
    morningStiffnessSeverity,
    morningStiffnessDurationScore,
    patientGlobal,
    peripheralJointPain,
    enthesitisScore,
    fatigueScore,
    crpMgL
  });

  $: serologyResult = decodeAutoimmuneSerologyPanel({
    anaTiterDenominator,
    iifPattern,
    rfIuMl,
    antiCcpUMl,
    hlaB27,
    antiDsDna,
    antiSmith,
    antiRoSsa,
    antiScl70,
    antiJo1,
    lowComplement
  });

  $: quoteAudit = auditBiologicInfusionQuote({
    procedureId,
    quotedBilledUsd,
    patientCoinsurancePct,
    copayAccumulatorTrapActive,
    aspRegionalMultiplier
  });
</script>

<section class="module-wrap">
  <div class="glass-card">
    <div class="top-row">
      <div>
        <span class="section-eyebrow">MODULE 5 · AXIAL SPONDYLOARTHRITIS, SEROLOGY &amp; BIOLOGIC FINANCIAL DEFENSE</span>
        <h1 class="module-title">
          Modified Schober IMU Spine Inclinometer, ASDAS-CRP / BASDAI, Serology Decoder &amp; J-Code Quote Auditor
        </h1>
        <p class="module-subtitle">
          Separates true lumbar spinal flexion from hip/pelvic tilt (<span class="mono">Δθ_lumbar</span>), decodes multi-marker ANA/ENA/CCP rheumatology panels, and audits 300%–650% hospital buy-and-bill biologic markups against Medicare ASP + 6% &amp; FDA biosimilars.
        </p>
      </div>
    </div>

    <div class="preset-strip" role="group" aria-label="Axial Spondyloarthritis Clinical Presets">
      {#each SPINE_AXSPA_PRESETS as sp}
        <button
          type="button"
          class="preset-btn {selectedSpinePresetId === sp.id ? 'active' : ''}"
          on:click={() => applySpinePreset(sp.id)}
        >
          <span>🦴 {sp.title}</span>
        </button>
      {/each}
    </div>

    <div class="grid-4" style="margin-bottom: 1rem;">
      <div class="metric-kpi">
        <div class="kpi-label">True Lumbar Flexion Δθ</div>
        <div class="kpi-value mono" style="color: {spineResult.schoberRestricted ? 'var(--accent-coral)' : 'var(--accent-emerald)'};">
          {spineResult.trueLumbarFlexionDeg.toFixed(1)}°
        </div>
        <div class="kpi-sub">Schober Distraction ≈ +{spineResult.estimatedSchoberCm.toFixed(1)} cm (Norm ≥ 5.0)</div>
      </div>

      <div class="metric-kpi">
        <div class="kpi-label">ASDAS-CRP / BASDAI</div>
        <div class="kpi-value mono" style="color: {spineResult.asdasCrp >= 2.1 ? 'var(--accent-coral)' : 'var(--accent-emerald)'};">
          {spineResult.asdasCrp.toFixed(2)} <span style="font-size:0.85rem;">/ {spineResult.basdai.toFixed(1)}</span>
        </div>
        <div class="kpi-sub">{spineResult.asdasStratum}</div>
      </div>

      <div class="metric-kpi">
        <div class="kpi-label">Top Serology Phenotype</div>
        <div class="kpi-value mono" style="font-size:0.95rem; color: var(--accent-cyan);">
          {serologyResult.topPhenotype.probabilityPct}% Match
        </div>
        <div class="kpi-sub">{serologyResult.topPhenotype.condition.split('(')[0]}</div>
      </div>

      <div class="metric-kpi">
        <div class="kpi-label">Annual Biosimilar Savings</div>
        <div class="kpi-value mono" style="color: var(--accent-emerald);">
          ${Math.round(quoteAudit.annualTotalSavingsUsd).toLocaleString()}/yr
        </div>
        <div class="kpi-sub">Patient OOP Saved: ${Math.round(quoteAudit.annualPatientOopSavingsUsd).toLocaleString()}/yr</div>
      </div>
    </div>

    <div class="grid-2">
      <!-- Panel 1: Dual-Point Schober IMU Lumbar Spine Inclinometer & ASDAS-CRP -->
      <div class="panel-box">
        <div class="panel-head mono">
          <span>3-AXIS IMU MODIFIED SCHOBER LUMBAR INCLINOMETER &amp; ASDAS-CRP</span>
          <span class="badge {spineResult.schoberRestricted ? 'coral' : 'emerald'}">
            {spineResult.schoberRestricted ? 'LUMBAR RESTRICTION (<5 cm)' : 'INTACT LUMBAR ARC'}
          </span>
        </div>

        <!-- SVG Lumbar Spine Flexion Arc Visualizer -->
        <svg viewBox="0 0 360 115" class="spine-svg" role="img" aria-label="Dual-Landmark Schober IMU Spine Arc">
          <line x1="20" y1="100" x2="340" y2="100" stroke="rgba(148,163,184,0.22)" />
          <!-- Standing Reference Spine -->
          <path d="M95 98 Q92 58 98 18" fill="none" stroke="rgba(16,185,129,0.5)" stroke-width="3" stroke-dasharray="4 3" />
          <text x="52" y="15" fill="#10b981" font-size="8.5" font-family="monospace">Standing L5–T12</text>

          <!-- Forward Flexed Spine Curve -->
          <path
            d="M195 98 Q{205 + spineResult.hipPelvicContributionDeg * 0.7} 58 {205 + spineResult.hipPelvicContributionDeg * 0.7 + spineResult.trueLumbarFlexionDeg * 1.15} {36 + (60 - spineResult.trueLumbarFlexionDeg) * 0.35}"
            fill="none"
            stroke={spineResult.schoberRestricted ? '#f43f5e' : '#06b6d4'}
            stroke-width="4"
            stroke-linecap="round"
          />
          <text x="195" y="15" fill="#e2e8f0" font-size="9" font-family="monospace">
            Δθ_lumbar = {spineResult.trueLumbarFlexionDeg.toFixed(1)}° | Hip Tilt = {spineResult.hipPelvicContributionDeg.toFixed(1)}°
          </text>
        </svg>

        <div class="sliders-stack">
          <div class="grid-2-tight">
            <label class="slider-row">
              <span>T12–L1 Flexion Pitch: <strong class="mono">{thoracolumbarFlexDeg}°</strong></span>
              <input type="range" min="25" max="125" bind:value={thoracolumbarFlexDeg} />
            </label>
            <label class="slider-row">
              <span>L5–S1 Sacral Pitch: <strong class="mono">{sacralFlexDeg}°</strong></span>
              <input type="range" min="10" max="75" bind:value={sacralFlexDeg} />
            </label>
          </div>
          <div class="grid-2-tight">
            <label class="slider-row">
              <span>Inflammatory Back Pain (0–10): <strong class="mono">{backPain.toFixed(1)}</strong></span>
              <input type="range" min="0" max="10" step="0.2" bind:value={backPain} />
            </label>
            <label class="slider-row">
              <span>Morning Stiffness Duration (0–10): <strong class="mono">{morningStiffnessDurationScore.toFixed(1)}</strong></span>
              <input type="range" min="0" max="10" step="0.5" bind:value={morningStiffnessDurationScore} />
            </label>
          </div>
          <div class="grid-2-tight">
            <label class="slider-row">
              <span>Enthesitis / Achilles Tenderness: <strong class="mono">{enthesitisScore.toFixed(1)}</strong></span>
              <input type="range" min="0" max="10" step="0.5" bind:value={enthesitisScore} />
            </label>
            <label class="slider-row">
              <span>hs-CRP (mg/L): <strong class="mono">{crpMgL.toFixed(1)}</strong></span>
              <input type="range" min="0.5" max="85" step="0.5" bind:value={crpMgL} />
            </label>
          </div>
        </div>
      </div>

      <!-- Panel 2: Quantitative Autoimmune Serology Pattern & Titer Decoder -->
      <div class="panel-box">
        <div class="panel-head mono">
          <span>QUANTITATIVE AUTOIMMUNE SEROLOGY PATTERN &amp; TITER DECODER</span>
          <span class="badge cyan">ANA 1:{anaTiterDenominator || 'Neg'}</span>
        </div>

        <div class="grid-2-tight" style="margin-bottom: 0.55rem;">
          <label class="slider-row">
            <span class="mono" style="font-size:0.72rem;">HEp-2 ANA Titer</span>
            <select bind:value={anaTiterDenominator}>
              <option value={0}>Negative (&lt; 1:40)</option>
              <option value={40}>1:40 (Borderline)</option>
              <option value={80}>1:80 (SLE Entry Cutoff)</option>
              <option value={160}>1:160</option>
              <option value={320}>1:320</option>
              <option value={640}>1:640</option>
              <option value={1280}>1:1280 (High Titer)</option>
              <option value={2560}>1:2560 (Very High)</option>
            </select>
          </label>

          <label class="slider-row">
            <span class="mono" style="font-size:0.72rem;">IIF Nuclear Staining Pattern</span>
            <select bind:value={iifPattern}>
              <option value="homogeneous">Homogeneous (dsDNA / Histone / Nucleosome)</option>
              <option value="speckled">Coarse/Fine Speckled (Sm / RNP / Ro / La)</option>
              <option value="centromere">Centromere (AC-3 · Limited CREST SSc)</option>
              <option value="nucleolar">Nucleolar (Diffuse Systemic Sclerosis)</option>
              <option value="dense_fine_speckled">Dense Fine Speckled (DFS70 / AC-2)</option>
            </select>
          </label>
        </div>

        <div class="grid-2-tight">
          <label class="slider-row">
            <span style="font-size:0.73rem;">Rheumatoid Factor: <strong class="mono">{rfIuMl} IU/mL</strong></span>
            <input type="range" min="0" max="250" bind:value={rfIuMl} />
          </label>
          <label class="slider-row">
            <span style="font-size:0.73rem;">Anti-CCP IgG: <strong class="mono">{antiCcpUMl} U/mL</strong></span>
            <input type="range" min="0" max="300" bind:value={antiCcpUMl} />
          </label>
        </div>

        <div class="ena-toggles mono">
          <label><input type="checkbox" bind:checked={hlaB27} /> HLA-B27+</label>
          <label><input type="checkbox" bind:checked={antiDsDna} /> Anti-dsDNA+</label>
          <label><input type="checkbox" bind:checked={antiSmith} /> Anti-Sm+</label>
          <label><input type="checkbox" bind:checked={antiRoSsa} /> Anti-Ro/SSA+</label>
          <label><input type="checkbox" bind:checked={antiScl70} /> Anti-Scl-70+</label>
          <label><input type="checkbox" bind:checked={antiJo1} /> Anti-Jo-1+</label>
          <label><input type="checkbox" bind:checked={lowComplement} /> Low C3/C4</label>
        </div>

        {#if serologyResult.dfs70Reassurance}
          <div class="dfs-note mono">{serologyResult.dfs70Reassurance}</div>
        {/if}

        <div class="prob-bars">
          {#each serologyResult.profiles.slice(0, 4) as prof}
            <div class="prob-item">
              <div class="prob-top mono">
                <span>{prof.condition}</span>
                <strong>{prof.probabilityPct}%</strong>
              </div>
              <div class="prob-track">
                <div class="prob-fill" style="width: {prof.probabilityPct}%;"></div>
              </div>
            </div>
          {/each}
        </div>
      </div>
    </div>

    <!-- Bottom Full-Width: Biologic Infusion (HCPCS J-Code Buy-and-Bill vs. Biosimilar Parity) Quote Auditor -->
    <div class="jcode-card">
      <div class="jcode-head">
        <div>
          <span class="section-eyebrow">HOSPITAL BUY-AND-BILL MARKUP &amp; BIOSIMILAR PARITY ENGINE</span>
          <h3 class="sub-title">Biologic Infusion (HCPCS J-Code) &amp; Specialty Pharmacy Quote Auditor</h3>
        </div>
        <span class="badge {quoteAudit.verdictSeverity === 'predatory' ? 'coral' : quoteAudit.verdictSeverity === 'elevated' ? 'amber' : 'emerald'} mono">
          {quoteAudit.auditVerdict}
        </span>
      </div>

      <div class="preset-strip">
        {#each BIOLOGIC_JCODE_CATALOG as item}
          <button
            type="button"
            class="preset-btn {procedureId === item.id ? 'active' : ''}"
            on:click={() => selectBiologicProcedure(item.id)}
          >
            <span>💉 {item.title.split('(')[0]} ({item.hcpcsCode.split(' ')[0]})</span>
          </button>
        {/each}
      </div>

      <div class="grid-3">
        <div class="audit-col">
          <label class="slider-row">
            <span>Hospital / Infusion Quoted Charge: <strong class="mono">${quotedBilledUsd.toLocaleString()}</strong></span>
            <input type="range" min="150" max="24000" step="50" bind:value={quotedBilledUsd} />
          </label>
          <label class="slider-row" style="margin-top:0.5rem;">
            <span>Patient Coinsurance Share: <strong class="mono">{patientCoinsurancePct}%</strong></span>
            <input type="range" min="0" max="50" step="5" bind:value={patientCoinsurancePct} />
          </label>
          <label class="accum-toggle mono">
            <input type="checkbox" bind:checked={copayAccumulatorTrapActive} />
            <span>PBM Copay-Accumulator / Maximizer Program Active</span>
          </label>

          {#if rbacRole === 'pro_md' || rbacRole === 'architect'}
            <div class="pro-override mono">
              <span>PRO MD Medicare ASP + 6% Regional Multiplier: <strong>{aspRegionalMultiplier.toFixed(2)}x</strong></span>
              <input type="range" min="0.85" max="1.45" step="0.05" bind:value={aspRegionalMultiplier} />
            </div>
          {/if}
        </div>

        <div class="audit-col mono">
          <div class="comp-row">
            <span>Quoted HOPD Charge:</span>
            <strong style="color: var(--accent-coral);">${quoteAudit.quotedBilledUsd.toLocaleString()}</strong>
          </div>
          <div class="comp-row">
            <span>Medicare Part B ASP + 6% + Admin:</span>
            <strong>${Math.round(quoteAudit.adjustedMedicareAspUsd).toLocaleString()}</strong>
          </div>
          <div class="comp-row">
            <span>FDA Biosimilar @ AIC Suite:</span>
            <strong style="color: var(--accent-emerald);">${Math.round(quoteAudit.biosimilarBenchmarkUsd).toLocaleString()}</strong>
          </div>
          <div class="comp-row">
            <span>Buy-and-Bill Markup Over ASP:</span>
            <strong>+{quoteAudit.markupOverAspPct.toFixed(0)}% ({quoteAudit.markupRatio.toFixed(2)}x)</strong>
          </div>
          <div class="comp-row">
            <span>Biosimilar Interchange:</span>
            <span style="color: var(--accent-cyan);">{quoteAudit.item.biosimilarOption}</span>
          </div>
        </div>

        <div class="audit-col">
          <div class="note-box mono">{quoteAudit.item.clinicalNote}</div>
          <div class="accum-box mono">{quoteAudit.accumulatorAlert}</div>
        </div>
      </div>
    </div>
  </div>
</section>

<style>
  .top-row,
  .jcode-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.8rem;
  }

  .panel-box,
  .jcode-card {
    background: var(--surface-input);
    border: 1px solid var(--border-glass);
    border-radius: 15px;
    padding: 0.85rem;
  }

  .jcode-card {
    margin-top: 1rem;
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

  .spine-svg {
    width: 100%;
    height: auto;
    background: #060c17;
    border-radius: 10px;
    border: 1px solid rgba(148, 163, 184, 0.16);
    margin-bottom: 0.55rem;
  }

  .sliders-stack {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    font-size: 0.74rem;
  }

  .grid-2-tight {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.55rem;
  }

  .slider-row {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
  }

  .ena-toggles {
    display: flex;
    flex-wrap: wrap;
    gap: 0.55rem;
    margin: 0.55rem 0;
    font-size: 0.70rem;
  }

  .ena-toggles label,
  .accum-toggle {
    display: inline-flex;
    align-items: center;
    gap: 0.28rem;
    cursor: pointer;
    font-size: 0.71rem;
  }

  .accum-toggle {
    margin-top: 0.55rem;
  }

  .dfs-note {
    padding: 0.42rem 0.6rem;
    border-radius: 8px;
    font-size: 0.69rem;
    background: rgba(16, 185, 129, 0.14);
    border: 1px solid rgba(16, 185, 129, 0.4);
    margin-bottom: 0.45rem;
  }

  .prob-bars {
    display: flex;
    flex-direction: column;
    gap: 0.42rem;
    margin-top: 0.45rem;
  }

  .prob-top {
    display: flex;
    justify-content: space-between;
    font-size: 0.71rem;
    margin-bottom: 0.16rem;
  }

  .prob-track {
    height: 7px;
    border-radius: 999px;
    background: rgba(148, 163, 184, 0.16);
    overflow: hidden;
  }

  .prob-fill {
    height: 100%;
    border-radius: 999px;
    background: linear-gradient(90deg, var(--accent-cyan), var(--accent-emerald));
  }

  .sub-title {
    margin: 0.2rem 0 0;
    font-size: 0.96rem;
  }

  .audit-col {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    font-size: 0.75rem;
  }

  .comp-row {
    display: flex;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.38rem 0.55rem;
    border-radius: 8px;
    background: rgba(148, 163, 184, 0.07);
    font-size: 0.72rem;
  }

  .note-box,
  .accum-box {
    padding: 0.52rem 0.65rem;
    border-radius: 9px;
    font-size: 0.70rem;
    line-height: 1.42;
  }

  .note-box {
    background: rgba(6, 182, 212, 0.1);
    border: 1px solid rgba(6, 182, 212, 0.3);
  }

  .accum-box {
    background: rgba(245, 158, 11, 0.11);
    border: 1px solid rgba(245, 158, 11, 0.36);
  }

  .pro-override {
    margin-top: 0.4rem;
    padding: 0.45rem 0.6rem;
    border-radius: 9px;
    border: 1px dashed rgba(6, 182, 212, 0.45);
    background: rgba(6, 182, 212, 0.07);
    font-size: 0.70rem;
  }
</style>
