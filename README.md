# RHEUMA-SPECTRA (v31.0.0-polyglot)

**Acoustic Joint Vibroarthrography (VAG & KL Grade 0–IV) Stethoscope, 21-Joint Hand Goniometer & DAS28-ESR/CRP Synovitis Mapper, WebGL2 Raynaud's Triphasic Digital Vasospasm Scanner, Gout Monosodium Urate (MSU) Crystallization Thermodynamics & Biologic Infusion (J-Code) Quote Auditor**

## Dual-Target Clinical Architecture
- **Web Workstation (Vercel)**: Full-screen multi-panel clinical rheumatology laboratory with live `[Desktop Workstation | Mobile APK Frame]` viewport switching, 4 Liquid & Frosted Glassmorphism optical themes, and a Python 3.12 serverless physics mirror (`/api/rheuma_physics`).
- **Offline Native Android `.APK` (Capacitor 6)**: Custom Kotlin hardware plugins (`RheumaVagImuPlugin.kt` for 48 kHz `AudioSource.UNPROCESSED` VAG + 200 Hz gyroscope gating, and `RheumaRaynaudsCameraPlugin.kt` for Camera2 D65 white-balance lock & 4-zone phalangeal CIELAB perfusion), 5-store offline-first IndexedDB persistence (`rheuma_spectra_vault_v1`), and One-Tap `.APK` binary streamer.

## Champion Stack A — Strict 0.0% TypeScript Polyglot Breakdown
- **Svelte 4 (`~46%`)**: Pure ES2024 `<script>` blocks + `svelte/motion` spring physics (`0` `lang="ts"` occurrences).
- **ES2024 JavaScript (`~28%`)**: Deterministic tribology DSP, 21-keypoint vector hand goniometry, CIELAB/Poiseuille hemodynamics, Van 't Hoff MSU thermodynamics, and IndexedDB sync queue.
- **Python 3.12 (`~13%`)**: `api/rheuma_physics.py` + `python_rheuma/` computational physics modules.
- **Native Android Kotlin (`~7%`)**: `android/app/src/main/java/com/rheumaspectra/plugins/*.kt`.
- **WebGL2 GLSL ES 3.00 (`~3%`)**: `src/shaders/synovial_crystal_underlay.glsl` & `src/shaders/raynauds_goniometer_chroma_lens.glsl`.
- **CSS3 (`~3%`)**: `src/app.css` 4-theme glassmorphism + Eco-Glass battery saver.

## Development & Build
```bash
npm install
npm run check:zero-ts
npm run dev
npm run build
```
