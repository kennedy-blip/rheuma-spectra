<script>
  import '../app.css';
  import { onDestroy, onMount } from 'svelte';
  import synovialUnderlayFragSrc from '../shaders/synovial_crystal_underlay.glsl?raw';

  import HeaderWorkstation from '$lib/components/HeaderWorkstation.svelte';
  import MobileApkFrame from '$lib/components/MobileApkFrame.svelte';
  import GooeyNavDock from '$lib/components/GooeyNavDock.svelte';
  import HardwareGatekeeperModal from '$lib/components/HardwareGatekeeperModal.svelte';
  import PolyglotAdminModal from '$lib/components/PolyglotAdminModal.svelte';
  import ApkDownloadModal from '$lib/components/ApkDownloadModal.svelte';

  import VibroArthrographyLab from '$lib/components/modules/VibroArthrographyLab.svelte';
  import HandGoniometerDas28Lab from '$lib/components/modules/HandGoniometerDas28Lab.svelte';
  import RaynaudsLupusScannerLab from '$lib/components/modules/RaynaudsLupusScannerLab.svelte';
  import GoutUrateThermodynamicsLab from '$lib/components/modules/GoutUrateThermodynamicsLab.svelte';
  import SpineSerologyBiologicAuditor from '$lib/components/modules/SpineSerologyBiologicAuditor.svelte';

  import {
    loadUiPreferences,
    saveUiPreferences,
    seedInitialClinicalVaultIfEmpty,
    getVaultSummaryCounts,
    flushSyncOutbox,
    exportFullClinicalBundle
  } from '$lib/db/indexedDbRheumaVault.js';

  let activeModule = 'vag';
  let theme = 'obsidian';
  let rbacRole = 'patient';
  let layoutMode = 'desktop';

  // Modals (trigger Layer 3 Z-Axis Depth Push on workstation-shell)
  let showHardwareModal = false;
  let showPolyglotModal = false;
  let showApkModal = false;

  // Live biophysical telemetry feeding Layer 0 WebGL2 Underlay Shader
  let liveDas28Score = 4.38;
  let liveUrateBeta = 1.43;
  let liveJointFrictionVag = 0.24;
  let pointerNorm = { x: 0.5, y: 0.5 };
  let gyroTilt = { pitch: 12, roll: -4 };

  let sensorState = {
    micUnprocessed: 'SIMULATOR ACTIVE',
    imuGyro: 'SIMULATOR ACTIVE',
    cameraTorch: 'SIMULATOR ACTIVE',
    haptics: 'ACTIVE',
    persistentVault: 'ACTIVE'
  };

  let vaultSummary = {
    vagCount: 0,
    handDas28Count: 0,
    raynaudsCount: 0,
    goutCount: 0,
    pendingSyncCount: 0,
    syncedCount: 0,
    outboxItems: []
  };

  // WebGL2 Background Underlay Canvas state
  let underlayCanvas;
  let gl = null;
  let glProgram = null;
  let uLocs = {};
  let rafId = null;
  let tStart = 0;
  let lastEcoFrameMs = 0;

  $: anyModalOpen = showHardwareModal || showPolyglotModal || showApkModal;

  const moduleLabels = {
    vag: 'Acoustic Joint VAG Lab',
    hand: '21-Joint Goniometer & DAS28',
    raynauds: "Raynaud's & EULAR SLE",
    gout: 'Gout MSU Thermodynamics',
    spine: 'Schober Spine & J-Code Auditor'
  };

  function applyThemeAttribute(nextTheme) {
    theme = nextTheme;
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', nextTheme);
    }
    saveUiPreferences({ theme: nextTheme, rbacRole, layoutMode });
  }

  function handleRoleChange(e) {
    rbacRole = e.detail;
    saveUiPreferences({ theme, rbacRole, layoutMode });
  }

  function handleLayoutChange(e) {
    layoutMode = e.detail;
    saveUiPreferences({ theme, rbacRole, layoutMode });
  }

  function handleWindowPointerMove(e) {
    if (typeof window === 'undefined') return;
    const nx = e.clientX / Math.max(1, window.innerWidth);
    const ny = 1.0 - e.clientY / Math.max(1, window.innerHeight);
    pointerNorm = { x: nx, y: ny };
    const angleDeg = Math.round((Math.atan2(ny - 0.5, nx - 0.5) * 180) / Math.PI + 180);
    document.documentElement.style.setProperty('--cursor-angle', `${angleDeg}deg`);
  }

  function handleDeviceOrientation(e) {
    if (e.beta !== null && e.gamma !== null) {
      gyroTilt = {
        pitch: Math.max(-45, Math.min(45, e.beta)),
        roll: Math.max(-45, Math.min(45, e.gamma))
      };
    }
  }

  async function refreshVaultCounts() {
    vaultSummary = await getVaultSummaryCounts();
  }

  async function handleExportClinicalReport() {
    const bundle = await exportFullClinicalBundle({
      activeModule,
      liveDas28Score,
      liveUrateBeta,
      liveJointFrictionVag,
      rbacRole
    });
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rheuma-spectra-clinical-prior-auth-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }

  function initSynovialWebGl2Underlay() {
    if (!underlayCanvas) return;
    gl = underlayCanvas.getContext('webgl2', { antialias: false, depth: false });
    if (!gl) return;

    const vertSrc = `#version 300 es
      in vec2 a_position;
      void main() {
        gl_Position = vec4(a_position, 0.0, 1.0);
      }
    `;

    const compileShader = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compileShader(gl.VERTEX_SHADER, vertSrc);
    const fs = compileShader(gl.FRAGMENT_SHADER, synovialUnderlayFragSrc);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

    glProgram = prog;
    gl.useProgram(glProgram);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const loc = gl.getAttribLocation(glProgram, 'a_position');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    uLocs = {
      u_resolution: gl.getUniformLocation(glProgram, 'u_resolution'),
      u_time: gl.getUniformLocation(glProgram, 'u_time'),
      u_das28Score: gl.getUniformLocation(glProgram, 'u_das28Score'),
      u_urateSupersaturation: gl.getUniformLocation(glProgram, 'u_urateSupersaturation'),
      u_jointFrictionVag: gl.getUniformLocation(glProgram, 'u_jointFrictionVag'),
      u_pointer: gl.getUniformLocation(glProgram, 'u_pointer'),
      u_gyroTilt: gl.getUniformLocation(glProgram, 'u_gyroTilt'),
      u_themeMode: gl.getUniformLocation(glProgram, 'u_themeMode')
    };

    resizeUnderlayCanvas();
    tStart = performance.now();
    renderUnderlayLoop(tStart);
  }

  function resizeUnderlayCanvas() {
    if (!underlayCanvas || typeof window === 'undefined') return;
    const scale = theme === 'ecoglass' ? 0.5 : Math.min(window.devicePixelRatio || 1, 1.5);
    underlayCanvas.width = Math.max(320, Math.floor(window.innerWidth * scale));
    underlayCanvas.height = Math.max(240, Math.floor(window.innerHeight * scale));
  }

  function themeToInt(t) {
    if (t === 'daylight') return 1;
    if (t === 'polarized') return 2;
    if (t === 'ecoglass') return 3;
    return 0;
  }

  function renderUnderlayLoop(nowMs) {
    // Throttle Eco-Glass mode to ~15 FPS for budget Android battery saver
    if (theme === 'ecoglass' && nowMs - lastEcoFrameMs < 66) {
      rafId = requestAnimationFrame(renderUnderlayLoop);
      return;
    }
    lastEcoFrameMs = nowMs;

    if (gl && glProgram && underlayCanvas) {
      gl.viewport(0, 0, underlayCanvas.width, underlayCanvas.height);
      gl.useProgram(glProgram);
      const elapsedSec = (nowMs - tStart) * 0.001;

      gl.uniform2f(uLocs.u_resolution, underlayCanvas.width, underlayCanvas.height);
      gl.uniform1f(uLocs.u_time, elapsedSec);
      gl.uniform1f(uLocs.u_das28Score, liveDas28Score);
      gl.uniform1f(uLocs.u_urateSupersaturation, liveUrateBeta);
      gl.uniform1f(uLocs.u_jointFrictionVag, liveJointFrictionVag);
      gl.uniform2f(uLocs.u_pointer, pointerNorm.x, pointerNorm.y);
      gl.uniform2f(uLocs.u_gyroTilt, gyroTilt.roll / 45.0, gyroTilt.pitch / 45.0);
      gl.uniform1i(uLocs.u_themeMode, themeToInt(theme));

      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    rafId = requestAnimationFrame(renderUnderlayLoop);
  }

  onMount(async () => {
    const prefs = loadUiPreferences();
    rbacRole = prefs.rbacRole;
    layoutMode = prefs.layoutMode;
    applyThemeAttribute(prefs.theme);

    initSynovialWebGl2Underlay();
    vaultSummary = await seedInitialClinicalVaultIfEmpty();

    const onlineHandler = async () => {
      await flushSyncOutbox();
      await refreshVaultCounts();
    };
    window.addEventListener('online', onlineHandler);
    window.addEventListener('resize', resizeUnderlayCanvas);
    window.addEventListener('deviceorientation', handleDeviceOrientation);

    return () => {
      window.removeEventListener('online', onlineHandler);
      window.removeEventListener('resize', resizeUnderlayCanvas);
      window.removeEventListener('deviceorientation', handleDeviceOrientation);
    };
  });

  onDestroy(() => {
    if (rafId) cancelAnimationFrame(rafId);
  });
</script>

<svelte:window on:pointermove={handleWindowPointerMove} />

<!-- Layer 0: Hardware-Accelerated WebGL2 Synovial Fluid & Birefringent MSU Crystal Underlay -->
<canvas bind:this={underlayCanvas} class="webgl-underlay-canvas" aria-hidden="true"></canvas>

<!-- Anodized Medical-Instrument SVG Film-Grain Overlay (3.5% opacity) -->
<svg class="film-grain-overlay" aria-hidden="true">
  <filter id="rheuma-anodized-grain">
    <feTurbulence type="fractalNoise" baseFrequency="0.78" numOctaves="3" stitchTiles="stitch" />
  </filter>
  <rect width="100%" height="100%" filter="url(#rheuma-anodized-grain)" />
</svg>

<!-- Layer 1 & 2: Primary Frosted Glass Workstation Shell (with Layer 3 Depth Push) -->
<div class="workstation-shell {anyModalOpen ? 'depth-pushed' : ''}">
  <HeaderWorkstation
    {theme}
    {rbacRole}
    {layoutMode}
    pendingSyncCount={vaultSummary.pendingSyncCount}
    {liveDas28Score}
    {liveUrateBeta}
    on:themeChange={(e) => applyThemeAttribute(e.detail)}
    on:roleChange={handleRoleChange}
    on:layoutChange={handleLayoutChange}
    on:openHardwareModal={() => (showHardwareModal = true)}
    on:openPolyglotModal={() => (showPolyglotModal = true)}
    on:openApkModal={() => (showApkModal = true)}
    on:exportReport={handleExportClinicalReport}
  />

  {#if layoutMode === 'desktop'}
    <main class="desktop-main">
      {#if activeModule === 'vag'}
        <VibroArthrographyLab
          {rbacRole}
          on:vagTelemetry={(e) => (liveJointFrictionVag = e.detail.frictionNormalized)}
          on:vaultSaved={refreshVaultCounts}
        />
      {:else if activeModule === 'hand'}
        <HandGoniometerDas28Lab
          on:das28Telemetry={(e) => (liveDas28Score = e.detail.das28Esr)}
          on:vaultSaved={refreshVaultCounts}
        />
      {:else if activeModule === 'raynauds'}
        <RaynaudsLupusScannerLab on:vaultSaved={refreshVaultCounts} />
      {:else if activeModule === 'gout'}
        <GoutUrateThermodynamicsLab
          {rbacRole}
          on:urateTelemetry={(e) => (liveUrateBeta = e.detail.betaJoint)}
          on:vaultSaved={refreshVaultCounts}
        />
      {:else if activeModule === 'spine'}
        <SpineSerologyBiologicAuditor {rbacRole} />
      {/if}
    </main>
  {:else}
    <main class="mobile-preview-main">
      <MobileApkFrame {gyroTilt} activeModuleLabel={moduleLabels[activeModule]}>
        {#if activeModule === 'vag'}
          <VibroArthrographyLab
            {rbacRole}
            on:vagTelemetry={(e) => (liveJointFrictionVag = e.detail.frictionNormalized)}
            on:vaultSaved={refreshVaultCounts}
          />
        {:else if activeModule === 'hand'}
          <HandGoniometerDas28Lab
            on:das28Telemetry={(e) => (liveDas28Score = e.detail.das28Esr)}
            on:vaultSaved={refreshVaultCounts}
          />
        {:else if activeModule === 'raynauds'}
          <RaynaudsLupusScannerLab on:vaultSaved={refreshVaultCounts} />
        {:else if activeModule === 'gout'}
          <GoutUrateThermodynamicsLab
            {rbacRole}
            on:urateTelemetry={(e) => (liveUrateBeta = e.detail.betaJoint)}
            on:vaultSaved={refreshVaultCounts}
          />
        {:else if activeModule === 'spine'}
          <SpineSerologyBiologicAuditor {rbacRole} />
        {/if}
      </MobileApkFrame>
    </main>
  {/if}

  <GooeyNavDock {activeModule} on:select={(e) => (activeModule = e.detail)} />
</div>

<!-- Layer 3 Floating Modals -->
{#if showHardwareModal}
  <HardwareGatekeeperModal
    {sensorState}
    on:updateSensors={(e) => (sensorState = e.detail)}
    on:close={() => (showHardwareModal = false)}
  />
{/if}

{#if showPolyglotModal}
  <PolyglotAdminModal
    {vaultSummary}
    on:vaultUpdated={(e) => (vaultSummary = e.detail)}
    on:close={() => (showPolyglotModal = false)}
  />
{/if}

{#if showApkModal}
  <ApkDownloadModal on:close={() => (showApkModal = false)} />
{/if}

<style>
  .desktop-main {
    flex: 1;
    width: min(1440px, 97vw);
    margin: 0.35rem auto 0.75rem;
  }

  .mobile-preview-main {
    flex: 1;
    width: 100%;
  }
</style>
