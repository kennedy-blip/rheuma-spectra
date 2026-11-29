<script>
  import { createEventDispatcher } from 'svelte';
  import { spring } from 'svelte/motion';

  export let activeModule = 'vag';

  const dispatch = createEventDispatcher();

  const modules = [
    { id: 'vag', index: 0, short: 'VAG Stethoscope', sub: 'KL Grade 0–IV', icon: '🎙️' },
    { id: 'hand', index: 1, short: 'Hand & DAS28', sub: '21-Joint + CDAI', icon: '🖐️' },
    { id: 'raynauds', index: 2, short: "Raynaud's & SLE", sub: 'WebGL2 r⁴ + Lupus', icon: '🔬' },
    { id: 'gout', index: 3, short: 'Gout MSU Lab', sub: "Van 't Hoff + XO", icon: '💎' },
    { id: 'spine', index: 4, short: 'Spine & J-Code', sub: 'ASDAS + Biologics', icon: '🏥' }
  ];

  const blobPos = spring(0, { stiffness: 0.16, damping: 0.66 });

  $: {
    const found = modules.find((m) => m.id === activeModule);
    blobPos.set(found ? found.index : 0);
  }

  function selectModule(modId) {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(10);
    }
    dispatch('select', modId);
  }
</script>

<!-- Inline SVG Metaball Liquid-Mercury Filter -->
<svg width="0" height="0" style="position:absolute; pointer-events:none;" aria-hidden="true">
  <defs>
    <filter id="rheuma-gooey-dock">
      <feGaussianBlur in="SourceGraphic" stdDeviation="9" result="blur" />
      <feColorMatrix
        in="blur"
        mode="matrix"
        values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 21 -9"
        result="goo"
      />
      <feComposite in="SourceGraphic" in2="goo" operator="atop" />
    </filter>
  </defs>
</svg>

<nav class="gooey-dock-wrapper no-print" aria-label="Rheumatology Diagnostic Modules">
  <div class="gooey-dock glass-deck">
    <div class="gooey-liquid-layer" style="filter: url(#rheuma-gooey-dock);">
      <div
        class="mercury-pill"
        style="transform: translateX(calc({$blobPos} * 100%)); width: calc(100% / {modules.length});"
      ></div>
    </div>

    <div class="dock-buttons" style="grid-template-columns: repeat({modules.length}, minmax(0, 1fr));">
      {#each modules as mod}
        <button
          type="button"
          class="dock-btn"
          class:active={activeModule === mod.id}
          on:click={() => selectModule(mod.id)}
        >
          <span class="dock-icon" aria-hidden="true">{mod.icon}</span>
          <span class="dock-text">
            <span class="dock-title">{mod.short}</span>
            <span class="dock-sub">{mod.sub}</span>
          </span>
        </button>
      {/each}
    </div>
  </div>
</nav>

<style>
  .gooey-dock-wrapper {
    position: sticky;
    bottom: 0.75rem;
    z-index: 25;
    display: flex;
    justify-content: center;
    padding: 0.25rem 1rem 0.5rem;
    pointer-events: none;
  }

  .gooey-dock {
    pointer-events: auto;
    position: relative;
    width: min(920px, 96vw);
    padding: 0.36rem;
    border-radius: 20px;
    overflow: hidden;
  }

  .gooey-liquid-layer {
    position: absolute;
    inset: 0.36rem;
    pointer-events: none;
  }

  .mercury-pill {
    height: 100%;
    border-radius: 14px;
    background: linear-gradient(135deg, rgba(6, 182, 212, 0.38), rgba(16, 185, 129, 0.36));
    box-shadow: 0 0 22px rgba(6, 182, 212, 0.45);
  }

  .dock-buttons {
    position: relative;
    z-index: 2;
    display: grid;
    gap: 0.2rem;
  }

  .dock-btn {
    appearance: none;
    background: transparent;
    border: none;
    color: var(--text-secondary);
    padding: 0.48rem 0.45rem;
    border-radius: 14px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.48rem;
    text-align: left;
    transition: color 0.18s ease, transform 0.16s ease;
  }

  .dock-btn:hover {
    color: var(--text-primary);
  }

  .dock-btn:active {
    transform: scale(0.95);
  }

  .dock-btn.active {
    color: var(--text-primary);
    font-weight: 700;
  }

  .dock-icon {
    font-size: 1.12rem;
  }

  .dock-text {
    display: flex;
    flex-direction: column;
    line-height: 1.15;
  }

  .dock-title {
    font-size: 0.77rem;
    font-weight: 700;
  }

  .dock-sub {
    font-size: 0.64rem;
    opacity: 0.78;
  }

  @media (max-width: 720px) {
    .dock-sub {
      display: none;
    }
    .dock-btn {
      flex-direction: column;
      gap: 0.18rem;
      text-align: center;
      padding: 0.4rem 0.2rem;
    }
    .dock-title {
      font-size: 0.66rem;
    }
  }
</style>
