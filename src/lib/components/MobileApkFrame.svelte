<script>
  export let gyroTilt = { pitch: 0, roll: 0 };
  export let activeModuleLabel = 'VAG Stethoscope';
</script>

<div class="mobile-frame-stage">
  <div class="phone-bezel">
    <!-- Android Hardware Speaker & Front Camera Punch-Hole -->
    <div class="android-status-bar mono">
      <span>09:41 · RHEUMA-APK</span>
      <div class="punch-hole" aria-hidden="true"></div>
      <span>48kHz · IMU {gyroTilt.pitch.toFixed(0)}°</span>
    </div>

    <div class="apk-bridge-banner mono">
      <span>CAPACITOR 6 NATIVE BRIDGE</span>
      <span class="badge emerald">OFFLINE READY · {activeModuleLabel}</span>
    </div>

    <div class="phone-viewport-scroll">
      <slot />
    </div>

    <div class="android-gesture-pill-row">
      <div class="gesture-pill"></div>
    </div>
  </div>
</div>

<style>
  .mobile-frame-stage {
    display: flex;
    justify-content: center;
    padding: 0.6rem 0.5rem 1.2rem;
  }

  .phone-bezel {
    width: min(430px, 96vw);
    height: min(820px, 84vh);
    background: var(--bg-canvas);
    border-radius: 42px;
    border: 8px solid #1e293b;
    box-shadow:
      0 0 0 2px rgba(6, 182, 212, 0.38),
      0 30px 80px rgba(0, 0, 0, 0.78);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    position: relative;
  }

  .android-status-bar {
    padding: 0.55rem 1.15rem 0.4rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.68rem;
    color: var(--text-secondary);
    background: rgba(7, 13, 24, 0.85);
    border-bottom: 1px solid var(--border-glass);
  }

  .punch-hole {
    width: 13px;
    height: 13px;
    border-radius: 50%;
    background: #020617;
    border: 1px solid rgba(148, 163, 184, 0.3);
  }

  .apk-bridge-banner {
    padding: 0.32rem 0.9rem;
    font-size: 0.64rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: rgba(6, 182, 212, 0.1);
    border-bottom: 1px solid var(--border-glass);
  }

  .phone-viewport-scroll {
    flex: 1;
    overflow-y: auto;
    padding: 0.55rem;
  }

  /* Force single-column layout inside 430px mobile frame */
  .phone-viewport-scroll :global(.grid-2),
  .phone-viewport-scroll :global(.grid-3),
  .phone-viewport-scroll :global(.grid-4) {
    grid-template-columns: 1fr !important;
  }

  .android-gesture-pill-row {
    padding: 0.42rem 0;
    display: flex;
    justify-content: center;
    background: rgba(7, 13, 24, 0.9);
  }

  .gesture-pill {
    width: 118px;
    height: 4px;
    border-radius: 999px;
    background: rgba(148, 163, 184, 0.55);
  }
</style>
