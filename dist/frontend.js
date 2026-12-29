/**
 * Silent Director v1.4.1 — Lumiverse Spindle Frontend (dist/frontend.js)
 *
 * Release v1.4.1 (Injection Controls + Built-in Role/Depth Guide + Macro Expansion):
 * - Adds compact `INJECTION` box (mirrors Lumiverse Author's Note Role & Depth):
 *   - Role: `System` | `User` | `Attach` (appends to outgoing latest user msg — best for Claude/proxies)
 *   - Depth: `0 · End` | `1 · Before` (matches Lumiverse Author's Note wording)
 *   - Format: `Note` (no "OOC" word, avoids "No OOC commands" presets) | `((OOC))`
 *   - `Fill Real Names` toggle (auto-replaces `{{char}}` / `{{user}}` with detected names)
 *   - Collapsible `? Guide` explaining System vs User vs Attach, Depth 0 vs 1, and Claude tips.
 * - Fixes misplaced `clearTimeout(chemTellTimer)` inside `whisperEl` input handler -> moved to cleanup.
 *
 * Release v1.4.0 (AMOLED v1.3.4 Base + 04 Chemistry + 05 Variety + Floating Button):
 * - Adds `04 CHEMISTRY` (right): per-chat bond stage, warmth register, scene-reactive triggers,
 *   8 behavioral soft-tell chips, and 1-line custom tell.
 * - Adds `05 VARIETY` (left): Skip First Instinct, Auto-Rotate Regen (6 angles + manual Next Angle),
 *   1-turn Quick-Fix chips (`Too Mean`, `Too Robotic`, `Same Joke`, `Too Pushy`), and temp Mute Phrase box.
 * - Adds Launcher choice (`Top Bar` | `Floating` | `Both`): draggable 40px AMOLED floating glass button,
 *   chat-only gated, viewport-clamped, persisted in `localStorage`.
 * - Keeps 100% of v1.3.4/v1.2.8 static click handling & lightweight `blur(12px)` (no theme switcher/touch hacks).
 *
 * Release v1.3.4 (Semi-Transparent AMOLED Recolor on v1.3.3/v1.2.8 Base):
 * - Recolors the static CSS directly to semi-transparent pitch-black AMOLED glass with crisp
 *   white/silver accents and hairline borders (zero theme switcher, zero CSS vars, zero touch hacks).
 *
 * Release v1.3.3 (Clean Rollback to v1.2.8 Base):
 * - Reverts UI & CSS completely back to the working v1.2.8 Velvet Plum layout (removes theme engine & touch hacks).
 * - Shows skipped `{{user}}` alongside `{{char}}` in NPC List diagnostics (pairs with backend v1.3.3).
 * - Uses `querySelectorAll` cleanup for stale `#sd_styles` / `#sd_overlay` elements on reload.
 *
 * Hotfix v1.2.8:
 * - Removes stray dangling `let ` line left over from v1.2.7 edit that prevented the ES module from parsing.
 *
 * Updates in v1.2.7:
 * - Zero top-bar icon flicker on Regen / swipe:
 *   - Static `<svg>` + persistent badge `<span>` (no more `topBtn.innerHTML` teardown on every state push).
 *   - Fast-path in `mountIntoTopBar()` skips DOM writes, `elementFromPoint`, and style thrash when mounted cleanly.
 *   - Debounced unmount across ALL exit paths (`>= 1.2s` grace + skips unmount while generating/stop button visible).
 *   - Throttled MutationObserver during streaming token updates.
 * - Fixed `worldEnabled` persistence bug (now sent inside `sd_set_living_world` payload!).
 * - Persists `showNpcList` and `showPreview` across reloads in `localStorage`.
 * - Removed redundant `Auto World Dice` second switch & `sd-explainer` blurb box:
 *   `World Pulse` ON/OFF controls the module; `PACE` holds `🎲 Auto | 2 | 3 | 4 | 5 | 6 | Off`.
 * - Fixed misleading edit placeholder (`Role / tie (auto-reads if blank)` -> honest optional note copy).
 * - Cleans up unused CSS/dead UI branches while keeping every feature intact.
 */

const EXPECTED_BACKEND = '1.4.1';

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

const CHEMISTRY_TELLS = [
  { id: 'dry_not_mean', label: 'Dry != mean' },
  { id: 'kisses_back', label: 'Kisses back' },
  { id: 'mask_drops', label: 'Drops mask alone' },
  { id: 'rare_smile', label: 'Rare real smile' },
  { id: 'checks_in', label: 'Quiet check-in' },
  { id: 'pulls_closer', label: 'Pulls closer' },
  { id: 'uses_name', label: 'Says name softly' },
  { id: 'matches_pace', label: 'Matches pace' },
];

const VARIETY_ANGLES = [
  { id: 'physical_beat', label: 'Physical Beat' },
  { id: 'caught_off_guard', label: 'Off-Guard' },
  { id: 'tiny_detail', label: 'Tiny Detail' },
  { id: 'question_or_step', label: 'Action / Question' },
  { id: 'warmer_entry', label: 'Warmer Entry' },
  { id: 'subtext_contrast', label: 'Subtext Shift' },
];

const QUICK_FIXES = [
  { id: 'too_mean', label: 'Too Mean' },
  { id: 'too_robotic', label: 'Too Robotic' },
  { id: 'same_joke', label: 'Same Joke' },
  { id: 'too_pushy', label: 'Too Pushy' },
];

const BOND_LABELS = {
  off: 'Off',
  wary: 'Wary',
  soft_spot: 'Soft Spot',
  established: 'Established',
};

const DEFAULT_CHEMISTRY = {
  bond: 'off',
  warmth: 'subtle',
  privateSplit: true,
  reciprocate: true,
  banterNotCruel: true,
  nsfwMatch: true,
  tells: [],
  customTell: '',
};

const DEFAULT_VARIETY = {
  skipObvious: false,
  rotateRegen: false,
  mutePhrases: [],
};

const DEFAULT_VARIETY_STATUS = {
  retryStep: 0,
  queuedAngle: null,
  lastAngleIdx: null,
  angleCount: 6,
  quickFixes: [],
};

const DEFAULT_INJECT_PREFS = {
  sendAs: 'system',
  depth: 1,
  wrapMode: 'brackets',
  autoNames: true,
};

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
  color: rgba(244, 244, 245, 0.88);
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
  background: rgba(255, 255, 255, 0.16) !important;
  color: #ffffff !important;
}
#sd_topbar_btn .sd-tb-badge {
  position: absolute !important;
  top: 2px !important;
  right: 1px !important;
  min-width: 14px !important;
  height: 14px !important;
  padding: 0 3.5px !important;
  border-radius: 999px !important;
  background: #f4f4f5 !important;
  color: #000000 !important;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif !important;
  font-size: 9px !important;
  font-weight: 900 !important;
  line-height: 14px !important;
  text-align: center !important;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.65) !important;
  pointer-events: none !important;
}
#sd_topbar_btn .sd-tb-dot {
  position: absolute !important;
  top: 5px !important;
  right: 5px !important;
  width: 6px !important;
  height: 6px !important;
  border-radius: 50% !important;
  background: #f4f4f5 !important;
  box-shadow: 0 0 6px rgba(255, 255, 255, 0.72) !important;
  pointer-events: none !important;
}

/* ---------- Backdrop + Zig-Zag Circuit Dropdown ---------- */
#sd_overlay {
  position: fixed !important;
  inset: 0 !important;
  z-index: 41050 !important;
  background: rgba(0, 0, 0, 0.30) !important;
  opacity: 0 !important;
  pointer-events: none !important;
  transition: opacity 0.18s ease !important;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif !important;
  color: #f4f4f5 !important;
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
  background: #0a0a0c !important;
  color: #f4f4f5 !important;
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
  background: rgba(0, 0, 0, 0.66) !important;
  backdrop-filter: blur(12px) saturate(135%) !important;
  -webkit-backdrop-filter: blur(12px) saturate(135%) !important;
  border: 1px solid rgba(255, 255, 255, 0.16) !important;
  box-shadow: 0 20px 56px rgba(0, 0, 0, 0.85), 0 0 0 1px rgba(255, 255, 255, 0.05) inset !important;
  overflow: hidden !important;
  transform: translateY(-8px) scale(0.975) !important;
  transform-origin: top right !important;
  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1) !important;
}
#sd_overlay.open .sd-dropdown { transform: translateY(0) scale(1) !important; }

/* Header Strip */
#sd_overlay .sd-head {
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  padding: 11px 14px 9px !important;
  border-bottom: 1px solid rgba(255, 255, 255, 0.11) !important;
  flex: none !important;
}
#sd_overlay .sd-head-left {
  display: flex !important;
  align-items: center !important;
  gap: 8px !important;
  min-width: 0 !important;
}
#sd_overlay .sd-title {
  font-size: 13px !important;
  font-weight: 800 !important;
  letter-spacing: 0.06em !important;
  text-transform: uppercase !important;
  color: #ffffff !important;
}
#sd_overlay .sd-chip-meta {
  font-size: 9px !important;
  font-weight: 800 !important;
  letter-spacing: 0.05em !important;
  text-transform: uppercase !important;
  padding: 2px 7px !important;
  border-radius: 999px !important;
  background: rgba(255, 255, 255, 0.11) !important;
  border: 1px solid rgba(255, 255, 255, 0.24) !important;
  color: #e4e4e7 !important;
  flex: none !important;
}
#sd_overlay .sd-close {
  width: 28px !important;
  height: 28px !important;
  border-radius: 9px !important;
  border: 1px solid rgba(255, 255, 255, 0.1) !important;
  background: rgba(255, 255, 255, 0.05) !important;
  color: #f4f4f5 !important;
  display: grid !important;
  place-items: center !important;
  cursor: pointer !important;
  flex: none !important;
}

