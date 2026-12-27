/**
 * Silent Director v1.3.2 — Lumiverse Spindle Frontend (dist/frontend.js)
 *
 * Hotfix v1.3.2:
 * - Fixes unpressable controls inside scrollable Liquid Glass dropdown on mobile WebView:
 *   - Flattens `.sd-dropdown` (removes `transform`/`brightness()`/heavy stacked inset shadows)
 *     and lifts it to `z-index: 41051` so compositor hit-testing stays aligned with visible buttons.
 *   - Keeps Liquid Glass translucent & crisp with lighter GPU blur (`12px` frosted / `8px` clear).
 *   - Adds drag-safe `touchend` tap fallback (ignores drags >10px & native inputs, dedupes late clicks)
 *     so buttons work even if WebView drops synthetic `click` events inside scrollable overlays.
 *   - Guards `handleOverlayTap` with `try/catch` displaying any error in `#sd_warn`.
 *   - Skips background `mountIntoTopBar()` & `onAnyTap` DOM churn while dropdown is open.
 *   - Cleans up ALL stale `#sd_overlay`/`#sd_styles` nodes via `querySelectorAll`.
 *
 * Hotfix v1.3.1:
 * - Pairs with backend v1.3.1 (fixes `st.themePrefs` crash in `getStateSync()`).
 * - Adds explicit `pointer-events: auto` + `touch-action: manipulation` on dropdown & buttons for reliable mobile taps.
 *
 * Updates in v1.3.0:
 * - Full Theme Engine (pure CSS variables, instant zero-flash load via `localStorage`, synced to `director_prefs.json`):
 *   - `Liquid Glass` (`glass`, default): true transparent crystal frosted glass over chat wallpaper.
 *   - `Velvet Plum` (`plum`): original signature dark plum + pastel pink.
 *   - `Dark` (`dark`): clean neutral obsidian charcoal.
 *   - `AMOLED` (`amoled`): pure `#000000` black + crisp white accent.
 *   - `Rose` (`rose`): smoky berry-rose glass + warm blush.
 *   - `Ice` (`ice`): deep slate-navy glass + icy cyan.
 *   - Plus 3 Clarity pills (`Clear` / `Frosted` / `Solid`), 6 Accent dots, and custom color picker
 *     with automatic light/dark contrast ink calculation.
 * - Sleek Palette toggle button right inside the dropdown header beside `×` (zero clutter in sections 01–03).
 * - Displays both skipped `{{char}}` AND `{{user}}` in NPC List diagnostics (pairs with backend v1.3.0).
 * - Keeps 100% of v1.2.8's flicker-free regen top-bar mounting & full persistence.
 */

const EXPECTED_BACKEND = '1.3.2';

const TOPBAR_ICON_SVG =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="display:block;pointer-events:none;">' +
  '<line x1="4" y1="7" x2="20" y2="7"/><circle cx="9" cy="7" r="2.1" fill="currentColor" stroke="none"/>' +
  '<line x1="4" y1="12.5" x2="20" y2="12.5"/><circle cx="15" cy="12.5" r="2.1" fill="currentColor" stroke="none"/>' +
  '<line x1="4" y1="18" x2="20" y2="18"/><circle cx="11" cy="18" r="2.1" fill="currentColor" stroke="none"/>' +
  '</svg>';

const CLOSE_SVG =
  '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" style="display:block;pointer-events:none;">' +
  '<path d="M18 6 6 18M6 6l12 12"/>' +
  '</svg>';


const PALETTE_SVG =
  '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block;pointer-events:none;">' +
  '<path d="M12 22a10 10 0 1 1 10-10c0 2.5-2 4-4 4h-1.8a1.8 1.8 0 0 0-1.3 3c.6.6.6 1.6-.1 2.2-.8.6-1.8.8-2.8.8z"/>' +
  '<circle cx="7.5" cy="10.5" r="1.1" fill="currentColor" stroke="none"/>' +
  '<circle cx="11.5" cy="7.5" r="1.1" fill="currentColor" stroke="none"/>' +
  '<circle cx="16" cy="9.5" r="1.1" fill="currentColor" stroke="none"/>' +
  '</svg>';

const THEME_PRESETS = [
  { id: 'glass', label: 'Glass', swatch: 'linear-gradient(135deg, rgba(255,255,255,0.72), rgba(246,212,228,0.45))', accent: '#f6d4e4', ink: '#18121d' },
  { id: 'plum', label: 'Plum', swatch: 'linear-gradient(135deg, #2b1d3b, #efb7ca)', accent: '#efb7ca', ink: '#19121e' },
  { id: 'dark', label: 'Dark', swatch: 'linear-gradient(135deg, #1b1b22, #c7d2fe)', accent: '#c7d2fe', ink: '#131522' },
  { id: 'amoled', label: 'AMOLED', swatch: 'linear-gradient(135deg, #000000 55%, #f4f4f5)', accent: '#f4f4f5', ink: '#000000' },
  { id: 'rose', label: 'Rose', swatch: 'linear-gradient(135deg, #331927, #f9a8d4)', accent: '#f9a8d4', ink: '#22101a' },
  { id: 'ice', label: 'Ice', swatch: 'linear-gradient(135deg, #0e1e2b, #7dd3fc)', accent: '#7dd3fc', ink: '#081822' },
];

const ACCENT_DOTS = [
  { hex: '', label: 'Auto', bg: 'conic-gradient(#f6d4e4, #7dd3fc, #c4b5fd, #6ee7b7, #f6d4e4)' },
  { hex: '#f6d4e4', label: 'Pearl', bg: '#f6d4e4' },
  { hex: '#efb7ca', label: 'Pink', bg: '#efb7ca' },
  { hex: '#7dd3fc', label: 'Ice', bg: '#7dd3fc' },
  { hex: '#c4b5fd', label: 'Lilac', bg: '#c4b5fd' },
  { hex: '#6ee7b7', label: 'Mint', bg: '#6ee7b7' },
  { hex: '#fcd34d', label: 'Gold', bg: '#fcd34d' },
];

const PLUS_SVG =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" style="display:block;pointer-events:none;">' +
  '<path d="M12 5v14M5 12h14"/>' +
  '</svg>';

const PULSE_META = [
  { id: 'voices', label: 'Voices', short: 'Voices', hint: 'overheard line' },
  { id: 'contact', label: 'Text/Call', short: 'Text/Call', hint: 'phone or errand' },
  { id: 'pivot', label: "Let's Go", short: "Let's Go", hint: 'pitch a plan' },
  { id: 'npc_char', label: 'NPC Talk', short: 'NPC Talk', hint: 'talks to {{char}}' },
];

const PULSE_NAME = {
  voices: 'Voices',
  contact: 'Text/Call',
  pivot: "Let's Go",
  npc_char: 'NPC Talk',
};

const SCENE_LABELS = {
  quiet: 'Bedroom · Hold',
  public: 'Public',
  transit: 'Transit',
  idle: 'Hangout',
  neutral: 'Neutral',
};

const WORLD_DIALS = [
  { id: 'npc_to_char', icon: '👥', label: 'NPC -> Char', desc: 'Speaks right to {{char}}' },
  { id: 'overheard_crowd', icon: '🗣️', label: 'Overheard Crowd', desc: 'Real snippets & tags' },
  { id: 'push_outside', icon: '🚪', label: 'Push Outside', desc: 'Pitches a move or spot' },
  { id: 'offscreen_ping', icon: '📱', label: 'Off-Screen Ping', desc: 'Text, call, or knock' },
];

const PACING_DIALS = [
  { id: 'slow_down', icon: '⏳', label: 'Slow Down', desc: 'Sensory & subtext' },
  { id: 'raise_tension', icon: '⚡', label: 'Raise Tension', desc: 'Sharper stakes' },
  { id: 'more_dialogue', icon: '💬', label: 'More Dialogue', desc: 'Spoken banter' },
  { id: 'obstacle', icon: '🚧', label: 'Obstacle', desc: 'Organic interruption' },
  { id: 'holds_back', icon: '🕯️', label: 'Holds Back', desc: 'Guarded & restrained' },
  { id: 'soften_tone', icon: '🌙', label: 'Soften Tone', desc: 'Quiet warmth' },
];

const QUICK_BAN_SUGGESTIONS = [
  'smell of ozone',
  'ministrations',
  'claimed her lips',
  'predatory',
  'breath hitched',
  'chuckles darkly',
];

const DEFAULT_LIVING_WORLD = {
  worldEnabled: true,
  autoPulse: true,
  intervalMode: 'auto',
  interval: 4,
  quietGuard: true,
  includeCast: true,
  autoDetectNpcs: true,
  cast: [],
  dismissedCount: 0,
  dismissedNames: [],
};

const DEFAULT_SCAN_STATUS = {
  lastScanAt: 0,
  msgCount: 0,
  foundCount: 0,
  charsCount: 0,
  mainChar: '',
  mainUser: '',
  excludedCount: 0,
  canRescan: false,
};

const DEFAULT_PULSE_STATUS = {
  turnCount: 0,
  intervalMode: 'auto',
  interval: 4,
  turnsLeft: 4,
  nextChancePct: 0,
  forcePulse: false,
  forcedKind: null,
  lastPulseKind: null,
  lastRollReason: '',
  lastSceneMode: 'neutral',
  heldByQuiet: false,
  dicePct: { voices: 25, contact: 25, pivot: 25, npc_char: 25 },
  diceHeld: false,
};

