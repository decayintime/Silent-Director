/**
 * Silent Director v1.2.0 — Lumiverse Spindle Frontend
 *
 * - Persistent Chat Top-Bar trigger ONLY (no composer icon, no floating pill).
 * - Sleek dark plum-charcoal + pastel pink circuit-node dropdown anchored under the top bar:
 *     01 WORLD PULSE     (Auto-Pulse clock, Quiet Guard, Force Next, Mini Scene Cast)
 *     02 DIRECTOR DIALS  (4 Living-World + 6 Pacing/Tone + My Templates + Whisper + Reset/Sticky)
 *     03 ANTI-SLOP       (Persistent Light / Strict / Custom Shield + custom banned words)
 * - Single-sided vertical rail with hollow `○` nodes + collapsible `+` cards for narrow mobile screens.
 */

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

const RESET_SVG =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:block;pointer-events:none;">' +
  '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>' +
  '</svg>';

const UP_SVG =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="display:block;pointer-events:none;">' +
  '<path d="M12 19V5M6 11l6-6 6 6"/>' +
  '</svg>';

type PulseKind = 'voices' | 'contact' | 'pivot' | 'npc_char';
type CastStatus = 'active' | 'offscreen' | 'muted';

const PULSE_META: Array<{ id: PulseKind; label: string; short: string }> = [
  { id: 'voices', label: 'Voices', short: 'Overheard' },
  { id: 'contact', label: 'Contact', short: 'Ping' },
  { id: 'pivot', label: 'Pivot', short: 'Move' },
  { id: 'npc_char', label: 'NPC -> Char', short: 'To Char' },
];

const PULSE_NAME: Record<PulseKind, string> = {
  voices: 'Voices',
  contact: 'Contact',
  pivot: 'Pivot',
  npc_char: 'NPC -> Char',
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
#sd_topbar_btn:active {
  transform: scale(0.92) !important;
}
#sd_topbar_btn.open {
  background: rgba(239, 183, 202, 0.18) !important;
  color: #f3c4d3 !important;
}
#sd_topbar_btn .sd-tb-badge {
  position: absolute !important;
  top: 2px !important;
  right: 1px !important;
  min-width: 14px !important;
  height: 14px !important;
  padding: 0 3.5px !important;
  border-radius: 999px !important;
  background: #efb7ca !important;
  color: #19121e !important;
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
  background: #efb7ca !important;
  box-shadow: 0 0 6px rgba(239, 183, 202, 0.85) !important;
  pointer-events: none !important;
}

/* ---------- Backdrop + Circuit-Node Dropdown ---------- */
#sd_overlay {
  position: fixed !important;
  inset: 0 !important;
  z-index: 41050 !important;
  background: rgba(8, 6, 14, 0.42) !important;
  opacity: 0 !important;
  pointer-events: none !important;
  transition: opacity 0.18s ease !important;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif !important;
  color: #f4eff3 !important;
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

#sd_overlay .sd-dropdown {
  position: fixed !important;
  top: 56px;
  right: 10px;
  width: min(358px, calc(100vw - 20px)) !important;
  max-height: min(74dvh, calc(100dvh - 74px));
  display: flex !important;
  flex-direction: column !important;
  border-radius: 22px !important;
  background: linear-gradient(180deg, rgba(30, 22, 42, 0.96) 0%, rgba(19, 16, 27, 0.97) 100%) !important;
  backdrop-filter: blur(12px) saturate(135%) !important;
  -webkit-backdrop-filter: blur(12px) saturate(135%) !important;
  border: 1px solid rgba(239, 183, 202, 0.22) !important;
  box-shadow: 0 20px 56px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.03) inset !important;
  overflow: hidden !important;
  transform: translateY(-8px) scale(0.975) !important;
  transform-origin: top right !important;
  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1) !important;
}
#sd_overlay.open .sd-dropdown {
  transform: translateY(0) scale(1) !important;
}

/* Compact Header Strip */
#sd_overlay .sd-head {
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  padding: 12px 14px 10px !important;
  border-bottom: 1px solid rgba(239, 183, 202, 0.12) !important;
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
  color: #f8f2f5 !important;
}
#sd_overlay .sd-chip-meta {
  font-size: 9.5px !important;
  font-weight: 800 !important;
  letter-spacing: 0.05em !important;
  text-transform: uppercase !important;
  padding: 2px 7px !important;
  border-radius: 999px !important;
  background: rgba(239, 183, 202, 0.14) !important;
  border: 1px solid rgba(239, 183, 202, 0.26) !important;
  color: #f3c4d3 !important;
  flex: none !important;
}
#sd_overlay .sd-close {
  width: 28px !important;
  height: 28px !important;
  border-radius: 9px !important;
  border: 1px solid rgba(255, 255, 255, 0.1) !important;
  background: rgba(255, 255, 255, 0.05) !important;
  color: #efe7ec !important;
  display: grid !important;
  place-items: center !important;
  cursor: pointer !important;
  flex: none !important;
}

/* Scrollable Body + Vertical Circuit Rail */
#sd_overlay .sd-scroll {
  overflow-y: auto !important;
  -webkit-overflow-scrolling: touch !important;
  padding: 12px 12px 10px 10px !important;
  flex: 1 1 auto !important;
  min-height: 0 !important;
}
#sd_overlay .sd-rail {
  position: relative !important;
  display: flex !important;
  flex-direction: column !important;
  gap: 10px !important;
  padding-left: 18px !important;
}
#sd_overlay .sd-rail::before {
  content: "" !important;
  position: absolute !important;
  left: 5px !important;
  top: 12px !important;
  bottom: 8px !important;
  width: 1px !important;
  background: linear-gradient(180deg, rgba(239, 183, 202, 0.42) 0%, rgba(239, 183, 202, 0.24) 85%, rgba(239, 183, 202, 0.55) 100%) !important;
  pointer-events: none !important;
}

/* Accordion Section */
#sd_overlay .sd-sec {
  position: relative !important;
  display: flex !important;
  flex-direction: column !important;
  gap: 7px !important;
}
#sd_overlay .sd-node {
  position: absolute !important;
  left: -17px !important;
  top: 13px !important;
  width: 9px !important;
  height: 9px !important;
  border-radius: 50% !important;
  background: #1c1528 !important;
  border: 1.5px solid rgba(239, 183, 202, 0.65) !important;
  pointer-events: none !important;
  transition: background 0.16s ease, box-shadow 0.16s ease !important;
}
#sd_overlay .sd-sec.open .sd-node,
#sd_overlay .sd-sec.active .sd-node {
  background: #efb7ca !important;
  border-color: #f8dce5 !important;
  box-shadow: 0 0 8px rgba(239, 183, 202, 0.55) !important;
}