/* Warning Banner */
#sd_overlay .sd-warn {
  display: none !important;
  margin: 8px 12px 0 !important;
  padding: 7px 10px !important;
  border-radius: 10px !important;
  background: rgba(248, 113, 113, 0.14) !important;
  border: 1px solid rgba(248, 113, 113, 0.42) !important;
  color: #fecaca !important;
  font-size: 10.5px !important;
  line-height: 1.35 !important;
  flex: none !important;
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
  background: rgba(255, 255, 255, 0.34) !important;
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
  background: rgba(255, 255, 255, 0.34) !important;
  pointer-events: none !important;
}

#sd_overlay .sd-node {
  position: absolute !important;
  top: 14px !important;
  width: 10px !important;
  height: 10px !important;
  border-radius: 50% !important;
  background: rgba(0, 0, 0, 0.85) !important;
  border: 1.5px solid rgba(255, 255, 255, 0.56) !important;
  pointer-events: none !important;
  z-index: 2 !important;
  transition: background 0.16s ease, box-shadow 0.16s ease !important;
}
#sd_overlay .sd-sec.side-left .sd-node { left: 0.5px !important; }
#sd_overlay .sd-sec.side-right .sd-node { right: 0.5px !important; }
#sd_overlay .sd-sec.open .sd-node,
#sd_overlay .sd-sec.active .sd-node {
  background: #f4f4f5 !important;
  border-color: #ffffff !important;
  box-shadow: 0 0 8px rgba(255, 255, 255, 0.55) !important;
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
  border-left: 1px solid rgba(255, 255, 255, 0.34) !important;
  border-bottom: 1px solid rgba(255, 255, 255, 0.34) !important;
  border-bottom-left-radius: 12px !important;
}
#sd_overlay .sd-elbow.l2r::after {
  right: 0 !important; bottom: 0 !important;
  border-right: 1px solid rgba(255, 255, 255, 0.34) !important;
  border-top: 1px solid rgba(255, 255, 255, 0.34) !important;
  border-top-right-radius: 12px !important;
}
#sd_overlay .sd-elbow.r2l::before {
  right: 0 !important; top: 0 !important;
  border-right: 1px solid rgba(255, 255, 255, 0.34) !important;
  border-bottom: 1px solid rgba(255, 255, 255, 0.34) !important;
  border-bottom-right-radius: 12px !important;
}
#sd_overlay .sd-elbow.r2l::after {
  left: 0 !important; bottom: 0 !important;
  border-left: 1px solid rgba(255, 255, 255, 0.34) !important;
  border-top: 1px solid rgba(255, 255, 255, 0.34) !important;
  border-top-left-radius: 12px !important;
}
#sd_overlay .sd-tail {
  position: relative !important;
  height: 12px !important;
  margin-left: 5px !important;
  border-left: 1px solid rgba(255, 255, 255, 0.34) !important;
  border-bottom: 1px solid rgba(255, 255, 255, 0.28) !important;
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
  background: #f4f4f5 !important;
  color: #000000 !important;
  font-size: 11px !important;
  font-weight: 900 !important;
  letter-spacing: 0.02em !important;
  display: grid !important;
  place-items: center !important;
  flex: none !important;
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
  color: #fafafa !important;
  line-height: 1.1 !important;
}
#sd_overlay .sd-sec-sub {
  font-size: 10px !important;
  font-weight: 600 !important;
  letter-spacing: 0.02em !important;
  color: rgba(255, 255, 255, 0.58) !important;
  white-space: nowrap !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
}
#sd_overlay .sd-sec-pill {
  font-size: 9.5px !important;
  font-weight: 800 !important;
  padding: 2px 7px !important;
  border-radius: 999px !important;
  background: rgba(255, 255, 255, 0.11) !important;
  color: #f4f4f5 !important;
  border: 1px solid rgba(255, 255, 255, 0.24) !important;
  flex: none !important;
}
#sd_overlay .sd-plus {
  width: 26px !important;
  height: 26px !important;
  border-radius: 8px !important;
  background: rgba(255, 255, 255, 0.06) !important;
  border: 1px solid rgba(255, 255, 255, 0.1) !important;
  color: #f4f4f5 !important;
  display: grid !important;
  place-items: center !important;
  flex: none !important;
  transition: transform 0.16s ease, background 0.16s ease !important;
}
#sd_overlay .sd-sec.open .sd-plus {
  transform: rotate(45deg) !important;
  background: rgba(255, 255, 255, 0.16) !important;
  border-color: rgba(255, 255, 255, 0.36) !important;
  color: #ffffff !important;
}

#sd_overlay .sd-sec-body {
  display: none !important;
  flex-direction: column !important;
  gap: 8px !important;
  padding: 10px !important;
  border-radius: 14px !important;
  background: rgba(255, 255, 255, 0.04) !important;
  border: 1px solid rgba(255, 255, 255, 0.11) !important;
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
  color: rgba(255, 255, 255, 0.58) !important;
}
#sd_overlay .sd-sub {
  font-size: 10.5px !important;
  line-height: 1.35 !important;
  color: rgba(255, 255, 255, 0.68) !important;
}
#sd_overlay .sd-mini-title {
  font-size: 12px !important;
  font-weight: 700 !important;
  color: #fafafa !important;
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
  background: rgba(255, 255, 255, 0.08) !important;
  border: 1px solid rgba(255, 255, 255, 0.22) !important;
  color: #e4e4e7 !important;
}

/* Pastel-Pink Switch */
#sd_overlay .sd-switch {
  width: 40px !important;
  height: 22px !important;
  border-radius: 999px !important;
  border: 1px solid rgba(255, 255, 255, 0.18) !important;
  background: rgba(255, 255, 255, 0.08) !important;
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
  background: rgba(255, 255, 255, 0.55) !important;
  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), background 0.16s ease !important;
}
#sd_overlay .sd-switch.on {
  background: #f4f4f5 !important;
  border-color: #ffffff !important;
}
#sd_overlay .sd-switch.on::after {
  transform: translateX(18px) !important;
  background: #000000 !important;
}

/* Segmented Controls */
#sd_overlay .sd-seg { display: flex !important; gap: 3px !important; flex: 1 1 auto !important; }
#sd_overlay .sd-seg-btn {
  flex: 1 1 0 !important;
  padding: 5px 3px !important;
  border-radius: 8px !important;
  border: 1px solid rgba(255, 255, 255, 0.1) !important;
  background: rgba(255, 255, 255, 0.04) !important;
  color: rgba(255, 255, 255, 0.74) !important;
  font-size: 10px !important;
  font-weight: 700 !important;
  cursor: pointer !important;
  text-align: center !important;
  white-space: nowrap !important;
}
#sd_overlay .sd-seg-btn.on {
  background: #f4f4f5 !important;
  border-color: #f4f4f5 !important;
  color: #000000 !important;
}

/* Smart World Dice Box */
#sd_overlay .sd-clock-box {
  padding: 8px 9px !important;
  border-radius: 10px !important;
  background: rgba(0, 0, 0, 0.32) !important;
  border: 1px solid rgba(255, 255, 255, 0.13) !important;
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
  background: rgba(255, 255, 255, 0.08) !important;
  color: rgba(255, 255, 255, 0.84) !important;
  flex: none !important;
}
#sd_overlay .sd-scene-tag.quiet { background: rgba(167, 139, 250, 0.18) !important; color: #e9e2ff !important; }
#sd_overlay .sd-scene-tag.public { background: rgba(255, 255, 255, 0.16) !important; color: #ffffff !important; }
#sd_overlay .sd-scene-tag.transit { background: rgba(125, 211, 252, 0.16) !important; color: #cceeff !important; }
#sd_overlay .sd-scene-tag.idle { background: rgba(253, 224, 71, 0.12) !important; color: #fef08a !important; }

#sd_overlay .sd-beat-grid { display: grid !important; grid-template-columns: 1fr 1fr !important; gap: 5px !important; }
#sd_overlay .sd-pulse-chip {
  padding: 6px 7px !important;
  border-radius: 8px !important;
  border: 1px solid rgba(255, 255, 255, 0.1) !important;
  background: rgba(255, 255, 255, 0.035) !important;
  color: rgba(255, 255, 255, 0.82) !important;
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
#sd_overlay .sd-pulse-chip .sd-b-pct { font-size: 9px !important; font-weight: 800 !important; color: #f4f4f5 !important; }
#sd_overlay .sd-pulse-chip .sd-b-sub { font-size: 9px !important; opacity: 0.68 !important; }
#sd_overlay .sd-pulse-chip.held { opacity: 0.45 !important; }
#sd_overlay .sd-pulse-chip.held .sd-b-pct { color: rgba(255, 255, 255, 0.55) !important; }
#sd_overlay .sd-pulse-chip.forced {
  border-color: #f4f4f5 !important;
  background: #f4f4f5 !important;
  color: #000000 !important;
}
#sd_overlay .sd-pulse-chip.forced .sd-b-pct,
#sd_overlay .sd-pulse-chip.forced .sd-b-sub { color: #000000 !important; opacity: 0.85 !important; }

#sd_overlay .sd-action-btn {
  padding: 5px 9px !important;
  border-radius: 9px !important;
  border: 1px solid rgba(255, 255, 255, 0.34) !important;
  background: rgba(255, 255, 255, 0.11) !important;
  color: #ffffff !important;
  font-size: 10px !important;
  font-weight: 800 !important;
  cursor: pointer !important;
  flex: none !important;
}
#sd_overlay .sd-action-btn.on {
  background: #f4f4f5 !important;
  border-color: #f4f4f5 !important;
  color: #000000 !important;
}
#sd_overlay .sd-ghost-btn {
  padding: 3.5px 7px !important;
  border-radius: 999px !important;
  border: 1px solid rgba(255, 255, 255, 0.28) !important;
  background: rgba(255, 255, 255, 0.09) !important;
  color: #f4f4f5 !important;
  font-size: 9.5px !important;
  font-weight: 800 !important;
  cursor: pointer !important;
  flex: none !important;
  white-space: nowrap !important;
}
#sd_overlay .sd-ghost-btn.on {
  background: #f4f4f5 !important;
  border-color: #f4f4f5 !important;
  color: #000000 !important;
}
#sd_overlay .sd-ghost-btn.off {
  border-color: rgba(255, 255, 255, 0.14) !important;
  background: rgba(255, 255, 255, 0.04) !important;
  color: rgba(255, 255, 255, 0.58) !important;
}
#sd_overlay .sd-ghost-btn.danger {
  border-color: rgba(248, 113, 113, 0.38) !important;
  background: rgba(248, 113, 113, 0.12) !important;
  color: #fecaca !important;
}