const STYLE_CSS = `
/* ---------- Theme Variables (Default: Liquid Glass) ---------- */
#sd_topbar_btn {
  --sd-accent: #f6d4e4;
  --sd-accent-ink: #18121d;
  --sd-accent-rgb: 246, 212, 228;
}

#sd_overlay {
  --sd-backdrop: rgba(0, 0, 0, 0.08);
  --sd-panel-bg: linear-gradient(155deg, rgba(255, 255, 255, 0.14) 0%, rgba(255, 255, 255, 0.04) 48%, rgba(16, 14, 24, 0.22) 100%);
  --sd-panel-border: rgba(255, 255, 255, 0.30);
  --sd-panel-shadow: 0 18px 44px rgba(0, 0, 0, 0.44), inset 0 1px 0 rgba(255, 255, 255, 0.36);
  --sd-panel-blur: blur(12px) saturate(145%);
  --sd-head-border: rgba(255, 255, 255, 0.18);
  --sd-card-bg: rgba(255, 255, 255, 0.075);
  --sd-card-border: rgba(255, 255, 255, 0.18);
  --sd-subcard-bg: rgba(0, 0, 0, 0.18);
  --sd-input-bg: rgba(0, 0, 0, 0.26);
  --sd-text: #ffffff;
  --sd-text-muted: rgba(255, 255, 255, 0.80);
  --sd-text-dim: rgba(255, 255, 255, 0.68);
  --sd-text-shadow: none;
  --sd-accent: #f6d4e4;
  --sd-accent-ink: #18121d;
  --sd-accent-rgb: 246, 212, 228;
  --sd-rail: rgba(var(--sd-accent-rgb), 0.56);
  --sd-node-bg: rgba(24, 20, 32, 0.42);
  --sd-switch-off: rgba(0, 0, 0, 0.34);
  --sd-switch-knob-off: rgba(255, 255, 255, 0.72);
  --sd-chip-bg: rgba(255, 255, 255, 0.08);
  --sd-chip-border: rgba(255, 255, 255, 0.18);
  --sd-footer-bg: rgba(var(--sd-accent-rgb), 0.88);
  --sd-footer-btn-bg: rgba(18, 15, 24, 0.88);
  --sd-footer-btn-ink: #f8eff3;
  --sd-option-bg: #181422;
}

/* Velvet Plum (Original) */
#sd_overlay[data-theme="plum"] {
  --sd-backdrop: rgba(8, 6, 14, 0.44);
  --sd-panel-bg: linear-gradient(180deg, rgba(30, 22, 42, 0.96) 0%, rgba(18, 15, 26, 0.98) 100%);
  --sd-panel-border: rgba(var(--sd-accent-rgb), 0.24);
  --sd-panel-shadow: 0 20px 56px rgba(0, 0, 0, 0.68), 0 0 0 1px rgba(255, 255, 255, 0.03) inset;
  --sd-panel-blur: blur(12px) saturate(135%);
  --sd-head-border: rgba(var(--sd-accent-rgb), 0.14);
  --sd-card-bg: rgba(28, 25, 36, 0.94);
  --sd-card-border: rgba(255, 255, 255, 0.08);
  --sd-subcard-bg: rgba(0, 0, 0, 0.28);
  --sd-input-bg: rgba(0, 0, 0, 0.36);
  --sd-text: #f8f2f5;
  --sd-text-muted: rgba(244, 239, 243, 0.62);
  --sd-text-dim: rgba(244, 239, 243, 0.56);
  --sd-text-shadow: none;
  --sd-accent: #efb7ca;
  --sd-accent-ink: #19121e;
  --sd-accent-rgb: 239, 183, 202;
  --sd-node-bg: #1c1528;
  --sd-switch-off: rgba(12, 10, 18, 0.72);
  --sd-switch-knob-off: rgba(255, 255, 255, 0.55);
  --sd-chip-bg: rgba(255, 255, 255, 0.04);
  --sd-chip-border: rgba(255, 255, 255, 0.12);
  --sd-footer-bg: var(--sd-accent);
  --sd-footer-btn-bg: #1a1522;
  --sd-option-bg: #1c1726;
}

/* Obsidian Dark (Neutral Charcoal) */
#sd_overlay[data-theme="dark"] {
  --sd-backdrop: rgba(0, 0, 0, 0.50);
  --sd-panel-bg: rgba(20, 20, 24, 0.97);
  --sd-panel-border: rgba(255, 255, 255, 0.11);
  --sd-panel-shadow: 0 22px 60px rgba(0, 0, 0, 0.76);
  --sd-panel-blur: blur(12px);
  --sd-head-border: rgba(255, 255, 255, 0.08);
  --sd-card-bg: rgba(30, 30, 36, 0.96);
  --sd-card-border: rgba(255, 255, 255, 0.08);
  --sd-subcard-bg: rgba(12, 12, 16, 0.72);
  --sd-input-bg: rgba(10, 10, 14, 0.85);
  --sd-text: #f4f4f7;
  --sd-text-muted: rgba(228, 228, 236, 0.66);
  --sd-text-dim: rgba(212, 212, 224, 0.58);
  --sd-text-shadow: none;
  --sd-accent: #c7d2fe;
  --sd-accent-ink: #11131f;
  --sd-accent-rgb: 199, 210, 254;
  --sd-node-bg: #141418;
  --sd-switch-off: rgba(8, 8, 10, 0.82);
  --sd-switch-knob-off: rgba(255, 255, 255, 0.55);
  --sd-chip-bg: rgba(255, 255, 255, 0.05);
  --sd-chip-border: rgba(255, 255, 255, 0.12);
  --sd-footer-bg: var(--sd-accent);
  --sd-footer-btn-bg: #14141a;
  --sd-option-bg: #1a1a21;
}

/* True AMOLED Pitch Black */
#sd_overlay[data-theme="amoled"] {
  --sd-backdrop: rgba(0, 0, 0, 0.66);
  --sd-panel-bg: #000000;
  --sd-panel-border: rgba(255, 255, 255, 0.16);
  --sd-panel-shadow: 0 24px 64px rgba(0, 0, 0, 0.92);
  --sd-panel-blur: none;
  --sd-head-border: rgba(255, 255, 255, 0.12);
  --sd-card-bg: #09090b;
  --sd-card-border: rgba(255, 255, 255, 0.13);
  --sd-subcard-bg: #000000;
  --sd-input-bg: #050507;
  --sd-text: #ffffff;
  --sd-text-muted: rgba(255, 255, 255, 0.66);
  --sd-text-dim: rgba(255, 255, 255, 0.58);
  --sd-text-shadow: none;
  --sd-accent: #f4f4f5;
  --sd-accent-ink: #000000;
  --sd-accent-rgb: 244, 244, 245;
  --sd-node-bg: #000000;
  --sd-switch-off: #121215;
  --sd-switch-knob-off: rgba(255, 255, 255, 0.55);
  --sd-chip-bg: #101014;
  --sd-chip-border: rgba(255, 255, 255, 0.18);
  --sd-footer-bg: var(--sd-accent);
  --sd-footer-btn-bg: #000000;
  --sd-option-bg: #0a0a0c;
}

/* Rose Quartz Glass */
#sd_overlay[data-theme="rose"] {
  --sd-backdrop: rgba(16, 4, 12, 0.28);
  --sd-panel-bg: linear-gradient(165deg, rgba(66, 26, 46, 0.62) 0%, rgba(28, 12, 22, 0.72) 100%);
  --sd-panel-border: rgba(var(--sd-accent-rgb), 0.30);
  --sd-panel-shadow: 0 22px 58px rgba(0, 0, 0, 0.58), inset 0 1px 0 rgba(255, 220, 236, 0.26);
  --sd-panel-blur: blur(12px) saturate(145%);
  --sd-head-border: rgba(var(--sd-accent-rgb), 0.18);
  --sd-card-bg: rgba(255, 190, 220, 0.065);
  --sd-card-border: rgba(var(--sd-accent-rgb), 0.16);
  --sd-subcard-bg: rgba(14, 5, 10, 0.34);
  --sd-input-bg: rgba(12, 4, 9, 0.42);
  --sd-text: #fff3f8;
  --sd-text-muted: rgba(255, 228, 240, 0.74);
  --sd-text-dim: rgba(255, 214, 232, 0.64);
  --sd-text-shadow: none;
  --sd-accent: #f9a8d4;
  --sd-accent-ink: #240d1a;
  --sd-accent-rgb: 249, 168, 212;
  --sd-node-bg: #2a111f;
  --sd-switch-off: rgba(18, 6, 13, 0.62);
  --sd-switch-knob-off: rgba(255, 225, 238, 0.62);
  --sd-chip-bg: rgba(255, 190, 220, 0.08);
  --sd-chip-border: rgba(var(--sd-accent-rgb), 0.20);
  --sd-footer-bg: var(--sd-accent);
  --sd-footer-btn-bg: #250f1b;
  --sd-option-bg: #28111e;
}

/* Frost Ice Cyan Glass */
#sd_overlay[data-theme="ice"] {
  --sd-backdrop: rgba(4, 12, 20, 0.26);
  --sd-panel-bg: linear-gradient(160deg, rgba(16, 40, 62, 0.56) 0%, rgba(7, 16, 26, 0.68) 100%);
  --sd-panel-border: rgba(var(--sd-accent-rgb), 0.32);
  --sd-panel-shadow: 0 22px 58px rgba(0, 0, 0, 0.58), inset 0 1px 0 rgba(190, 240, 255, 0.30);
  --sd-panel-blur: blur(12px) saturate(145%);
  --sd-head-border: rgba(var(--sd-accent-rgb), 0.18);
  --sd-card-bg: rgba(125, 211, 252, 0.065);
  --sd-card-border: rgba(var(--sd-accent-rgb), 0.17);
  --sd-subcard-bg: rgba(4, 12, 20, 0.36);
  --sd-input-bg: rgba(4, 10, 18, 0.44);
  --sd-text: #f0faff;
  --sd-text-muted: rgba(214, 240, 255, 0.76);
  --sd-text-dim: rgba(196, 232, 252, 0.66);
  --sd-text-shadow: none;
  --sd-accent: #7dd3fc;
  --sd-accent-ink: #071926;
  --sd-accent-rgb: 125, 211, 252;
  --sd-node-bg: #0c1d2c;
  --sd-switch-off: rgba(5, 14, 22, 0.64);
  --sd-switch-knob-off: rgba(208, 238, 255, 0.62);
  --sd-chip-bg: rgba(125, 211, 252, 0.08);
  --sd-chip-border: rgba(var(--sd-accent-rgb), 0.22);
  --sd-footer-bg: var(--sd-accent);
  --sd-footer-btn-bg: #0a1b28;
  --sd-option-bg: #0d1d2b;
}

/* Clarity Modifiers */
#sd_overlay[data-clarity="clear"] {
  --sd-backdrop: rgba(0, 0, 0, 0.03);
  --sd-panel-blur: blur(8px) saturate(135%);
}
#sd_overlay[data-theme="glass"][data-clarity="clear"] {
  --sd-panel-bg: linear-gradient(155deg, rgba(255, 255, 255, 0.09) 0%, rgba(255, 255, 255, 0.02) 55%, rgba(12, 10, 20, 0.12) 100%);
  --sd-card-bg: rgba(255, 255, 255, 0.045);
  --sd-subcard-bg: rgba(0, 0, 0, 0.14);
}
#sd_overlay[data-theme="glass"][data-clarity="solid"] {
  --sd-panel-bg: linear-gradient(160deg, rgba(26, 22, 34, 0.78) 0%, rgba(14, 12, 22, 0.86) 100%);
  --sd-card-bg: rgba(255, 255, 255, 0.08);
  --sd-subcard-bg: rgba(0, 0, 0, 0.30);
}
#sd_overlay[data-theme="amoled"][data-clarity="clear"] {
  --sd-panel-bg: rgba(0, 0, 0, 0.82);
  --sd-panel-blur: blur(12px);
}
#sd_overlay[data-theme="dark"][data-clarity="clear"] {
  --sd-panel-bg: rgba(18, 18, 22, 0.76);
  --sd-panel-blur: blur(14px);
}
#sd_overlay[data-theme="plum"][data-clarity="clear"] {
  --sd-panel-bg: linear-gradient(180deg, rgba(30, 22, 42, 0.72) 0%, rgba(18, 15, 26, 0.78) 100%);
  --sd-panel-blur: blur(12px) saturate(135%);
}
#sd_overlay[data-clarity="solid"]:not([data-theme="glass"]) {
  --sd-panel-blur: blur(6px);
}
#sd_overlay[data-theme="amoled"][data-clarity="solid"] {
  --sd-panel-blur: none;
}

/* ---------- Chat Top-Bar Button ---------- */
#sd_topbar_btn {
  position: relative !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  width: 34px !important;
  height: 34px !important;
  margin: 0 2px 0 0 !important;
  padding: 0 !important;
  border: 0 !important;
  border-radius: 10px !important;
  background: transparent !important;
  color: rgba(244, 239, 243, 0.88);
  cursor: pointer !important;
  flex: 0 0 auto !important;
  -webkit-tap-highlight-color: transparent !important;
  transition: background 0.16s ease, transform 0.12s ease !important;
}
#sd_topbar_btn.sd-fixed-fallback {
  position: fixed !important;
  z-index: 3600 !important;
  margin: 0 !important;
}
#sd_topbar_btn:active { transform: scale(0.92) !important; }
#sd_topbar_btn.open {
  background: rgba(var(--sd-accent-rgb), 0.22) !important;
  color: var(--sd-accent) !important;
}
#sd_topbar_btn .sd-tb-badge {
  position: absolute !important;
  top: 2px !important;
  right: 1px !important;
  min-width: 14px !important;
  height: 14px !important;
  padding: 0 3.5px !important;
  border-radius: 999px !important;
  background: var(--sd-accent) !important;
  color: var(--sd-accent-ink) !important;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif !important;
  font-size: 9px !important;
  font-weight: 900 !important;
  line-height: 14px !important;
  text-align: center !important;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.45) !important;
  pointer-events: none !important;
}
#sd_topbar_btn .sd-tb-dot {
  position: absolute !important;
  top: 5px !important;
  right: 5px !important;
  width: 6px !important;
  height: 6px !important;
  border-radius: 50% !important;
  background: var(--sd-accent) !important;
  box-shadow: 0 0 6px rgba(var(--sd-accent-rgb), 0.9) !important;
  pointer-events: none !important;
}

/* ---------- Backdrop + Zig-Zag Circuit Dropdown ---------- */
#sd_overlay {
  position: fixed !important;
  inset: 0 !important;
  z-index: 41050 !important;
  background: var(--sd-backdrop) !important;
  opacity: 0 !important;
  pointer-events: none !important;
  transition: opacity 0.18s ease !important;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif !important;
  color: var(--sd-text) !important;
}
#sd_overlay.open {
  opacity: 1 !important;
  pointer-events: auto !important;
}
#sd_overlay *, #sd_overlay *::before, #sd_overlay *::after {
  box-sizing: border-box !important;
  margin: 0;
  padding: 0;
}
#sd_overlay select option {
  background: var(--sd-option-bg) !important;
  color: var(--sd-text) !important;
}

#sd_overlay .sd-dropdown {
  position: fixed !important;
  top: 56px;
  right: 10px;
  width: min(362px, calc(100vw - 20px)) !important;
  max-height: min(78dvh, calc(100dvh - 70px));
  display: flex !important;
  flex-direction: column !important;
  border-radius: 22px !important;
  background: var(--sd-panel-bg) !important;
  backdrop-filter: var(--sd-panel-blur) !important;
  -webkit-backdrop-filter: var(--sd-panel-blur) !important;
  border: 1px solid var(--sd-panel-border) !important;
  box-shadow: var(--sd-panel-shadow) !important;
  text-shadow: var(--sd-text-shadow) !important;
  z-index: 41051 !important;
  overflow: hidden !important;
  transform: none !important;
}
#sd_overlay.open .sd-dropdown { pointer-events: auto !important; }
#sd_overlay button:active, #sd_overlay [role="button"]:active { opacity: 0.72 !important; }

/* Header Strip */
#sd_overlay .sd-head {
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  padding: 11px 14px 9px !important;
  border-bottom: 1px solid var(--sd-head-border) !important;
  flex: none !important;
  gap: 8px !important;
}
#sd_overlay .sd-head-left {
  display: flex !important;
  align-items: center !important;
  gap: 8px !important;
  min-width: 0 !important;
}
#sd_overlay .sd-head-right {
  display: flex !important;
  align-items: center !important;
  gap: 6px !important;
  flex: none !important;
}
#sd_overlay .sd-title {
  font-size: 13px !important;
  font-weight: 800 !important;
  letter-spacing: 0.06em !important;
  text-transform: uppercase !important;
  color: var(--sd-text) !important;
}
#sd_overlay .sd-chip-meta {
  font-size: 9px !important;
  font-weight: 800 !important;
  letter-spacing: 0.05em !important;
  text-transform: uppercase !important;
  padding: 2px 7px !important;
  border-radius: 999px !important;
  background: rgba(var(--sd-accent-rgb), 0.16) !important;
  border: 1px solid rgba(var(--sd-accent-rgb), 0.34) !important;
  color: var(--sd-accent) !important;
  flex: none !important;
}
#sd_overlay .sd-close,
#sd_overlay .sd-theme-btn {
  width: 28px !important;
  height: 28px !important;
  border-radius: 9px !important;
  border: 1px solid var(--sd-card-border) !important;
  background: var(--sd-chip-bg) !important;
  color: var(--sd-text) !important;
  display: grid !important;
  place-items: center !important;
  cursor: pointer !important;
  flex: none !important;
}
#sd_overlay .sd-theme-btn.on {
  background: rgba(var(--sd-accent-rgb), 0.24) !important;
  border-color: var(--sd-accent) !important;
  color: var(--sd-accent) !important;
}

/* Inline Theme Strip */
#sd_overlay .sd-theme-strip {
  display: flex !important;
  flex-direction: column !important;
  gap: 8px !important;
  margin: 8px 12px 0 !important;
  padding: 9px 10px !important;
  border-radius: 14px !important;
  background: var(--sd-subcard-bg) !important;
  border: 1px solid var(--sd-card-border) !important;
  flex: none !important;
}
#sd_overlay .sd-theme-grid {
  display: grid !important;
  grid-template-columns: repeat(3, 1fr) !important;
  gap: 5px !important;
}
#sd_overlay .sd-theme-pill {
  display: inline-flex !important;
  align-items: center !important;
  justify-content: flex-start !important;
  gap: 6px !important;
  padding: 5px 7px !important;
  border-radius: 9px !important;
  border: 1px solid var(--sd-chip-border) !important;
  background: var(--sd-chip-bg) !important;
  color: var(--sd-text-muted) !important;
  font-size: 10px !important;
  font-weight: 700 !important;
  cursor: pointer !important;
  white-space: nowrap !important;
}
#sd_overlay .sd-theme-pill.on {
  border-color: var(--sd-accent) !important;
  background: rgba(var(--sd-accent-rgb), 0.2) !important;
  color: var(--sd-text) !important;
}
#sd_overlay .sd-swatch {
  width: 12px !important;
  height: 12px !important;
  border-radius: 50% !important;
  border: 1px solid rgba(255, 255, 255, 0.35) !important;
  flex: none !important;
}
#sd_overlay .sd-dot-row {
  display: flex !important;
  align-items: center !important;
  gap: 6px !important;
}
#sd_overlay .sd-accent-dot {
  width: 18px !important;
  height: 18px !important;
  border-radius: 50% !important;
  border: 1.5px solid rgba(255, 255, 255, 0.3) !important;
  cursor: pointer !important;
  flex: none !important;
  padding: 0 !important;
  background: transparent !important;
}
#sd_overlay .sd-accent-dot.on {
  transform: scale(1.16) !important;
  border-color: #ffffff !important;
  box-shadow: 0 0 0 2px rgba(var(--sd-accent-rgb), 0.45) !important;
}
#sd_overlay .sd-color-pick {
  width: 22px !important;
  height: 22px !important;
  border-radius: 50% !important;
  border: 1px solid var(--sd-chip-border) !important;
  background: transparent !important;
  padding: 0 !important;
  cursor: pointer !important;
  overflow: hidden !important;
  flex: none !important;
  -webkit-appearance: none !important;
  appearance: none !important;
}
#sd_overlay .sd-color-pick::-webkit-color-swatch-wrapper { padding: 0 !important; }
#sd_overlay .sd-color-pick::-webkit-color-swatch { border: 0 !important; border-radius: 50% !important; }

/* Warning Banner */
#sd_overlay .sd-warn {
  display: none !important;
  margin: 8px 12px 0 !important;
  padding: 7px 10px !important;
  border-radius: 10px !important;
  background: rgba(248, 113, 113, 0.16) !important;
  border: 1px solid rgba(248, 113, 113, 0.44) !important;
  color: #fecaca !important;
  font-size: 10.5px !important;
  line-height: 1.35 !important;
  flex: none !important;
  text-shadow: none !important;
}
#sd_overlay .sd-warn.show { display: block !important; }

/* Scroll + Zig-Zag Circuit Rail */
#sd_overlay .sd-scroll {
  overflow-y: auto !important;
  -webkit-overflow-scrolling: touch !important;
  padding: 12px 12px 2px !important;
  flex: 1 1 auto !important;
  min-height: 0 !important;
}
#sd_overlay .sd-zigzag { display: flex !important; flex-direction: column !important; }

#sd_overlay .sd-sec {
  position: relative !important;
  display: flex !important;
  flex-direction: column !important;
  gap: 7px !important;
}
#sd_overlay .sd-sec.side-left { padding-left: 18px !important; }
#sd_overlay .sd-sec.side-right { padding-right: 18px !important; }

#sd_overlay .sd-sec.side-left::before {
  content: "" !important;
  position: absolute !important;
  left: 5px !important;
  top: 0 !important;
  bottom: 0 !important;
  width: 1px !important;
  background: var(--sd-rail) !important;
  pointer-events: none !important;
}
#sd_overlay .sd-sec.first.side-left::before { top: 15px !important; }
#sd_overlay .sd-sec.side-right::before {
  content: "" !important;
  position: absolute !important;
  right: 5px !important;
  top: 0 !important;
  bottom: 0 !important;
  width: 1px !important;
  background: var(--sd-rail) !important;
  pointer-events: none !important;
}

#sd_overlay .sd-node {
  position: absolute !important;
  top: 14px !important;
  width: 10px !important;
  height: 10px !important;
  border-radius: 50% !important;
  background: var(--sd-node-bg) !important;
  border: 1.5px solid var(--sd-rail) !important;
  pointer-events: none !important;
  z-index: 2 !important;
  transition: background 0.16s ease, box-shadow 0.16s ease !important;
}
#sd_overlay .sd-sec.side-left .sd-node { left: 0.5px !important; }
#sd_overlay .sd-sec.side-right .sd-node { right: 0.5px !important; }
#sd_overlay .sd-sec.open .sd-node,
#sd_overlay .sd-sec.active .sd-node {
  background: var(--sd-accent) !important;
  border-color: var(--sd-text) !important;
  box-shadow: 0 0 9px rgba(var(--sd-accent-rgb), 0.7) !important;
}

#sd_overlay .sd-elbow {
  position: relative !important;
  height: 24px !important;
  margin: 0 5px !important;
  pointer-events: none !important;
}
#sd_overlay .sd-elbow::before,
#sd_overlay .sd-elbow::after {
  content: "" !important;
  position: absolute !important;
  width: 50% !important;
  height: 12.5px !important;
}
#sd_overlay .sd-elbow.l2r::before {
  left: 0 !important; top: 0 !important;
  border-left: 1px solid var(--sd-rail) !important;
  border-bottom: 1px solid var(--sd-rail) !important;
  border-bottom-left-radius: 12px !important;
}
#sd_overlay .sd-elbow.l2r::after {
  right: 0 !important; bottom: 0 !important;
  border-right: 1px solid var(--sd-rail) !important;
  border-top: 1px solid var(--sd-rail) !important;
  border-top-right-radius: 12px !important;
}
#sd_overlay .sd-elbow.r2l::before {
  right: 0 !important; top: 0 !important;
  border-right: 1px solid var(--sd-rail) !important;
  border-bottom: 1px solid var(--sd-rail) !important;
  border-bottom-right-radius: 12px !important;
}
#sd_overlay .sd-elbow.r2l::after {
  left: 0 !important; bottom: 0 !important;
  border-left: 1px solid var(--sd-rail) !important;
  border-top: 1px solid var(--sd-rail) !important;
  border-top-left-radius: 12px !important;
}
#sd_overlay .sd-tail {
  position: relative !important;
  height: 12px !important;
  margin-left: 5px !important;
  border-left: 1px solid var(--sd-rail) !important;
  border-bottom: 1px solid var(--sd-rail) !important;
  border-bottom-left-radius: 10px !important;
  width: 24px !important;
  pointer-events: none !important;
}

#sd_overlay .sd-sec-head {
  display: flex !important;
  align-items: center !important;
  gap: 8px !important;
  width: 100% !important;
  padding: 5px 4px !important;
  border: 0 !important;
  border-radius: 12px !important;
  background: transparent !important;
  color: inherit !important;
  text-align: left !important;
  cursor: pointer !important;
}
#sd_overlay .sd-sec.side-right .sd-sec-head { text-align: right !important; }
#sd_overlay .sd-num {
  width: 30px !important;
  height: 28px !important;
  border-radius: 9px !important;
  background: var(--sd-accent) !important;
  color: var(--sd-accent-ink) !important;
  font-size: 11px !important;
  font-weight: 900 !important;
  letter-spacing: 0.02em !important;
  display: grid !important;
  place-items: center !important;
  flex: none !important;
  text-shadow: none !important;
}
#sd_overlay .sd-sec-titles {
  display: flex !important;
  flex-direction: column !important;
  gap: 1px !important;
  min-width: 0 !important;
  flex: 1 1 auto !important;
}
#sd_overlay .sd-sec-title {
  font-size: 12.5px !important;
  font-weight: 800 !important;
  letter-spacing: 0.05em !important;
  text-transform: uppercase !important;
  color: var(--sd-text) !important;
  line-height: 1.1 !important;
}
#sd_overlay .sd-sec-sub {
  font-size: 10px !important;
  font-weight: 600 !important;
  letter-spacing: 0.02em !important;
  color: var(--sd-text-dim) !important;
  white-space: nowrap !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
}
#sd_overlay .sd-sec-pill {
  font-size: 9.5px !important;
  font-weight: 800 !important;
  padding: 2px 7px !important;
  border-radius: 999px !important;
  background: rgba(var(--sd-accent-rgb), 0.18) !important;
  color: var(--sd-accent) !important;
  border: 1px solid rgba(var(--sd-accent-rgb), 0.36) !important;
  flex: none !important;
}
#sd_overlay .sd-plus {
  width: 26px !important;
  height: 26px !important;
  border-radius: 8px !important;
  background: var(--sd-chip-bg) !important;
  border: 1px solid var(--sd-chip-border) !important;
  color: var(--sd-text) !important;
  display: grid !important;
  place-items: center !important;
  flex: none !important;
  transition: transform 0.16s ease, background 0.16s ease !important;
}
#sd_overlay .sd-sec.open .sd-plus {
  transform: rotate(45deg) !important;
  background: rgba(var(--sd-accent-rgb), 0.24) !important;
  border-color: rgba(var(--sd-accent-rgb), 0.56) !important;
  color: var(--sd-text) !important;
}

#sd_overlay .sd-sec-body {
  display: none !important;
  flex-direction: column !important;
  gap: 8px !important;
  padding: 10px !important;
  border-radius: 14px !important;
  background: var(--sd-card-bg) !important;
  border: 1px solid var(--sd-card-border) !important;
}
#sd_overlay .sd-sec.open .sd-sec-body { display: flex !important; }

/* Micro UI */
#sd_overlay .sd-row {
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  gap: 7px !important;
}
#sd_overlay .sd-row-wrap {
  display: flex !important;
  flex-wrap: wrap !important;
  gap: 5px !important;
  align-items: center !important;
}
#sd_overlay .sd-label {
  font-size: 9.5px !important;
  font-weight: 800 !important;
  letter-spacing: 0.07em !important;
  text-transform: uppercase !important;
  color: var(--sd-text-dim) !important;
}
#sd_overlay .sd-sub {
  font-size: 10.5px !important;
  line-height: 1.35 !important;
  color: var(--sd-text-muted) !important;
}
#sd_overlay .sd-mini-title {
  font-size: 12px !important;
  font-weight: 700 !important;
  color: var(--sd-text) !important;
}
#sd_overlay .sd-dimmed {
  opacity: 0.42 !important;
  pointer-events: none !important;
}
#sd_overlay .sd-chat-scope {
  font-size: 8.5px !important;
  font-weight: 800 !important;
  letter-spacing: 0.04em !important;
  text-transform: uppercase !important;
  padding: 1.5px 6px !important;
  border-radius: 999px !important;
  background: rgba(var(--sd-accent-rgb), 0.14) !important;
  border: 1px solid rgba(var(--sd-accent-rgb), 0.3) !important;
  color: var(--sd-text) !important;
}

/* Switch */
#sd_overlay .sd-switch {
  width: 40px !important;
  height: 22px !important;
  border-radius: 999px !important;
  border: 1px solid var(--sd-chip-border) !important;
  background: var(--sd-switch-off) !important;
  position: relative !important;
  cursor: pointer !important;
  flex: none !important;
  transition: background 0.16s ease, border-color 0.16s ease !important;
}
#sd_overlay .sd-switch::after {
  content: "" !important;
  position: absolute !important;
  top: 2px !important;
  left: 2px !important;
  width: 16px !important;
  height: 16px !important;
  border-radius: 50% !important;
  background: var(--sd-switch-knob-off) !important;
  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), background 0.16s ease !important;
}
#sd_overlay .sd-switch.on {
  background: var(--sd-accent) !important;
  border-color: var(--sd-accent) !important;
}
#sd_overlay .sd-switch.on::after {
  transform: translateX(18px) !important;
  background: var(--sd-accent-ink) !important;
}

/* Segmented Controls */
#sd_overlay .sd-seg { display: flex !important; gap: 3px !important; flex: 1 1 auto !important; }
#sd_overlay .sd-seg-btn {
  flex: 1 1 0 !important;
  padding: 5px 3px !important;
  border-radius: 8px !important;
  border: 1px solid var(--sd-chip-border) !important;
  background: var(--sd-chip-bg) !important;
  color: var(--sd-text-muted) !important;
  font-size: 10px !important;
  font-weight: 700 !important;
  cursor: pointer !important;
  text-align: center !important;
  white-space: nowrap !important;
}
#sd_overlay .sd-seg-btn.on {
  background: var(--sd-accent) !important;
  border-color: var(--sd-accent) !important;
  color: var(--sd-accent-ink) !important;
  text-shadow: none !important;
}

/* Smart World Dice Box */
#sd_overlay .sd-clock-box {
  padding: 8px 9px !important;
  border-radius: 10px !important;
  background: var(--sd-subcard-bg) !important;
  border: 1px solid var(--sd-card-border) !important;
  display: flex !important;
  flex-direction: column !important;
  gap: 6px !important;
}
#sd_overlay .sd-scene-tag {
  font-size: 9px !important;
  font-weight: 800 !important;
  text-transform: uppercase !important;
  letter-spacing: 0.05em !important;
  padding: 2px 6px !important;
  border-radius: 6px !important;
  background: var(--sd-chip-bg) !important;
  border: 1px solid var(--sd-chip-border) !important;
  color: var(--sd-text) !important;
  flex: none !important;
}
#sd_overlay .sd-scene-tag.quiet { background: rgba(186, 174, 255, 0.24) !important; color: #ece8ff !important; }
#sd_overlay .sd-scene-tag.public { background: rgba(var(--sd-accent-rgb), 0.24) !important; color: var(--sd-text) !important; }
#sd_overlay .sd-scene-tag.transit { background: rgba(125, 211, 252, 0.22) !important; color: #e0f2fe !important; }
#sd_overlay .sd-scene-tag.idle { background: rgba(253, 224, 71, 0.18) !important; color: #fef08a !important; }

#sd_overlay .sd-beat-grid { display: grid !important; grid-template-columns: 1fr 1fr !important; gap: 5px !important; }
#sd_overlay .sd-pulse-chip {
  padding: 6px 7px !important;
  border-radius: 8px !important;
  border: 1px solid var(--sd-chip-border) !important;
  background: var(--sd-chip-bg) !important;
  color: var(--sd-text) !important;
  cursor: pointer !important;
  text-align: left !important;
  display: flex !important;
  flex-direction: column !important;
  gap: 2px !important;
}
#sd_overlay .sd-pulse-chip .sd-b-head {
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  gap: 4px !important;
  width: 100% !important;
}
#sd_overlay .sd-pulse-chip .sd-b-top { font-size: 10.5px !important; font-weight: 800 !important; }
#sd_overlay .sd-pulse-chip .sd-b-pct { font-size: 9px !important; font-weight: 800 !important; color: var(--sd-accent) !important; }
#sd_overlay .sd-pulse-chip .sd-b-sub { font-size: 9px !important; color: var(--sd-text-muted) !important; }
#sd_overlay .sd-pulse-chip.held { opacity: 0.45 !important; }
#sd_overlay .sd-pulse-chip.forced {
  border-color: var(--sd-accent) !important;
  background: var(--sd-accent) !important;
  color: var(--sd-accent-ink) !important;
  text-shadow: none !important;
}
#sd_overlay .sd-pulse-chip.forced .sd-b-pct,
#sd_overlay .sd-pulse-chip.forced .sd-b-sub { color: var(--sd-accent-ink) !important; opacity: 0.85 !important; }

#sd_overlay .sd-action-btn {
  padding: 5px 9px !important;
  border-radius: 9px !important;
  border: 1px solid rgba(var(--sd-accent-rgb), 0.5) !important;
  background: rgba(var(--sd-accent-rgb), 0.16) !important;
  color: var(--sd-text) !important;
  font-size: 10px !important;
  font-weight: 800 !important;
  cursor: pointer !important;
  flex: none !important;
}
#sd_overlay .sd-action-btn.on {
  background: var(--sd-accent) !important;
  border-color: var(--sd-accent) !important;
  color: var(--sd-accent-ink) !important;
  text-shadow: none !important;
}
#sd_overlay .sd-ghost-btn {
  padding: 3.5px 7px !important;
  border-radius: 999px !important;
  border: 1px solid rgba(var(--sd-accent-rgb), 0.36) !important;
  background: rgba(var(--sd-accent-rgb), 0.12) !important;
  color: var(--sd-text) !important;
  font-size: 9.5px !important;
  font-weight: 800 !important;
  cursor: pointer !important;
  flex: none !important;
  white-space: nowrap !important;
}
#sd_overlay .sd-ghost-btn.on {
  background: var(--sd-accent) !important;
  border-color: var(--sd-accent) !important;
  color: var(--sd-accent-ink) !important;
  text-shadow: none !important;
}
#sd_overlay .sd-ghost-btn.off {
  border-color: var(--sd-chip-border) !important;
  background: var(--sd-chip-bg) !important;
  color: var(--sd-text-muted) !important;
}
#sd_overlay .sd-ghost-btn.danger {
  border-color: rgba(248, 113, 113, 0.44) !important;
  background: rgba(248, 113, 113, 0.14) !important;
  color: #fecaca !important;
}

/* Cast Chips */
#sd_overlay .sd-cast-chip {
  display: inline-flex !important;
  align-items: center !important;
  gap: 4px !important;
  max-width: 100% !important;
  padding: 4px 5px 4px 8px !important;
  border-radius: 999px !important;
  font-size: 10.5px !important;
  font-weight: 700 !important;
  cursor: pointer !important;
  border: 1px solid var(--sd-chip-border) !important;
  background: var(--sd-chip-bg) !important;
  color: var(--sd-text) !important;
}
#sd_overlay .sd-cast-chip.active {
  background: var(--sd-accent) !important;
  border-color: var(--sd-accent) !important;
  color: var(--sd-accent-ink) !important;
  text-shadow: none !important;
}
#sd_overlay .sd-cast-chip.offscreen {
  border-color: rgba(var(--sd-accent-rgb), 0.48) !important;
  background: rgba(var(--sd-accent-rgb), 0.14) !important;
  color: var(--sd-text) !important;
}
#sd_overlay .sd-cast-chip.muted { opacity: 0.46 !important; text-decoration: line-through !important; }
#sd_overlay .sd-auto-tag {
  font-size: 7.5px !important;
  font-weight: 900 !important;
  letter-spacing: 0.04em !important;
  text-transform: uppercase !important;
  padding: 1px 4px !important;
  border-radius: 4px !important;
  background: rgba(186, 174, 255, 0.24) !important;
  color: #ede9ff !important;
}
#sd_overlay .sd-pin-tag {
  font-size: 7.5px !important;
  font-weight: 900 !important;
  letter-spacing: 0.04em !important;
  text-transform: uppercase !important;
  padding: 1px 4px !important;
  border-radius: 4px !important;
  background: rgba(var(--sd-accent-rgb), 0.24) !important;
  color: var(--sd-text) !important;
}
#sd_overlay .sd-cast-chip.active .sd-auto-tag,
#sd_overlay .sd-cast-chip.active .sd-pin-tag {
  background: rgba(0, 0, 0, 0.18) !important;
  color: var(--sd-accent-ink) !important;
}
#sd_overlay .sd-cast-state { font-size: 8.5px !important; font-weight: 900 !important; text-transform: uppercase !important; opacity: 0.85 !important; }
#sd_overlay .sd-x {
  width: 16px !important;
  height: 16px !important;
  border-radius: 50% !important;
  border: 0 !important;
  background: rgba(0, 0, 0, 0.22) !important;
  color: inherit !important;
  font-size: 11px !important;
  line-height: 16px !important;
  text-align: center !important;
  cursor: pointer !important;
  flex: none !important;
}

/* Inline NPC List Panel */
#sd_overlay .sd-npc-panel {
  display: none !important;
  flex-direction: column !important;
  gap: 7px !important;
  padding: 8px !important;
  border-radius: 11px !important;
  background: var(--sd-subcard-bg) !important;
  border: 1px solid rgba(var(--sd-accent-rgb), 0.24) !important;
}
#sd_overlay .sd-npc-panel.open { display: flex !important; }
#sd_overlay .sd-npc-list-meta {
  font-size: 9.5px !important;
  line-height: 1.32 !important;
  color: var(--sd-text-muted) !important;
}
#sd_overlay .sd-npc-card {
  display: flex !important;
  flex-direction: column !important;
  gap: 5px !important;
  padding: 7px 8px !important;
  border-radius: 10px !important;
  background: var(--sd-chip-bg) !important;
  border: 1px solid var(--sd-chip-border) !important;
}
#sd_overlay .sd-npc-card.editing {
  background: rgba(var(--sd-accent-rgb), 0.1) !important;
  border-color: rgba(var(--sd-accent-rgb), 0.48) !important;
}
#sd_overlay .sd-npc-card-top {
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  gap: 6px !important;
}
#sd_overlay .sd-npc-card-id {
  display: flex !important;
  align-items: center !important;
  gap: 5px !important;
  min-width: 0 !important;
  flex: 1 1 auto !important;
  flex-wrap: wrap !important;
}
#sd_overlay .sd-npc-name {
  font-size: 11.5px !important;
  font-weight: 800 !important;
  color: var(--sd-text) !important;
}
#sd_overlay .sd-npc-status-pill {
  white-space: nowrap !important;
  font-size: 8.5px !important;
  font-weight: 900 !important;
  text-transform: uppercase !important;
  padding: 1.5px 6px !important;
  border-radius: 999px !important;
  border: 1px solid var(--sd-chip-border) !important;
  background: var(--sd-chip-bg) !important;
  color: var(--sd-text) !important;
  cursor: pointer !important;
}
#sd_overlay .sd-npc-status-pill.active {
  background: var(--sd-accent) !important;
  border-color: var(--sd-accent) !important;
  color: var(--sd-accent-ink) !important;
  text-shadow: none !important;
}
#sd_overlay .sd-npc-status-pill.offscreen {
  background: rgba(var(--sd-accent-rgb), 0.16) !important;
  border-color: rgba(var(--sd-accent-rgb), 0.42) !important;
  color: var(--sd-text) !important;
}
#sd_overlay .sd-npc-status-pill.muted { opacity: 0.52 !important; text-decoration: line-through !important; }
#sd_overlay .sd-npc-actions { display: flex !important; align-items: center !important; gap: 4px !important; flex: none !important; }
#sd_overlay .sd-npc-detail { font-size: 9.5px !important; line-height: 1.32 !important; color: var(--sd-text-muted) !important; word-break: break-word !important; }
#sd_overlay .sd-npc-snippet { font-size: 9px !important; line-height: 1.28 !important; color: var(--sd-text-dim) !important; font-style: italic !important; word-break: break-word !important; }
#sd_overlay .sd-dismissed-box {
  display: flex !important;
  flex-direction: column !important;
  gap: 4px !important;
  padding-top: 6px !important;
  border-top: 1px dashed var(--sd-card-border) !important;
}

/* Forms & Inputs */
#sd_overlay .sd-form {
  display: none !important;
  flex-direction: column !important;
  gap: 6px !important;
  padding: 8px !important;
  border-radius: 10px !important;
  background: var(--sd-subcard-bg) !important;
  border: 1px dashed rgba(var(--sd-accent-rgb), 0.36) !important;
}
#sd_overlay .sd-form.open { display: flex !important; }
#sd_overlay .sd-input {
  width: 100% !important;
  padding: 6px 9px !important;
  border-radius: 9px !important;
  border: 1px solid var(--sd-chip-border) !important;
  background: var(--sd-input-bg) !important;
  color: var(--sd-text) !important;
  font-family: inherit !important;
  font-size: 11.5px !important;
  outline: none !important;
  text-shadow: none !important;
}
#sd_overlay .sd-input:focus { border-color: var(--sd-accent) !important; }
#sd_overlay .sd-input::placeholder { color: var(--sd-text-dim) !important; }
#sd_overlay .sd-icon-inp { width: 42px !important; text-align: center !important; flex: none !important; }

/* Dials Grid */
#sd_overlay .sd-grid { display: grid !important; grid-template-columns: 1fr 1fr !important; gap: 6px !important; }
#sd_overlay .sd-dial {
  position: relative !important;
  text-align: left !important;
  padding: 8px 8px !important;
  border-radius: 10px !important;
  border: 1px solid var(--sd-chip-border) !important;
  background: var(--sd-chip-bg) !important;
  color: var(--sd-text) !important;
  cursor: pointer !important;
  display: flex !important;
  flex-direction: column !important;
  gap: 2px !important;
}
#sd_overlay .sd-dial.on {
  background: rgba(var(--sd-accent-rgb), 0.24) !important;
  border-color: var(--sd-accent) !important;
}
#sd_overlay .sd-dial-top { display: flex !important; align-items: center !important; gap: 4px !important; font-size: 10.5px !important; font-weight: 700 !important; line-height: 1.2 !important; }
#sd_overlay .sd-dial-desc { font-size: 9px !important; color: var(--sd-text-muted) !important; line-height: 1.2 !important; }
#sd_overlay .sd-dial.is-custom { padding-right: 22px !important; }
#sd_overlay .sd-dial.is-custom .sd-dial-desc {
  display: -webkit-box !important;
  -webkit-line-clamp: 2 !important;
  -webkit-box-orient: vertical !important;
  overflow: hidden !important;
}
#sd_overlay .sd-dial-del {
  position: absolute !important;
  top: 5px !important;
  right: 5px !important;
  width: 17px !important;
  height: 17px !important;
  border-radius: 50% !important;
  border: 0 !important;
  background: rgba(0, 0, 0, 0.25) !important;
  color: var(--sd-text-muted) !important;
  font-size: 11px !important;
  line-height: 17px !important;
  text-align: center !important;
  cursor: pointer !important;
}

/* Ban Chips */
#sd_overlay .sd-chip {
  display: inline-flex !important;
  align-items: center !important;
  gap: 4px !important;
  padding: 3px 8px !important;
  border-radius: 999px !important;
  font-size: 10.5px !important;
  font-weight: 600 !important;
  cursor: pointer !important;
  border: 1px solid rgba(var(--sd-accent-rgb), 0.44) !important;
  background: rgba(var(--sd-accent-rgb), 0.16) !important;
  color: var(--sd-text) !important;
}
#sd_overlay .sd-chip.suggest {
  border-color: var(--sd-chip-border) !important;
  background: var(--sd-chip-bg) !important;
  color: var(--sd-text-muted) !important;
}

/* Preview */
#sd_overlay .sd-preview-toggle {
  margin: 6px 0 4px 18px !important;
  border: 0 !important;
  background: transparent !important;
  color: var(--sd-accent) !important;
  font-size: 10px !important;
  font-weight: 700 !important;
  letter-spacing: 0.04em !important;
  text-transform: uppercase !important;
  cursor: pointer !important;
  align-self: flex-start !important;
}
#sd_overlay .sd-preview {
  margin: 0 0 6px 18px !important;
  padding: 8px 10px !important;
  border-radius: 10px !important;
  background: var(--sd-subcard-bg) !important;
  border: 1px dashed rgba(var(--sd-accent-rgb), 0.34) !important;
  font-size: 10.5px !important;
  line-height: 1.4 !important;
  color: var(--sd-text) !important;
  white-space: pre-wrap !important;
  word-break: break-word !important;
}

/* Footer */
#sd_overlay .sd-footer { padding: 0 12px 12px !important; flex: none !important; }
#sd_overlay .sd-footer-bar {
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  gap: 8px !important;
  padding: 7px 7px 7px 14px !important;
  border-radius: 14px !important;
  background: var(--sd-footer-bg) !important;
  color: var(--sd-accent-ink) !important;
  text-shadow: none !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.35) !important;
}
#sd_overlay .sd-footer-status {
  border: 0 !important;
  background: transparent !important;
  color: var(--sd-accent-ink) !important;
  font-size: 10.5px !important;
  font-weight: 900 !important;
  letter-spacing: 0.04em !important;
  text-transform: uppercase !important;
  white-space: nowrap !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
  text-align: left !important;
  flex: 1 1 auto !important;
  cursor: pointer !important;
  padding: 4px 0 !important;
}
#sd_overlay .sd-footer-btn {
  height: 28px !important;
  padding: 0 10px !important;
  border-radius: 9px !important;
  border: 0 !important;
  background: var(--sd-footer-btn-bg) !important;
  color: var(--sd-footer-btn-ink) !important;
  font-size: 9.5px !important;
  font-weight: 800 !important;
  letter-spacing: 0.05em !important;
  text-transform: uppercase !important;
  display: inline-flex !important;
  align-items: center !important;
  gap: 4px !important;
  cursor: pointer !important;
  flex: none !important;
}
#sd_topbar_btn .sd-tb-hidden { display: none !important; }
#sd_overlay .sd-hidden { display: none !important; }
`;