#sd_overlay .sd-sec-head {
  display: flex !important;
  align-items: center !important;
  gap: 9px !important;
  width: 100% !important;
  padding: 6px 8px 6px 4px !important;
  border: 0 !important;
  border-radius: 12px !important;
  background: transparent !important;
  color: inherit !important;
  text-align: left !important;
  cursor: pointer !important;
}
#sd_overlay .sd-num {
  width: 30px !important;
  height: 26px !important;
  border-radius: 8px !important;
  background: #efb7ca !important;
  color: #19121e !important;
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
  color: #faf5f8 !important;
  line-height: 1.1 !important;
}
#sd_overlay .sd-sec-sub {
  font-size: 10px !important;
  font-weight: 600 !important;
  letter-spacing: 0.03em !important;
  color: rgba(244, 239, 243, 0.55) !important;
  white-space: nowrap !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
}
#sd_overlay .sd-sec-pill {
  font-size: 9.5px !important;
  font-weight: 800 !important;
  padding: 2px 7px !important;
  border-radius: 999px !important;
  background: rgba(239, 183, 202, 0.16) !important;
  color: #f4cdd9 !important;
  border: 1px solid rgba(239, 183, 202, 0.28) !important;
  flex: none !important;
}
#sd_overlay .sd-plus {
  width: 26px !important;
  height: 26px !important;
  border-radius: 8px !important;
  background: rgba(255, 255, 255, 0.06) !important;
  border: 1px solid rgba(255, 255, 255, 0.09) !important;
  color: #f4eff3 !important;
  display: grid !important;
  place-items: center !important;
  flex: none !important;
  transition: transform 0.16s ease, background 0.16s ease !important;
}
#sd_overlay .sd-sec.open .sd-plus {
  transform: rotate(45deg) !important;
  background: rgba(239, 183, 202, 0.18) !important;
  border-color: rgba(239, 183, 202, 0.4) !important;
  color: #f8dce5 !important;
}

#sd_overlay .sd-sec-body {
  display: none !important;
  flex-direction: column !important;
  gap: 8px !important;
  padding: 10px !important;
  border-radius: 14px !important;
  background: rgba(28, 25, 36, 0.92) !important;
  border: 1px solid rgba(255, 255, 255, 0.075) !important;
}
#sd_overlay .sd-sec.open .sd-sec-body {
  display: flex !important;
}

/* Reusable Micro Elements */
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
  color: rgba(244, 239, 243, 0.52) !important;
}
#sd_overlay .sd-sub {
  font-size: 10.5px !important;
  line-height: 1.35 !important;
  color: rgba(244, 239, 243, 0.58) !important;
}
#sd_overlay .sd-mini-title {
  font-size: 12px !important;
  font-weight: 700 !important;
  color: #faf5f8 !important;
}

/* Toggle Switch */
#sd_overlay .sd-switch {
  width: 38px !important;
  height: 22px !important;
  border-radius: 999px !important;
  border: 1px solid rgba(255, 255, 255, 0.14) !important;
  background: rgba(0, 0, 0, 0.34) !important;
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
  background: rgba(255, 255, 255, 0.6) !important;
  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), background 0.16s ease !important;
}
#sd_overlay .sd-switch.on {
  background: rgba(239, 183, 202, 0.35) !important;
  border-color: rgba(239, 183, 202, 0.78) !important;
}
#sd_overlay .sd-switch.on::after {
  transform: translateX(16px) !important;
  background: #fff !important;
}

/* Pills / Segmented Controls */
#sd_overlay .sd-seg {
  display: flex !important;
  gap: 4px !important;
  flex: 1 1 auto !important;
}
#sd_overlay .sd-seg-btn {
  flex: 1 1 0 !important;
  padding: 5px 6px !important;
  border-radius: 8px !important;
  border: 1px solid rgba(255, 255, 255, 0.09) !important;
  background: rgba(255, 255, 255, 0.035) !important;
  color: rgba(244, 239, 243, 0.65) !important;
  font-size: 10.5px !important;
  font-weight: 700 !important;
  cursor: pointer !important;
  text-align: center !important;
}
#sd_overlay .sd-seg-btn.on {
  background: #efb7ca !important;
  border-color: #efb7ca !important;
  color: #19121e !important;
}

/* Pulse Clock Box */
#sd_overlay .sd-clock-box {
  padding: 8px 9px !important;
  border-radius: 10px !important;
  background: rgba(0, 0, 0, 0.24) !important;
  border: 1px solid rgba(239, 183, 202, 0.14) !important;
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
  background: rgba(255, 255, 255, 0.07) !important;
  color: rgba(244, 239, 243, 0.72) !important;
}
#sd_overlay .sd-scene-tag.quiet {
  background: rgba(186, 174, 255, 0.16) !important;
  color: #dcd5ff !important;
}
#sd_overlay .sd-scene-tag.public {
  background: rgba(239, 183, 202, 0.16) !important;
  color: #f4cdd9 !important;
}
#sd_overlay .sd-pulse-chip {
  flex: 1 1 0 !important;
  min-width: 0 !important;
  padding: 5px 4px !important;
  border-radius: 8px !important;
  border: 1px solid rgba(255, 255, 255, 0.09) !important;
  background: rgba(255, 255, 255, 0.03) !important;
  color: rgba(244, 239, 243, 0.6) !important;
  font-size: 9.5px !important;
  font-weight: 700 !important;
  cursor: pointer !important;
  text-align: center !important;
  white-space: nowrap !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
}
#sd_overlay .sd-pulse-chip.next {
  border-color: rgba(239, 183, 202, 0.5) !important;
  color: #f4cdd9 !important;
  background: rgba(239, 183, 202, 0.12) !important;
}
#sd_overlay .sd-pulse-chip.forced {
  border-color: #efb7ca !important;
  background: #efb7ca !important;
  color: #19121e !important;
}

#sd_overlay .sd-action-btn {
  padding: 7px 10px !important;
  border-radius: 9px !important;
  border: 1px solid rgba(239, 183, 202, 0.42) !important;
  background: rgba(239, 183, 202, 0.14) !important;
  color: #f8dce5 !important;
  font-size: 11px !important;
  font-weight: 800 !important;
  cursor: pointer !important;
  flex: none !important;
}
#sd_overlay .sd-action-btn.on {
  background: #efb7ca !important;
  border-color: #efb7ca !important;
  color: #19121e !important;
}
#sd_overlay .sd-ghost-btn {
  padding: 4px 9px !important;
  border-radius: 999px !important;
  border: 1px solid rgba(239, 183, 202, 0.34) !important;
  background: rgba(239, 183, 202, 0.1) !important;
  color: #f4cdd9 !important;
  font-size: 10px !important;
  font-weight: 800 !important;
  cursor: pointer !important;
  flex: none !important;
}

/* Cast Chips */
#sd_overlay .sd-cast-chip {
  display: inline-flex !important;
  align-items: center !important;
  gap: 5px !important;
  max-width: 100% !important;
  padding: 4px 6px 4px 8px !important;
  border-radius: 999px !important;
  font-size: 10.5px !important;
  font-weight: 700 !important;
  cursor: pointer !important;
  border: 1px solid rgba(255, 255, 255, 0.14) !important;
  background: rgba(255, 255, 255, 0.04) !important;
  color: rgba(244, 239, 243, 0.72) !important;
}
#sd_overlay .sd-cast-chip.active {
  background: #efb7ca !important;
  border-color: #efb7ca !important;
  color: #19121e !important;
}
#sd_overlay .sd-cast-chip.offscreen {
  border-color: rgba(239, 183, 202, 0.45) !important;
  background: rgba(239, 183, 202, 0.12) !important;
  color: #f6d4df !important;
}
#sd_overlay .sd-cast-chip.muted {
  opacity: 0.45 !important;
  text-decoration: line-through !important;
}
#sd_overlay .sd-cast-state {
  font-size: 8.5px !important;
  font-weight: 900 !important;
  text-transform: uppercase !important;
  opacity: 0.8 !important;
}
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

