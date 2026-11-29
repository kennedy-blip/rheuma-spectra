<script>
  import { createEventDispatcher } from 'svelte';

  export let theme = 'obsidian';
  export let rbacRole = 'patient';
  export let layoutMode = 'desktop';
  export let pendingSyncCount = 0;
  export let liveDas28Score = 2.4;
  export let liveUrateBeta = 1.02;

  const dispatch = createEventDispatcher();

  const themes = [
    { id: 'obsidian', label: 'Obsidian Rheumatology (Dark Glass)' },
    { id: 'daylight', label: 'Daylight Orthopedic Clinic' },
    { id: 'polarized', label: 'Polarized λ-Red Crystal Darkroom' },
    { id: 'ecoglass', label: 'Eco-Glass (Android Battery Saver)' }
  ];

  const roles = [
    { id: 'patient', label: 'Patient & Flare Tracker' },
    { id: 'pro_md', label: 'Rheumatologist / Ortho (Pro MD)' },
    { id: 'architect', label: 'Systems Architect (Admin)' }
  ];

  function handleThemeChange(e) {
    dispatch('themeChange', e.target.value);
  }

  function handleRoleChange(e) {
    dispatch('roleChange', e.target.value);
  }
</script>

<header class="header-bar glass-deck no-print">
  <div class="brand-cluster">
    <div class="logo-orb" aria-hidden="true">
      <svg viewBox="0 0 40 40" width="34" height="34">
        <defs>
          <linearGradient id="rheumaOrbGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#06b6d4" />
            <stop offset="55%" stop-color="#10b981" />
            <stop offset="100%" stop-color="#f43f5e" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="36" height="36" rx="11" fill="rgba(6,182,212,0.12)" stroke="url(#rheumaOrbGrad)" stroke-width="1.8" />
        <path d="M11 27 L20 9 L29 27 L20 32 Z" fill="none" stroke="url(#rheumaOrbGrad)" stroke-width="2.2" />
        <circle cx="20" cy="21" r="3.6" fill="#10b981" />
      </svg>
    </div>
    <div>
      <div class="brand-row">
        <span class="brand-name">RHEUMA-SPECTRA</span>
        <span class="badge cyan mono">v31.0 · 0.0% TS</span>
      </div>
      <div class="brand-sub">
        Acoustic Joint VAG · 21-Joint Goniometer &amp; DAS28 · WebGL2 Raynaud's · MSU Gout · J-Code Auditor
      </div>
    </div>
  </div>

  <div class="telemetry-pills">
    <span class="badge {liveDas28Score > 5.1 ? 'coral' : liveDas28Score >= 3.2 ? 'amber' : 'emerald'} mono">
      DAS28 {liveDas28Score.toFixed(2)}
    </span>
    <span class="badge {liveUrateBeta > 1.0 ? 'coral' : liveUrateBeta < 0.85 ? 'emerald' : 'amber'} mono">
      β_MSU {liveUrateBeta.toFixed(2)}x
    </span>
    <button
      type="button"
      class="pill-trigger"
      title="Open Hardware Sensor Gatekeeper"
      on:click={() => dispatch('openHardwareModal')}
    >
      <span class="dot-online"></span>
      Sensors &amp; Vault ({pendingSyncCount} Q)
    </button>
  </div>

  <div class="controls-cluster">
    <!-- Layout Switcher: Desktop Workstation vs Mobile APK Frame Preview -->
    <div class="segmented-switch" role="group" aria-label="Viewport Target Mode">
      <button
        type="button"
        class:selected={layoutMode === 'desktop'}
        on:click={() => dispatch('layoutChange', 'desktop')}
      >
        Desktop Workstation
      </button>
      <button
        type="button"
        class:selected={layoutMode === 'mobile'}
        on:click={() => dispatch('layoutChange', 'mobile')}
      >
        Mobile APK Frame
      </button>
    </div>

    <label class="compact-select" title="Optical Glassmorphism Theme">
      <span class="sr-only">Theme</span>
      <select value={theme} on:change={handleThemeChange}>
        {#each themes as t}
          <option value={t.id}>{t.label}</option>
        {/each}
      </select>
    </label>

    <label class="compact-select" title="Role-Based Access Control Tier">
      <span class="sr-only">RBAC Role</span>
      <select value={rbacRole} on:change={handleRoleChange}>
        {#each roles as r}
          <option value={r.id}>{r.label}</option>
        {/each}
      </select>
    </label>

    {#if rbacRole === 'architect'}
      <button
        type="button"
        class="action-btn"
        on:click={() => dispatch('openPolyglotModal')}
      >
        Polyglot Inspector
      </button>
    {/if}

    <button
      type="button"
      class="action-btn"
      on:click={() => dispatch('exportReport')}
      title="Export Clinical Rheumatology & Prior-Authorization Bundle"
    >
      Export Rx Report
    </button>

    <button
      type="button"
      class="action-btn apk-cta"
      on:click={() => dispatch('openApkModal')}
    >
      ⬇ Native .APK · v31.0.0
    </button>
  </div>
</header>

<style>
  .header-bar {
    margin: 0.75rem 1rem 0.45rem;
    padding: 0.72rem 1.05rem;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
  }

  .brand-cluster {
    display: flex;
    align-items: center;
    gap: 0.72rem;
  }

  .brand-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .brand-name {
    font-weight: 800;
    font-size: 1.02rem;
    letter-spacing: 0.04em;
  }

  .brand-sub {
    font-size: 0.71rem;
    color: var(--text-secondary);
    margin-top: 0.1rem;
  }

  .telemetry-pills {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.45rem;
  }

  .pill-trigger {
    appearance: none;
    background: var(--surface-input);
    color: var(--text-primary);
    border: 1px solid var(--border-glass);
    border-radius: 999px;
    padding: 0.28rem 0.68rem;
    font-size: 0.72rem;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.38rem;
  }

  .pill-trigger:hover {
    border-color: var(--accent-cyan);
  }

  .dot-online {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--accent-emerald);
    box-shadow: 0 0 8px var(--accent-emerald);
  }

  .controls-cluster {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.48rem;
  }

  .segmented-switch {
    display: inline-flex;
    background: var(--surface-input);
    border: 1px solid var(--border-glass);
    border-radius: 10px;
    padding: 2px;
  }

  .segmented-switch button {
    appearance: none;
    background: transparent;
    border: none;
    color: var(--text-secondary);
    font-size: 0.73rem;
    font-weight: 650;
    padding: 0.34rem 0.65rem;
    border-radius: 8px;
    cursor: pointer;
    transition: all 0.18s ease;
  }

  .segmented-switch button.selected {
    background: linear-gradient(135deg, rgba(6, 182, 212, 0.28), rgba(16, 185, 129, 0.25));
    color: var(--text-primary);
  }

  .compact-select select {
    max-width: 195px;
    font-size: 0.74rem;
    padding: 0.36rem 0.52rem;
  }

  .apk-cta {
    border-color: rgba(16, 185, 129, 0.65);
    background: linear-gradient(135deg, rgba(16, 185, 129, 0.30), rgba(6, 182, 212, 0.28));
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
  }
</style>