/* Cast Chips (Compact view when List is closed) */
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
  border: 1px solid rgba(255, 255, 255, 0.14) !important;
  background: rgba(255, 255, 255, 0.04) !important;
  color: rgba(255, 255, 255, 0.82) !important;
}
#sd_overlay .sd-cast-chip.active {
  background: #f4f4f5 !important;
  border-color: #f4f4f5 !important;
  color: #000000 !important;
}
#sd_overlay .sd-cast-chip.offscreen {
  border-color: rgba(255, 255, 255, 0.36) !important;
  background: rgba(255, 255, 255, 0.10) !important;
  color: #f4f4f5 !important;
}
#sd_overlay .sd-cast-chip.muted {
  opacity: 0.45 !important;
  text-decoration: line-through !important;
}
#sd_overlay .sd-auto-tag {
  font-size: 7.5px !important;
  font-weight: 900 !important;
  letter-spacing: 0.04em !important;
  text-transform: uppercase !important;
  padding: 1px 4px !important;
  border-radius: 4px !important;
  background: rgba(255, 255, 255, 0.14) !important;
  color: #f4f4f5 !important;
}
#sd_overlay .sd-pin-tag {
  font-size: 7.5px !important;
  font-weight: 900 !important;
  letter-spacing: 0.04em !important;
  text-transform: uppercase !important;
  padding: 1px 4px !important;
  border-radius: 4px !important;
  background: rgba(255, 255, 255, 0.16) !important;
  color: #ffffff !important;
}
#sd_overlay .sd-cast-chip.active .sd-auto-tag,
#sd_overlay .sd-cast-chip.active .sd-pin-tag {
  background: rgba(0, 0, 0, 0.16) !important;
  color: #000000 !important;
}
#sd_overlay .sd-cast-state { font-size: 8.5px !important; font-weight: 900 !important; text-transform: uppercase !important; opacity: 0.8 !important; }
#sd_overlay .sd-x {
  width: 16px !important;
  height: 16px !important;
  border-radius: 50% !important;
  border: 0 !important;
  background: rgba(0, 0, 0, 0.2) !important;
  color: inherit !important;
  font-size: 11px !important;
  line-height: 16px !important;
  text-align: center !important;
  cursor: pointer !important;
  flex: none !important;
}

/* ---------- Inline Expandable Scanned & Pinned NPC List ---------- */
#sd_overlay .sd-npc-panel {
  display: none !important;
  flex-direction: column !important;
  gap: 7px !important;
  padding: 8px !important;
  border-radius: 11px !important;
  background: rgba(0, 0, 0, 0.34) !important;
  border: 1px solid rgba(255, 255, 255, 0.14) !important;
}
#sd_overlay .sd-npc-panel.open { display: flex !important; }
#sd_overlay .sd-npc-list-meta {
  font-size: 9.5px !important;
  line-height: 1.3 !important;
  color: rgba(255, 255, 255, 0.62) !important;
}
#sd_overlay .sd-npc-card {
  display: flex !important;
  flex-direction: column !important;
  gap: 5px !important;
  padding: 7px 8px !important;
  border-radius: 10px !important;
  background: rgba(255, 255, 255, 0.04) !important;
  border: 1px solid rgba(255, 255, 255, 0.09) !important;
}
#sd_overlay .sd-npc-card.editing {
  background: rgba(255, 255, 255, 0.08) !important;
  border-color: rgba(255, 255, 255, 0.34) !important;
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
  color: #fafafa !important;
}
#sd_overlay .sd-npc-status-pill {
  white-space: nowrap !important;
  font-size: 8.5px !important;
  font-weight: 900 !important;
  text-transform: uppercase !important;
  padding: 1.5px 6px !important;
  border-radius: 999px !important;
  border: 1px solid rgba(255, 255, 255, 0.14) !important;
  background: rgba(255, 255, 255, 0.06) !important;
  color: rgba(255, 255, 255, 0.84) !important;
  cursor: pointer !important;
}
#sd_overlay .sd-npc-status-pill.active {
  background: #f4f4f5 !important;
  border-color: #f4f4f5 !important;
  color: #000000 !important;
}
#sd_overlay .sd-npc-status-pill.offscreen {
  background: rgba(255, 255, 255, 0.11) !important;
  border-color: rgba(255, 255, 255, 0.34) !important;
  color: #f4f4f5 !important;
}
#sd_overlay .sd-npc-status-pill.muted {
  opacity: 0.52 !important;
  text-decoration: line-through !important;
}
#sd_overlay .sd-npc-actions {
  display: flex !important;
  align-items: center !important;
  gap: 4px !important;
  flex: none !important;
}
#sd_overlay .sd-npc-detail {
  font-size: 9.5px !important;
  line-height: 1.32 !important;
  color: rgba(255, 255, 255, 0.68) !important;
  word-break: break-word !important;
}
#sd_overlay .sd-npc-snippet {
  font-size: 9px !important;
  line-height: 1.28 !important;
  color: rgba(228, 228, 231, 0.72) !important;
  font-style: italic !important;
  word-break: break-word !important;
}
#sd_overlay .sd-dismissed-box {
  display: flex !important;
  flex-direction: column !important;
  gap: 4px !important;
  padding-top: 6px !important;
  border-top: 1px dashed rgba(255, 255, 255, 0.1) !important;
}

/* Forms & Inputs */
#sd_overlay .sd-form {
  display: none !important;
  flex-direction: column !important;
  gap: 6px !important;
  padding: 8px !important;
  border-radius: 10px !important;
  background: rgba(0, 0, 0, 0.34) !important;
  border: 1px dashed rgba(255, 255, 255, 0.24) !important;
}
#sd_overlay .sd-form.open { display: flex !important; }
#sd_overlay .sd-input {
  width: 100% !important;
  padding: 6px 9px !important;
  border-radius: 9px !important;
  border: 1px solid rgba(255, 255, 255, 0.12) !important;
  background: rgba(0, 0, 0, 0.45) !important;
  color: #fff !important;
  font-family: inherit !important;
  font-size: 11.5px !important;
  outline: none !important;
}
#sd_overlay .sd-input:focus { border-color: rgba(255, 255, 255, 0.68) !important; }
#sd_overlay .sd-icon-inp { width: 42px !important; text-align: center !important; flex: none !important; }

/* Dials Grid */
#sd_overlay .sd-grid { display: grid !important; grid-template-columns: 1fr 1fr !important; gap: 6px !important; }
#sd_overlay .sd-dial {
  position: relative !important;
  text-align: left !important;
  padding: 8px 8px !important;
  border-radius: 10px !important;
  border: 1px solid rgba(255, 255, 255, 0.085) !important;
  background: rgba(255, 255, 255, 0.03) !important;
  color: #f4f4f5 !important;
  cursor: pointer !important;
  display: flex !important;
  flex-direction: column !important;
  gap: 2px !important;
}
#sd_overlay .sd-dial.on {
  background: rgba(255, 255, 255, 0.16) !important;
  border-color: rgba(255, 255, 255, 0.72) !important;
}
#sd_overlay .sd-dial-top {
  display: flex !important;
  align-items: center !important;
  gap: 4px !important;
  font-size: 10.5px !important;
  font-weight: 700 !important;
  line-height: 1.2 !important;
}
#sd_overlay .sd-dial-desc { font-size: 9px !important; color: rgba(255, 255, 255, 0.58) !important; line-height: 1.2 !important; }
#sd_overlay .sd-dial.on .sd-dial-desc { color: #ffffff !important; }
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
  background: rgba(255, 255, 255, 0.08) !important;
  color: rgba(255, 255, 255, 0.68) !important;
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
  border: 1px solid rgba(255, 255, 255, 0.34) !important;
  background: rgba(255, 255, 255, 0.11) !important;
  color: #f4f4f5 !important;
}
#sd_overlay .sd-chip.suggest {
  border-color: rgba(255, 255, 255, 0.12) !important;
  background: rgba(255, 255, 255, 0.04) !important;
  color: rgba(255, 255, 255, 0.70) !important;
}

/* Preview */
#sd_overlay .sd-preview-toggle {
  margin: 6px 0 4px 18px !important;
  border: 0 !important;
  background: transparent !important;
  color: rgba(255, 255, 255, 0.72) !important;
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
  background: rgba(0, 0, 0, 0.45) !important;
  border: 1px dashed rgba(255, 255, 255, 0.24) !important;
  font-size: 10.5px !important;
  line-height: 1.4 !important;
  color: rgba(244, 244, 245, 0.90) !important;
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
  background: rgba(244, 244, 245, 0.92) !important;
  color: #000000 !important;
}
#sd_overlay .sd-footer-status {
  border: 0 !important;
  background: transparent !important;
  color: #000000 !important;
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
  background: #000000 !important;
  color: #ffffff !important;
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