/* Inputs & Forms */
#sd_overlay .sd-form {
  display: none !important;
  flex-direction: column !important;
  gap: 6px !important;
  padding: 8px !important;
  border-radius: 10px !important;
  background: rgba(0, 0, 0, 0.24) !important;
  border: 1px dashed rgba(239, 183, 202, 0.3) !important;
}
#sd_overlay .sd-form.open {
  display: flex !important;
}
#sd_overlay .sd-input {
  width: 100% !important;
  padding: 7px 10px !important;
  border-radius: 9px !important;
  border: 1px solid rgba(255, 255, 255, 0.11) !important;
  background: rgba(0, 0, 0, 0.34) !important;
  color: #fff !important;
  font-family: inherit !important;
  font-size: 12px !important;
  outline: none !important;
}
#sd_overlay .sd-input:focus {
  border-color: rgba(239, 183, 202, 0.65) !important;
}
#sd_overlay .sd-icon-inp {
  width: 42px !important;
  text-align: center !important;
  flex: none !important;
}

/* Dials Grid */
#sd_overlay .sd-grid {
  display: grid !important;
  grid-template-columns: 1fr 1fr !important;
  gap: 6px !important;
}
#sd_overlay .sd-dial {
  position: relative !important;
  text-align: left !important;
  padding: 8px 9px !important;
  border-radius: 10px !important;
  border: 1px solid rgba(255, 255, 255, 0.08) !important;
  background: rgba(255, 255, 255, 0.03) !important;
  color: #f4eff3 !important;
  cursor: pointer !important;
  display: flex !important;
  flex-direction: column !important;
  gap: 2px !important;
}
#sd_overlay .sd-dial.on {
  background: rgba(239, 183, 202, 0.2) !important;
  border-color: rgba(239, 183, 202, 0.72) !important;
}
#sd_overlay .sd-dial-top {
  display: flex !important;
  align-items: center !important;
  gap: 5px !important;
  font-size: 11px !important;
  font-weight: 700 !important;
  line-height: 1.2 !important;
}
#sd_overlay .sd-dial-desc {
  font-size: 9.5px !important;
  color: rgba(244, 239, 243, 0.5) !important;
  line-height: 1.2 !important;
}
#sd_overlay .sd-dial.on .sd-dial-desc {
  color: #f5cfd9 !important;
}
#sd_overlay .sd-dial.is-custom {
  padding-right: 24px !important;
}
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
  color: rgba(244, 239, 243, 0.6) !important;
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
  border: 1px solid rgba(239, 183, 202, 0.4) !important;
  background: rgba(239, 183, 202, 0.14) !important;
  color: #f6d4df !important;
}
#sd_overlay .sd-chip.suggest {
  border-color: rgba(255, 255, 255, 0.11) !important;
  background: rgba(255, 255, 255, 0.04) !important;
  color: rgba(244, 239, 243, 0.64) !important;
}

/* Preview Toggle */
#sd_overlay .sd-preview-toggle {
  margin-left: 18px !important;
  border: 0 !important;
  background: transparent !important;
  color: rgba(239, 183, 202, 0.72) !important;
  font-size: 10px !important;
  font-weight: 700 !important;
  letter-spacing: 0.04em !important;
  text-transform: uppercase !important;
  cursor: pointer !important;
  align-self: flex-start !important;
  padding: 2px 0 !important;
}
#sd_overlay .sd-preview {
  padding: 8px 10px !important;
  border-radius: 10px !important;
  background: rgba(0, 0, 0, 0.34) !important;
  border: 1px dashed rgba(239, 183, 202, 0.28) !important;
  font-size: 10.5px !important;
  line-height: 1.4 !important;
  color: rgba(244, 212, 223, 0.88) !important;
  white-space: pre-wrap !important;
  word-break: break-word !important;
  margin-top: 4px !important;
}