const esc = (s) =>
  String(s == null ? '' : s).replace(/[&<>'"]/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c
  ));

const SEC_KEY = 'sd_open_sections_v5';
const UI_KEY = 'sd_ui_prefs_v1';
const THEME_KEY = 'sd_theme_v1';

function hexToRgbTuple(hex) {
  const m = String(hex || '').trim().match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return null;
  return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
}

function contrastInkForHex(hex) {
  const rgb = hexToRgbTuple(hex);
  if (!rgb) return '#18121d';
  const lin = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  const L = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  return L > 0.42 ? '#14111a' : '#ffffff';
}

function getChatHintFromUrl() {
  try {
    const q = new URLSearchParams(window.location.search || '');
    for (const k of ['chatId', 'chat_id', 'conversationId', 'sessionId', 'chat']) {
      const v = q.get(k);
      if (v && v.trim()) return v.trim().slice(0, 120);
    }
    const route = `${window.location.pathname || ''}${window.location.hash || ''}`;
    const m = route.match(/\/(?:chats?|conversations?|messages|sessions?|threads?)\/([^/?#]+)/i);
    if (m && m[1]) return decodeURIComponent(m[1]).trim().slice(0, 120);
  } catch {}
  return '';
}

function formatAgo(ts) {
  if (!ts) return '';
  const diffSec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (diffSec < 10) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const min = Math.round(diffSec / 60);
  if (min < 60) return `${min}m ago`;
  return `${Math.round(min / 60)}h ago`;
}

export function setup(ctx) {
  document.querySelectorAll('#sd_styles').forEach((el) => el.remove());
  const styleEl = document.createElement('style');
  styleEl.id = 'sd_styles';
  styleEl.textContent = STYLE_CSS;
  document.head.appendChild(styleEl);

  let seq = 0;
  const pending = new Map();
  let lastSeenHint = getChatHintFromUrl();

  let state = {
    chatKey: '',
    chatLabel: '',
    activeDials: [],
    whisper: '',
    sticky: false,
    customDials: [],
    antiSlop: { enabled: false, level: 'light', customBans: [] },
    themePrefs: { theme: 'glass', clarity: 'frosted', accent: '' },
    livingWorld: { ...DEFAULT_LIVING_WORLD, cast: [], dismissedNames: [] },
    scanStatus: { ...DEFAULT_SCAN_STATUS },
    pulseStatus: { ...DEFAULT_PULSE_STATUS, dicePct: { ...DEFAULT_PULSE_STATUS.dicePct } },
  };

  let preview = '';
  let syncWarning = '';
  let rescanNote = '';
  let isOpen = false;
  let showNewForm = false;
  let showCastForm = false;
  let showNpcList = false;
  let editingCastId = null;
  let showPreview = false;
  let showThemeStrip = false;
  let openSections = new Set(['pulse']);
  try {
    const saved = JSON.parse(localStorage.getItem(SEC_KEY) || 'null');
    if (Array.isArray(saved)) {
      openSections = new Set(saved.filter((x) => x === 'pulse' || x === 'dials' || x === 'antislop'));
    }
    const uiPrefs = JSON.parse(localStorage.getItem(UI_KEY) || 'null');
    if (uiPrefs && typeof uiPrefs === 'object') {
      showNpcList = Boolean(uiPrefs.showNpcList);
      showPreview = Boolean(uiPrefs.showPreview);
    }
    const savedTheme = JSON.parse(localStorage.getItem(THEME_KEY) || 'null');
    if (savedTheme && typeof savedTheme === 'object') {
      if (THEME_PRESETS.some((t) => t.id === savedTheme.theme)) state.themePrefs.theme = savedTheme.theme;
      if (['clear', 'frosted', 'solid'].includes(savedTheme.clarity)) state.themePrefs.clarity = savedTheme.clarity;
      if (/^#[0-9a-fA-F]{6}$/.test(String(savedTheme.accent || ''))) state.themePrefs.accent = String(savedTheme.accent).toLowerCase();
    }
  } catch {}
  function saveThemeLocal() {
    try { localStorage.setItem(THEME_KEY, JSON.stringify(state.themePrefs)); } catch {}
  }
  function saveUiPrefs() {
    try { localStorage.setItem(UI_KEY, JSON.stringify({ showNpcList, showPreview })); } catch {}
  }

  let whisperTimer = null;
  let mountRaf = null;
  let mountTimer = null;
  let mountTimer2 = null;
  let healthInterval = null;
  let silentGetFailCount = 0;

  function recomputeLocalPulseStatus() {
    const lw = state.livingWorld;
    const ps = state.pulseStatus;
    const interval = Math.max(2, Math.min(8, Number(lw.interval) || 4));
    const heldByQuiet = lw.quietGuard && ps.lastSceneMode === 'quiet';
    const turnCount = lw.intervalMode === 'fixed'
      ? Math.min(Math.max(0, Number(ps.turnCount) || 0), interval - 1)
      : Math.max(0, Number(ps.turnCount) || 0);
    const turnsLeft = Math.max(1, interval - turnCount);
    const bonus = ps.lastSceneMode === 'public' ? 12 : 0;
    const nextTurn = turnCount + 1;
    const nextChancePct = heldByQuiet
      ? 0
      : lw.intervalMode === 'auto'
        ? nextTurn < 2
          ? 0
          : nextTurn === 2
            ? Math.min(65, 25 + bonus)
            : nextTurn === 3
              ? Math.min(85, 50 + bonus)
              : nextTurn === 4
                ? Math.min(95, 75 + bonus)
                : 100
        : nextTurn >= interval
          ? 100
          : 0;

    state.pulseStatus = {
      ...ps,
      intervalMode: lw.intervalMode,
      interval,
      turnCount,
      turnsLeft,
      nextChancePct,
      heldByQuiet,
      diceHeld: heldByQuiet,
    };
  }

  function mergeIncomingState(incoming) {
    if (!incoming || typeof incoming !== 'object') return;
    const hasLivingWorld = incoming.livingWorld && typeof incoming.livingWorld === 'object';
    const hasPulseStatus = incoming.pulseStatus && typeof incoming.pulseStatus === 'object';

    if (!hasLivingWorld || !hasPulseStatus) {
      syncWarning =
        'Old backend still active in memory — upload dist/backend.js v' +
        EXPECTED_BACKEND +
        ' and reload/restart Silent Director in Lumiverse.';
    } else if (incoming.backendVersion && incoming.backendVersion !== EXPECTED_BACKEND) {
      syncWarning =
        `Backend v${incoming.backendVersion} is running (expected v${EXPECTED_BACKEND}). Reload/restart Lumiverse to apply the update.`;
    } else {
      syncWarning = '';
    }

    const prevChatKey = state.chatKey;
    const nextChatKey = typeof incoming.chatKey === 'string' ? incoming.chatKey : state.chatKey;
    if (prevChatKey && nextChatKey && prevChatKey !== nextChatKey) {
      editingCastId = null;
      rescanNote = '';
    }

    state = {
      chatKey: nextChatKey,
      chatLabel: typeof incoming.chatLabel === 'string' ? incoming.chatLabel : state.chatLabel,
      activeDials: Array.isArray(incoming.activeDials) ? incoming.activeDials : state.activeDials,
      whisper: typeof incoming.whisper === 'string' ? incoming.whisper : state.whisper,
      sticky: typeof incoming.sticky === 'boolean' ? incoming.sticky : state.sticky,
      customDials: Array.isArray(incoming.customDials) ? incoming.customDials : state.customDials,
      themePrefs: incoming.themePrefs && typeof incoming.themePrefs === 'object'
        ? {
            theme: THEME_PRESETS.some((t) => t.id === incoming.themePrefs.theme) ? incoming.themePrefs.theme : state.themePrefs.theme,
            clarity: ['clear', 'frosted', 'solid'].includes(incoming.themePrefs.clarity) ? incoming.themePrefs.clarity : state.themePrefs.clarity,
            accent: /^#[0-9a-fA-F]{6}$/.test(String(incoming.themePrefs.accent || '')) ? String(incoming.themePrefs.accent).toLowerCase() : '',
          }
        : state.themePrefs,
      antiSlop: incoming.antiSlop && typeof incoming.antiSlop === 'object'
        ? {
            enabled: Boolean(incoming.antiSlop.enabled),
            level: incoming.antiSlop.level === 'strict' || incoming.antiSlop.level === 'custom'
              ? incoming.antiSlop.level
              : 'light',
            customBans: Array.isArray(incoming.antiSlop.customBans) ? incoming.antiSlop.customBans : [],
          }
        : state.antiSlop,
      livingWorld: hasLivingWorld
        ? {
            worldEnabled: typeof incoming.livingWorld.worldEnabled === 'boolean' ? incoming.livingWorld.worldEnabled : true,
            autoPulse: typeof incoming.livingWorld.autoPulse === 'boolean' ? incoming.livingWorld.autoPulse : true,
            intervalMode: incoming.livingWorld.intervalMode === 'fixed' ? 'fixed' : 'auto',
            interval: Number(incoming.livingWorld.interval) || 4,
            quietGuard: typeof incoming.livingWorld.quietGuard === 'boolean' ? incoming.livingWorld.quietGuard : true,
            includeCast: typeof incoming.livingWorld.includeCast === 'boolean' ? incoming.livingWorld.includeCast : true,
            autoDetectNpcs:
              typeof incoming.livingWorld.autoDetectNpcs === 'boolean'
                ? incoming.livingWorld.autoDetectNpcs
                : true,
            cast: Array.isArray(incoming.livingWorld.cast) ? incoming.livingWorld.cast : [],
            dismissedCount: Number(incoming.livingWorld.dismissedCount) || 0,
            dismissedNames: Array.isArray(incoming.livingWorld.dismissedNames)
              ? incoming.livingWorld.dismissedNames
              : [],
          }
        : state.livingWorld,
      scanStatus: incoming.scanStatus && typeof incoming.scanStatus === 'object'
        ? { ...DEFAULT_SCAN_STATUS, ...incoming.scanStatus }
        : state.scanStatus,
      pulseStatus: hasPulseStatus
        ? {
            ...DEFAULT_PULSE_STATUS,
            ...incoming.pulseStatus,
            dicePct:
              incoming.pulseStatus.dicePct && typeof incoming.pulseStatus.dicePct === 'object'
                ? incoming.pulseStatus.dicePct
                : state.pulseStatus.dicePct,
          }
        : state.pulseStatus,
    };

    if (editingCastId && !state.livingWorld.cast.some((m) => m.id === editingCastId)) {
      editingCastId = null;
    }
    recomputeLocalPulseStatus();
  }

  const unsubBackend = ctx.onBackendMessage((msg) => {
    if (!msg) return;
    if (msg.type === 'sd_state_push' && msg.state) {
      mergeIncomingState(msg.state);
      if (typeof msg.preview === 'string') preview = msg.preview;
      syncAll();
      return;
    }
    if (msg.type !== 'sd_res' || !msg.reqId) return;
    const entry = pending.get(msg.reqId);
    if (!entry) return;
    pending.delete(msg.reqId);
    if (msg.ok) entry.resolve(msg.data);
    else entry.reject(new Error(msg.error || 'Request failed'));
  });

  function rpc(type, payload = {}, timeoutMs = 4500) {
    const reqId = `sd_${Date.now()}_${++seq}`;
    const chatHint = getChatHintFromUrl();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(reqId);
        reject(new Error(`Timeout on ${type}`));
      }, timeoutMs);
      pending.set(reqId, {
        resolve: (v) => { clearTimeout(timer); resolve(v); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      });
      try {
        ctx.sendToBackend({ type, reqId, chatHint, ...payload });
      } catch (err) {
        clearTimeout(timer);
        pending.delete(reqId);
        reject(err);
      }
    });
  }

  function handleRpcError(type, err, isSilentGet) {
    const isTimeout = /Timeout/i.test(String(err && err.message));
    if (isSilentGet && isTimeout) {
      silentGetFailCount += 1;
      if (silentGetFailCount < 3) return;
    }
    syncWarning = isTimeout
      ? `Backend didn't reply to "${type}". Toggle Silent Director off/on or restart Lumiverse to load v${EXPECTED_BACKEND}.`
      : `Sync error (${type}): ${err && err.message ? err.message : String(err)}`;
    syncWarnUI();
  }

  function checkChatRouteSwitch() {
    const cur = getChatHintFromUrl();
    if (cur && cur !== lastSeenHint) {
      lastSeenHint = cur;
      editingCastId = null;
      rescanNote = '';
      void rpc('sd_get').then(applyStateResponse).catch(() => {});
    }
  }

  // ---------- Chat Top-Bar Button (Chat ONLY, flicker-free across Regen/swipe) ----------
  document.querySelectorAll('#sd_topbar_btn').forEach((el) => el.remove());
  const topBtn = document.createElement('button');
  topBtn.id = 'sd_topbar_btn';
  topBtn.type = 'button';
  topBtn.title = 'Silent Director';
  topBtn.setAttribute('aria-label', 'Silent Director');
  topBtn.setAttribute('aria-expanded', 'false');
  topBtn.innerHTML =
    TOPBAR_ICON_SVG +
    '<span class="sd-tb-badge sd-tb-hidden" id="sd_tb_badge"></span>' +
    '<span class="sd-tb-dot sd-tb-hidden" id="sd_tb_dot"></span>';
  const tbBadgeEl = topBtn.querySelector('#sd_tb_badge');
  const tbDotEl = topBtn.querySelector('#sd_tb_dot');
  let lastBadgeKey = '';

  topBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOpen) closeSheet();
    else openSheet();
  });

  let absentSince = 0;
  let lastMountCheckAt = 0;
  const HIDE_GRACE_MS = 1200;

  function isElementActuallyVisible(el) {
    if (!el || !el.isConnected) return false;
    let cur = el;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (cur.hasAttribute('hidden') || cur.getAttribute('aria-hidden') === 'true') return false;
      const cs = window.getComputedStyle(cur);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') <= 0.08) {
        return false;
      }
      cur = cur.parentElement;
    }
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function hasBottomComposerPresent(allowOccluded) {
    // Recognize both idle textarea/contenteditable AND minimal generating state (stop square button)
    const inputs = document.querySelectorAll('textarea, [contenteditable="true"]');
    for (let i = 0; i < inputs.length; i++) {
      const el = inputs[i];
      if (el.closest('#sd_overlay') || el.closest('#sd_topbar_btn')) continue;
      if (el.closest('[role="search"]') || el.getAttribute('type') === 'search') continue;

      const r = el.getBoundingClientRect();
      if (r.width < 80 || r.height < 18) continue;
      if (r.bottom < window.innerHeight * 0.56 || r.top > window.innerHeight - 2) continue;
      if (!isElementActuallyVisible(el)) continue;

      let container = el.parentElement;
      let hasComposerButtons = false;
      for (let depth = 0; depth < 4 && container && container !== document.body; depth++) {
        const cr = container.getBoundingClientRect();
        if (cr.height > window.innerHeight * 0.42) break;
        if (container.querySelectorAll('button, [role="button"]').length >= 2) {
          hasComposerButtons = true;
          break;
        }
        container = container.parentElement;
      }
      if (!hasComposerButtons) continue;

      if (!allowOccluded && !isOpen && typeof document.elementFromPoint === 'function') {
        const cx = Math.round(Math.max(4, Math.min(window.innerWidth - 4, r.left + r.width * 0.5)));
        const cy = Math.round(Math.max(4, Math.min(window.innerHeight - 4, r.top + Math.min(r.height * 0.5, 22))));
        const hit = document.elementFromPoint(cx, cy);
        if (hit && !hit.closest('#sd_overlay') && !hit.closest('#sd_topbar_btn')) {
          if (hit !== el && !el.contains(hit) && (!container || !container.contains(hit))) continue;
        }
      }
      return { el, rect: r, container };
    }
    return null;
  }

  function isLikelyGenerating() {
    // Lumiverse turns the send button into a stop button or renders streaming aria/data state
    return Boolean(
      document.querySelector(
        'button[aria-label*="Stop" i], button[title*="Stop" i], [data-generating="true"], [data-streaming="true"]',
      ),
    );
  }

  function hideTopBtn() {
    if (isOpen) closeSheet();
    if (topBtn.isConnected) topBtn.remove();
    absentSince = 0;
  }

  function noteAbsentOrHide() {
    // Never yank the icon out mid-generation / regen / swipe!
    if (isLikelyGenerating()) {
      absentSince = 0;
      return;
    }
    const now = Date.now();
    if (!absentSince) {
      absentSince = now;
      return;
    }
    if (now - absentSince >= HIDE_GRACE_MS) {
      hideTopBtn();
    }
  }

  function mountIntoTopBar(force) {
    if (isOpen && !force) return;
    lastMountCheckAt = Date.now();
    checkChatRouteSwitch();

    // Fast path: if topBtn is ALREADY cleanly mounted in a visible top-bar header
    // and the chat composer is still present, do zero DOM writes (prevents all regen flicker!)
    if (!force && topBtn.isConnected && !topBtn.classList.contains('sd-fixed-fallback')) {
      const tr = topBtn.getBoundingClientRect();
      if (
        tr.width >= 20 &&
        tr.height >= 20 &&
        tr.top >= -4 &&
        tr.bottom <= 112 &&
        isElementActuallyVisible(topBtn.parentElement)
      ) {
        const composerQuick = hasBottomComposerPresent(false);
        if (composerQuick || isLikelyGenerating()) {
          absentSince = 0;
          return;
        }
        noteAbsentOrHide();
        return;
      }
    }

    const composer = hasBottomComposerPresent(false);
    if (!composer) {
      if (topBtn.isConnected) noteAbsentOrHide();
      return;
    }

    const candidates = [];
    const nodes = document.querySelectorAll('button, [role="button"], a');
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      if (el === topBtn || el.closest('#sd_overlay') || el.closest('#sd_topbar_btn')) continue;
      if (composer.container && composer.container.contains(el)) continue;

      const r = el.getBoundingClientRect();
      if (r.width < 20 || r.width > 58 || r.height < 20 || r.height > 58) continue;
      if (r.top < -4 || r.top > 68 || r.bottom < 18 || r.bottom > 112) continue;
      if ((r.left + r.right) / 2 < window.innerWidth * 0.45) continue;

      const hasIcon = Boolean(el.querySelector('svg, img')) || (el.textContent || '').trim().length <= 2;
      if (!hasIcon) continue;
      if (!isElementActuallyVisible(el)) continue;

      if (!isOpen && !isLikelyGenerating() && typeof document.elementFromPoint === 'function') {
        const hx = Math.round(Math.max(2, Math.min(window.innerWidth - 2, (r.left + r.right) / 2)));
        const hy = Math.round(Math.max(2, Math.min(window.innerHeight - 2, (r.top + r.bottom) / 2)));
        const hit = document.elementFromPoint(hx, hy);
        if (hit && hit !== el && !el.contains(hit) && !hit.contains(el) && !hit.closest('#sd_overlay')) continue;
      }

      candidates.push({ el, rect: r, cy: (r.top + r.bottom) / 2 });
    }

    if (!candidates.length) {
      if (topBtn.isConnected) noteAbsentOrHide();
      return;
    }

    const rows = [];
    for (const c of candidates) {
      let row = rows.find((grp) => Math.abs(grp[0].cy - c.cy) <= 14);
      if (!row) { row = []; rows.push(row); }
      row.push(c);
    }

    rows.sort((a, b) => {
      const aMulti = a.length >= 2 ? 0 : 1;
      const bMulti = b.length >= 2 ? 0 : 1;
      if (aMulti !== bMulti) return aMulti - bMulti;
      return Math.min(...a.map((x) => x.rect.top)) - Math.min(...b.map((x) => x.rect.top));
    });

    const chosenRow = rows[0];
    chosenRow.sort((a, b) => b.rect.right - a.rect.right);
    const cluster = [chosenRow[0]];
    for (let i = 1; i < chosenRow.length; i++) {
      const prev = cluster[cluster.length - 1];
      const cur = chosenRow[i];
      if (prev.rect.left - cur.rect.right <= 34) cluster.push(cur);
      else break;
    }

    if (cluster.length < 2) {
      if (topBtn.isConnected) noteAbsentOrHide();
      return;
    }

    absentSince = 0;
    const leftmost = cluster[cluster.length - 1];
    let insertBeforeEl = leftmost.el;
    let cur = leftmost.el;
    while (cur && cur.parentElement && cur.parentElement !== document.body) {
      const parentEl = cur.parentElement;
      const sharesNeighbor = cluster.some((c) => c.el !== leftmost.el && parentEl.contains(c.el));
      if (sharesNeighbor) { insertBeforeEl = cur; break; }
      cur = parentEl;
    }

    const parent = insertBeforeEl.parentElement;
    if (!parent) return;

    const parentStyle = window.getComputedStyle(parent);
    const isHorizontalFlex =
      (parentStyle.display === 'flex' || parentStyle.display === 'inline-flex') &&
      (parentStyle.flexDirection === 'row' || parentStyle.flexDirection === '');

    const refColor = window.getComputedStyle(leftmost.el).color;
    if (refColor && topBtn.style.color !== refColor) topBtn.style.color = refColor;

    if (isHorizontalFlex) {
      if (topBtn.classList.contains('sd-fixed-fallback')) topBtn.classList.remove('sd-fixed-fallback');
      if (topBtn.style.top) topBtn.style.top = '';
      if (topBtn.style.left) topBtn.style.left = '';
      const h = `${Math.max(28, Math.min(38, Math.round(leftmost.rect.height)))}px`;
      if (topBtn.style.width !== h) topBtn.style.width = h;
      if (topBtn.style.height !== h) topBtn.style.height = h;
      if (topBtn.parentElement !== parent || topBtn.nextElementSibling !== insertBeforeEl) {
        parent.insertBefore(topBtn, insertBeforeEl);
      }
    } else {
      if (!topBtn.classList.contains('sd-fixed-fallback')) topBtn.classList.add('sd-fixed-fallback');
      const sz = Math.max(28, Math.min(36, Math.round(leftmost.rect.height)));
      const topPx = `${Math.max(4, Math.round(leftmost.rect.top))}px`;
      const leftPx = `${Math.max(8, Math.round(leftmost.rect.left - sz - 4))}px`;
      if (topBtn.style.width !== `${sz}px`) topBtn.style.width = `${sz}px`;
      if (topBtn.style.height !== `${sz}px`) topBtn.style.height = `${sz}px`;
      if (topBtn.style.top !== topPx) topBtn.style.top = topPx;
      if (topBtn.style.left !== leftPx) topBtn.style.left = leftPx;
      if (topBtn.parentElement !== document.body) document.body.appendChild(topBtn);
    }
  }

  function scheduleMount(force) {
    if (isOpen && !force) return;
    if (!force && topBtn.isConnected && Date.now() - lastMountCheckAt < 180) return;
    if (mountRaf !== null) return;
    mountRaf = requestAnimationFrame(() => {
      mountRaf = null;
      mountIntoTopBar(Boolean(force));
    });
  }

  const observer = new MutationObserver((records) => {
    for (let i = 0; i < records.length; i++) {
      const target = records[i].target;
      if (
        target &&
        (target === topBtn ||
          topBtn.contains(target) ||
          (target instanceof Element && target.closest('#sd_overlay')))
      ) continue;
      // Ignore rapid streaming text mutations when topBtn is already safely mounted
      if (records[i].type === 'childList' && topBtn.isConnected && Date.now() - lastMountCheckAt < 220) {
        continue;
      }
      scheduleMount(false);
      break;
    }
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'style', 'hidden', 'aria-hidden', 'data-state'],
  });

  // ---------- Zig-Zag Circuit Dropdown Shell ----------
  document.querySelectorAll('#sd_overlay').forEach((el) => el.remove());
  const overlay = document.createElement('div');
  overlay.id = 'sd_overlay';
  overlay.innerHTML = `
    <div class="sd-dropdown" id="sd_dropdown">
      <div class="sd-head">
        <div class="sd-head-left">
          <span class="sd-title">Silent Director</span>
          <span class="sd-chip-meta">1 Call</span>
        </div>
        <div class="sd-head-right">
          <button type="button" class="sd-theme-btn" id="sd_theme_toggle" data-act="toggleThemeStrip" title="Theme & Glass">${PALETTE_SVG}</button>
          <button type="button" class="sd-close" data-act="close" title="Close">${CLOSE_SVG}</button>
        </div>
      </div>

      <div class="sd-theme-strip sd-hidden" id="sd_theme_strip">
        <div class="sd-row">
          <span class="sd-label">Theme</span>
          <div class="sd-seg" style="max-width:190px;">
            <button type="button" class="sd-seg-btn" data-clarity="clear">Clear</button>
            <button type="button" class="sd-seg-btn" data-clarity="frosted">Frosted</button>
            <button type="button" class="sd-seg-btn" data-clarity="solid">Solid</button>
          </div>
        </div>
        <div class="sd-theme-grid">
          ${THEME_PRESETS.map((t) => `
            <button type="button" class="sd-theme-pill" data-set-theme="${t.id}">
              <span class="sd-swatch" style="background:${t.swatch};"></span>
              <span>${esc(t.label)}</span>
            </button>
          `).join('')}
        </div>
        <div class="sd-row">
          <span class="sd-label">Accent</span>
          <div class="sd-dot-row">
            ${ACCENT_DOTS.map((a) => `
              <button type="button" class="sd-accent-dot" data-set-accent="${a.hex}" title="${esc(a.label)}" style="background:${a.bg};"></button>
            `).join('')}
            <input type="color" class="sd-color-pick" id="sd_accent_picker" value="#f6d4e4" aria-label="Custom accent color" title="Custom accent color" />
          </div>
        </div>
      </div>

      <div class="sd-warn" id="sd_warn"></div>

      <div class="sd-scroll" id="sd_scroll">
        <div class="sd-zigzag">
          <!-- 01: WORLD PULSE (LEFT) -->
          <div class="sd-sec side-left first" id="sd_sec_pulse">
            <i class="sd-node"></i>
            <button type="button" class="sd-sec-head" data-sec="pulse">
              <span class="sd-num">01</span>
              <span class="sd-sec-titles">
                <span class="sd-sec-title">World Pulse</span>
                <span class="sd-sec-sub" id="sd_pulse_sub">reads the scene · throws dice</span>
              </span>
              <span class="sd-sec-pill" id="sd_pulse_pill">AUTO</span>
              <span class="sd-plus">${PLUS_SVG}</span>
            </button>
            <div class="sd-sec-body">
              <div class="sd-row">
                <div>
                  <div class="sd-mini-title">World Pulse</div>
                  <div class="sd-sub">Master toggle — off disables all beats, cast & hold notes.</div>
                </div>
                <button type="button" class="sd-switch" id="sd_world_switch" data-act="toggleWorldEnabled" aria-label="Toggle World Pulse"></button>
              </div>

              <div id="sd_world_controls" style="display:flex;flex-direction:column;gap:8px;">
              <div class="sd-row">
                <span class="sd-label" style="flex:none;">Pace</span>
                <div class="sd-seg" id="sd_interval_seg">
                  <button type="button" class="sd-seg-btn" data-pace="auto">🎲 Auto</button>
                  ${[2, 3, 4, 5, 6].map((n) => `<button type="button" class="sd-seg-btn" data-interval="${n}">${n}</button>`).join('')}
                  <button type="button" class="sd-seg-btn" data-pace="off">Off</button>
                </div>
              </div>

              <div class="sd-row">
                <div>
                  <div class="sd-mini-title" style="font-size:11px;">Bedroom / Quiet Mode</div>
                  <div class="sd-sub">Blocks ALL calls, texts, knocks & NPCs during bedroom/intimate scenes.</div>
                </div>
                <button type="button" class="sd-switch" id="sd_quiet_switch" data-act="toggleQuietGuard" aria-label="Toggle Bedroom Quiet Mode"></button>
              </div>

              <div class="sd-clock-box">
                <div class="sd-row">
                  <span class="sd-sub" id="sd_clock_txt" style="color:var(--sd-text) !important;font-weight:700;">Auto dice ready</span>
                  <span class="sd-scene-tag" id="sd_scene_tag">Neutral</span>
                </div>
                <div class="sd-beat-grid">
                  ${PULSE_META.map((p) => `
                    <button type="button" class="sd-pulse-chip" data-force-kind="${p.id}" title="Optional: override next dice roll with ${esc(p.label)}">
                      <span class="sd-b-head">
                        <span class="sd-b-top">${esc(p.short)}</span>
                        <span class="sd-b-pct" data-pct-for="${p.id}">25%</span>
                      </span>
                      <span class="sd-b-sub">${esc(p.hint)}</span>
                    </button>
                  `).join('')}
                </div>
                <div class="sd-row">
                  <span class="sd-sub" id="sd_dice_hint" style="font-size:9.5px;">Automatic — tap a card only to override.</span>
                  <button type="button" class="sd-action-btn" id="sd_force_btn" data-act="forcePulse">Roll Now</button>
                </div>
              </div>

              <div style="display:flex;flex-direction:column;gap:6px;margin-top:2px;">
                <div class="sd-row">
                  <div style="display:flex;align-items:center;gap:5px;min-width:0;">
                    <span class="sd-label">Recurring NPCs</span>
                    <span class="sd-chat-scope" id="sd_chat_scope">This chat</span>
                  </div>
                </div>
                <div class="sd-row-wrap" style="justify-content:flex-start;">
                  <button type="button" class="sd-ghost-btn" id="sd_autodetect_btn" data-act="toggleAutoDetect">Auto-Read: On</button>
                  <button type="button" class="sd-ghost-btn" id="sd_cast_include_btn" data-act="toggleIncludeCast">Roster: On</button>
                  <button type="button" class="sd-ghost-btn" id="sd_npc_list_btn" data-act="toggleNpcList">List (0)</button>
                  <button type="button" class="sd-ghost-btn" id="sd_cast_toggle_btn" data-act="toggleCastForm">+ Add</button>
                </div>

                <!-- Inline Editable NPC List Panel -->
                <div class="sd-npc-panel" id="sd_npc_panel">
                  <div class="sd-row">
                    <span class="sd-label" style="color:var(--sd-accent) !important;">Scanned & Pinned NPCs</span>
                    <div style="display:flex;align-items:center;gap:5px;">
                      <button type="button" class="sd-ghost-btn" id="sd_rescan_btn" data-act="rescanNpcs">Rescan</button>
                      <button type="button" class="sd-ghost-btn off" data-act="toggleNpcList">Close</button>
                    </div>
                  </div>
                  <div class="sd-npc-list-meta" id="sd_npc_scan_meta">Not scanned yet — send 1 reply in this chat.</div>
                  <div id="sd_npc_list_rows" style="display:flex;flex-direction:column;gap:6px;"></div>
                  <div class="sd-dismissed-box sd-hidden" id="sd_dismissed_box">
                    <div class="sd-row">
                      <span class="sd-label" style="font-size:8.5px;">Hidden Auto-Scans</span>
                      <button type="button" class="sd-ghost-btn off" data-act="resetDismissed">Restore all</button>
                    </div>
                    <div class="sd-row-wrap" id="sd_dismissed_chips"></div>
                  </div>
                </div>

                <!-- Add New NPC Form -->
                <div class="sd-form" id="sd_cast_form">
                  <div class="sd-row" style="gap:5px;">
                    <input type="text" class="sd-input" id="sd_cast_name" maxlength="28" placeholder="Name (e.g. Soap, Price)" style="flex:1;" />
                    <select class="sd-input" id="sd_cast_status" style="width:102px;flex:none;padding:6px;">
                      <option value="offscreen">Off-Screen</option>
                      <option value="active">In Play</option>
                      <option value="muted">Muted</option>
                    </select>
                  </div>
                  <input type="text" class="sd-input" id="sd_cast_tie" maxlength="120" placeholder="Relationship / vibe (e.g. dry coworker, ribs them)" />
                  <div class="sd-row" style="gap:5px;">
                    <button type="button" class="sd-action-btn on" style="flex:1;" data-act="saveCast">Save to This Chat</button>
                    <button type="button" class="sd-ghost-btn" data-act="toggleCastForm">Cancel</button>
                  </div>
                </div>

                <div class="sd-row-wrap" id="sd_cast_chips"></div>
              </div>
              </div>
            </div>
          </div>

          <div class="sd-elbow l2r"></div>

          <!-- 02: DIRECTOR DIALS (RIGHT) -->
          <div class="sd-sec side-right" id="sd_sec_dials">
            <i class="sd-node"></i>
            <button type="button" class="sd-sec-head" data-sec="dials">
              <span class="sd-plus">${PLUS_SVG}</span>
              <span class="sd-sec-pill sd-hidden" id="sd_dials_pill">0</span>
              <span class="sd-sec-titles">
                <span class="sd-sec-title">Director Dials</span>
                <span class="sd-sec-sub">world · pacing · templates · whisper</span>
              </span>
              <span class="sd-num">02</span>
            </button>
            <div class="sd-sec-body">
              <span class="sd-label">Living World (One-Turn)</span>
              <div class="sd-grid">
                ${WORLD_DIALS.map((d) => `
                  <button type="button" class="sd-dial" data-dial="${d.id}">
                    <span class="sd-dial-top"><span>${d.icon}</span><span>${esc(d.label)}</span></span>
                    <span class="sd-dial-desc">${esc(d.desc)}</span>
                  </button>
                `).join('')}
              </div>

              <span class="sd-label" style="margin-top:2px;">Pacing & Tone</span>
              <div class="sd-grid">
                ${PACING_DIALS.map((d) => `
                  <button type="button" class="sd-dial" data-dial="${d.id}">
                    <span class="sd-dial-top"><span>${d.icon}</span><span>${esc(d.label)}</span></span>
                    <span class="sd-dial-desc">${esc(d.desc)}</span>
                  </button>
                `).join('')}
              </div>

              <div class="sd-row" style="margin-top:2px;">
                <span class="sd-label">My Templates</span>
                <button type="button" class="sd-ghost-btn" id="sd_new_toggle" data-act="toggleNewForm">+ New</button>
              </div>
              <div class="sd-form" id="sd_new_form">
                <div class="sd-row" style="gap:5px;">
                  <input type="text" class="sd-input sd-icon-inp" id="sd_new_icon" maxlength="4" value="✨" aria-label="Icon" />
                  <input type="text" class="sd-input" id="sd_new_label" maxlength="32" placeholder="Label (e.g. No Time-Skip)" />
                </div>
                <input type="text" class="sd-input" id="sd_new_inst" maxlength="320" placeholder="Hidden OOC instruction to inject…" />
                <div class="sd-row" style="gap:5px;">
                  <button type="button" class="sd-action-btn on" style="flex:1;" data-act="saveCustomDial">Save</button>
                  <button type="button" class="sd-ghost-btn" data-act="toggleNewForm">Cancel</button>
                </div>
              </div>
              <div class="sd-grid" id="sd_custom_grid"></div>

              <span class="sd-label" style="margin-top:2px;">Secret Whisper</span>
              <input type="text" class="sd-input" id="sd_whisper" maxlength="280" placeholder="One-line stage direction for next reply…" />

              <div class="sd-row" style="gap:5px;">
                <div class="sd-seg">
                  <button type="button" class="sd-seg-btn" data-mode="once">One-Turn</button>
                  <button type="button" class="sd-seg-btn" data-mode="sticky">Sticky</button>
                </div>
                <button type="button" class="sd-ghost-btn" id="sd_clear_btn" data-act="clear">Clear</button>
              </div>
            </div>
          </div>

          <div class="sd-elbow r2l"></div>

          <!-- 03: ANTI-SLOP SHIELD (LEFT) -->
          <div class="sd-sec side-left" id="sd_sec_antislop">
            <i class="sd-node"></i>
            <button type="button" class="sd-sec-head" data-sec="antislop">
              <span class="sd-num">03</span>
              <span class="sd-sec-titles">
                <span class="sd-sec-title">Anti-Slop</span>
                <span class="sd-sec-sub">persistent shield · custom bans</span>
              </span>
              <span class="sd-sec-pill sd-hidden" id="sd_slop_pill">ON</span>
              <span class="sd-plus">${PLUS_SVG}</span>
            </button>
            <div class="sd-sec-body">
              <div class="sd-row">
                <div>
                  <div class="sd-mini-title">Anti-Slop Shield</div>
                  <div class="sd-sub">Stays active even after one-turn dials reset.</div>
                </div>
                <button type="button" class="sd-switch" id="sd_slop_switch" data-act="toggleSlop" aria-label="Toggle Anti-Slop Shield"></button>
              </div>

              <div class="sd-seg">
                <button type="button" class="sd-seg-btn" data-level="light">Light</button>
                <button type="button" class="sd-seg-btn" data-level="strict">Strict</button>
                <button type="button" class="sd-seg-btn" data-level="custom">Custom</button>
              </div>
              <p class="sd-sub" id="sd_slop_desc"></p>

              <span class="sd-label" style="margin-top:2px;">Custom Banned Words</span>
              <div class="sd-row" style="gap:5px;">
                <input type="text" class="sd-input" id="sd_ban_input" maxlength="80" placeholder="e.g. ministrations, predatory…" />
                <button type="button" class="sd-action-btn" data-act="addBan">Add</button>
              </div>
              <div class="sd-row-wrap" id="sd_ban_chips"></div>
              <div id="sd_suggest_wrap" style="display:flex;flex-direction:column;gap:4px;">
                <span class="sd-label">Quick Add</span>
                <div class="sd-row-wrap" id="sd_suggest_chips"></div>
              </div>
            </div>
          </div>

          <button type="button" class="sd-preview-toggle sd-hidden" id="sd_preview_toggle" data-act="togglePreview">Show Prompt Preview</button>
          <div class="sd-preview sd-hidden" id="sd_preview"></div>
          <div class="sd-tail"></div>
        </div>
      </div>

      <div class="sd-footer">
        <div class="sd-footer-bar">
          <button type="button" class="sd-footer-status" id="sd_footer_status" data-act="footerJump">DICE: AUTO</button>
          <button type="button" class="sd-footer-btn" id="sd_footer_btn" data-act="footerAction">HIDE ↑</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const dropdownEl = overlay.querySelector('#sd_dropdown');
  const themeToggleBtn = overlay.querySelector('#sd_theme_toggle');
  const themeStripEl = overlay.querySelector('#sd_theme_strip');
  const accentPickerEl = overlay.querySelector('#sd_accent_picker');
  const warnEl = overlay.querySelector('#sd_warn');
  const secPulseEl = overlay.querySelector('#sd_sec_pulse');
  const secDialsEl = overlay.querySelector('#sd_sec_dials');
  const secSlopEl = overlay.querySelector('#sd_sec_antislop');

  const pulseSubEl = overlay.querySelector('#sd_pulse_sub');
  const pulsePillEl = overlay.querySelector('#sd_pulse_pill');
  const worldSwitchEl = overlay.querySelector('#sd_world_switch');
  const worldControlsEl = overlay.querySelector('#sd_world_controls');
  const quietSwitchEl = overlay.querySelector('#sd_quiet_switch');
  const clockTxtEl = overlay.querySelector('#sd_clock_txt');
  const sceneTagEl = overlay.querySelector('#sd_scene_tag');
  const diceHintEl = overlay.querySelector('#sd_dice_hint');
  const forceBtnEl = overlay.querySelector('#sd_force_btn');
  const chatScopeEl = overlay.querySelector('#sd_chat_scope');
  const autoDetectBtn = overlay.querySelector('#sd_autodetect_btn');
  const castIncludeBtn = overlay.querySelector('#sd_cast_include_btn');
  const npcListBtn = overlay.querySelector('#sd_npc_list_btn');
  const castToggleBtn = overlay.querySelector('#sd_cast_toggle_btn');
  const npcPanelEl = overlay.querySelector('#sd_npc_panel');
  const npcScanMetaEl = overlay.querySelector('#sd_npc_scan_meta');
  const npcListRowsEl = overlay.querySelector('#sd_npc_list_rows');
  const rescanBtnEl = overlay.querySelector('#sd_rescan_btn');
  const dismissedBoxEl = overlay.querySelector('#sd_dismissed_box');
  const dismissedChipsEl = overlay.querySelector('#sd_dismissed_chips');
  const castFormEl = overlay.querySelector('#sd_cast_form');
  const castNameEl = overlay.querySelector('#sd_cast_name');
  const castStatusEl = overlay.querySelector('#sd_cast_status');
  const castTieEl = overlay.querySelector('#sd_cast_tie');
  const castChipsEl = overlay.querySelector('#sd_cast_chips');

  const dialsPillEl = overlay.querySelector('#sd_dials_pill');
  const newToggleBtn = overlay.querySelector('#sd_new_toggle');
  const newFormEl = overlay.querySelector('#sd_new_form');
  const newIconEl = overlay.querySelector('#sd_new_icon');
  const newLabelEl = overlay.querySelector('#sd_new_label');
  const newInstEl = overlay.querySelector('#sd_new_inst');
  const customGridEl = overlay.querySelector('#sd_custom_grid');
  const whisperEl = overlay.querySelector('#sd_whisper');
  const clearBtnEl = overlay.querySelector('#sd_clear_btn');

  const slopPillEl = overlay.querySelector('#sd_slop_pill');
  const slopSwitchEl = overlay.querySelector('#sd_slop_switch');
  const slopDescEl = overlay.querySelector('#sd_slop_desc');
  const banInputEl = overlay.querySelector('#sd_ban_input');
  const banChipsEl = overlay.querySelector('#sd_ban_chips');
  const suggestChipsEl = overlay.querySelector('#sd_suggest_chips');

  const previewToggleEl = overlay.querySelector('#sd_preview_toggle');
  const previewEl = overlay.querySelector('#sd_preview');
  const footerStatusEl = overlay.querySelector('#sd_footer_status');
  const footerBtnEl = overlay.querySelector('#sd_footer_btn');

  function placeDropdown() {
    const vvH = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    let top = 54;
    if (topBtn.isConnected) {
      const r = topBtn.getBoundingClientRect();
      if (r.bottom > 0 && r.bottom < vvH * 0.4) top = Math.round(r.bottom + 8);
    }
    top = Math.max(46, Math.min(vvH - 180, top));
    dropdownEl.style.top = `${top}px`;
    dropdownEl.style.right = '10px';
    dropdownEl.style.maxHeight = `${Math.max(200, Math.round(vvH - top - 14))}px`;
  }

  function armedCount() {
    return state.activeDials.length + (state.whisper.trim() ? 1 : 0);
  }

  function syncThemeUI() {
    const tp = state.themePrefs || { theme: 'glass', clarity: 'frosted', accent: '' };
    const preset = THEME_PRESETS.find((t) => t.id === tp.theme) || THEME_PRESETS[0];
    overlay.setAttribute('data-theme', preset.id);
    overlay.setAttribute('data-clarity', tp.clarity || 'frosted');

    const activeAccent = tp.accent || preset.accent;
    const rgb = hexToRgbTuple(activeAccent);
    const ink = tp.accent ? contrastInkForHex(tp.accent) : preset.ink;

    if (tp.accent && rgb) {
      overlay.style.setProperty('--sd-accent', tp.accent);
      overlay.style.setProperty('--sd-accent-rgb', `${rgb[0]}, ${rgb[1]}, ${rgb[2]}`);
      overlay.style.setProperty('--sd-accent-ink', ink);
    } else {
      overlay.style.removeProperty('--sd-accent');
      overlay.style.removeProperty('--sd-accent-rgb');
      overlay.style.removeProperty('--sd-accent-ink');
    }

    if (rgb) {
      topBtn.style.setProperty('--sd-accent', activeAccent);
      topBtn.style.setProperty('--sd-accent-rgb', `${rgb[0]}, ${rgb[1]}, ${rgb[2]}`);
      topBtn.style.setProperty('--sd-accent-ink', ink);
    }

    themeToggleBtn.classList.toggle('on', showThemeStrip);
    themeStripEl.classList.toggle('sd-hidden', !showThemeStrip);

    overlay.querySelectorAll('[data-set-theme]').forEach((b) => {
      b.classList.toggle('on', b.dataset.setTheme === preset.id);
    });
    overlay.querySelectorAll('[data-clarity]').forEach((b) => {
      b.classList.toggle('on', b.dataset.clarity === (tp.clarity || 'frosted'));
    });
    overlay.querySelectorAll('[data-set-accent]').forEach((b) => {
      b.classList.toggle('on', (b.dataset.setAccent || '').toLowerCase() === (tp.accent || '').toLowerCase());
    });
    if (document.activeElement !== accentPickerEl) {
      accentPickerEl.value = activeAccent;
    }
  }

  async function pushTheme(patch) {
    state.themePrefs = { ...state.themePrefs, ...patch };
    saveThemeLocal();
    syncThemeUI();
    try {
      const res = await rpc('sd_set_theme', { themePrefs: state.themePrefs });
      if (res && res.state && res.state.themePrefs) {
        state.themePrefs = res.state.themePrefs;
        saveThemeLocal();
      }
      syncThemeUI();
    } catch {}
  }

  function syncWarnUI() {
    if (syncWarning) {
      warnEl.textContent = syncWarning;
      warnEl.classList.add('show');
    } else {
      warnEl.textContent = '';
      warnEl.classList.remove('show');
    }
  }

  function syncTopBarBadge() {
    const n = armedCount();
    const lw = state.livingWorld;
    const ps = state.pulseStatus;
    const activeAnything = (lw.worldEnabled && lw.autoPulse) || state.antiSlop.enabled;
    const nextKey = n > 0 ? `b:${n}` : ps.forcePulse ? 'b:!' : activeAnything ? 'd' : '';

    if (nextKey !== lastBadgeKey) {
      lastBadgeKey = nextKey;
      if (nextKey.startsWith('b:')) {
        tbBadgeEl.textContent = nextKey.slice(2);
        tbBadgeEl.classList.remove('sd-tb-hidden');
        tbDotEl.classList.add('sd-tb-hidden');
      } else if (nextKey === 'd') {
        tbBadgeEl.classList.add('sd-tb-hidden');
        tbDotEl.classList.remove('sd-tb-hidden');
      } else {
        tbBadgeEl.classList.add('sd-tb-hidden');
        tbDotEl.classList.add('sd-tb-hidden');
      }
    }
    topBtn.classList.toggle('open', isOpen);
    topBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  }

  function syncSectionsUI() {
    secPulseEl.classList.toggle('open', openSections.has('pulse'));
    secDialsEl.classList.toggle('open', openSections.has('dials'));
    secSlopEl.classList.toggle('open', openSections.has('antislop'));

    secPulseEl.classList.toggle('active', state.livingWorld.worldEnabled && (state.livingWorld.autoPulse || state.pulseStatus.forcePulse));
    secDialsEl.classList.toggle('active', armedCount() > 0);
    secSlopEl.classList.toggle('active', state.antiSlop.enabled);
  }

  function renderNpcListPanel() {
    const lw = state.livingWorld;
    const ss = state.scanStatus || DEFAULT_SCAN_STATUS;
    const cast = Array.isArray(lw.cast) ? lw.cast : [];
    const total = cast.length;

    npcListBtn.textContent = `List (${total})`;
    npcListBtn.classList.toggle('on', showNpcList);
    npcPanelEl.classList.toggle('open', showNpcList);

    if (!showNpcList) return;

    rescanBtnEl.style.opacity = ss.canRescan ? '1' : '0.6';
    const quietHint = state.pulseStatus.heldByQuiet ? ' · Quiet Mode holding in scene.' : '';
    if (rescanNote) {
      npcScanMetaEl.textContent = `${rescanNote}${quietHint}`;
    } else if (ss.lastScanAt) {
      const autoCount = cast.filter((m) => m.source === 'auto').length;
      const pinCount = cast.filter((m) => m.source !== 'auto').length;
      const skipParts = [];
      if (ss.mainChar) skipParts.push(`{{char}}: ${ss.mainChar}`);
      if (ss.mainUser) skipParts.push(`{{user}}: ${ss.mainUser}`);
      const skipNote = skipParts.length ? ` · skipped ${skipParts.join(', ')}` : '';
      npcScanMetaEl.textContent =
        `Last scan ${formatAgo(ss.lastScanAt)} (${ss.msgCount} msgs${ss.charsCount ? `, ${ss.charsCount >= 1000 ? (ss.charsCount / 1000).toFixed(1) + 'k' : ss.charsCount}ch` : ''}) · ${autoCount} auto, ${pinCount} pinned${skipNote}${quietHint}`;
    } else {
      const autoCount = cast.filter((m) => m.source === 'auto').length;
      const pinCount = cast.filter((m) => m.source !== 'auto').length;
      npcScanMetaEl.textContent =
        `${autoCount} auto, ${pinCount} pinned · send 1 reply in this chat to auto-scan${quietHint}`;
    }

    if (!cast.length) {
      npcListRowsEl.innerHTML = `<span class="sd-sub">Nothing scanned or added in this chat yet. Send a reply or tap <b>+ Add</b>.</span>`;
    } else {
      npcListRowsEl.innerHTML = cast
        .map((m) => {
          const isAuto = m.source === 'auto';
          const badge = isAuto
            ? `<span class="sd-auto-tag">AUTO</span>`
            : `<span class="sd-pin-tag">PINNED</span>`;
          const stLabel = m.status === 'active' ? 'In Play' : m.status === 'offscreen' ? 'Off' : 'Muted';

          if (editingCastId === m.id) {
            return `
              <div class="sd-npc-card editing" data-npc-card="${esc(m.id)}" style="gap:6px;">
                <div class="sd-row">
                  <span class="sd-label" style="color:var(--sd-accent) !important;">${isAuto ? 'Fix & Pin NPC' : 'Edit NPC'}</span>
                  ${badge}
                </div>
                <input type="text" class="sd-input" id="sd_edit_name" maxlength="28" value="${esc(m.name)}" placeholder="Name" />
                <div class="sd-row" style="gap:6px;">
                  <select class="sd-input" id="sd_edit_status" style="flex:1;padding:6px 8px;">
                    <option value="active"${m.status === 'active' ? ' selected' : ''}>In Play</option>
                    <option value="offscreen"${m.status === 'offscreen' ? ' selected' : ''}>Off-Screen</option>
                    <option value="muted"${m.status === 'muted' ? ' selected' : ''}>Muted</option>
                  </select>
                  <button type="button" class="sd-action-btn on" data-save-edit="${esc(m.id)}">${isAuto ? 'Save & Pin' : 'Save'}</button>
                  <button type="button" class="sd-ghost-btn off" data-act="cancelEditCast">Cancel</button>
                </div>
                <input type="text" class="sd-input" id="sd_edit_tie" maxlength="120" value="${esc(m.tie || '')}" placeholder="Optional note (blank = uses chat & lorebook)" />
                ${isAuto && m.evidence ? `<div class="sd-npc-snippet">Found in: "${esc(m.evidence)}"</div>` : ''}
              </div>
            `;
          }

          let detailHtml = '';
          if (m.tie) {
            detailHtml += `<div class="sd-npc-detail">${esc(m.tie)}</div>`;
          } else if (isAuto) {
            const hitsTxt = m.hits > 1 ? ` · ${m.hits}×` : '';
            const cueTxt = m.cue ? m.cue : 'detected in chat';
            detailHtml += `<div class="sd-npc-detail">Why: ${esc(cueTxt)}${hitsTxt} (no tie saved — tap Edit)</div>`;
          } else {
            detailHtml += `<div class="sd-npc-detail" style="opacity:0.6;">No relationship note — tap Edit to add one.</div>`;
          }
          if (isAuto && m.evidence) {
            detailHtml += `<div class="sd-npc-snippet">"${esc(m.evidence)}"</div>`;
          }

          return `
            <div class="sd-npc-card" data-npc-card="${esc(m.id)}">
              <div class="sd-npc-card-top">
                <div class="sd-npc-card-id">
                  <span class="sd-npc-name">${esc(m.name)}</span>
                  ${badge}
                  <button type="button" class="sd-npc-status-pill ${m.status}" data-cycle-cast="${esc(m.id)}" title="Tap to cycle In Play / Off / Muted">${stLabel}</button>
                </div>
                <div class="sd-npc-actions">
                  <button type="button" class="sd-ghost-btn" data-edit-cast="${esc(m.id)}">Edit</button>
                  <button type="button" class="sd-ghost-btn danger" data-del-cast="${esc(m.id)}" title="${isAuto ? 'Hide wrong auto-scan' : 'Remove NPC'}">${isAuto ? 'Hide' : 'Del'}</button>
                </div>
              </div>
              ${detailHtml}
            </div>
          `;
        })
        .join('');
    }

    const hiddenNames = Array.isArray(lw.dismissedNames) ? lw.dismissedNames : [];
    if (hiddenNames.length > 0) {
      dismissedBoxEl.classList.remove('sd-hidden');
      dismissedChipsEl.innerHTML = hiddenNames
        .map(
          (nm) =>
            `<button type="button" class="sd-chip suggest" data-restore-one="${esc(nm)}" title="Restore ${esc(nm)}">+ ${esc(nm)}</button>`,
        )
        .join('');
    } else {
      dismissedBoxEl.classList.add('sd-hidden');
      dismissedChipsEl.innerHTML = '';
    }
  }

  function syncPulseUI() {
    const lw = state.livingWorld;
    const ps = state.pulseStatus;
    worldSwitchEl.classList.toggle('on', lw.worldEnabled);
    worldControlsEl.classList.toggle('sd-dimmed', !lw.worldEnabled);
    quietSwitchEl.classList.toggle('on', lw.quietGuard);

    const activeNpcCount = lw.cast.filter((m) => m.status !== 'muted').length;

    if (!lw.worldEnabled) {
      pulsePillEl.textContent = 'OFF';
    } else if (ps.forcePulse) {
      pulsePillEl.textContent = '1X';
    } else if (!lw.autoPulse) {
      pulsePillEl.textContent = 'MANUAL';
    } else if (ps.heldByQuiet) {
      pulsePillEl.textContent = 'HOLD';
    } else if (lw.intervalMode === 'auto') {
      pulsePillEl.textContent = ps.nextChancePct === 0 ? 'COOL' : `${ps.nextChancePct}%`;
    } else {
      pulsePillEl.textContent = `${ps.turnCount}/${lw.interval}`;
    }

    pulseSubEl.textContent = !lw.worldEnabled
      ? 'disabled — no beats or cast'
      : ps.heldByQuiet
        ? 'bedroom mode · no interruptions'
        : lw.autoPulse
          ? `${activeNpcCount} NPC · ${lw.intervalMode === 'auto' ? 'smart dice' : `every ${lw.interval} replies`}`
          : `${activeNpcCount} NPC · manual roll only`;

    overlay.querySelectorAll('[data-pace]').forEach((b) => {
      const p = b.dataset.pace;
      b.classList.toggle('on', p === 'off' ? !lw.autoPulse : lw.autoPulse && lw.intervalMode === 'auto');
    });
    overlay.querySelectorAll('[data-interval]').forEach((b) => {
      b.classList.toggle('on', lw.autoPulse && lw.intervalMode === 'fixed' && Number(b.dataset.interval) === lw.interval);
    });

    if (ps.forcePulse) {
      const label = ps.forcedKind ? PULSE_NAME[ps.forcedKind] || 'Dice Roll' : 'Random Dice Roll';
      clockTxtEl.textContent = `Override next reply: ${label}`;
    } else if (!lw.autoPulse) {
      clockTxtEl.textContent = 'Auto dice off';
    } else if (ps.heldByQuiet) {
      clockTxtEl.textContent = 'Paused — private / bedroom scene';
    } else if (lw.intervalMode === 'auto') {
      const lastBit = ps.lastPulseKind ? ` · Last: ${PULSE_NAME[ps.lastPulseKind]}` : '';
      clockTxtEl.textContent = ps.nextChancePct === 0 ? `Cooldown — skips next reply${lastBit}` : `Next reply: ~${ps.nextChancePct}% chance to roll${lastBit}`;
    } else {
      const lastBit = ps.lastPulseKind ? ` · Last: ${PULSE_NAME[ps.lastPulseKind]}` : '';
      clockTxtEl.textContent = `Rolls in ${ps.turnsLeft} ${ps.turnsLeft === 1 ? 'reply' : 'replies'}${lastBit}`;
    }

    const mode = ps.lastSceneMode || 'neutral';
    sceneTagEl.textContent = SCENE_LABELS[mode] || 'Neutral';
    sceneTagEl.className = `sd-scene-tag${mode !== 'neutral' ? ` ${mode}` : ''}`;

    const pctMap = ps.dicePct || {};
    overlay.querySelectorAll('[data-force-kind]').forEach((b) => {
      const k = b.dataset.forceKind;
      const isForced = ps.forcePulse && ps.forcedKind === k;
      b.classList.toggle('forced', isForced);
      b.classList.toggle('held', !isForced && Boolean(ps.heldByQuiet));
      const pctEl = b.querySelector(`[data-pct-for="${k}"]`);
      if (pctEl) pctEl.textContent = isForced ? 'NEXT' : ps.heldByQuiet ? 'HOLD' : `${pctMap[k] ?? 25}%`;
    });

    forceBtnEl.classList.toggle('on', ps.forcePulse);
    forceBtnEl.textContent = ps.forcePulse ? (ps.forcedKind ? 'Override ✓' : 'Rolling ✓') : 'Roll Now';
    diceHintEl.textContent = ps.heldByQuiet
      ? 'Quiet Mode holds auto beats; tap only to force.'
      : 'Automatic — tap a card only to override.';

    chatScopeEl.textContent = state.chatLabel ? `This chat · ${state.chatLabel}` : 'This chat only';

    autoDetectBtn.textContent = lw.autoDetectNpcs ? 'Auto-Read: On' : 'Auto-Read: Off';
    autoDetectBtn.classList.toggle('off', !lw.autoDetectNpcs);
    castIncludeBtn.textContent = lw.includeCast ? 'Roster: On' : 'Roster: Off';
    castIncludeBtn.classList.toggle('off', !lw.includeCast);
    castToggleBtn.textContent = showCastForm ? 'Close' : '+ Add';
    castFormEl.classList.toggle('open', showCastForm);

    renderNpcListPanel();

    // Hide duplicate compact chips underneath while the detailed NPC List is open
    if (showNpcList) {
      castChipsEl.classList.add('sd-hidden');
    } else {
      castChipsEl.classList.remove('sd-hidden');
      if (!lw.cast.length) {
        const hiddenHint = lw.dismissedCount > 0 ? ` (${lw.dismissedCount} hidden in List)` : '';
        castChipsEl.innerHTML = `<span class="sd-sub">${
          lw.autoDetectNpcs
            ? `Auto-Read scans this chat as you play${hiddenHint}. Tap <b>List</b> to inspect or <b>+ Add</b> to pin.`
            : `No NPCs saved yet${hiddenHint}. Tap <b>+ Add</b> to pin one here.`
        }</span>`;
      } else {
        castChipsEl.innerHTML = lw.cast
          .map((m) => {
            const stLabel = m.status === 'active' ? 'In Play' : m.status === 'offscreen' ? 'Off' : 'Muted';
            const autoTag = m.source === 'auto' ? `<span class="sd-auto-tag">AUTO</span>` : '';
            const tip = m.source === 'auto'
              ? `${m.name} (${m.cue || 'auto-read'}) — tap to cycle or open List to edit`
              : `${m.tie || m.name} — tap to cycle In Play / Off / Muted`;
            return `
              <span class="sd-cast-chip ${m.status}" role="button" tabindex="0" data-cycle-cast="${esc(m.id)}" title="${esc(tip)}">
                <span>${esc(m.name)}</span>
                ${autoTag}
                <span class="sd-cast-state">${stLabel}</span>
                <button type="button" class="sd-x" data-del-cast="${esc(m.id)}" title="Remove from this chat">×</button>
              </span>
            `;
          })
          .join('');
      }
    }
  }

  function syncDialsUI() {
    const n = armedCount();
    dialsPillEl.classList.toggle('sd-hidden', n <= 0);
    dialsPillEl.textContent = state.sticky ? `${n} LOCK` : String(n);

    newFormEl.classList.toggle('open', showNewForm);
    newToggleBtn.textContent = showNewForm ? 'Close' : '+ New';

    const customs = Array.isArray(state.customDials) ? state.customDials : [];
    customGridEl.classList.toggle('sd-hidden', !customs.length);
    customGridEl.innerHTML = customs
      .map(
        (d) => `
        <div class="sd-dial is-custom${state.activeDials.includes(d.id) ? ' on' : ''}" role="button" tabindex="0" data-dial="${esc(d.id)}">
          <button type="button" class="sd-dial-del" data-del-custom="${esc(d.id)}" title="Delete template">×</button>
          <span class="sd-dial-top"><span>${esc(d.icon || '✨')}</span><span>${esc(d.label)}</span></span>
          <span class="sd-dial-desc">${esc(d.instruction)}</span>
        </div>
      `,
      )
      .join('');

    overlay.querySelectorAll('[data-dial]').forEach((b) => {
      b.classList.toggle('on', state.activeDials.includes(b.dataset.dial));
    });
    overlay.querySelectorAll('[data-mode]').forEach((b) => {
      b.classList.toggle('on', b.dataset.mode === (state.sticky ? 'sticky' : 'once'));
    });

    if (document.activeElement !== whisperEl) whisperEl.value = state.whisper;
    clearBtnEl.disabled = n === 0 && !state.pulseStatus.forcePulse;
  }

  function syncAntiSlopUI() {
    const cfg = state.antiSlop;
    slopPillEl.classList.toggle('sd-hidden', !cfg.enabled);
    slopPillEl.textContent = cfg.level.toUpperCase();
    slopSwitchEl.classList.toggle('on', cfg.enabled);

    overlay.querySelectorAll('[data-level]').forEach((b) => {
      b.classList.toggle('on', b.dataset.level === cfg.level);
    });

    slopDescEl.textContent =
      cfg.level === 'strict'
        ? 'Blocks clichés plus stock body-language tags (growled, purred, predatory, eyes darkened, ministrations).'
        : cfg.level === 'custom'
          ? 'Only enforces your custom banned phrases list below.'
          : 'Blocks common AI clichés (smell of ozone, white knuckles, breath hitched, not X but Y).';

    banChipsEl.innerHTML = cfg.customBans.length
      ? cfg.customBans
          .map((w, i) => `<button type="button" class="sd-chip" data-rm-ban="${i}" title="Remove">${esc(w)} ×</button>`)
          .join('')
      : `<span class="sd-sub">No custom bans yet.</span>`;

    const lowerSet = new Set(cfg.customBans.map((x) => x.toLowerCase()));
    const remaining = QUICK_BAN_SUGGESTIONS.filter((s) => !lowerSet.has(s.toLowerCase()));
    const wrap = overlay.querySelector('#sd_suggest_wrap');
    if (wrap) wrap.classList.toggle('sd-hidden', !remaining.length);
    suggestChipsEl.innerHTML = remaining
      .map((s) => `<button type="button" class="sd-chip suggest" data-add-suggest="${esc(s)}">+ ${esc(s)}</button>`)
      .join('');
  }

  function syncPreviewAndFooter() {
    const hasPreview = Boolean(preview.trim());
    previewToggleEl.classList.toggle('sd-hidden', !hasPreview);
    previewToggleEl.textContent = showPreview ? 'Hide Prompt Preview' : 'Show Prompt Preview';
    previewEl.classList.toggle('sd-hidden', !(hasPreview && showPreview));
    previewEl.textContent = preview;

    const n = armedCount();
    const lw = state.livingWorld;
    const ps = state.pulseStatus;
    const parts = [];
    if (n > 0) parts.push(`${n} ARMED${state.sticky ? ' LOCK' : ''}`);
    if (ps.forcePulse) {
      parts.push(`OVERRIDE: ${(ps.forcedKind ? PULSE_NAME[ps.forcedKind] : 'DICE ROLL').toUpperCase()}`);
    } else if (!lw.worldEnabled) {
      parts.push('WORLD OFF');
    } else if (!lw.autoPulse) {
      parts.push('MANUAL');
    } else if (ps.heldByQuiet) {
      parts.push('BEDROOM · HOLD');
    } else if (lw.intervalMode === 'auto') {
      parts.push(`DICE: ${ps.nextChancePct === 0 ? 'COOL' : ps.nextChancePct + '%'} · ${(SCENE_LABELS[ps.lastSceneMode] || 'NEUTRAL').toUpperCase()}`);
    } else {
      parts.push(`ROLL ${ps.turnCount}/${lw.interval} · ${(SCENE_LABELS[ps.lastSceneMode] || 'NEUTRAL').toUpperCase()}`);
    }
    if (state.antiSlop.enabled) parts.push('SHIELD');

    footerStatusEl.textContent = parts.join(' · ');
    const canClear = n > 0 || ps.forcePulse;
    footerBtnEl.textContent = canClear ? 'CLEAR ↺' : 'HIDE ↑';
    footerBtnEl.title = canClear ? 'Clear armed dials & manual override' : 'Close dropdown';
  }

  function syncAll() {
    syncThemeUI();
    syncWarnUI();
    syncTopBarBadge();
    syncSectionsUI();
    syncPulseUI();
    syncDialsUI();
    syncAntiSlopUI();
    syncPreviewAndFooter();
  }

  function applyStateResponse(res) {
    if (res && typeof res.rescanNote === 'string') rescanNote = res.rescanNote;
    if (res && res.state) mergeIncomingState(res.state);
    if (res && typeof res.preview === 'string') preview = res.preview;
    syncAll();
  }

  async function pushDials(patch) {
    state = { ...state, ...patch };
    syncAll();
    try {
      const res = await rpc('sd_set_dials', {
        activeDials: state.activeDials,
        whisper: state.whisper,
        sticky: state.sticky,
      });
      applyStateResponse(res);
    } catch (err) { handleRpcError('sd_set_dials', err); }
  }

  async function pushLivingWorld(patch) {
    state.livingWorld = { ...state.livingWorld, ...patch };
    recomputeLocalPulseStatus();
    syncAll();
    try {
      const res = await rpc('sd_set_living_world', {
        livingWorld: {
          worldEnabled: state.livingWorld.worldEnabled,
          autoPulse: state.livingWorld.autoPulse,
          intervalMode: state.livingWorld.intervalMode,
          interval: state.livingWorld.interval,
          quietGuard: state.livingWorld.quietGuard,
          includeCast: state.livingWorld.includeCast,
          autoDetectNpcs: state.livingWorld.autoDetectNpcs,
        },
      });
      applyStateResponse(res);
    } catch (err) { handleRpcError('sd_set_living_world', err); }
  }

  async function pushForcePulse(kind) {
    const reqKind = kind || null;
    const ps = state.pulseStatus;
    if (ps.forcePulse && (ps.forcedKind || null) === reqKind) {
      state.pulseStatus = { ...ps, forcePulse: false, forcedKind: null };
    } else {
      state.pulseStatus = { ...ps, forcePulse: true, forcedKind: reqKind };
    }
    recomputeLocalPulseStatus();
    syncAll();
    try {
      const res = await rpc('sd_force_pulse', reqKind ? { kind: reqKind } : {});
      applyStateResponse(res);
    } catch (err) { handleRpcError('sd_force_pulse', err); }
  }

  async function pushAntiSlop(patch) {
    state.antiSlop = { ...state.antiSlop, ...patch };
    syncAll();
    try {
      const res = await rpc('sd_set_antislop', { antiSlop: state.antiSlop });
      applyStateResponse(res);
    } catch (err) { handleRpcError('sd_set_antislop', err); }
  }

  function openSheet() {
    isOpen = true;
    placeDropdown();
    overlay.classList.add('open');
    syncAll();
    void rpc('sd_get').then((r) => { silentGetFailCount = 0; applyStateResponse(r); }).catch((err) => handleRpcError('sd_get', err, true));
  }

  function closeSheet() {
    isOpen = false;
    overlay.classList.remove('open');
    syncTopBarBadge();
  }

  function addCustomBan() {
    const val = banInputEl.value.trim();
    if (!val) return;
    if (!state.antiSlop.customBans.some((x) => x.toLowerCase() === val.toLowerCase())) {
      banInputEl.value = '';
      void pushAntiSlop({ customBans: [...state.antiSlop.customBans, val], enabled: true });
    }
  }

  function submitCast() {
    const name = castNameEl.value.trim();
    if (!name) return;
    const tie = castTieEl.value.trim();
    const status =
      castStatusEl.value === 'active' || castStatusEl.value === 'muted'
        ? castStatusEl.value
        : 'offscreen';
    void rpc('sd_add_cast', { name, tie, status })
      .then((res) => {
        castNameEl.value = '';
        castTieEl.value = '';
        castStatusEl.value = 'offscreen';
        showCastForm = false;
        applyStateResponse(res);
      })
      .catch((err) => handleRpcError('sd_add_cast', err));
  }

  function submitEditCast(id) {
    const nameInput = overlay.querySelector('#sd_edit_name');
    const tieInput = overlay.querySelector('#sd_edit_tie');
    const statusInput = overlay.querySelector('#sd_edit_status');
    const name = nameInput ? nameInput.value.trim() : '';
    if (!name) {
      if (nameInput) nameInput.focus();
      return;
    }
    const tie = tieInput ? tieInput.value.trim() : '';
    const status = statusInput ? statusInput.value : 'offscreen';
    editingCastId = null;
    rescanNote = '';
    void rpc('sd_edit_cast', { id, name, tie, status })
      .then(applyStateResponse)
      .catch((err) => handleRpcError('sd_edit_cast', err));
  }

  function handleOverlayTap(rawTarget, ev) {
    try {
      if (rawTarget === overlay) { closeSheet(); return; }
      const target =
        rawTarget && rawTarget.nodeType === 1
          ? rawTarget
          : rawTarget && rawTarget.parentElement
            ? rawTarget.parentElement
            : null;
      if (!target) return;
      const e = ev || { stopPropagation() {}, preventDefault() {} };

    const themeBtn = target?.closest?.('[data-set-theme]');
    if (themeBtn) { void pushTheme({ theme: themeBtn.dataset.setTheme }); return; }

    const clarityBtn = target?.closest?.('[data-clarity]');
    if (clarityBtn) { void pushTheme({ clarity: clarityBtn.dataset.clarity }); return; }

    const accentBtn = target?.closest?.('[data-set-accent]');
    if (accentBtn) { void pushTheme({ accent: accentBtn.dataset.setAccent || '' }); return; }

    const secBtn = target?.closest?.('[data-sec]');
    if (secBtn) {
      const sec = secBtn.dataset.sec;
      if (openSections.has(sec)) openSections.delete(sec);
      else openSections.add(sec);
      try { localStorage.setItem(SEC_KEY, JSON.stringify(Array.from(openSections))); } catch {}
      syncSectionsUI();
      return;
    }

    const paceBtn = target?.closest?.('[data-pace]');
    if (paceBtn) {
      if (paceBtn.dataset.pace === 'off') void pushLivingWorld({ autoPulse: false });
      else void pushLivingWorld({ autoPulse: true, intervalMode: 'auto' });
      return;
    }

    const intervalBtn = target?.closest?.('[data-interval]');
    if (intervalBtn) {
      const iv = Number(intervalBtn.dataset.interval);
      if (Number.isFinite(iv)) void pushLivingWorld({ autoPulse: true, intervalMode: 'fixed', interval: iv });
      return;
    }

    const forceKindBtn = target?.closest?.('[data-force-kind]');
    if (forceKindBtn) { void pushForcePulse(forceKindBtn.dataset.forceKind); return; }

    const saveEditBtn = target?.closest?.('[data-save-edit]');
    if (saveEditBtn) {
      e.stopPropagation();
      submitEditCast(saveEditBtn.dataset.saveEdit);
      return;
    }

    const editCastBtn = target?.closest?.('[data-edit-cast]');
    if (editCastBtn) {
      e.stopPropagation();
      const id = editCastBtn.dataset.editCast;
      editingCastId = editingCastId === id ? null : id;
      syncPulseUI();
      if (editingCastId) overlay.querySelector('#sd_edit_name')?.focus?.();
      return;
    }

    const restoreOneBtn = target?.closest?.('[data-restore-one]');
    if (restoreOneBtn) {
      const name = restoreOneBtn.dataset.restoreOne;
      rescanNote = '';
      void rpc('sd_restore_one_dismissed', { name })
        .then(applyStateResponse)
        .catch((err) => handleRpcError('sd_restore_one_dismissed', err));
      return;
    }

    const delCastBtn = target?.closest?.('[data-del-cast]');
    if (delCastBtn) {
      e.stopPropagation();
      const id = delCastBtn.dataset.delCast;
      const targetEntry = state.livingWorld.cast.find((m) => m.id === id);
      if (editingCastId === id) editingCastId = null;
      state.livingWorld.cast = state.livingWorld.cast.filter((m) => m.id !== id);
      if (targetEntry && targetEntry.source === 'auto') {
        const low = targetEntry.name.toLowerCase();
        if (!state.livingWorld.dismissedNames.includes(low)) {
          state.livingWorld.dismissedNames = [...state.livingWorld.dismissedNames, low];
          state.livingWorld.dismissedCount = state.livingWorld.dismissedNames.length;
        }
      }
      syncAll();
      void rpc('sd_del_cast', { id }).then(applyStateResponse).catch((err) => handleRpcError('sd_del_cast', err));
      return;
    }

    const cycleCastBtn = target?.closest?.('[data-cycle-cast]');
    if (cycleCastBtn) {
      const id = cycleCastBtn.dataset.cycleCast;
      const order = ['active', 'offscreen', 'muted'];
      state.livingWorld.cast = state.livingWorld.cast.map((m) =>
        m.id === id ? { ...m, status: order[(order.indexOf(m.status) + 1) % order.length], statusLocked: true } : m,
      );
      syncAll();
      void rpc('sd_cycle_cast', { id }).then(applyStateResponse).catch((err) => handleRpcError('sd_cycle_cast', err));
      return;
    }

    const delCustomBtn = target?.closest?.('[data-del-custom]');
    if (delCustomBtn) {
      e.stopPropagation();
      const id = delCustomBtn.dataset.delCustom;
      void rpc('sd_del_custom_dial', { id }).then(applyStateResponse).catch((err) => handleRpcError('sd_del_custom_dial', err));
      return;
    }

    const dialBtn = target?.closest?.('[data-dial]');
    if (dialBtn) {
      const id = dialBtn.dataset.dial;
      const has = state.activeDials.includes(id);
      const next = has ? state.activeDials.filter((x) => x !== id) : [...state.activeDials, id];
      void pushDials({ activeDials: next });
      return;
    }

    const modeBtn = target?.closest?.('[data-mode]');
    if (modeBtn) { void pushDials({ sticky: modeBtn.dataset.mode === 'sticky' }); return; }

    const levelBtn = target?.closest?.('[data-level]');
    if (levelBtn) { void pushAntiSlop({ level: levelBtn.dataset.level, enabled: true }); return; }

    const rmBanBtn = target?.closest?.('[data-rm-ban]');
    if (rmBanBtn) {
      const idx = Number(rmBanBtn.dataset.rmBan);
      const next = [...state.antiSlop.customBans];
      if (Number.isInteger(idx) && idx >= 0 && idx < next.length) {
        next.splice(idx, 1);
        void pushAntiSlop({ customBans: next });
      }
      return;
    }

    const sugBtn = target?.closest?.('[data-add-suggest]');
    if (sugBtn) {
      const phrase = sugBtn.dataset.addSuggest?.trim();
      if (phrase) void pushAntiSlop({ customBans: [...state.antiSlop.customBans, phrase], enabled: true });
      return;
    }

    const actBtn = target?.closest?.('[data-act]');
    if (!actBtn || actBtn.disabled) return;
    const act = actBtn.dataset.act;

    if (act === 'toggleThemeStrip') {
      showThemeStrip = !showThemeStrip;
      syncThemeUI();
    } else if (act === 'close') {
      closeSheet();
    } else if (act === 'footerJump') {
      const targetSec = armedCount() > 0 ? 'dials' : 'pulse';
      openSections.add(targetSec);
      try { localStorage.setItem(SEC_KEY, JSON.stringify(Array.from(openSections))); } catch {}
      syncSectionsUI();
      (targetSec === 'dials' ? secDialsEl : secPulseEl)?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
    } else if (act === 'footerAction') {
      if (armedCount() > 0 || state.pulseStatus.forcePulse) {
        state.activeDials = [];
        state.whisper = '';
        state.pulseStatus = { ...state.pulseStatus, forcePulse: false, forcedKind: null };
        recomputeLocalPulseStatus();
        syncAll();
        void rpc('sd_clear_dials').then(applyStateResponse).catch((err) => handleRpcError('sd_clear_dials', err));
      } else {
        closeSheet();
      }
    } else if (act === 'toggleWorldEnabled') {
      void pushLivingWorld({ worldEnabled: !state.livingWorld.worldEnabled });
    } else if (act === 'toggleQuietGuard') {
      void pushLivingWorld({ quietGuard: !state.livingWorld.quietGuard });
    } else if (act === 'toggleAutoDetect') {
      void pushLivingWorld({ autoDetectNpcs: !state.livingWorld.autoDetectNpcs });
    } else if (act === 'toggleIncludeCast') {
      void pushLivingWorld({ includeCast: !state.livingWorld.includeCast });
    } else if (act === 'toggleNpcList') {
      showNpcList = !showNpcList;
      if (showNpcList) showCastForm = false;
      else editingCastId = null;
      saveUiPrefs();
      syncPulseUI();
      if (showNpcList) {
        npcPanelEl?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
      }
    } else if (act === 'cancelEditCast') {
      editingCastId = null;
      syncPulseUI();
    } else if (act === 'rescanNpcs') {
      rescanNote = 'Scanning…';
      syncPulseUI();
      void rpc('sd_rescan_npcs').then(applyStateResponse).catch((err) => {
        rescanNote = '';
        handleRpcError('sd_rescan_npcs', err);
      });
    } else if (act === 'resetDismissed') {
      rescanNote = '';
      void rpc('sd_reset_dismissed').then(applyStateResponse).catch((err) => handleRpcError('sd_reset_dismissed', err));
    } else if (act === 'forcePulse') {
      void pushForcePulse(null);
    } else if (act === 'toggleCastForm') {
      showCastForm = !showCastForm;
      if (showCastForm) {
        showNpcList = false;
        saveUiPrefs();
        editingCastId = null;
      }
      syncPulseUI();
      if (showCastForm) castNameEl.focus();
    } else if (act === 'saveCast') {
      submitCast();
    } else if (act === 'toggleNewForm') {
      showNewForm = !showNewForm;
      syncDialsUI();
      if (showNewForm) newLabelEl.focus();
    } else if (act === 'saveCustomDial') {
      const icon = newIconEl.value.trim() || '✨';
      const label = newLabelEl.value.trim();
      const instruction = newInstEl.value.trim();
      if (!label || !instruction) return;
      void rpc('sd_add_custom_dial', { icon, label, instruction })
        .then((res) => {
          newIconEl.value = '✨';
          newLabelEl.value = '';
          newInstEl.value = '';
          showNewForm = false;
          applyStateResponse(res);
        })
        .catch((err) => handleRpcError('sd_add_custom_dial', err));
    } else if (act === 'clear') {
      state.activeDials = [];
      state.whisper = '';
      state.pulseStatus = { ...state.pulseStatus, forcePulse: false, forcedKind: null };
      recomputeLocalPulseStatus();
      syncAll();
      void rpc('sd_clear_dials').then(applyStateResponse).catch((err) => handleRpcError('sd_clear_dials', err));
    } else if (act === 'toggleSlop') {
      void pushAntiSlop({ enabled: !state.antiSlop.enabled });
    } else if (act === 'addBan') {
      addCustomBan();
    } else if (act === 'togglePreview') {
      showPreview = !showPreview;
      saveUiPrefs();
      syncPreviewAndFooter();
    }
    } catch (err) {
      syncWarning = `Tap error: ${err && err.message ? err.message : String(err)}`;
      syncWarnUI();
    }
  }

  let tapInfo = null;
  let lastClickAt = 0;
  let lastTouchHandledAt = 0;
  let lastTouchHandledEl = null;
  let tapFallbackTimer = null;

  overlay.addEventListener(
    'touchstart',
    (e) => {
      if (!isOpen || !e.touches || e.touches.length !== 1) {
        tapInfo = null;
        return;
      }
      const t = e.touches[0];
      tapInfo = { x: t.clientX, y: t.clientY, target: e.target, moved: false, at: Date.now() };
    },
    { passive: true },
  );

  overlay.addEventListener(
    'touchmove',
    (e) => {
      if (!tapInfo || !e.touches || !e.touches.length) return;
      const t = e.touches[0];
      if (Math.abs(t.clientX - tapInfo.x) > 10 || Math.abs(t.clientY - tapInfo.y) > 10) {
        tapInfo.moved = true;
      }
    },
    { passive: true },
  );

  overlay.addEventListener(
    'touchend',
    () => {
      const info = tapInfo;
      tapInfo = null;
      if (!isOpen || !info || info.moved || Date.now() - info.at > 650) return;
      const el =
        info.target && info.target.nodeType === 1
          ? info.target
          : info.target && info.target.parentElement
            ? info.target.parentElement
            : null;
      if (!el || typeof el.closest !== 'function') return;
      if (el.closest('input, select, textarea, option')) return;
      const interactive = el.closest(
        '[data-act], [data-sec], [data-pace], [data-interval], [data-force-kind], [data-save-edit], [data-edit-cast], [data-restore-one], [data-del-cast], [data-cycle-cast], [data-del-custom], [data-dial], [data-mode], [data-level], [data-rm-ban], [data-add-suggest], [data-set-theme], [data-clarity], [data-set-accent]',
      );
      if (!interactive && el !== overlay) return;
      if (interactive && interactive.disabled) return;
      const fireEl = interactive || overlay;
      if (tapFallbackTimer) clearTimeout(tapFallbackTimer);
      tapFallbackTimer = setTimeout(() => {
        tapFallbackTimer = null;
        if (!isOpen || lastClickAt >= info.at - 10) return;
        lastTouchHandledAt = Date.now();
        lastTouchHandledEl = fireEl;
        handleOverlayTap(fireEl, null);
      }, 90);
    },
    { passive: true },
  );

  overlay.addEventListener('click', (e) => {
    lastClickAt = Date.now();
    if (tapFallbackTimer) {
      clearTimeout(tapFallbackTimer);
      tapFallbackTimer = null;
    }
    const tgt =
      e.target && e.target.nodeType === 1
        ? e.target
        : e.target && e.target.parentElement
          ? e.target.parentElement
          : null;
    if (
      lastTouchHandledEl &&
      Date.now() - lastTouchHandledAt < 450 &&
      tgt &&
      (tgt === lastTouchHandledEl || lastTouchHandledEl.contains(tgt))
    ) {
      e.stopPropagation();
      return;
    }
    handleOverlayTap(e.target, e);
    e.stopPropagation();
  });

  overlay.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && editingCastId) {
      const el = e.target;
      if (el && (el.id === 'sd_edit_name' || el.id === 'sd_edit_tie')) {
        e.preventDefault();
        submitEditCast(editingCastId);
      }
    }
  });

  let accentTimer = null;
  accentPickerEl.addEventListener('input', () => {
    const val = String(accentPickerEl.value || '').trim().toLowerCase();
    if (!/^#[0-9a-f]{6}$/.test(val)) return;
    state.themePrefs = { ...state.themePrefs, accent: val };
    saveThemeLocal();
    syncThemeUI();
    if (accentTimer) clearTimeout(accentTimer);
    accentTimer = setTimeout(() => { void pushTheme({ accent: val }); }, 260);
  });

  banInputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); addCustomBan(); }
  });
  castTieEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); submitCast(); }
  });

  whisperEl.addEventListener('input', () => {
    state.whisper = whisperEl.value;
    syncTopBarBadge();
    syncPreviewAndFooter();
    clearBtnEl.disabled = armedCount() === 0 && !state.pulseStatus.forcePulse;
    if (whisperTimer) clearTimeout(whisperTimer);
    whisperTimer = setTimeout(() => { void pushDials({ whisper: state.whisper }); }, 280);
  });

  const onKeyDown = (e) => { if (e.key === 'Escape' && isOpen) closeSheet(); };
  const onViewportChange = () => { scheduleMount(); if (isOpen) placeDropdown(); };
  const onAnyTap = () => { if (isOpen) return; setTimeout(scheduleMount, 80); setTimeout(scheduleMount, 280); };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', onViewportChange);
  window.addEventListener('popstate', onViewportChange);
  window.addEventListener('hashchange', onViewportChange);
  window.addEventListener('focus', onViewportChange);
  document.addEventListener('visibilitychange', onViewportChange);
  document.addEventListener('click', onAnyTap, true);
  window.visualViewport?.addEventListener('resize', onViewportChange);

  syncAll();
  mountIntoTopBar();
  mountTimer = setTimeout(mountIntoTopBar, 320);
  mountTimer2 = setTimeout(mountIntoTopBar, 1100);
  healthInterval = setInterval(() => mountIntoTopBar(false), 550);
  void rpc('sd_get').then((r) => { silentGetFailCount = 0; applyStateResponse(r); }).catch((err) => handleRpcError('sd_get', err, true));

  return () => {
    observer.disconnect();
    if (mountRaf !== null) cancelAnimationFrame(mountRaf);
    if (mountTimer) clearTimeout(mountTimer);
    if (mountTimer2) clearTimeout(mountTimer2);
    if (healthInterval) clearInterval(healthInterval);
    if (whisperTimer) clearTimeout(whisperTimer);
    if (accentTimer) clearTimeout(accentTimer);
    if (tapFallbackTimer) clearTimeout(tapFallbackTimer);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('resize', onViewportChange);
    window.removeEventListener('popstate', onViewportChange);
    window.removeEventListener('hashchange', onViewportChange);
    window.removeEventListener('focus', onViewportChange);
    document.removeEventListener('visibilitychange', onViewportChange);
    document.removeEventListener('click', onAnyTap, true);
    window.visualViewport?.removeEventListener('resize', onViewportChange);
    unsubBackend?.();
    for (const [, entry] of pending) entry.reject(new Error('Extension unloaded'));
    pending.clear();
    topBtn.remove();
    overlay.remove();
    styleEl.remove();
  };
}