/* ---------- Optional Draggable Floating Button (AMOLED Glass) ---------- */
#sd_float_btn {
  position: fixed !important;
  z-index: 3620 !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  width: 40px !important;
  height: 40px !important;
  padding: 0 !important;
  border-radius: 50% !important;
  border: 1px solid rgba(255, 255, 255, 0.24) !important;
  background: rgba(0, 0, 0, 0.72) !important;
  backdrop-filter: blur(12px) saturate(135%) !important;
  -webkit-backdrop-filter: blur(12px) saturate(135%) !important;
  color: rgba(244, 244, 245, 0.94) !important;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.62) !important;
  cursor: grab !important;
  touch-action: none !important;
  user-select: none !important;
  -webkit-user-select: none !important;
  -webkit-tap-highlight-color: transparent !important;
}
#sd_float_btn:active { cursor: grabbing !important; transform: scale(0.94) !important; }
#sd_float_btn.open {
  background: rgba(244, 244, 245, 0.92) !important;
  color: #000000 !important;
  border-color: #ffffff !important;
}
#sd_float_btn .sd-fb-badge {
  position: absolute !important;
  top: -2px !important;
  right: -2px !important;
  min-width: 15px !important;
  height: 15px !important;
  padding: 0 4px !important;
  border-radius: 999px !important;
  background: #f4f4f5 !important;
  color: #000000 !important;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif !important;
  font-size: 9px !important;
  font-weight: 900 !important;
  line-height: 15px !important;
  text-align: center !important;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.7) !important;
  pointer-events: none !important;
}
#sd_float_btn .sd-fb-dot {
  position: absolute !important;
  top: 4px !important;
  right: 4px !important;
  width: 7px !important;
  height: 7px !important;
  border-radius: 50% !important;
  background: #f4f4f5 !important;
  box-shadow: 0 0 6px rgba(255, 255, 255, 0.8) !important;
  pointer-events: none !important;
}
#sd_float_btn .sd-tb-hidden { display: none !important; }

/* ---------- Chemistry & Variety Compact Chips ---------- */
#sd_overlay .sd-tell-chip {
  display: inline-flex !important;
  align-items: center !important;
  padding: 4px 8px !important;
  border-radius: 999px !important;
  font-size: 10px !important;
  font-weight: 700 !important;
  cursor: pointer !important;
  border: 1px solid rgba(255, 255, 255, 0.14) !important;
  background: rgba(255, 255, 255, 0.04) !important;
  color: rgba(255, 255, 255, 0.76) !important;
}
#sd_overlay .sd-tell-chip.on {
  background: #f4f4f5 !important;
  border-color: #f4f4f5 !important;
  color: #000000 !important;
}
#sd_overlay .sd-launcher-row {
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  gap: 8px !important;
  margin: 8px 0 2px 18px !important;
  padding: 6px 8px !important;
  border-radius: 10px !important;
  background: rgba(255, 255, 255, 0.03) !important;
  border: 1px solid rgba(255, 255, 255, 0.10) !important;
}
#sd_overlay .sd-trig-pill {
  font-size: 8.5px !important;
  font-weight: 800 !important;
  letter-spacing: 0.04em !important;
  text-transform: uppercase !important;
  padding: 2px 6px !important;
  border-radius: 999px !important;
  background: rgba(255, 255, 255, 0.10) !important;
  border: 1px solid rgba(255, 255, 255, 0.22) !important;
  color: #f4f4f5 !important;
}