/* Bottom Pastel-Pink Footer Bar */
#sd_overlay .sd-footer {
  padding: 8px 12px 12px !important;
  flex: none !important;
}
#sd_overlay .sd-footer-bar {
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  gap: 8px !important;
  padding: 8px 8px 8px 14px !important;
  border-radius: 14px !important;
  background: #efb7ca !important;
  color: #19121e !important;
}
#sd_overlay .sd-footer-txt {
  font-size: 11px !important;
  font-weight: 900 !important;
  letter-spacing: 0.04em !important;
  text-transform: uppercase !important;
  white-space: nowrap !important;
  overflow: hidden !important;
  text-overflow: ellipsis !important;
}
#sd_overlay .sd-footer-btn {
  width: 32px !important;
  height: 30px !important;
  border-radius: 9px !important;
  border: 0 !important;
  background: #1a1522 !important;
  color: #f4dce4 !important;
  display: grid !important;
  place-items: center !important;
  cursor: pointer !important;
  flex: none !important;
}
`;

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>'"]/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c
  ));

const SEC_KEY = 'sd_open_sections_v2';

type SectionId = 'pulse' | 'dials' | 'antislop';

export function setup(ctx: any) {
  document.getElementById('sd_styles')?.remove();
  const styleEl = document.createElement('style');
  styleEl.id = 'sd_styles';
  styleEl.textContent = STYLE_CSS;
  document.head.appendChild(styleEl);

  let seq = 0;
  const pending = new Map<string, { resolve: (v: any) => void; reject: (e: Error) => void }>();

  let state = {
    activeDials: [] as string[],
    whisper: '',
    sticky: false,
    customDials: [] as Array<{ id: string; icon: string; label: string; instruction: string }>,
    antiSlop: {
      enabled: false,
      level: 'light' as 'light' | 'strict' | 'custom',
      customBans: [] as string[],
    },
    livingWorld: {
      autoPulse: true,
      interval: 4,
      quietGuard: true,
      includeCast: true,
      pulseQueue: ['voices', 'contact', 'pivot', 'npc_char'] as PulseKind[],
      cast: [] as Array<{ id: string; name: string; tie: string; status: CastStatus }>,
    },
    pulseStatus: {
      turnCount: 0,
      interval: 4,
      turnsLeft: 4,
      nextKind: 'voices' as PulseKind,
      forcePulse: false,
      forcedKind: null as PulseKind | null,
      lastPulseKind: null as PulseKind | null,
      lastSceneMode: 'neutral' as 'quiet' | 'public' | 'neutral',
    },
  };

  let preview = '';
  let isOpen = false;
  let showNewForm = false;
  let showCastForm = false;
  let showPreview = false;
  let openSections = new Set<SectionId>(['pulse']);
  try {
    const saved = JSON.parse(localStorage.getItem(SEC_KEY) || 'null');
    if (Array.isArray(saved)) {
      openSections = new Set<SectionId>(
        saved.filter((x) => x === 'pulse' || x === 'dials' || x === 'antislop'),
      );
    }
  } catch {}

  let whisperTimer: ReturnType<typeof setTimeout> | null = null;
  let mountRaf: number | null = null;
  let mountTimer: ReturnType<typeof setTimeout> | null = null;
  let mountTimer2: ReturnType<typeof setTimeout> | null = null;

  const unsubBackend = ctx.onBackendMessage((msg: any) => {
    if (!msg) return;
    if (msg.type === 'sd_state_push' && msg.state) {
      state = msg.state;
      preview = typeof msg.preview === 'string' ? msg.preview : '';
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

  function rpc(type: string, payload: Record<string, unknown> = {}, timeoutMs = 12000): Promise<any> {
    const reqId = `sd_${Date.now()}_${++seq}`;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(reqId);
        reject(new Error(`Timeout on ${type}`));
      }, timeoutMs);
      pending.set(reqId, {
        resolve: (v) => { clearTimeout(timer); resolve(v); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      });
      ctx.sendToBackend({ type, reqId, ...payload });
    });
  }

  // ---------- Top-Bar Button Element (Chat Header ONLY) ----------
  document.getElementById('sd_topbar_btn')?.remove();
  const topBtn = document.createElement('button');
  topBtn.id = 'sd_topbar_btn';
  topBtn.type = 'button';
  topBtn.title = 'Silent Director';
  topBtn.setAttribute('aria-label', 'Silent Director');
  topBtn.setAttribute('aria-expanded', 'false');
  topBtn.innerHTML = TOPBAR_ICON_SVG;
  topBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOpen) closeSheet();
    else openSheet();
  });

  // Check optional native header action API first, otherwise smart DOM mount
  let nativeHeaderAction: any = null;
  let unsubNativeClick: (() => void) | null = null;
  const nativeRegister = ctx.ui?.registerChatHeaderAction || ctx.ui?.registerHeaderAction;
  if (typeof nativeRegister === 'function') {
    try {
      nativeHeaderAction = nativeRegister({
        id: 'silent_director',
        label: 'Silent Director',
        iconSvg: TOPBAR_ICON_SVG,
        enabled: true,
      });
      const unsub = nativeHeaderAction?.onClick?.(() => (isOpen ? closeSheet() : openSheet()));
      if (typeof unsub === 'function') unsubNativeClick = unsub;
    } catch {
      nativeHeaderAction = null;
    }
  }

  function isChatLikePage(): boolean {
    const route = `${location.pathname}${location.hash}`;
    if (/\/(?:chat|conversation|messages|session|thread)\b/i.test(route)) return true;

    const inputs = document.querySelectorAll('textarea, [contenteditable="true"], input[type="text"]');
    for (let i = 0; i < inputs.length; i++) {
      const el = inputs[i] as HTMLElement;
      if (el.closest('#sd_overlay')) continue;
      const r = el.getBoundingClientRect();
      if (r.width >= 120 && r.height >= 24 && r.bottom > window.innerHeight * 0.58) {
        const st = window.getComputedStyle(el);
        if (st.visibility !== 'hidden' && st.display !== 'none') return true;
      }
    }
    return false;
  }

  function mountIntoTopBar() {
    if (nativeHeaderAction) return;

    if (!isChatLikePage()) {
      if (isOpen) closeSheet();
      topBtn.remove();
      return;
    }

    const candidates: Array<{ el: HTMLElement; rect: DOMRect; cy: number }> = [];
    const nodes = document.querySelectorAll('button, [role="button"], a');

    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i] as HTMLElement;
      if (el === topBtn || el.closest('#sd_overlay') || el.closest('#sd_topbar_btn')) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 20 || r.width > 58 || r.height < 20 || r.height > 58) continue;
      if (r.top < -4 || r.top > 68 || r.bottom < 18 || r.bottom > 112) continue;
      if ((r.left + r.right) / 2 < window.innerWidth * 0.45) continue;

      const hasIcon = Boolean(el.querySelector('svg, img')) || (el.textContent || '').trim().length <= 2;
      if (!hasIcon) continue;

      const cs = window.getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity || '1') <= 0.1) continue;

      candidates.push({ el, rect: r, cy: (r.top + r.bottom) / 2 });
    }

    if (!candidates.length) {
      return;
    }

    // Group candidates into horizontal top-bar rows
    const rows: Array<typeof candidates> = [];
    for (const c of candidates) {
      let row = rows.find((grp) => Math.abs(grp[0].cy - c.cy) <= 14);
      if (!row) {
        row = [];
        rows.push(row);
      }
      row.push(c);
    }

    // Prefer top-most row with at least 2 right-side icons
    rows.sort((a, b) => {
      const aHasMulti = a.length >= 2 ? 0 : 1;
      const bHasMulti = b.length >= 2 ? 0 : 1;
      if (aHasMulti !== bHasMulti) return aHasMulti - bHasMulti;
      return Math.min(...a.map((x) => x.rect.top)) - Math.min(...b.map((x) => x.rect.top));
    });

    const chosenRow = rows[0];
    chosenRow.sort((a, b) => b.rect.right - a.rect.right); // right-to-left

    const cluster = [chosenRow[0]];
    for (let i = 1; i < chosenRow.length; i++) {
      const prev = cluster[cluster.length - 1];
      const cur = chosenRow[i];
      if (prev.rect.left - cur.rect.right <= 34) {
        cluster.push(cur);
      } else {
        break;
      }
    }

    const leftmost = cluster[cluster.length - 1];

    // Walk up if native icons are individually wrapped so we insert at the shared row level
    let insertBeforeEl: HTMLElement = leftmost.el;
    if (cluster.length >= 2) {
      let cur: HTMLElement | null = leftmost.el;
      while (cur && cur.parentElement && cur.parentElement !== document.body) {
        const parentEl: HTMLElement = cur.parentElement;
        const sharesNeighbor = cluster.some((c) => c.el !== leftmost.el && parentEl.contains(c.el));
        if (sharesNeighbor) {
          insertBeforeEl = cur;
          break;
        }
        cur = parentEl;
      }
    }

    const parent = insertBeforeEl.parentElement;
    if (!parent) return;

    const parentStyle = window.getComputedStyle(parent);
    const isHorizontalFlex =
      (parentStyle.display === 'flex' || parentStyle.display === 'inline-flex') &&
      (parentStyle.flexDirection === 'row' || parentStyle.flexDirection === '');

    const refColor = window.getComputedStyle(leftmost.el).color;
    if (refColor) topBtn.style.color = refColor;

    if (isHorizontalFlex) {
      topBtn.classList.remove('sd-fixed-fallback');
      topBtn.style.top = '';
      topBtn.style.left = '';
      const h = Math.max(28, Math.min(38, Math.round(leftmost.rect.height)));
      topBtn.style.width = `${h}px`;
      topBtn.style.height = `${h}px`;
      if (topBtn.parentElement !== parent || topBtn.nextElementSibling !== insertBeforeEl) {
        parent.insertBefore(topBtn, insertBeforeEl);
      }
    } else {
      topBtn.classList.add('sd-fixed-fallback');
      const sz = Math.max(28, Math.min(36, Math.round(leftmost.rect.height)));
      topBtn.style.width = `${sz}px`;
      topBtn.style.height = `${sz}px`;
      topBtn.style.top = `${Math.max(4, Math.round(leftmost.rect.top))}px`;
      topBtn.style.left = `${Math.max(8, Math.round(leftmost.rect.left - sz - 4))}px`;
      if (topBtn.parentElement !== document.body) {
        document.body.appendChild(topBtn);
      }
    }
  }

  function scheduleMount() {
    if (mountRaf !== null) return;
    mountRaf = requestAnimationFrame(() => {
      mountRaf = null;
      mountIntoTopBar();
      if (isOpen) placeDropdown();
    });
  }

  const observer = new MutationObserver((records) => {
    for (let i = 0; i < records.length; i++) {
      const target = records[i].target as Node | null;
      if (target && (target === topBtn || topBtn.contains(target) || (target instanceof Element && target.closest('#sd_overlay')))) {
        continue;
      }
      scheduleMount();
      break;
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });

  // ---------- Dropdown Shell ----------
  document.getElementById('sd_overlay')?.remove();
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

      <div class="sd-scroll">
        <div class="sd-rail">
          <!-- 01: WORLD PULSE -->
          <div class="sd-sec" id="sd_sec_pulse">
            <i class="sd-node"></i>
            <button type="button" class="sd-sec-head" data-sec="pulse">
              <span class="sd-num">01</span>
              <span class="sd-sec-titles">
                <span class="sd-sec-title">World Pulse</span>
                <span class="sd-sec-sub" id="sd_pulse_sub">auto-pulse · scene cast</span>
              </span>
              <span class="sd-sec-pill" id="sd_pulse_pill">ON</span>
              <span class="sd-plus">${PLUS_SVG}</span>
            </button>
            <div class="sd-sec-body">
              <div class="sd-row">
                <div>
                  <div class="sd-mini-title">Auto-Pulse Clock</div>
                  <div class="sd-sub">Spontaneous beats with 0 extra API calls.</div>
                </div>
                <button type="button" class="sd-switch" id="sd_auto_switch" data-act="toggleAutoPulse" aria-label="Toggle Auto-Pulse"></button>
              </div>

              <div class="sd-row">
                <span class="sd-label" style="flex:none;">Every</span>
                <div class="sd-seg" id="sd_interval_seg">
                  ${[2, 3, 4, 5, 6].map((n) => `<button type="button" class="sd-seg-btn" data-interval="${n}">${n}</button>`).join('')}
                </div>
                <span class="sd-label" style="flex:none;">turns</span>
              </div>

              <div class="sd-row">
                <div>
                  <div class="sd-mini-title" style="font-size:11px;">Quiet Scene Guard</div>
                  <div class="sd-sub">Softens crowds into hall/phone cues in bedroom scenes.</div>
                </div>
                <button type="button" class="sd-switch" id="sd_quiet_switch" data-act="toggleQuietGuard" aria-label="Toggle Quiet Scene Guard"></button>
              </div>

              <div class="sd-clock-box">
                <div class="sd-row">
                  <span class="sd-sub" id="sd_clock_txt" style="color:#f4eff3 !important;font-weight:700;">Next: Voices in 4</span>
                  <span class="sd-scene-tag" id="sd_scene_tag">Neutral</span>
                </div>
                <div class="sd-row" style="gap:4px;">
                  ${PULSE_META.map((p) => `<button type="button" class="sd-pulse-chip" data-force-kind="${p.id}" title="Queue ${esc(p.label)} for next reply">${esc(p.short)}</button>`).join('')}
                </div>
                <div class="sd-row">
                  <span class="sd-sub" style="font-size:9.5px;">Tap a beat to queue it next.</span>
                  <button type="button" class="sd-action-btn" id="sd_force_btn" data-act="forcePulse">Pulse Next</button>
                </div>
              </div>

              <div style="display:flex;flex-direction:column;gap:6px;margin-top:2px;">
                <div class="sd-row">
                  <span class="sd-label">Mini Scene Cast</span>
                  <div style="display:flex;align-items:center;gap:6px;">
                    <button type="button" class="sd-ghost-btn" id="sd_cast_include_btn" data-act="toggleIncludeCast">Roster: On</button>
                    <button type="button" class="sd-ghost-btn" id="sd_cast_toggle_btn" data-act="toggleCastForm">+ Cast</button>
                  </div>
                </div>
                <div class="sd-form" id="sd_cast_form">
                  <div class="sd-row" style="gap:5px;">
                    <input type="text" class="sd-input" id="sd_cast_name" maxlength="28" placeholder="Name (e.g. Soap, Reina)" style="flex:1;" />
                    <select class="sd-input" id="sd_cast_status" style="width:102px;flex:none;padding:7px 6px;">
                      <option value="offscreen">Off-Screen</option>
                      <option value="active">In Play</option>
                    </select>
                  </div>
                  <input type="text" class="sd-input" id="sd_cast_tie" maxlength="120" placeholder="Tie/vibe to {{char}} (e.g. dry coworker, ribs them)" />
                  <div class="sd-row" style="gap:5px;">
                    <button type="button" class="sd-action-btn on" style="flex:1;" data-act="saveCast">Save NPC</button>
                    <button type="button" class="sd-ghost-btn" data-act="toggleCastForm">Cancel</button>
                  </div>
                </div>
                <div class="sd-row-wrap" id="sd_cast_chips"></div>
              </div>
            </div>
          </div>

          <!-- 02: DIRECTOR DIALS -->
          <div class="sd-sec" id="sd_sec_dials">
            <i class="sd-node"></i>
            <button type="button" class="sd-sec-head" data-sec="dials">
              <span class="sd-num">02</span>
              <span class="sd-sec-titles">
                <span class="sd-sec-title">Director Dials</span>
                <span class="sd-sec-sub">world · pacing · templates · whisper</span>
              </span>
              <span class="sd-sec-pill" id="sd_dials_pill" style="display:none;">0</span>
              <span class="sd-plus">${PLUS_SVG}</span>
            </button>
            <div class="sd-sec-body">
              <span class="sd-label">Living World (Manual)</span>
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

          <!-- 03: ANTI-SLOP SHIELD -->
          <div class="sd-sec" id="sd_sec_antislop">
            <i class="sd-node"></i>
            <button type="button" class="sd-sec-head" data-sec="antislop">
              <span class="sd-num">03</span>
              <span class="sd-sec-titles">
                <span class="sd-sec-title">Anti-Slop</span>
                <span class="sd-sec-sub">persistent shield · custom bans</span>
              </span>
              <span class="sd-sec-pill" id="sd_slop_pill" style="display:none;">ON</span>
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

          <button type="button" class="sd-preview-toggle" id="sd_preview_toggle" data-act="togglePreview">Show Prompt Preview</button>
          <div class="sd-preview" id="sd_preview" style="display:none;"></div>
        </div>
      </div>

      <div class="sd-footer">
        <div class="sd-footer-bar">
          <span class="sd-footer-txt" id="sd_footer_txt">IDLE · AUTO-PULSE ON</span>
          <button type="button" class="sd-footer-btn" id="sd_footer_btn" data-act="footerAction" title="Close">${UP_SVG}</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const dropdownEl = overlay.querySelector('#sd_dropdown') as HTMLElement;
  const secPulseEl = overlay.querySelector('#sd_sec_pulse') as HTMLElement;
  const secDialsEl = overlay.querySelector('#sd_sec_dials') as HTMLElement;
  const secSlopEl = overlay.querySelector('#sd_sec_antislop') as HTMLElement;

  const pulseSubEl = overlay.querySelector('#sd_pulse_sub') as HTMLElement;
  const pulsePillEl = overlay.querySelector('#sd_pulse_pill') as HTMLElement;
  const autoSwitchEl = overlay.querySelector('#sd_auto_switch') as HTMLButtonElement;
  const quietSwitchEl = overlay.querySelector('#sd_quiet_switch') as HTMLButtonElement;
  const clockTxtEl = overlay.querySelector('#sd_clock_txt') as HTMLElement;
  const sceneTagEl = overlay.querySelector('#sd_scene_tag') as HTMLElement;
  const forceBtnEl = overlay.querySelector('#sd_force_btn') as HTMLButtonElement;
  const castIncludeBtn = overlay.querySelector('#sd_cast_include_btn') as HTMLButtonElement;
  const castToggleBtn = overlay.querySelector('#sd_cast_toggle_btn') as HTMLButtonElement;
  const castFormEl = overlay.querySelector('#sd_cast_form') as HTMLElement;
  const castNameEl = overlay.querySelector('#sd_cast_name') as HTMLInputElement;
  const castStatusEl = overlay.querySelector('#sd_cast_status') as HTMLSelectElement;
  const castTieEl = overlay.querySelector('#sd_cast_tie') as HTMLInputElement;
  const castChipsEl = overlay.querySelector('#sd_cast_chips') as HTMLElement;

  const dialsPillEl = overlay.querySelector('#sd_dials_pill') as HTMLElement;
  const newToggleBtn = overlay.querySelector('#sd_new_toggle') as HTMLButtonElement;
  const newFormEl = overlay.querySelector('#sd_new_form') as HTMLElement;
  const newIconEl = overlay.querySelector('#sd_new_icon') as HTMLInputElement;
  const newLabelEl = overlay.querySelector('#sd_new_label') as HTMLInputElement;
  const newInstEl = overlay.querySelector('#sd_new_inst') as HTMLInputElement;
  const customGridEl = overlay.querySelector('#sd_custom_grid') as HTMLElement;
  const whisperEl = overlay.querySelector('#sd_whisper') as HTMLInputElement;
  const clearBtnEl = overlay.querySelector('#sd_clear_btn') as HTMLButtonElement;

  const slopPillEl = overlay.querySelector('#sd_slop_pill') as HTMLElement;
  const slopSwitchEl = overlay.querySelector('#sd_slop_switch') as HTMLButtonElement;
  const slopDescEl = overlay.querySelector('#sd_slop_desc') as HTMLElement;
  const banInputEl = overlay.querySelector('#sd_ban_input') as HTMLInputElement;
  const banChipsEl = overlay.querySelector('#sd_ban_chips') as HTMLElement;
  const suggestChipsEl = overlay.querySelector('#sd_suggest_chips') as HTMLElement;

  const previewToggleEl = overlay.querySelector('#sd_preview_toggle') as HTMLButtonElement;
  const previewEl = overlay.querySelector('#sd_preview') as HTMLElement;
  const footerTxtEl = overlay.querySelector('#sd_footer_txt') as HTMLElement;
  const footerBtnEl = overlay.querySelector('#sd_footer_btn') as HTMLButtonElement;

  function placeDropdown() {
    const vvH = window.visualViewport?.height || window.innerHeight;
    let top = 54;
    if (topBtn.isConnected) {
      const r = topBtn.getBoundingClientRect();
      if (r.bottom > 0 && r.bottom < vvH * 0.4) {
        top = Math.round(r.bottom + 8);
      }
    }
    top = Math.max(46, Math.min(vvH - 180, top));
    dropdownEl.style.top = `${top}px`;
    dropdownEl.style.right = '10px';
    dropdownEl.style.maxHeight = `${Math.max(200, Math.round(vvH - top - 14))}px`;
  }

  function armedCount(): number {
    return state.activeDials.length + (state.whisper.trim() ? 1 : 0);
  }

  function syncTopBarBadge() {
    const n = armedCount();
    const ps = state.pulseStatus;
    const activeAnything = state.livingWorld.autoPulse || state.antiSlop.enabled;
    const badgeHtml =
      n > 0
        ? `<span class="sd-tb-badge">${n}</span>`
        : ps.forcePulse
          ? `<span class="sd-tb-badge">!</span>`
          : activeAnything
            ? `<span class="sd-tb-dot"></span>`
            : '';

    topBtn.innerHTML = `${TOPBAR_ICON_SVG}${badgeHtml}`;
    topBtn.classList.toggle('open', isOpen);
    topBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');

    if (nativeHeaderAction?.setLabel) {
      const tags: string[] = [];
      if (n > 0) tags.push(`${n} armed`);
      if (ps.forcePulse) tags.push('Pulse queued');
      else if (state.livingWorld.autoPulse) tags.push(`Pulse ${ps.turnCount}/${ps.interval}`);
      if (state.antiSlop.enabled) tags.push('Shield ON');
      nativeHeaderAction.setLabel(tags.length ? `Silent Director (${tags.join(' · ')})` : 'Silent Director');
    }
  }

  function syncSectionsUI() {
    secPulseEl.classList.toggle('open', openSections.has('pulse'));
    secDialsEl.classList.toggle('open', openSections.has('dials'));
    secSlopEl.classList.toggle('open', openSections.has('antislop'));

    secPulseEl.classList.toggle('active', state.livingWorld.autoPulse || state.pulseStatus.forcePulse);
    secDialsEl.classList.toggle('active', armedCount() > 0);
    secSlopEl.classList.toggle('active', state.antiSlop.enabled);
  }

  function syncPulseUI() {
    const lw = state.livingWorld;
    const ps = state.pulseStatus;
    autoSwitchEl.classList.toggle('on', lw.autoPulse);
    quietSwitchEl.classList.toggle('on', lw.quietGuard);

    pulsePillEl.textContent = ps.forcePulse ? 'NEXT!' : lw.autoPulse ? `${ps.turnCount}/${lw.interval}` : 'OFF';
    pulseSubEl.textContent = `${lw.cast.filter((m) => m.status !== 'muted').length} cast · every ${lw.interval} turns`;

    overlay.querySelectorAll('[data-interval]').forEach((b) => {
      b.classList.toggle('on', Number((b as HTMLElement).dataset.interval) === lw.interval);
    });

    const nextLabel = PULSE_NAME[ps.nextKind] || 'Voices';
    clockTxtEl.textContent = ps.forcePulse
      ? `Queued now: ${nextLabel}`
      : lw.autoPulse
        ? `Next: ${nextLabel} in ${ps.turnsLeft} ${ps.turnsLeft === 1 ? 'reply' : 'replies'}`
        : 'Auto-Pulse paused';

    sceneTagEl.textContent = ps.lastSceneMode === 'quiet' ? 'Quiet Guard' : ps.lastSceneMode === 'public' ? 'Public' : 'Neutral';
    sceneTagEl.className = `sd-scene-tag${ps.lastSceneMode === 'quiet' ? ' quiet' : ps.lastSceneMode === 'public' ? ' public' : ''}`;

    overlay.querySelectorAll('[data-force-kind]').forEach((b) => {
      const k = (b as HTMLElement).dataset.forceKind as PulseKind;
      b.classList.toggle('forced', ps.forcePulse && (ps.forcedKind || ps.nextKind) === k);
      b.classList.toggle('next', !ps.forcePulse && lw.autoPulse && ps.nextKind === k);
    });

    forceBtnEl.classList.toggle('on', ps.forcePulse);
    forceBtnEl.textContent = ps.forcePulse ? 'Queued ✓' : 'Pulse Next';

    castIncludeBtn.textContent = lw.includeCast ? 'Roster: On' : 'Roster: Off';
    castToggleBtn.textContent = showCastForm ? 'Close' : '+ Cast';
    castFormEl.classList.toggle('open', showCastForm);

    if (!lw.cast.length) {
      castChipsEl.innerHTML = `<span class="sd-sub">No recurring NPCs yet. Tap <b>+ Cast</b> to pin friends, regulars, or coworkers.</span>`;
    } else {
      castChipsEl.innerHTML = lw.cast
        .map((m) => {
          const stLabel = m.status === 'active' ? 'In Play' : m.status === 'offscreen' ? 'Off' : 'Muted';
          return `
            <span class="sd-cast-chip ${m.status}" role="button" tabindex="0" data-cycle-cast="${esc(m.id)}" title="${esc(m.tie || m.name)} — tap to cycle In Play / Off / Muted">
              <span>${esc(m.name)}</span>
              <span class="sd-cast-state">${stLabel}</span>
              <button type="button" class="sd-x" data-del-cast="${esc(m.id)}" title="Remove">×</button>
            </span>
          `;
        })
        .join('');
    }
  }

  function syncDialsUI() {
    const n = armedCount();
    dialsPillEl.style.display = n > 0 ? 'inline-block' : 'none';
    dialsPillEl.textContent = state.sticky ? `${n} LOCK` : String(n);

    newFormEl.classList.toggle('open', showNewForm);
    newToggleBtn.textContent = showNewForm ? 'Close' : '+ New';

    const customs = Array.isArray(state.customDials) ? state.customDials : [];
    customGridEl.style.display = customs.length ? 'grid' : 'none';
    customGridEl.innerHTML = customs
      .map((d) => `
        <div class="sd-dial is-custom${state.activeDials.includes(d.id) ? ' on' : ''}" role="button" tabindex="0" data-dial="${esc(d.id)}">
          <button type="button" class="sd-dial-del" data-del-custom="${esc(d.id)}" title="Delete template">×</button>
          <span class="sd-dial-top"><span>${esc(d.icon || '✨')}</span><span>${esc(d.label)}</span></span>
          <span class="sd-dial-desc">${esc(d.instruction)}</span>
        </div>
      `)
      .join('');

    overlay.querySelectorAll('[data-dial]').forEach((b) => {
      const id = (b as HTMLElement).dataset.dial!;
      b.classList.toggle('on', state.activeDials.includes(id));
    });
    overlay.querySelectorAll('[data-mode]').forEach((b) => {
      b.classList.toggle('on', (b as HTMLElement).dataset.mode === (state.sticky ? 'sticky' : 'once'));
    });

    if (document.activeElement !== whisperEl) {
      whisperEl.value = state.whisper;
    }
    clearBtnEl.disabled = n === 0 && !state.pulseStatus.forcePulse;
  }

  function syncAntiSlopUI() {
    const cfg = state.antiSlop;
    slopPillEl.style.display = cfg.enabled ? 'inline-block' : 'none';
    slopPillEl.textContent = cfg.level.toUpperCase();
    slopSwitchEl.classList.toggle('on', cfg.enabled);

    overlay.querySelectorAll('[data-level]').forEach((b) => {
      b.classList.toggle('on', (b as HTMLElement).dataset.level === cfg.level);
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
    const wrap = overlay.querySelector('#sd_suggest_wrap') as HTMLElement | null;
    if (wrap) wrap.style.display = remaining.length ? 'flex' : 'none';
    suggestChipsEl.innerHTML = remaining
      .map((s) => `<button type="button" class="sd-chip suggest" data-add-suggest="${esc(s)}">+ ${esc(s)}</button>`)
      .join('');
  }

  function syncPreviewAndFooter() {
    const hasPreview = Boolean(preview.trim());
    previewToggleEl.style.display = hasPreview ? 'inline-block' : 'none';
    previewToggleEl.textContent = showPreview ? 'Hide Prompt Preview' : 'Show Prompt Preview';
    previewEl.style.display = hasPreview && showPreview ? 'block' : 'none';
    previewEl.textContent = preview;

    const n = armedCount();
    const ps = state.pulseStatus;
    const parts: string[] = [];
    if (n > 0) parts.push(`ARMED: ${n}${state.sticky ? ' LOCK' : ''}`);
    if (ps.forcePulse) parts.push('PULSE QUEUED');
    else if (state.livingWorld.autoPulse) parts.push(`PULSE ${ps.turnCount}/${ps.interval}`);
    else parts.push('PULSE OFF');
    if (state.antiSlop.enabled) parts.push('SHIELD ON');

    footerTxtEl.textContent = parts.join(' · ');
    const canClear = n > 0 || ps.forcePulse;
    footerBtnEl.innerHTML = canClear ? RESET_SVG : UP_SVG;
    footerBtnEl.title = canClear ? 'Clear armed dials & queued pulse' : 'Close dropdown';
  }

  function syncAll() {
    syncTopBarBadge();
    syncSectionsUI();
    syncPulseUI();
    syncDialsUI();
    syncAntiSlopUI();
    syncPreviewAndFooter();
  }

  function applyStateResponse(res: any) {
    if (res?.state) state = res.state;
    preview = typeof res?.preview === 'string' ? res.preview : '';
    syncAll();
  }

  async function pushDials(patch: Partial<{ activeDials: string[]; whisper: string; sticky: boolean }>) {
    state = { ...state, ...patch };
    syncAll();
    try {
      const res = await rpc('sd_set_dials', {
        activeDials: state.activeDials,
        whisper: state.whisper,
        sticky: state.sticky,
      });
      applyStateResponse(res);
    } catch (err) {
      console.warn('[Silent Director] Dials sync failed:', err);
    }
  }

  async function pushLivingWorld(patch: Partial<typeof state.livingWorld>) {
    state.livingWorld = { ...state.livingWorld, ...patch };
    syncAll();
    try {
      const res = await rpc('sd_set_living_world', { livingWorld: state.livingWorld });
      applyStateResponse(res);
    } catch (err) {
      console.warn('[Silent Director] World sync failed:', err);
    }
  }

  async function pushAntiSlop(patch: Partial<typeof state.antiSlop>) {
    state.antiSlop = { ...state.antiSlop, ...patch };
    syncAll();
    try {
      const res = await rpc('sd_set_antislop', { antiSlop: state.antiSlop });
      applyStateResponse(res);
    } catch (err) {
      console.warn('[Silent Director] Anti-Slop sync failed:', err);
    }
  }

  function openSheet() {
    isOpen = true;
    placeDropdown();
    overlay.classList.add('open');
    syncAll();
    void rpc('sd_get').then(applyStateResponse).catch(() => {});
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

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) {
      closeSheet();
      return;
    }

    const target = e.target as HTMLElement;

    const secBtn = target?.closest?.('[data-sec]') as HTMLElement | null;
    if (secBtn) {
      const sec = secBtn.dataset.sec as SectionId;
      if (openSections.has(sec)) openSections.delete(sec);
      else openSections.add(sec);
      try {
        localStorage.setItem(SEC_KEY, JSON.stringify(Array.from(openSections)));
      } catch {}
      syncSectionsUI();
      return;
    }

    const intervalBtn = target?.closest?.('[data-interval]') as HTMLElement | null;
    if (intervalBtn) {
      const iv = Number(intervalBtn.dataset.interval);
      if (Number.isFinite(iv)) void pushLivingWorld({ interval: iv });
      return;
    }

    const forceKindBtn = target?.closest?.('[data-force-kind]') as HTMLElement | null;
    if (forceKindBtn) {
      const k = forceKindBtn.dataset.forceKind as PulseKind;
      void rpc('sd_force_pulse', { kind: k }).then(applyStateResponse).catch(() => {});
      return;
    }

    const delCastBtn = target?.closest?.('[data-del-cast]') as HTMLElement | null;
    if (delCastBtn) {
      e.stopPropagation();
      const id = delCastBtn.dataset.delCast!;
      void rpc('sd_del_cast', { id }).then(applyStateResponse).catch(() => {});
      return;
    }

    const cycleCastBtn = target?.closest?.('[data-cycle-cast]') as HTMLElement | null;
    if (cycleCastBtn) {
      const id = cycleCastBtn.dataset.cycleCast!;
      void rpc('sd_cycle_cast', { id }).then(applyStateResponse).catch(() => {});
      return;
    }

    const delCustomBtn = target?.closest?.('[data-del-custom]') as HTMLElement | null;
    if (delCustomBtn) {
      e.stopPropagation();
      const id = delCustomBtn.dataset.delCustom!;
      void rpc('sd_del_custom_dial', { id }).then(applyStateResponse).catch(() => {});
      return;
    }

    const dialBtn = target?.closest?.('[data-dial]') as HTMLElement | null;
    if (dialBtn) {
      const id = dialBtn.dataset.dial!;
      const has = state.activeDials.includes(id);
      const next = has ? state.activeDials.filter((x) => x !== id) : [...state.activeDials, id];
      void pushDials({ activeDials: next });
      return;
    }

    const modeBtn = target?.closest?.('[data-mode]') as HTMLElement | null;
    if (modeBtn) {
      void pushDials({ sticky: modeBtn.dataset.mode === 'sticky' });
      return;
    }

    const levelBtn = target?.closest?.('[data-level]') as HTMLElement | null;
    if (levelBtn) {
      const lv = levelBtn.dataset.level as 'light' | 'strict' | 'custom';
      void pushAntiSlop({ level: lv, enabled: true });
      return;
    }

    const rmBanBtn = target?.closest?.('[data-rm-ban]') as HTMLElement | null;
    if (rmBanBtn) {
      const idx = Number(rmBanBtn.dataset.rmBan);
      const next = [...state.antiSlop.customBans];
      if (Number.isInteger(idx) && idx >= 0 && idx < next.length) {
        next.splice(idx, 1);
        void pushAntiSlop({ customBans: next });
      }
      return;
    }

    const sugBtn = target?.closest?.('[data-add-suggest]') as HTMLElement | null;
    if (sugBtn) {
      const phrase = sugBtn.dataset.addSuggest?.trim();
      if (phrase) {
        void pushAntiSlop({ customBans: [...state.antiSlop.customBans, phrase], enabled: true });
      }
      return;
    }

    const actBtn = target?.closest?.('[data-act]') as HTMLElement | null;
    if (!actBtn) return;
    const act = actBtn.dataset.act;

    if (act === 'close') {
      closeSheet();
    } else if (act === 'footerAction') {
      if (armedCount() > 0 || state.pulseStatus.forcePulse) {
        void rpc('sd_clear_dials').then(applyStateResponse).catch(() => {});
      } else {
        closeSheet();
      }
    } else if (act === 'toggleAutoPulse') {
      void pushLivingWorld({ autoPulse: !state.livingWorld.autoPulse });
    } else if (act === 'toggleQuietGuard') {
      void pushLivingWorld({ quietGuard: !state.livingWorld.quietGuard });
    } else if (act === 'toggleIncludeCast') {
      void pushLivingWorld({ includeCast: !state.livingWorld.includeCast });
    } else if (act === 'forcePulse') {
      void rpc('sd_force_pulse', {}).then(applyStateResponse).catch(() => {});
    } else if (act === 'toggleCastForm') {
      showCastForm = !showCastForm;
      syncPulseUI();
      if (showCastForm) castNameEl.focus();
    } else if (act === 'saveCast') {
      const name = castNameEl.value.trim();
      const tie = castTieEl.value.trim();
      const status = (castStatusEl.value === 'active' ? 'active' : 'offscreen') as CastStatus;
      if (!name) return;
      void rpc('sd_add_cast', { name, tie, status })
        .then((res) => {
          castNameEl.value = '';
          castTieEl.value = '';
          castStatusEl.value = 'offscreen';
          showCastForm = false;
          applyStateResponse(res);
        })
        .catch(() => {});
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
        .catch(() => {});
    } else if (act === 'clear') {
      void rpc('sd_clear_dials').then(applyStateResponse).catch(() => {});
    } else if (act === 'toggleSlop') {
      void pushAntiSlop({ enabled: !state.antiSlop.enabled });
    } else if (act === 'addBan') {
      addCustomBan();
    } else if (act === 'togglePreview') {
      showPreview = !showPreview;
      syncPreviewAndFooter();
    }
  });

  banInputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addCustomBan();
    }
  });

  castTieEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const name = castNameEl.value.trim();
      if (!name) return;
      const tie = castTieEl.value.trim();
      const status = (castStatusEl.value === 'active' ? 'active' : 'offscreen') as CastStatus;
      void rpc('sd_add_cast', { name, tie, status })
        .then((res) => {
          castNameEl.value = '';
          castTieEl.value = '';
          castStatusEl.value = 'offscreen';
          showCastForm = false;
          applyStateResponse(res);
        })
        .catch(() => {});
    }
  });

  whisperEl.addEventListener('input', () => {
    state.whisper = whisperEl.value;
    syncTopBarBadge();
    syncPreviewAndFooter();
    clearBtnEl.disabled = armedCount() === 0 && !state.pulseStatus.forcePulse;
    if (whisperTimer) clearTimeout(whisperTimer);
    whisperTimer = setTimeout(() => {
      void pushDials({ whisper: state.whisper });
    }, 280);
  });

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && isOpen) closeSheet();
  };
  const onViewportChange = () => {
    scheduleMount();
    if (isOpen) placeDropdown();
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', onViewportChange);
  window.addEventListener('popstate', onViewportChange);
  window.addEventListener('hashchange', onViewportChange);
  window.visualViewport?.addEventListener('resize', onViewportChange);

  // Initial mount & sync
  syncAll();
  mountIntoTopBar();
  mountTimer = setTimeout(mountIntoTopBar, 320);
  mountTimer2 = setTimeout(mountIntoTopBar, 1100);
  void rpc('sd_get').then(applyStateResponse).catch(() => {});

  return () => {
    observer.disconnect();
    if (mountRaf !== null) cancelAnimationFrame(mountRaf);
    if (mountTimer) clearTimeout(mountTimer);
    if (mountTimer2) clearTimeout(mountTimer2);
    if (whisperTimer) clearTimeout(whisperTimer);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('resize', onViewportChange);
    window.removeEventListener('popstate', onViewportChange);
    window.removeEventListener('hashchange', onViewportChange);
    window.visualViewport?.removeEventListener('resize', onViewportChange);
    unsubBackend?.();
    unsubNativeClick?.();
    nativeHeaderAction?.destroy?.();
    for (const [, entry] of pending) entry.reject(new Error('Extension unloaded'));
    pending.clear();
    topBtn.remove();
    overlay.remove();
    styleEl.remove();
  };
}