/* ---------- Injection Settings Card + Guide ---------- */
#sd_overlay .sd-inject-box {
  display: flex !important;
  flex-direction: column !important;
  gap: 7px !important;
  margin: 6px 0 2px 18px !important;
  padding: 8px 9px !important;
  border-radius: 11px !important;
  background: rgba(255, 255, 255, 0.03) !important;
  border: 1px solid rgba(255, 255, 255, 0.11) !important;
}
#sd_overlay .sd-guide-panel {
  display: flex !important;
  flex-direction: column !important;
  gap: 5px !important;
  padding: 8px 9px !important;
  border-radius: 9px !important;
  background: rgba(0, 0, 0, 0.42) !important;
  border: 1px dashed rgba(255, 255, 255, 0.22) !important;
  font-size: 9.8px !important;
  line-height: 1.38 !important;
  color: rgba(255, 255, 255, 0.78) !important;
}
#sd_overlay .sd-guide-panel b { color: #ffffff !important; }
#sd_overlay .sd-hidden { display: none !important; }
`;

const esc = (s) =>
  String(s == null ? '' : s).replace(/[&<>'"]/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c
  ));

const SEC_KEY = 'sd_open_sections_v5';
const UI_KEY = 'sd_ui_prefs_v1';
const FLOAT_POS_KEY = 'sd_float_pos_v1';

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
    injectPrefs: { ...DEFAULT_INJECT_PREFS },
    customDials: [],
    antiSlop: { enabled: false, level: 'light', customBans: [] },
    chemistry: { ...DEFAULT_CHEMISTRY, tells: [] },
    chemistryStatus: { public: false, privateScene: false, affection: false, intimate: false, tension: false },
    variety: { ...DEFAULT_VARIETY, mutePhrases: [] },
    varietyStatus: { ...DEFAULT_VARIETY_STATUS, quickFixes: [] },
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
  let showInjectGuide = false;
  let launcherMode = 'top'; // 'top' | 'float' | 'both'
  let floatPos = null;
  let openSections = new Set(['pulse']);
  try {
    const saved = JSON.parse(localStorage.getItem(SEC_KEY) || 'null');
    if (Array.isArray(saved)) {
      openSections = new Set(saved.filter((x) => x === 'pulse' || x === 'dials' || x === 'antislop' || x === 'chemistry' || x === 'variety'));
    }
    const uiPrefs = JSON.parse(localStorage.getItem(UI_KEY) || 'null');
    if (uiPrefs && typeof uiPrefs === 'object') {
      showNpcList = Boolean(uiPrefs.showNpcList);
      showPreview = Boolean(uiPrefs.showPreview);
      if (uiPrefs.launcherMode === 'top' || uiPrefs.launcherMode === 'float' || uiPrefs.launcherMode === 'both') {
        launcherMode = uiPrefs.launcherMode;
      }
    }
    const savedPos = JSON.parse(localStorage.getItem(FLOAT_POS_KEY) || 'null');
    if (savedPos && typeof savedPos.x === 'number' && typeof savedPos.y === 'number') {
      floatPos = { x: savedPos.x, y: savedPos.y };
    }
  } catch {}
  function saveUiPrefs() {
    try { localStorage.setItem(UI_KEY, JSON.stringify({ showNpcList, showPreview, launcherMode })); } catch {}
  }

  let whisperTimer = null;
  let chemTellTimer = null;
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
      injectPrefs: incoming.injectPrefs && typeof incoming.injectPrefs === 'object'
        ? {
            sendAs: ['system', 'user', 'attach'].includes(incoming.injectPrefs.sendAs) ? incoming.injectPrefs.sendAs : state.injectPrefs.sendAs,
            depth: Number(incoming.injectPrefs.depth) === 0 ? 0 : 1,
            wrapMode: incoming.injectPrefs.wrapMode === 'ooc' ? 'ooc' : 'brackets',
            autoNames: typeof incoming.injectPrefs.autoNames === 'boolean' ? incoming.injectPrefs.autoNames : true,
          }
        : state.injectPrefs,
      customDials: Array.isArray(incoming.customDials) ? incoming.customDials : state.customDials,
      chemistry: incoming.chemistry && typeof incoming.chemistry === 'object'
        ? {
            ...DEFAULT_CHEMISTRY,
            ...incoming.chemistry,
            tells: Array.isArray(incoming.chemistry.tells) ? incoming.chemistry.tells : [],
          }
        : state.chemistry,
      chemistryStatus: incoming.chemistryStatus && typeof incoming.chemistryStatus === 'object'
        ? { public: Boolean(incoming.chemistryStatus.public), privateScene: Boolean(incoming.chemistryStatus.privateScene), affection: Boolean(incoming.chemistryStatus.affection), intimate: Boolean(incoming.chemistryStatus.intimate), tension: Boolean(incoming.chemistryStatus.tension) }
        : state.chemistryStatus,
      variety: incoming.variety && typeof incoming.variety === 'object'
        ? {
            skipObvious: Boolean(incoming.variety.skipObvious),
            rotateRegen: Boolean(incoming.variety.rotateRegen),
            mutePhrases: Array.isArray(incoming.variety.mutePhrases) ? incoming.variety.mutePhrases : [],
          }
        : state.variety,
      varietyStatus: incoming.varietyStatus && typeof incoming.varietyStatus === 'object'
        ? {
            ...DEFAULT_VARIETY_STATUS,
            ...incoming.varietyStatus,
            quickFixes: Array.isArray(incoming.varietyStatus.quickFixes) ? incoming.varietyStatus.quickFixes : [],
          }
        : state.varietyStatus,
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

  // ---------- Optional Draggable Floating Button (Chat ONLY) ----------
  document.querySelectorAll('#sd_float_btn').forEach((el) => el.remove());
  const floatBtn = document.createElement('button');
  floatBtn.id = 'sd_float_btn';
  floatBtn.type = 'button';
  floatBtn.title = 'Silent Director (drag to move)';
  floatBtn.setAttribute('aria-label', 'Silent Director');
  floatBtn.setAttribute('aria-expanded', 'false');
  floatBtn.innerHTML =
    TOPBAR_ICON_SVG +
    '<span class="sd-fb-badge sd-tb-hidden" id="sd_fb_badge"></span>' +
    '<span class="sd-fb-dot sd-tb-hidden" id="sd_fb_dot"></span>';
  const fbBadgeEl = floatBtn.querySelector('#sd_fb_badge');
  const fbDotEl = floatBtn.querySelector('#sd_fb_dot');

  let floatDrag = null;
  let floatMoved = false;

  function placeFloatBtn(force) {
    if (floatDrag && !force) return;
    const vw = window.visualViewport ? window.visualViewport.width : window.innerWidth;
    const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const sz = 40;
    const rawX = floatPos ? floatPos.x : vw - sz - 12;
    const rawY = floatPos ? floatPos.y : Math.round(vh * 0.42);
    const x = Math.max(8, Math.min(vw - sz - 8, Math.round(rawX)));
    const y = Math.max(8, Math.min(vh - sz - 8, Math.round(rawY)));
    floatBtn.style.left = `${x}px`;
    floatBtn.style.top = `${y}px`;
  }

  floatBtn.addEventListener('pointerdown', (e) => {
    const r = floatBtn.getBoundingClientRect();
    floatDrag = { dx: e.clientX - r.left, dy: e.clientY - r.top, x: e.clientX, y: e.clientY };
    floatMoved = false;
    try { floatBtn.setPointerCapture(e.pointerId); } catch {}
  });
  floatBtn.addEventListener('pointermove', (e) => {
    if (!floatDrag) return;
    if (Math.hypot(e.clientX - floatDrag.x, e.clientY - floatDrag.y) > 6) floatMoved = true;
    if (floatMoved) {
      floatPos = { x: e.clientX - floatDrag.dx, y: e.clientY - floatDrag.dy };
      placeFloatBtn(true);
    }
  });
  floatBtn.addEventListener('pointerup', () => {
    if (floatDrag && floatMoved && floatPos) {
      try { localStorage.setItem(FLOAT_POS_KEY, JSON.stringify(floatPos)); } catch {}
      const resetEl = overlay.querySelector('#sd_float_reset_btn');
      if (resetEl) resetEl.classList.remove('sd-hidden');
    }
    floatDrag = null;
  });
  floatBtn.addEventListener('pointercancel', () => { floatDrag = null; });
  floatBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (floatMoved) { floatMoved = false; return; }
    if (isOpen) closeSheet();
    else openSheet();
  });

  function showFloatIfEnabled() {
    if (launcherMode === 'float' || launcherMode === 'both') {
      if (floatBtn.parentElement !== document.body) {
        document.body.appendChild(floatBtn);
        placeFloatBtn(true);
      }
    } else if (floatBtn.isConnected) {
      floatBtn.remove();
    }
  }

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
      if (el.closest('#sd_overlay') || el.closest('#sd_topbar_btn') || el.closest('#sd_float_btn')) continue;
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
        if (hit && !hit.closest('#sd_overlay') && !hit.closest('#sd_topbar_btn') && !hit.closest('#sd_float_btn')) {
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
    if (floatBtn.isConnected) floatBtn.remove();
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
    lastMountCheckAt = Date.now();
    checkChatRouteSwitch();

    const wantsTop = launcherMode === 'top' || launcherMode === 'both';
    const wantsFloat = launcherMode === 'float' || launcherMode === 'both';

    if (!wantsTop && topBtn.isConnected) topBtn.remove();
    if (!wantsFloat && floatBtn.isConnected) floatBtn.remove();

    // Pure Floating mode: gate strictly on active chat composer, never touch top bar!
    if (!wantsTop) {
      const composerFloat = hasBottomComposerPresent(false);
      if (composerFloat || isLikelyGenerating()) {
        absentSince = 0;
        showFloatIfEnabled();
      } else if (floatBtn.isConnected) {
        noteAbsentOrHide();
      }
      return;
    }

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
          if (wantsFloat && !floatBtn.isConnected) showFloatIfEnabled();
          return;
        }
        noteAbsentOrHide();
        return;
      }
    }

    const composer = hasBottomComposerPresent(false);
    if (!composer) {
      if (topBtn.isConnected || floatBtn.isConnected) noteAbsentOrHide();
      return;
    }
    if (wantsFloat) showFloatIfEnabled();

    const candidates = [];
    const nodes = document.querySelectorAll('button, [role="button"], a');
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      if (el === topBtn || el === floatBtn || el.closest('#sd_overlay') || el.closest('#sd_topbar_btn') || el.closest('#sd_float_btn')) continue;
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
    if (!force && topBtn.isConnected && Date.now() - lastMountCheckAt < 180) return;
    if (mountRaf !== null) return;
    mountRaf = requestAnimationFrame(() => {
      mountRaf = null;
      mountIntoTopBar(Boolean(force));
      if (isOpen) placeDropdown();
    });
  }

  const observer = new MutationObserver((records) => {
    for (let i = 0; i < records.length; i++) {
      const target = records[i].target;
      if (
        target &&
        (target === topBtn ||
          target === floatBtn ||
          topBtn.contains(target) ||
          floatBtn.contains(target) ||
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
        <button type="button" class="sd-close" data-act="close" title="Close">${CLOSE_SVG}</button>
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
                  <span class="sd-sub" id="sd_clock_txt" style="color:#ffffff !important;font-weight:700;">Auto dice ready</span>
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
                    <span class="sd-label" style="color:#f4f4f5 !important;">Scanned & Pinned NPCs</span>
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

          <div class="sd-elbow l2r"></div>

          <!-- 04: CHEMISTRY (RIGHT, per-chat) -->
          <div class="sd-sec side-right" id="sd_sec_chemistry">
            <i class="sd-node"></i>
            <button type="button" class="sd-sec-head" data-sec="chemistry">
              <span class="sd-plus">${PLUS_SVG}</span>
              <span class="sd-sec-pill sd-hidden" id="sd_chem_pill">SOFT</span>
              <span class="sd-sec-titles">
                <span class="sd-sec-title">Chemistry</span>
                <span class="sd-sec-sub" id="sd_chem_sub">anti-robot · bond · pace-match</span>
              </span>
              <span class="sd-num">04</span>
            </button>
            <div class="sd-sec-body">
              <div class="sd-row">
                <div style="display:flex;align-items:center;gap:5px;min-width:0;">
                  <span class="sd-label">Bond Stage</span>
                  <span class="sd-chat-scope">This chat</span>
                </div>
                <div class="sd-row-wrap" id="sd_chem_trigs" style="justify-content:flex-end;"></div>
              </div>
              <div class="sd-seg">
                <button type="button" class="sd-seg-btn" data-bond="off">Off</button>
                <button type="button" class="sd-seg-btn" data-bond="wary">Wary</button>
                <button type="button" class="sd-seg-btn" data-bond="soft_spot">Soft Spot</button>
                <button type="button" class="sd-seg-btn" data-bond="established">Established</button>
              </div>

              <div id="sd_chem_details" style="display:flex;flex-direction:column;gap:8px;">
                <div class="sd-row">
                  <span class="sd-label" style="flex:none;">Warmth</span>
                  <div class="sd-seg" style="max-width:210px;">
                    <button type="button" class="sd-seg-btn" data-warmth="subtle">Subtle</button>
                    <button type="button" class="sd-seg-btn" data-warmth="balanced">Balanced</button>
                    <button type="button" class="sd-seg-btn" data-warmth="open">Open</button>
                  </div>
                </div>

                <div class="sd-row">
                  <div>
                    <div class="sd-mini-title" style="font-size:11px;">Public / Private Split</div>
                    <div class="sd-sub">Outer mask around others; softer tells just for {{user}}.</div>
                  </div>
                  <button type="button" class="sd-switch" id="sd_chem_split_sw" data-act="toggleChemSplit" aria-label="Toggle Public Private Split"></button>
                </div>

                <div class="sd-row">
                  <div>
                    <div class="sd-mini-title" style="font-size:11px;">Kiss & Touch Reciprocate</div>
                    <div class="sd-sub">Kisses/holds back actively instead of stiff "letting" you.</div>
                  </div>
                  <button type="button" class="sd-switch" id="sd_chem_recip_sw" data-act="toggleChemRecip" aria-label="Toggle Affection Reciprocation"></button>
                </div>

                <div class="sd-row">
                  <div>
                    <div class="sd-mini-title" style="font-size:11px;">Banter != Cruel</div>
                    <div class="sd-sub">Dry friction stays witty, never mean or dismissive.</div>
                  </div>
                  <button type="button" class="sd-switch" id="sd_chem_banter_sw" data-act="toggleChemBanter" aria-label="Toggle Banter Not Cruel"></button>
                </div>

                <div class="sd-row">
                  <div>
                    <div class="sd-mini-title" style="font-size:11px;">Pace-Match Intimacy</div>
                    <div class="sd-sub">Blocks unsolicited breeding/alpha tropes in NSFW scenes.</div>
                  </div>
                  <button type="button" class="sd-switch" id="sd_chem_nsfw_sw" data-act="toggleChemNsfw" aria-label="Toggle Pace-Match Intimacy"></button>
                </div>

                <span class="sd-label" style="margin-top:2px;">Behavioral Soft Tells</span>
                <div class="sd-row-wrap">
                  ${CHEMISTRY_TELLS.map((t) => `<button type="button" class="sd-tell-chip" data-tell="${t.id}">${esc(t.label)}</button>`).join('')}
                </div>

                <span class="sd-label" style="margin-top:2px;">Custom Tell (This Chat)</span>
                <input type="text" class="sd-input" id="sd_chem_tell" maxlength="220" placeholder="e.g. dry humor never bites, pulls her closer instead of freezing up…" />
              </div>
            </div>
          </div>

          <div class="sd-elbow r2l"></div>

          <!-- 05: VARIETY (LEFT, global) -->
          <div class="sd-sec side-left" id="sd_sec_variety">
            <i class="sd-node"></i>
            <button type="button" class="sd-sec-head" data-sec="variety">
              <span class="sd-num">05</span>
              <span class="sd-sec-titles">
                <span class="sd-sec-title">Variety</span>
                <span class="sd-sec-sub" id="sd_var_sub">break repeats · fresh regen angles</span>
              </span>
              <span class="sd-sec-pill sd-hidden" id="sd_var_pill">ON</span>
              <span class="sd-plus">${PLUS_SVG}</span>
            </button>
            <div class="sd-sec-body">
              <div class="sd-row">
                <div>
                  <div class="sd-mini-title" style="font-size:11px;">Skip First Instinct</div>
                  <div class="sd-sub">Discards the obvious canned quip even on fresh chats.</div>
                </div>
                <button type="button" class="sd-switch" id="sd_var_skip_sw" data-act="toggleVarSkip" aria-label="Toggle Skip First Instinct"></button>
              </div>

              <div class="sd-row">
                <div>
                  <div class="sd-mini-title" style="font-size:11px;">Auto-Rotate Regen</div>
                  <div class="sd-sub">Swaps opening angle on every regenerate / swipe.</div>
                </div>
                <button type="button" class="sd-switch" id="sd_var_rot_sw" data-act="toggleVarRotate" aria-label="Toggle Auto-Rotate Regen"></button>
              </div>

              <div class="sd-clock-box">
                <div class="sd-row">
                  <span class="sd-sub" id="sd_var_angle_txt" style="color:#ffffff !important;font-weight:700;">Angle: Auto</span>
                  <div style="display:flex;align-items:center;gap:4px;">
                    <button type="button" class="sd-ghost-btn" data-act="nextAngle">Next Angle →</button>
                    <button type="button" class="sd-ghost-btn off sd-hidden" id="sd_var_reset_btn" data-act="resetAngle">Reset</button>
                  </div>
                </div>
              </div>

              <span class="sd-label" style="margin-top:2px;">Last Reply Felt Off (One-Turn Fix)</span>
              <div class="sd-row-wrap">
                ${QUICK_FIXES.map((q) => `<button type="button" class="sd-tell-chip" data-qfix="${q.id}">${esc(q.label)}</button>`).join('')}
              </div>

              <div class="sd-row" style="margin-top:2px;">
                <span class="sd-label">Mute Stuck Phrases (Temp)</span>
                <button type="button" class="sd-ghost-btn off sd-hidden" id="sd_var_clear_mutes" data-act="clearMutes">Clear all</button>
              </div>
              <div class="sd-row" style="gap:5px;">
                <input type="text" class="sd-input" id="sd_var_mute_input" maxlength="64" placeholder="e.g. it's new…" />
                <button type="button" class="sd-action-btn" data-act="addMute">Mute</button>
              </div>
              <div class="sd-row-wrap" id="sd_var_mute_chips"></div>
            </div>
          </div>

          <!-- Compact Launcher Placement Choice -->
          <div class="sd-launcher-row">
            <span class="sd-label" style="flex:none;">Button</span>
            <div class="sd-seg" style="max-width:196px;">
              <button type="button" class="sd-seg-btn" data-launcher="top">Top Bar</button>
              <button type="button" class="sd-seg-btn" data-launcher="float">Floating</button>
              <button type="button" class="sd-seg-btn" data-launcher="both">Both</button>
            </div>
            <button type="button" class="sd-ghost-btn off sd-hidden" id="sd_float_reset_btn" data-act="resetFloatPos" title="Reset floating button position">Reset</button>
          </div>

          <!-- Compact Injection Role / Depth Card (mirrors Lumiverse Author's Note) -->
          <div class="sd-inject-box">
            <div class="sd-row">
              <div style="display:flex;align-items:center;gap:5px;min-width:0;">
                <span class="sd-label">Injection</span>
                <span class="sd-trig-pill" id="sd_inj_badge">SYS · D1</span>
              </div>
              <button type="button" class="sd-ghost-btn off" id="sd_inj_guide_btn" data-act="toggleInjectGuide">? Guide</button>
            </div>

            <div class="sd-row">
              <span class="sd-label" style="flex:none;width:46px;">Role</span>
              <div class="sd-seg">
                <button type="button" class="sd-seg-btn" data-send-as="system">System</button>
                <button type="button" class="sd-seg-btn" data-send-as="user">User</button>
                <button type="button" class="sd-seg-btn" data-send-as="attach">Attach</button>
              </div>
            </div>

            <div class="sd-row" id="sd_inj_depth_row">
              <span class="sd-label" style="flex:none;width:46px;">Depth</span>
              <div class="sd-seg">
                <button type="button" class="sd-seg-btn" data-depth="0">0 · End</button>
                <button type="button" class="sd-seg-btn" data-depth="1">1 · Before</button>
              </div>
            </div>

            <div class="sd-row">
              <span class="sd-label" style="flex:none;width:46px;">Format</span>
              <div class="sd-seg">
                <button type="button" class="sd-seg-btn" data-wrap="brackets">Note (Clean)</button>
                <button type="button" class="sd-seg-btn" data-wrap="ooc">((OOC))</button>
              </div>
            </div>

            <div class="sd-row">
              <div>
                <div class="sd-mini-title" style="font-size:10.5px;">Fill Real Names</div>
                <div class="sd-sub" id="sd_inj_names_sub" style="font-size:9.5px;">Swaps {{char}} / {{user}} once scanned.</div>
              </div>
              <button type="button" class="sd-switch" id="sd_inj_names_sw" data-act="toggleAutoNames" aria-label="Toggle Fill Real Names"></button>
            </div>

            <div class="sd-guide-panel sd-hidden" id="sd_inj_guide">
              <div><b>System (default):</b> Sends behind the scenes as a hidden rule—cleanest separation with zero chat clutter. Best for Gemini & well-behaved proxies.</div>
              <div><b>User:</b> Sends as a separate hidden user message near the bottom. Good fallback if a proxy ignores mid-chat System notes.</div>
              <div><b>Attach:</b> Tacks notes onto the outgoing copy of your latest message (your saved chat stays clean). Usually the strongest option for <b>Claude</b>—won't get hoisted away by Anthropic adapters.</div>
              <div><b>Depth 0 vs 1:</b> Same idea as Lumiverse's Author's Note. <b>1 · Before</b> sits right above your latest message; <b>0 · End</b> sits right after it for stronger recency (not needed for Attach).</div>
              <div><b>Note vs ((OOC)):</b> Keep <b>Note (Clean)</b> if your preset contains rules like "No OOC commands." Switch to <b>((OOC))</b> only if a model prefers classic OOC tags.</div>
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
  const warnEl = overlay.querySelector('#sd_warn');
  const secPulseEl = overlay.querySelector('#sd_sec_pulse');
  const secDialsEl = overlay.querySelector('#sd_sec_dials');
  const secSlopEl = overlay.querySelector('#sd_sec_antislop');
  const secChemEl = overlay.querySelector('#sd_sec_chemistry');
  const secVarEl = overlay.querySelector('#sd_sec_variety');
  const chemPillEl = overlay.querySelector('#sd_chem_pill');
  const chemSubEl = overlay.querySelector('#sd_chem_sub');
  const chemTrigsEl = overlay.querySelector('#sd_chem_trigs');
  const chemDetailsEl = overlay.querySelector('#sd_chem_details');
  const chemSplitSwEl = overlay.querySelector('#sd_chem_split_sw');
  const chemRecipSwEl = overlay.querySelector('#sd_chem_recip_sw');
  const chemBanterSwEl = overlay.querySelector('#sd_chem_banter_sw');
  const chemNsfwSwEl = overlay.querySelector('#sd_chem_nsfw_sw');
  const chemTellEl = overlay.querySelector('#sd_chem_tell');
  const varPillEl = overlay.querySelector('#sd_var_pill');
  const varSubEl = overlay.querySelector('#sd_var_sub');
  const varSkipSwEl = overlay.querySelector('#sd_var_skip_sw');
  const varRotSwEl = overlay.querySelector('#sd_var_rot_sw');
  const varAngleTxtEl = overlay.querySelector('#sd_var_angle_txt');
  const varResetBtnEl = overlay.querySelector('#sd_var_reset_btn');
  const varMuteInputEl = overlay.querySelector('#sd_var_mute_input');
  const varMuteChipsEl = overlay.querySelector('#sd_var_mute_chips');
  const varClearMutesEl = overlay.querySelector('#sd_var_clear_mutes');
  const floatResetBtnEl = overlay.querySelector('#sd_float_reset_btn');
  const injBadgeEl = overlay.querySelector('#sd_inj_badge');
  const injGuideBtnEl = overlay.querySelector('#sd_inj_guide_btn');
  const injGuideEl = overlay.querySelector('#sd_inj_guide');
  const injDepthRowEl = overlay.querySelector('#sd_inj_depth_row');
  const injNamesSwEl = overlay.querySelector('#sd_inj_names_sw');
  const injNamesSubEl = overlay.querySelector('#sd_inj_names_sub');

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
    let maxH = Math.max(220, Math.round(vvH - 68));
    if (topBtn.isConnected && launcherMode !== 'float') {
      const r = topBtn.getBoundingClientRect();
      if (r.bottom > 0 && r.bottom < vvH * 0.4) top = Math.round(r.bottom + 8);
      top = Math.max(46, Math.min(vvH - 180, top));
      maxH = Math.max(200, Math.round(vvH - top - 14));
    } else if (floatBtn.isConnected) {
      const r = floatBtn.getBoundingClientRect();
      if (r.top < vvH * 0.42) {
        top = Math.round(Math.min(vvH - 220, r.bottom + 8));
        maxH = Math.max(200, Math.round(vvH - top - 14));
      } else {
        top = 46;
        maxH = Math.max(220, Math.min(Math.round(vvH * 0.78), Math.round(r.top - 54)));
        if (maxH < 280) maxH = Math.max(220, Math.round(vvH - 64));
      }
    }
    dropdownEl.style.top = `${top}px`;
    dropdownEl.style.right = '10px';
    dropdownEl.style.maxHeight = `${maxH}px`;
  }

  function quickFixCount() {
    const vs = state.varietyStatus || DEFAULT_VARIETY_STATUS;
    return (Array.isArray(vs.quickFixes) ? vs.quickFixes.length : 0) + (vs.queuedAngle !== null && vs.queuedAngle !== undefined ? 1 : 0);
  }

  function armedCount() {
    return state.activeDials.length + (state.whisper.trim() ? 1 : 0) + quickFixCount();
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
    const chemOn = state.chemistry && state.chemistry.bond !== 'off';
    const varOn = state.variety && (state.variety.skipObvious || state.variety.rotateRegen || (state.variety.mutePhrases && state.variety.mutePhrases.length > 0));
    const activeAnything = (lw.worldEnabled && lw.autoPulse) || state.antiSlop.enabled || chemOn || varOn;
    const nextKey = n > 0 ? `b:${n}` : ps.forcePulse ? 'b:!' : activeAnything ? 'd' : '';

    if (nextKey !== lastBadgeKey) {
      lastBadgeKey = nextKey;
      if (nextKey.startsWith('b:')) {
        const txt = nextKey.slice(2);
        tbBadgeEl.textContent = txt;
        tbBadgeEl.classList.remove('sd-tb-hidden');
        tbDotEl.classList.add('sd-tb-hidden');
        fbBadgeEl.textContent = txt;
        fbBadgeEl.classList.remove('sd-tb-hidden');
        fbDotEl.classList.add('sd-tb-hidden');
      } else if (nextKey === 'd') {
        tbBadgeEl.classList.add('sd-tb-hidden');
        tbDotEl.classList.remove('sd-tb-hidden');
        fbBadgeEl.classList.add('sd-tb-hidden');
        fbDotEl.classList.remove('sd-tb-hidden');
      } else {
        tbBadgeEl.classList.add('sd-tb-hidden');
        tbDotEl.classList.add('sd-tb-hidden');
        fbBadgeEl.classList.add('sd-tb-hidden');
        fbDotEl.classList.add('sd-tb-hidden');
      }
    }
    topBtn.classList.toggle('open', isOpen);
    topBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    floatBtn.classList.toggle('open', isOpen);
    floatBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  }

  function syncSectionsUI() {
    secPulseEl.classList.toggle('open', openSections.has('pulse'));
    secDialsEl.classList.toggle('open', openSections.has('dials'));
    secSlopEl.classList.toggle('open', openSections.has('antislop'));
    secChemEl.classList.toggle('open', openSections.has('chemistry'));
    secVarEl.classList.toggle('open', openSections.has('variety'));

    const chemOn = state.chemistry && state.chemistry.bond !== 'off';
    const v = state.variety || DEFAULT_VARIETY;
    const varOn = v.skipObvious || v.rotateRegen || (Array.isArray(v.mutePhrases) && v.mutePhrases.length > 0) || quickFixCount() > 0;
    const dialArmed = state.activeDials.length + (state.whisper.trim() ? 1 : 0);

    secPulseEl.classList.toggle('active', state.livingWorld.worldEnabled && (state.livingWorld.autoPulse || state.pulseStatus.forcePulse));
    secDialsEl.classList.toggle('active', dialArmed > 0);
    secSlopEl.classList.toggle('active', state.antiSlop.enabled);
    secChemEl.classList.toggle('active', chemOn);
    secVarEl.classList.toggle('active', varOn);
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
                  <span class="sd-label" style="color:#f4f4f5 !important;">${isAuto ? 'Fix & Pin NPC' : 'Edit NPC'}</span>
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
    const n = state.activeDials.length + (state.whisper.trim() ? 1 : 0);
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

  function syncChemistryUI() {
    const c = state.chemistry || DEFAULT_CHEMISTRY;
    const tr = state.chemistryStatus || {};
    const isOn = c.bond !== 'off';
    chemPillEl.classList.toggle('sd-hidden', !isOn);
    chemPillEl.textContent = (BOND_LABELS[c.bond] || 'ON').toUpperCase();
    chemSubEl.textContent = isOn
      ? `${BOND_LABELS[c.bond]} · ${c.warmth}${(c.tells && c.tells.length) ? ` · ${c.tells.length} tells` : ''}`
      : 'anti-robot · bond · pace-match';

    overlay.querySelectorAll('[data-bond]').forEach((b) => {
      b.classList.toggle('on', b.dataset.bond === c.bond);
    });
    overlay.querySelectorAll('[data-warmth]').forEach((b) => {
      b.classList.toggle('on', b.dataset.warmth === c.warmth);
    });
    chemDetailsEl.classList.toggle('sd-dimmed', !isOn);
    chemSplitSwEl.classList.toggle('on', Boolean(c.privateSplit));
    chemRecipSwEl.classList.toggle('on', Boolean(c.reciprocate));
    chemBanterSwEl.classList.toggle('on', Boolean(c.banterNotCruel));
    chemNsfwSwEl.classList.toggle('on', Boolean(c.nsfwMatch));

    const tellSet = new Set(Array.isArray(c.tells) ? c.tells : []);
    overlay.querySelectorAll('[data-tell]').forEach((b) => {
      b.classList.toggle('on', tellSet.has(b.dataset.tell));
    });
    if (document.activeElement !== chemTellEl) chemTellEl.value = c.customTell || '';

    const tags = [];
    if (tr.intimate) tags.push('NSFW');
    else if (tr.affection) tags.push('Touch');
    if (tr.privateScene) tags.push('Private');
    else if (tr.public) tags.push('Public');
    if (tr.tension) tags.push('Banter');
    chemTrigsEl.innerHTML = tags.map((t) => `<span class="sd-trig-pill">${t}</span>`).join('');
  }

  function syncVarietyUI() {
    const v = state.variety || DEFAULT_VARIETY;
    const vs = state.varietyStatus || DEFAULT_VARIETY_STATUS;
    const qfs = Array.isArray(vs.quickFixes) ? vs.quickFixes : [];
    const mutes = Array.isArray(v.mutePhrases) ? v.mutePhrases : [];
    const activeCount = (v.skipObvious ? 1 : 0) + (v.rotateRegen ? 1 : 0) + (mutes.length ? 1 : 0) + (qfs.length ? 1 : 0) + (vs.queuedAngle !== null && vs.queuedAngle !== undefined ? 1 : 0);

    varPillEl.classList.toggle('sd-hidden', activeCount === 0);
    varPillEl.textContent = qfs.length > 0 ? `${qfs.length} FIX` : mutes.length > 0 ? `${mutes.length} MUTE` : 'ON';
    varSubEl.textContent = qfs.length > 0
      ? `${qfs.length} one-turn fix armed`
      : mutes.length > 0
        ? `${mutes.length} muted · ${v.rotateRegen ? 'rotating' : 'fresh'}`
        : v.rotateRegen || v.skipObvious
          ? `${v.skipObvious ? 'skip-1st' : ''}${v.skipObvious && v.rotateRegen ? ' · ' : ''}${v.rotateRegen ? 'auto-rotate' : ''}`
          : 'break repeats · fresh regen angles';

    varSkipSwEl.classList.toggle('on', Boolean(v.skipObvious));
    varRotSwEl.classList.toggle('on', Boolean(v.rotateRegen));

    const angIdx = vs.queuedAngle !== null && vs.queuedAngle !== undefined ? vs.queuedAngle : vs.lastAngleIdx;
    if (angIdx !== null && angIdx !== undefined && VARIETY_ANGLES[angIdx]) {
      varAngleTxtEl.textContent = `${vs.queuedAngle !== null && vs.queuedAngle !== undefined ? 'Next' : 'Last'}: ${VARIETY_ANGLES[angIdx].label} (${angIdx + 1}/${VARIETY_ANGLES.length})`;
      varResetBtnEl.classList.remove('sd-hidden');
    } else {
      varAngleTxtEl.textContent = v.rotateRegen ? 'Angle: Auto on regen' : 'Angle: Auto (off)';
      varResetBtnEl.classList.add('sd-hidden');
    }

    const qfSet = new Set(qfs);
    overlay.querySelectorAll('[data-qfix]').forEach((b) => {
      b.classList.toggle('on', qfSet.has(b.dataset.qfix));
    });

    varClearMutesEl.classList.toggle('sd-hidden', mutes.length === 0);
    varMuteChipsEl.innerHTML = mutes.length
      ? mutes.map((p, i) => `<button type="button" class="sd-chip" data-rm-mute="${i}" title="Unmute">${esc(p)} ×</button>`).join('')
      : `<span class="sd-sub">No muted phrases yet.</span>`;
  }

  function syncLauncherUI() {
    overlay.querySelectorAll('[data-launcher]').forEach((b) => {
      b.classList.toggle('on', b.dataset.launcher === launcherMode);
    });
    floatResetBtnEl.classList.toggle('sd-hidden', !(floatPos && (launcherMode === 'float' || launcherMode === 'both')));
  }

  function addMutedPhrase() {
    const val = varMuteInputEl.value.trim();
    if (!val) return;
    const cur = state.variety && Array.isArray(state.variety.mutePhrases) ? state.variety.mutePhrases : [];
    if (!cur.some((x) => x.toLowerCase() === val.toLowerCase())) {
      varMuteInputEl.value = '';
      void pushVariety({ mutePhrases: [...cur, val] });
    }
  }

  async function pushChemistry(patch) {
    state.chemistry = { ...(state.chemistry || DEFAULT_CHEMISTRY), ...patch };
    syncAll();
    try {
      const res = await rpc('sd_set_chemistry', { chemistry: state.chemistry });
      applyStateResponse(res);
    } catch (err) { handleRpcError('sd_set_chemistry', err); }
  }

  async function pushVariety(patch) {
    state.variety = { ...(state.variety || DEFAULT_VARIETY), ...patch };
    syncAll();
    try {
      const res = await rpc('sd_set_variety', { variety: state.variety });
      applyStateResponse(res);
    } catch (err) { handleRpcError('sd_set_variety', err); }
  }

  async function pushVarietyAction(action, fixId) {
    try {
      const res = await rpc('sd_variety_action', fixId ? { action, fixId } : { action });
      applyStateResponse(res);
    } catch (err) { handleRpcError('sd_variety_action', err); }
  }

  function syncInjectUI() {
    const inj = state.injectPrefs || DEFAULT_INJECT_PREFS;
    const roleShort = inj.sendAs === 'attach' ? 'ATT' : inj.sendAs === 'user' ? 'USR' : 'SYS';
    const oocBit = inj.wrapMode === 'ooc' ? ' · OOC' : '';
    injBadgeEl.textContent = inj.sendAs === 'attach' ? `${roleShort}${oocBit}` : `${roleShort} · D${inj.depth}${oocBit}`;

    overlay.querySelectorAll('[data-send-as]').forEach((b) => {
      b.classList.toggle('on', b.dataset.sendAs === inj.sendAs);
    });
    overlay.querySelectorAll('[data-depth]').forEach((b) => {
      b.classList.toggle('on', Number(b.dataset.depth) === inj.depth);
    });
    overlay.querySelectorAll('[data-wrap]').forEach((b) => {
      b.classList.toggle('on', b.dataset.wrap === inj.wrapMode);
    });
    injDepthRowEl.classList.toggle('sd-dimmed', inj.sendAs === 'attach');
    injNamesSwEl.classList.toggle('on', Boolean(inj.autoNames));

    const ss = state.scanStatus || DEFAULT_SCAN_STATUS;
    if (!inj.autoNames) {
      injNamesSubEl.textContent = 'Off — leaves raw {{char}} / {{user}} macros.';
    } else if (ss.mainChar || ss.mainUser) {
      injNamesSubEl.textContent = `Using: ${ss.mainChar || '{{char}}'} / ${ss.mainUser || '{{user}}'}`;
    } else {
      injNamesSubEl.textContent = 'Swaps {{char}} / {{user}} once 1 reply is scanned.';
    }

    injGuideBtnEl.classList.toggle('on', showInjectGuide);
    injGuideBtnEl.classList.toggle('off', !showInjectGuide);
    injGuideBtnEl.textContent = showInjectGuide ? 'Hide Guide' : '? Guide';
    injGuideEl.classList.toggle('sd-hidden', !showInjectGuide);
  }

  async function pushInject(patch) {
    state.injectPrefs = { ...(state.injectPrefs || DEFAULT_INJECT_PREFS), ...patch };
    syncAll();
    try {
      const res = await rpc('sd_set_inject', { injectPrefs: state.injectPrefs });
      applyStateResponse(res);
    } catch (err) { handleRpcError('sd_set_inject', err); }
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
    if (state.chemistry && state.chemistry.bond !== 'off') parts.push((BOND_LABELS[state.chemistry.bond] || 'CHEM').toUpperCase());
    if (state.variety && (state.variety.skipObvious || state.variety.rotateRegen || (state.variety.mutePhrases && state.variety.mutePhrases.length))) parts.push('VAR');
    if (state.antiSlop.enabled) parts.push('SHIELD');

    footerStatusEl.textContent = parts.join(' · ');
    const canClear = n > 0 || ps.forcePulse;
    footerBtnEl.textContent = canClear ? 'CLEAR ↺' : 'HIDE ↑';
    footerBtnEl.title = canClear ? 'Clear armed dials & manual override' : 'Close dropdown';
  }

  function syncAll() {
    syncWarnUI();
    syncTopBarBadge();
    syncSectionsUI();
    syncPulseUI();
    syncDialsUI();
    syncAntiSlopUI();
    syncChemistryUI();
    syncVarietyUI();
    syncLauncherUI();
    syncInjectUI();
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

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) { closeSheet(); return; }
    const target = e.target;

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

    const bondBtn = target?.closest?.('[data-bond]');
    if (bondBtn) { void pushChemistry({ bond: bondBtn.dataset.bond }); return; }

    const warmthBtn = target?.closest?.('[data-warmth]');
    if (warmthBtn) { void pushChemistry({ warmth: warmthBtn.dataset.warmth }); return; }

    const tellBtn = target?.closest?.('[data-tell]');
    if (tellBtn) {
      const tid = tellBtn.dataset.tell;
      const cur = Array.isArray(state.chemistry.tells) ? state.chemistry.tells : [];
      const next = cur.includes(tid) ? cur.filter((x) => x !== tid) : [...cur, tid];
      void pushChemistry({ tells: next });
      return;
    }

    const qfixBtn = target?.closest?.('[data-qfix]');
    if (qfixBtn) {
      const fid = qfixBtn.dataset.qfix;
      const cur = Array.isArray(state.varietyStatus.quickFixes) ? [...state.varietyStatus.quickFixes] : [];
      const idx = cur.indexOf(fid);
      if (idx >= 0) cur.splice(idx, 1);
      else cur.push(fid);
      state.varietyStatus = { ...state.varietyStatus, quickFixes: cur };
      syncAll();
      void pushVarietyAction('toggleQuickFix', fid);
      return;
    }

    const rmMuteBtn = target?.closest?.('[data-rm-mute]');
    if (rmMuteBtn) {
      const idx = Number(rmMuteBtn.dataset.rmMute);
      const next = [...(state.variety.mutePhrases || [])];
      if (Number.isInteger(idx) && idx >= 0 && idx < next.length) {
        next.splice(idx, 1);
        void pushVariety({ mutePhrases: next });
      }
      return;
    }

    const sendAsBtn = target?.closest?.('[data-send-as]');
    if (sendAsBtn) { void pushInject({ sendAs: sendAsBtn.dataset.sendAs }); return; }

    const depthBtn = target?.closest?.('[data-depth]');
    if (depthBtn) { void pushInject({ depth: Number(depthBtn.dataset.depth) === 0 ? 0 : 1 }); return; }

    const wrapBtn = target?.closest?.('[data-wrap]');
    if (wrapBtn) { void pushInject({ wrapMode: wrapBtn.dataset.wrap === 'ooc' ? 'ooc' : 'brackets' }); return; }

    const launchBtn = target?.closest?.('[data-launcher]');
    if (launchBtn) {
      const mode = launchBtn.dataset.launcher;
      if (mode === 'top' || mode === 'float' || mode === 'both') {
        launcherMode = mode;
        saveUiPrefs();
        syncLauncherUI();
        mountIntoTopBar(true);
        if (isOpen) placeDropdown();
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
    if (!actBtn) return;
    const act = actBtn.dataset.act;

    if (act === 'close') {
      closeSheet();
    } else if (act === 'footerJump') {
      const targetSec = quickFixCount() > 0 ? 'variety' : (state.activeDials.length > 0 || state.whisper.trim()) ? 'dials' : 'pulse';
      openSections.add(targetSec);
      try { localStorage.setItem(SEC_KEY, JSON.stringify(Array.from(openSections))); } catch {}
      syncSectionsUI();
      (targetSec === 'variety' ? secVarEl : targetSec === 'dials' ? secDialsEl : secPulseEl)?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
    } else if (act === 'footerAction') {
      if (armedCount() > 0 || state.pulseStatus.forcePulse) {
        state.activeDials = [];
        state.whisper = '';
        state.pulseStatus = { ...state.pulseStatus, forcePulse: false, forcedKind: null };
        state.varietyStatus = { ...state.varietyStatus, quickFixes: [], queuedAngle: null };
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
        state.varietyStatus = { ...state.varietyStatus, quickFixes: [], queuedAngle: null };
      recomputeLocalPulseStatus();
      syncAll();
      void rpc('sd_clear_dials').then(applyStateResponse).catch((err) => handleRpcError('sd_clear_dials', err));
    } else if (act === 'toggleSlop') {
      void pushAntiSlop({ enabled: !state.antiSlop.enabled });
    } else if (act === 'addBan') {
      addCustomBan();
    } else if (act === 'toggleChemSplit') {
      void pushChemistry({ privateSplit: !state.chemistry.privateSplit });
    } else if (act === 'toggleChemRecip') {
      void pushChemistry({ reciprocate: !state.chemistry.reciprocate });
    } else if (act === 'toggleChemBanter') {
      void pushChemistry({ banterNotCruel: !state.chemistry.banterNotCruel });
    } else if (act === 'toggleChemNsfw') {
      void pushChemistry({ nsfwMatch: !state.chemistry.nsfwMatch });
    } else if (act === 'toggleVarSkip') {
      void pushVariety({ skipObvious: !state.variety.skipObvious });
    } else if (act === 'toggleVarRotate') {
      void pushVariety({ rotateRegen: !state.variety.rotateRegen });
    } else if (act === 'nextAngle') {
      void pushVarietyAction('nextAngle');
    } else if (act === 'resetAngle') {
      void pushVarietyAction('resetAngle');
    } else if (act === 'addMute') {
      addMutedPhrase();
    } else if (act === 'clearMutes') {
      void pushVarietyAction('clearMutes');
    } else if (act === 'resetFloatPos') {
      floatPos = null;
      try { localStorage.removeItem(FLOAT_POS_KEY); } catch {}
      placeFloatBtn(true);
      syncLauncherUI();
    } else if (act === 'toggleAutoNames') {
      void pushInject({ autoNames: !state.injectPrefs.autoNames });
    } else if (act === 'toggleInjectGuide') {
      showInjectGuide = !showInjectGuide;
      syncInjectUI();
      if (showInjectGuide) injGuideEl?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
    } else if (act === 'togglePreview') {
      showPreview = !showPreview;
      saveUiPrefs();
      syncPreviewAndFooter();
    }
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

  banInputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); addCustomBan(); }
  });
  castTieEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); submitCast(); }
  });

  chemTellEl.addEventListener('input', () => {
    state.chemistry = { ...(state.chemistry || DEFAULT_CHEMISTRY), customTell: chemTellEl.value };
    if (chemTellTimer) clearTimeout(chemTellTimer);
    chemTellTimer = setTimeout(() => { void pushChemistry({ customTell: state.chemistry.customTell }); }, 320);
  });
  chemTellEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (chemTellTimer) clearTimeout(chemTellTimer);
      void pushChemistry({ customTell: chemTellEl.value });
      chemTellEl.blur();
    }
  });
  varMuteInputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); addMutedPhrase(); }
  });

  whisperEl.addEventListener('input', () => {
    state.whisper = whisperEl.value;
    syncTopBarBadge();
    syncPreviewAndFooter();
    clearBtnEl.disabled = (state.activeDials.length + (state.whisper.trim() ? 1 : 0)) === 0 && !state.pulseStatus.forcePulse;
    if (whisperTimer) clearTimeout(whisperTimer);
    whisperTimer = setTimeout(() => { void pushDials({ whisper: state.whisper }); }, 280);
  });

  const onKeyDown = (e) => { if (e.key === 'Escape' && isOpen) closeSheet(); };
  const onViewportChange = () => { scheduleMount(); if (floatBtn.isConnected) placeFloatBtn(false); if (isOpen) placeDropdown(); };
  const onAnyTap = () => { setTimeout(scheduleMount, 80); setTimeout(scheduleMount, 280); };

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
    if (chemTellTimer) clearTimeout(chemTellTimer);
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
    floatBtn.remove();
    overlay.remove();
    styleEl.remove();
  };
}
