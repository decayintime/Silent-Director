/**
 * Silent Director + Anti-Slop Shield — Lumiverse Spindle Frontend
 *
 * - Lives directly in the Chat Composer bar via `ctx.ui.registerInputBarAction`
 *   (no sidebar Drawer Tab clutter!)
 * - Optional compact 26px floating mini-pill (toggleable right inside the sheet)
 * - Zero-blink glassmorphic bottom sheet with two smooth tabs:
 *     1. Dials (6 one-tap pacing/tone switches + Secret Whisper + Auto-Reset / Sticky)
 *     2. Anti-Slop (persistent Light / Strict / Custom Shield + custom banned words)
 */

const SLIDERS_ICON_SVG =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
  '<line x1="4" y1="6" x2="20" y2="6"/><circle cx="9" cy="6" r="2" fill="currentColor"/>' +
  '<line x1="4" y1="12" x2="20" y2="12"/><circle cx="15" cy="12" r="2" fill="currentColor"/>' +
  '<line x1="4" y1="18" x2="20" y2="18"/><circle cx="11" cy="18" r="2" fill="currentColor"/>' +
  '</svg>';

const CLOSE_SVG =
  '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round">' +
  '<path d="M18 6 6 18M6 6l12 12"/>' +
  '</svg>';

const SHIELD_MINI_SVG =
  '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:block">' +
  '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>' +
  '</svg>';

const DIALS = [
  { id: 'slow_down', icon: '⏳', label: 'Slow Down / Linger', desc: 'Sensory detail & quiet subtext' },
  { id: 'raise_tension', icon: '⚡', label: 'Raise Tension', desc: 'Sharper stakes & friction' },
  { id: 'more_dialogue', icon: '💬', label: 'More Dialogue', desc: 'Banter over heavy narration' },
  { id: 'obstacle', icon: '🚧', label: 'Introduce Obstacle', desc: 'Organic hitch or interruption' },
  { id: 'holds_back', icon: '🕯️', label: 'Character Holds Back', desc: 'Guarded, restrained, deflecting' },
  { id: 'soften_tone', icon: '🌙', label: 'Soften Tone', desc: 'Warmer, lower defenses' },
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
/* ---------- Floating Mini-Pill ---------- */
#sd_pill {
  position: fixed !important;
  z-index: 3520 !important;
  display: inline-flex !important;
  align-items: center !important;
  gap: 5px !important;
  height: 26px !important;
  padding: 0 9px 0 7px !important;
  border-radius: 999px !important;
  background: rgba(14, 14, 20, 0.84) !important;
  backdrop-filter: blur(14px) saturate(150%) !important;
  -webkit-backdrop-filter: blur(14px) saturate(150%) !important;
  border: 1px solid rgba(255, 255, 255, 0.14) !important;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.42) !important;
  color: #f4f4f8 !important;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif !important;
  font-size: 11px !important;
  font-weight: 700 !important;
  letter-spacing: -0.01em !important;
  cursor: pointer !important;
  user-select: none !important;
  -webkit-user-select: none !important;
  touch-action: none !important;
  transition: transform 0.15s ease, border-color 0.22s ease, box-shadow 0.22s ease !important;
}
#sd_pill[hidden] { display: none !important; }
#sd_pill:active { transform: scale(0.95) !important; }
#sd_pill.armed {
  border-color: rgba(229, 192, 123, 0.68) !important;
  box-shadow: 0 4px 18px rgba(0, 0, 0, 0.5), 0 0 12px rgba(229, 192, 123, 0.26) !important;
}
#sd_pill.shield-only {
  border-color: rgba(244, 114, 182, 0.5) !important;
}
#sd_pill .sd-dot {
  width: 6px !important;
  height: 6px !important;
  border-radius: 50% !important;
  background: rgba(255, 255, 255, 0.35) !important;
  flex: none !important;
}
#sd_pill.armed .sd-dot {
  background: #e5c07b !important;
  box-shadow: 0 0 8px rgba(229, 192, 123, 0.9) !important;
  animation: sd-glow 2s ease-in-out infinite !important;
}
#sd_pill.shield-only .sd-dot {
  background: #f472b6 !important;
  box-shadow: 0 0 7px rgba(244, 114, 182, 0.8) !important;
}
#sd_pill .sd-armed-txt { color: #f2d59b !important; }
#sd_pill .sd-shield-tag {
  display: inline-flex !important;
  align-items: center !important;
  color: #f9a8d4 !important;
  margin-left: 1px !important;
}
@keyframes sd-glow {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.55; transform: scale(0.8); }
}

/* ---------- Smooth Glassmorphic Bottom Sheet ---------- */
#sd_overlay {
  position: fixed !important;
  inset: 0 !important;
  z-index: 41050 !important;
  background: rgba(5, 5, 10, 0.68) !important;
  backdrop-filter: blur(12px) !important;
  -webkit-backdrop-filter: blur(12px) !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  padding: 16px !important;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif !important;
  color: #f4f4f8 !important;
  box-sizing: border-box !important;
  opacity: 0 !important;
  pointer-events: none !important;
  transition: opacity 0.2s ease !important;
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

#sd_overlay .sd-sheet {
  width: 100% !important;
  max-width: 420px !important;
  max-height: 88dvh !important;
  display: flex !important;
  flex-direction: column !important;
  border-radius: 24px !important;
  background: linear-gradient(180deg, #161620 0%, #0d0d14 100%) !important;
  border: 1px solid rgba(255, 255, 255, 0.11) !important;
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.7) !important;
  overflow: hidden !important;
  transform: translateY(18px) scale(0.98) !important;
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1) !important;
}
#sd_overlay.open .sd-sheet {
  transform: translateY(0) scale(1) !important;
}
@media (max-width: 600px) {
  #sd_overlay { align-items: flex-end !important; padding: 0 !important; }
  #sd_overlay .sd-sheet {
    max-width: 100% !important;
    max-height: 90dvh !important;
    border-radius: 24px 24px 0 0 !important;
    border-bottom: 0 !important;
    padding-bottom: env(safe-area-inset-bottom, 0px) !important;
  }
}

#sd_overlay .sd-topbar {
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  padding: 15px 18px 11px !important;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07) !important;
  flex: none !important;
}
#sd_overlay .sd-brand {
  display: flex !important;
  align-items: center !important;
  gap: 8px !important;
}
#sd_overlay .sd-brand-dot {
  width: 9px !important;
  height: 9px !important;
  border-radius: 50% !important;
  background: linear-gradient(135deg, #e5c07b, #f472b6) !important;
  box-shadow: 0 0 10px rgba(229, 192, 123, 0.65) !important;
}
#sd_overlay .sd-brand h2 {
  font-size: 16px !important;
  font-weight: 800 !important;
  letter-spacing: -0.02em !important;
  color: #fff !important;
}
#sd_overlay .sd-top-right {
  display: flex !important;
  align-items: center !important;
  gap: 7px !important;
}
#sd_overlay .sd-pill-toggle {
  height: 28px !important;
  padding: 0 10px !important;
  border-radius: 999px !important;
  border: 1px solid rgba(255, 255, 255, 0.12) !important;
  background: rgba(255, 255, 255, 0.05) !important;
  color: rgba(255, 255, 255, 0.72) !important;
  font-size: 11px !important;
  font-weight: 700 !important;
  cursor: pointer !important;
  transition: background 0.18s ease, border-color 0.18s ease, color 0.18s ease !important;
}
#sd_overlay .sd-pill-toggle.on {
  border-color: rgba(229, 192, 123, 0.5) !important;
  background: rgba(229, 192, 123, 0.14) !important;
  color: #f2d59b !important;
}
#sd_overlay .sd-close {
  width: 32px !important;
  height: 32px !important;
  border-radius: 999px !important;
  border: 1px solid rgba(255, 255, 255, 0.1) !important;
  background: rgba(255, 255, 255, 0.05) !important;
  color: #e4e4ec !important;
  display: grid !important;
  place-items: center !important;
  cursor: pointer !important;
}

/* Segmented Tabs */
#sd_overlay .sd-tabs {
  display: grid !important;
  grid-template-columns: 1fr 1fr !important;
  gap: 4px !important;
  margin: 12px 16px 0 !important;
  padding: 3px !important;
  border-radius: 12px !important;
  background: rgba(255, 255, 255, 0.045) !important;
  border: 1px solid rgba(255, 255, 255, 0.08) !important;
  flex: none !important;
}
#sd_overlay .sd-tab-btn {
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  gap: 6px !important;
  padding: 8px 10px !important;
  border: 0 !important;
  border-radius: 9px !important;
  background: transparent !important;
  color: rgba(255, 255, 255, 0.56) !important;
  font-size: 12.5px !important;
  font-weight: 700 !important;
  cursor: pointer !important;
  transition: background 0.2s ease, color 0.2s ease !important;
}
#sd_overlay .sd-tab-btn.on {
  background: linear-gradient(135deg, rgba(229, 192, 123, 0.22), rgba(244, 114, 182, 0.2)) !important;
  color: #fff !important;
}
#sd_overlay .sd-tab-badge {
  font-size: 10px !important;
  font-weight: 800 !important;
  padding: 1px 6px !important;
  border-radius: 999px !important;
  background: rgba(255, 255, 255, 0.12) !important;
  color: #f2d59b !important;
}
#sd_overlay .sd-tab-badge.pink {
  background: rgba(244, 114, 182, 0.22) !important;
  color: #fbcfe8 !important;
}

#sd_overlay .sd-body {
  padding: 12px 16px 20px !important;
  overflow-y: auto !important;
  display: flex !important;
  flex-direction: column !important;
  gap: 12px !important;
  -webkit-overflow-scrolling: touch !important;
}
#sd_overlay .sd-pane {
  display: none !important;
  flex-direction: column !important;
  gap: 12px !important;
}
#sd_overlay .sd-pane.on {
  display: flex !important;
}

#sd_overlay .sd-sub {
  font-size: 12px !important;
  color: rgba(255, 255, 255, 0.56) !important;
  line-height: 1.4 !important;
}

/* Dials Grid */
#sd_overlay .sd-grid {
  display: grid !important;
  grid-template-columns: 1fr 1fr !important;
  gap: 8px !important;
}
#sd_overlay .sd-dial {
  text-align: left !important;
  padding: 11px 12px !important;
  border-radius: 14px !important;
  border: 1px solid rgba(255, 255, 255, 0.09) !important;
  background: rgba(255, 255, 255, 0.04) !important;
  color: #f4f4f8 !important;
  cursor: pointer !important;
  display: flex !important;
  flex-direction: column !important;
  gap: 3px !important;
  transition: background 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease, transform 0.12s ease !important;
}
#sd_overlay .sd-dial:active { transform: scale(0.97) !important; }
#sd_overlay .sd-dial.on {
  background: linear-gradient(145deg, rgba(229, 192, 123, 0.2) 0%, rgba(192, 132, 252, 0.14) 100%) !important;
  border-color: rgba(229, 192, 123, 0.62) !important;
  box-shadow: 0 0 16px rgba(229, 192, 123, 0.14) !important;
}
#sd_overlay .sd-dial-top {
  display: flex !important;
  align-items: center !important;
  gap: 6px !important;
  font-size: 12.5px !important;
  font-weight: 700 !important;
  line-height: 1.2 !important;
}
#sd_overlay .sd-dial-desc {
  font-size: 11px !important;
  color: rgba(255, 255, 255, 0.52) !important;
  line-height: 1.25 !important;
}
#sd_overlay .sd-dial.on .sd-dial-desc {
  color: rgba(242, 213, 155, 0.85) !important;
}

/* Custom OOC Templates */
#sd_overlay .sd-custom-head {
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  gap: 8px !important;
}
#sd_overlay .sd-add-toggle {
  padding: 4px 10px !important;
  border-radius: 999px !important;
  border: 1px solid rgba(229, 192, 123, 0.42) !important;
  background: rgba(229, 192, 123, 0.12) !important;
  color: #f2d59b !important;
  font-size: 11px !important;
  font-weight: 700 !important;
  cursor: pointer !important;
}
#sd_overlay .sd-new-form {
  background: rgba(255, 255, 255, 0.04) !important;
  border: 1px solid rgba(229, 192, 123, 0.28) !important;
  border-radius: 14px !important;
  padding: 11px !important;
  display: none !important;
  flex-direction: column !important;
  gap: 8px !important;
}
#sd_overlay .sd-new-form.open { display: flex !important; }
#sd_overlay .sd-new-row {
  display: flex !important;
  gap: 6px !important;
}
#sd_overlay .sd-icon-inp {
  width: 48px !important;
  text-align: center !important;
  flex: none !important;
}
#sd_overlay .sd-dial.is-custom {
  position: relative !important;
  padding-right: 26px !important;
}
#sd_overlay .sd-dial-del {
  position: absolute !important;
  top: 6px !important;
  right: 6px !important;
  width: 20px !important;
  height: 20px !important;
  border-radius: 999px !important;
  border: 0 !important;
  background: rgba(255, 255, 255, 0.07) !important;
  color: rgba(255, 255, 255, 0.55) !important;
  font-size: 12px !important;
  line-height: 1 !important;
  display: grid !important;
  place-items: center !important;
  cursor: pointer !important;
}
#sd_overlay .sd-dial-del:hover {
  background: rgba(244, 114, 182, 0.25) !important;
  color: #fbcfe8 !important;
}
#sd_overlay .sd-dial.is-custom .sd-dial-desc {
  display: -webkit-box !important;
  -webkit-line-clamp: 2 !important;
  -webkit-box-orient: vertical !important;
  overflow: hidden !important;
}

#sd_overlay .sd-field {
  display: flex !important;
  flex-direction: column !important;
  gap: 6px !important;
}
#sd_overlay .sd-label {
  font-size: 10.5px !important;
  font-weight: 700 !important;
  letter-spacing: 0.08em !important;
  text-transform: uppercase !important;
  color: rgba(255, 255, 255, 0.52) !important;
}
#sd_overlay .sd-input {
  width: 100% !important;
  padding: 10px 12px !important;
  border-radius: 12px !important;
  border: 1px solid rgba(255, 255, 255, 0.12) !important;
  background: rgba(0, 0, 0, 0.34) !important;
  color: #fff !important;
  font-family: inherit !important;
  font-size: 13px !important;
  outline: none !important;
}
#sd_overlay .sd-input:focus { border-color: rgba(229, 192, 123, 0.55) !important; }

#sd_overlay .sd-row {
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  gap: 8px !important;
}
#sd_overlay .sd-mode-btn {
  flex: 1 !important;
  padding: 8px 10px !important;
  border-radius: 10px !important;
  border: 1px solid rgba(255, 255, 255, 0.1) !important;
  background: rgba(255, 255, 255, 0.04) !important;
  color: rgba(255, 255, 255, 0.65) !important;
  font-size: 12px !important;
  font-weight: 700 !important;
  cursor: pointer !important;
  transition: background 0.18s ease, border-color 0.18s ease, color 0.18s ease !important;
}
#sd_overlay .sd-mode-btn.on {
  background: rgba(229, 192, 123, 0.18) !important;
  border-color: rgba(229, 192, 123, 0.5) !important;
  color: #f2d59b !important;
}
#sd_overlay .sd-mode-btn.pink.on {
  background: rgba(244, 114, 182, 0.2) !important;
  border-color: rgba(244, 114, 182, 0.55) !important;
  color: #fbcfe8 !important;
}

#sd_overlay .sd-clear {
  padding: 8px 14px !important;
  border-radius: 10px !important;
  border: 1px solid rgba(255, 255, 255, 0.12) !important;
  background: transparent !important;
  color: rgba(255, 255, 255, 0.72) !important;
  font-size: 12px !important;
  font-weight: 700 !important;
  cursor: pointer !important;
}
#sd_overlay .sd-clear:disabled { opacity: 0.35 !important; cursor: default !important; }

/* Anti-Slop Shield Card */
#sd_overlay .sd-card {
  background: rgba(255, 255, 255, 0.04) !important;
  border: 1px solid rgba(255, 255, 255, 0.09) !important;
  border-radius: 15px !important;
  padding: 12px 13px !important;
  display: flex !important;
  flex-direction: column !important;
  gap: 10px !important;
}
#sd_overlay .sd-switch {
  width: 42px !important;
  height: 24px !important;
  border-radius: 999px !important;
  border: 1px solid rgba(255, 255, 255, 0.16) !important;
  background: rgba(0, 0, 0, 0.35) !important;
  position: relative !important;
  cursor: pointer !important;
  flex: none !important;
  transition: background 0.2s ease, border-color 0.2s ease !important;
}
#sd_overlay .sd-switch::after {
  content: "" !important;
  position: absolute !important;
  top: 2px !important;
  left: 2px !important;
  width: 18px !important;
  height: 18px !important;
  border-radius: 50% !important;
  background: rgba(255, 255, 255, 0.55) !important;
  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), background 0.2s ease !important;
}
#sd_overlay .sd-switch.on {
  background: linear-gradient(135deg, rgba(244, 114, 182, 0.45), rgba(192, 132, 252, 0.45)) !important;
  border-color: rgba(244, 114, 182, 0.72) !important;
}
#sd_overlay .sd-switch.on::after {
  transform: translateX(18px) !important;
  background: #fff !important;
}

#sd_overlay .sd-add-row {
  display: flex !important;
  gap: 6px !important;
}
#sd_overlay .sd-add-btn {
  padding: 0 14px !important;
  border-radius: 12px !important;
  border: 1px solid rgba(244, 114, 182, 0.45) !important;
  background: rgba(244, 114, 182, 0.2) !important;
  color: #fbcfe8 !important;
  font-size: 12px !important;
  font-weight: 700 !important;
  cursor: pointer !important;
  flex: none !important;
}
#sd_overlay .sd-chips {
  display: flex !important;
  flex-wrap: wrap !important;
  gap: 6px !important;
}
#sd_overlay .sd-chip {
  display: inline-flex !important;
  align-items: center !important;
  gap: 5px !important;
  padding: 4px 10px !important;
  border-radius: 999px !important;
  font-size: 11.5px !important;
  font-weight: 600 !important;
  cursor: pointer !important;
  border: 1px solid rgba(244, 114, 182, 0.38) !important;
  background: rgba(244, 114, 182, 0.14) !important;
  color: #fbcfe8 !important;
}
#sd_overlay .sd-chip.suggest {
  border-color: rgba(255, 255, 255, 0.12) !important;
  background: rgba(255, 255, 255, 0.04) !important;
  color: rgba(255, 255, 255, 0.65) !important;
}

#sd_overlay .sd-preview {
  padding: 10px 12px !important;
  border-radius: 12px !important;
  background: rgba(229, 192, 123, 0.07) !important;
  border: 1px dashed rgba(229, 192, 123, 0.28) !important;
  font-size: 11.5px !important;
  line-height: 1.45 !important;
  color: rgba(242, 213, 155, 0.88) !important;
  white-space: pre-wrap !important;
}
`;

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] || c));

const POS_KEY = 'sd_pill_pos_v1';
const HIDE_KEY = 'sd_pill_hidden_v2';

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
  };
  let preview = '';
  let activePane: 'dials' | 'antislop' = 'dials';
  let isOpen = false;
  let showNewForm = false;
  let whisperTimer: ReturnType<typeof setTimeout> | null = null;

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

  // ---------- Register Native Composer / Input Bar Action (Zero Drawer Tabs!) ----------
  let composerAction: any = null;
  let unsubActionClick: (() => void) | null = null;
  if (typeof ctx.ui?.registerInputBarAction === 'function') {
    composerAction = ctx.ui.registerInputBarAction({
      id: 'silent_director',
      label: 'Silent Director',
      iconSvg: SLIDERS_ICON_SVG,
      enabled: true,
    });
    const unsub = composerAction.onClick?.(() => openSheet());
    if (typeof unsub === 'function') unsubActionClick = unsub;
  }

  // ---------- Optional Floating Mini-Pill (Default hidden since it's in the Composer!) ----------
  document.getElementById('sd_pill')?.remove();
  const pill = document.createElement('button');
  pill.id = 'sd_pill';
  pill.type = 'button';
  pill.title = 'Open Silent Director';
  let pillHidden = true; // default off so screen stays clean; toggleable from sheet header
  try {
    const saved = localStorage.getItem(HIDE_KEY);
    if (saved === '0') pillHidden = false;
  } catch {}
  pill.hidden = pillHidden;
  document.body.appendChild(pill);

  let pillPos: { x: number; y: number } | null = null;
  try {
    const raw = localStorage.getItem(POS_KEY);
    if (raw) pillPos = JSON.parse(raw);
  } catch {}

  function placePill() {
    const w = pill.offsetWidth || 84;
    const h = pill.offsetHeight || 26;
    const x = pillPos ? pillPos.x : innerWidth - w - 12;
    const y = pillPos ? pillPos.y : Math.round(innerHeight * 0.54);
    pill.style.left = Math.max(8, Math.min(innerWidth - w - 8, x)) + 'px';
    pill.style.top = Math.max(8, Math.min(innerHeight - h - 8, y)) + 'px';
  }
  placePill();
  const onResize = () => placePill();
  window.addEventListener('resize', onResize);

  let drag: { dx: number; dy: number; x: number; y: number } | null = null;
  let moved = false;
  pill.addEventListener('pointerdown', (e) => {
    drag = { dx: e.clientX - pill.offsetLeft, dy: e.clientY - pill.offsetTop, x: e.clientX, y: e.clientY };
    moved = false;
    pill.setPointerCapture(e.pointerId);
  });
  pill.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) moved = true;
    if (moved) {
      pillPos = { x: e.clientX - drag.dx, y: e.clientY - drag.dy };
      placePill();
    }
  });
  pill.addEventListener('pointerup', () => {
    if (drag && moved && pillPos) {
      try { localStorage.setItem(POS_KEY, JSON.stringify(pillPos)); } catch {}
    }
    drag = null;
  });
  pill.addEventListener('pointercancel', () => { drag = null; });
  pill.addEventListener('click', () => {
    if (!moved) openSheet();
  });

  // ---------- Persistent Bottom-Sheet Shell (Zero Blink!) ----------
  document.getElementById('sd_overlay')?.remove();
  const overlay = document.createElement('div');
  overlay.id = 'sd_overlay';
  overlay.innerHTML = `
    <div class="sd-sheet">
      <div class="sd-topbar">
        <div class="sd-brand">
          <i class="sd-brand-dot"></i>
          <h2>Silent Director</h2>
        </div>
        <div class="sd-top-right">
          <button type="button" class="sd-pill-toggle" id="sd_pill_toggle" data-act="togglePill" title="Toggle Floating Pill">Pill: Off</button>
          <button type="button" class="sd-close" data-act="close" title="Close">${CLOSE_SVG}</button>
        </div>
      </div>

      <div class="sd-tabs">
        <button type="button" class="sd-tab-btn on" data-pane="dials">
          <span>🎛️ Dials</span>
          <span class="sd-tab-badge" id="sd_dials_badge" style="display:none;">0</span>
        </button>
        <button type="button" class="sd-tab-btn" data-pane="antislop">
          <span>🛡️ Anti-Slop</span>
          <span class="sd-tab-badge pink" id="sd_slop_badge" style="display:none;">ON</span>
        </button>
      </div>

      <div class="sd-body">
        <!-- Pane 1: One-Turn / Sticky Pacing & Tone Dials -->
        <div class="sd-pane on" id="sd_pane_dials">
          <p class="sd-sub">Silently steers your next reply via prompt interceptor—zero ((OOC)) clutter in your chat.</p>
          <div class="sd-grid">
            ${DIALS.map((d) => `
              <button type="button" class="sd-dial" data-dial="${d.id}">
                <span class="sd-dial-top"><span>${d.icon}</span><span>${esc(d.label)}</span></span>
                <span class="sd-dial-desc">${esc(d.desc)}</span>
              </button>
            `).join('')}
          </div>

          <div class="sd-field">
            <div class="sd-custom-head">
              <span class="sd-label">My Templates</span>
              <button type="button" class="sd-add-toggle" id="sd_new_toggle" data-act="toggleNewForm">+ New</button>
            </div>
            <div class="sd-new-form" id="sd_new_form">
              <div class="sd-new-row">
                <input type="text" class="sd-input sd-icon-inp" id="sd_new_icon" maxlength="4" value="✨" aria-label="Icon" />
                <input type="text" class="sd-input" id="sd_new_label" maxlength="32" placeholder="Label (e.g. No Time-Skip)" />
              </div>
              <input type="text" class="sd-input" id="sd_new_inst" maxlength="320" placeholder="Hidden OOC instruction to inject…" />
              <div class="sd-row">
                <button type="button" class="sd-mode-btn on" data-act="saveCustomDial">Save Template</button>
                <button type="button" class="sd-clear" data-act="toggleNewForm">Cancel</button>
              </div>
            </div>
            <div class="sd-grid" id="sd_custom_grid"></div>
          </div>

          <div class="sd-field">
            <span class="sd-label">Optional Secret Whisper</span>
            <input type="text" class="sd-input" id="sd_whisper" maxlength="280" placeholder="e.g. Notice the rain outside, don't let them leave yet…" />
          </div>

          <div class="sd-row">
            <button type="button" class="sd-mode-btn on" data-mode="once">One-Turn (Auto-Reset)</button>
            <button type="button" class="sd-mode-btn" data-mode="sticky">Sticky</button>
            <button type="button" class="sd-clear" id="sd_clear_btn" data-act="clear" disabled>Clear</button>
          </div>
        </div>

        <!-- Pane 2: Persistent Anti-Slop Shield -->
        <div class="sd-pane" id="sd_pane_antislop">
          <div class="sd-card">
            <div class="sd-row">
              <div>
                <div style="font-size:13.5px;font-weight:800;color:#fff;">Anti-Slop Shield</div>
                <div class="sd-sub" style="margin-top:2px;">Stays active across every reply even after one-turn dials reset.</div>
              </div>
              <button type="button" class="sd-switch" id="sd_slop_switch" data-act="toggleSlop" aria-label="Toggle Anti-Slop Shield"></button>
            </div>

            <div class="sd-field">
              <span class="sd-label">Guardrail Strength</span>
              <div class="sd-row">
                <button type="button" class="sd-mode-btn pink" data-level="light">Light</button>
                <button type="button" class="sd-mode-btn pink" data-level="strict">Strict</button>
                <button type="button" class="sd-mode-btn pink" data-level="custom">Custom Only</button>
              </div>
            </div>
            <p class="sd-sub" id="sd_slop_desc"></p>
          </div>

          <div class="sd-card">
            <span class="sd-label">Custom Banned Words & Phrases</span>
            <div class="sd-add-row">
              <input type="text" class="sd-input" id="sd_ban_input" maxlength="80" placeholder="e.g. ministrations, predatory grin…" />
              <button type="button" class="sd-add-btn" data-act="addBan">Add</button>
            </div>
            <div class="sd-chips" id="sd_ban_chips"></div>
            <div class="sd-field" id="sd_suggest_wrap">
              <span class="sd-label">Quick Add</span>
              <div class="sd-chips" id="sd_suggest_chips"></div>
            </div>
          </div>
        </div>

        <div class="sd-preview" id="sd_preview" style="display:none;"></div>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const pillToggleBtn = overlay.querySelector('#sd_pill_toggle') as HTMLButtonElement;
  const dialsBadgeEl = overlay.querySelector('#sd_dials_badge') as HTMLElement;
  const slopBadgeEl = overlay.querySelector('#sd_slop_badge') as HTMLElement;
  const newToggleBtn = overlay.querySelector('#sd_new_toggle') as HTMLButtonElement;
  const newFormEl = overlay.querySelector('#sd_new_form') as HTMLElement;
  const newIconEl = overlay.querySelector('#sd_new_icon') as HTMLInputElement;
  const newLabelEl = overlay.querySelector('#sd_new_label') as HTMLInputElement;
  const newInstEl = overlay.querySelector('#sd_new_inst') as HTMLInputElement;
  const customGridEl = overlay.querySelector('#sd_custom_grid') as HTMLElement;
  const whisperEl = overlay.querySelector('#sd_whisper') as HTMLInputElement;
  const clearBtnEl = overlay.querySelector('#sd_clear_btn') as HTMLButtonElement;
  const slopSwitchEl = overlay.querySelector('#sd_slop_switch') as HTMLButtonElement;
  const slopDescEl = overlay.querySelector('#sd_slop_desc') as HTMLElement;
  const banInputEl = overlay.querySelector('#sd_ban_input') as HTMLInputElement;
  const banChipsEl = overlay.querySelector('#sd_ban_chips') as HTMLElement;
  const suggestChipsEl = overlay.querySelector('#sd_suggest_chips') as HTMLElement;
  const previewEl = overlay.querySelector('#sd_preview') as HTMLElement;

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeSheet();
  });
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && isOpen) closeSheet();
  };
  window.addEventListener('keydown', onKeyDown);

  function armedCount(): number {
    return state.activeDials.length + (state.whisper.trim() ? 1 : 0);
  }

  function syncPillAndComposer() {
    const n = armedCount();
    const shieldOn = state.antiSlop.enabled;
    pill.classList.toggle('armed', n > 0);
    pill.classList.toggle('shield-only', n === 0 && shieldOn);

    // Update Composer action tooltip/label dynamically so you can see status at a glance
    if (composerAction?.setLabel) {
      const parts: string[] = [];
      if (n > 0) parts.push(`${n} ${state.sticky ? 'locked' : 'armed'}`);
      if (shieldOn) parts.push('Anti-Slop ON');
      composerAction.setLabel(parts.length ? `Silent Director (${parts.join(' · ')})` : 'Silent Director');
    }

    pillToggleBtn.textContent = pillHidden ? 'Pill: Off' : 'Pill: On';
    pillToggleBtn.classList.toggle('on', !pillHidden);

    const shieldHtml = shieldOn ? `<span class="sd-shield-tag" title="Anti-Slop Active">${SHIELD_MINI_SVG}</span>` : '';
    if (n > 0) {
      pill.innerHTML = `<i class="sd-dot"></i><span class="sd-armed-txt">${n} ${state.sticky ? 'locked' : 'armed'}</span>${shieldHtml}`;
    } else {
      pill.innerHTML = `<i class="sd-dot"></i><span>Director</span>${shieldHtml}`;
    }
    if (!pillHidden) placePill();
  }

  function syncPaneUI() {
    overlay.querySelectorAll('[data-pane]').forEach((b) => {
      b.classList.toggle('on', (b as HTMLElement).dataset.pane === activePane);
    });
    overlay.querySelector('#sd_pane_dials')?.classList.toggle('on', activePane === 'dials');
    overlay.querySelector('#sd_pane_antislop')?.classList.toggle('on', activePane === 'antislop');
  }

  function syncDialsUI() {
    const n = armedCount();
    dialsBadgeEl.style.display = n > 0 ? 'inline-block' : 'none';
    dialsBadgeEl.textContent = String(n);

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
      const m = (b as HTMLElement).dataset.mode;
      b.classList.toggle('on', m === (state.sticky ? 'sticky' : 'once'));
    });

    if (document.activeElement !== whisperEl) {
      whisperEl.value = state.whisper;
    }
    clearBtnEl.disabled = n === 0;
  }

  function syncAntiSlopUI() {
    const cfg = state.antiSlop;
    slopBadgeEl.style.display = cfg.enabled ? 'inline-block' : 'none';
    slopSwitchEl.classList.toggle('on', cfg.enabled);

    overlay.querySelectorAll('[data-level]').forEach((b) => {
      b.classList.toggle('on', (b as HTMLElement).dataset.level === cfg.level);
    });

    slopDescEl.textContent =
      cfg.level === 'strict'
        ? 'Blocks classic AI clichés plus repetitive body-language tags (growled, purred, predatory, eyes darkened, ministrations).'
        : cfg.level === 'custom'
          ? 'Only enforces your personal custom banned words/phrases list below.'
          : 'Gently blocks the most common AI clichés (smell of ozone, white knuckles, breath hitched, not X but Y).';

    banChipsEl.innerHTML = cfg.customBans.length
      ? cfg.customBans
          .map((w, i) => `<button type="button" class="sd-chip" data-rm-ban="${i}" title="Remove">${esc(w)} ×</button>`)
          .join('')
      : `<span class="sd-sub">No custom bans added yet.</span>`;

    const lowerSet = new Set(cfg.customBans.map((x) => x.toLowerCase()));
    const remaining = QUICK_BAN_SUGGESTIONS.filter((s) => !lowerSet.has(s.toLowerCase()));
    const wrap = overlay.querySelector('#sd_suggest_wrap') as HTMLElement | null;
    if (wrap) wrap.style.display = remaining.length ? 'flex' : 'none';
    suggestChipsEl.innerHTML = remaining
      .map((s) => `<button type="button" class="sd-chip suggest" data-add-suggest="${esc(s)}">+ ${esc(s)}</button>`)
      .join('');
  }

  function syncPreviewUI() {
    if (preview) {
      previewEl.textContent = preview;
      previewEl.style.display = 'block';
    } else {
      previewEl.style.display = 'none';
    }
  }

  function syncAll() {
    syncPillAndComposer();
    syncPaneUI();
    syncDialsUI();
    syncAntiSlopUI();
    syncPreviewUI();
  }

  async function pushDials(patch: Partial<{ activeDials: string[]; whisper: string; sticky: boolean }>) {
    state = { ...state, ...patch };
    syncPillAndComposer();
    syncDialsUI();
    try {
      const res = await rpc('sd_set_dials', {
        activeDials: state.activeDials,
        whisper: state.whisper,
        sticky: state.sticky,
      });
      if (res?.state) state = res.state;
      preview = res?.preview || '';
    } catch (err) {
      console.warn('[Silent Director] Sync failed:', err);
    }
    syncAll();
  }

  async function pushAntiSlop(patch: Partial<typeof state.antiSlop>) {
    state.antiSlop = { ...state.antiSlop, ...patch };
    syncPillAndComposer();
    syncAntiSlopUI();
    try {
      const res = await rpc('sd_set_antislop', { antiSlop: state.antiSlop });
      if (res?.state) state = res.state;
      preview = res?.preview || '';
    } catch (err) {
      console.warn('[Silent Director] Anti-Slop sync failed:', err);
    }
    syncAll();
  }

  function openSheet() {
    isOpen = true;
    overlay.classList.add('open');
    syncAll();
    void rpc('sd_get')
      .then((res) => {
        if (res?.state) state = res.state;
        preview = res?.preview || '';
        syncAll();
      })
      .catch(() => {});
  }

  function closeSheet() {
    isOpen = false;
    overlay.classList.remove('open');
  }

  // ---------- Event Delegation Inside Sheet ----------
  overlay.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;

    const paneBtn = target?.closest?.('[data-pane]') as HTMLElement | null;
    if (paneBtn) {
      activePane = paneBtn.dataset.pane === 'antislop' ? 'antislop' : 'dials';
      syncPaneUI();
      return;
    }

    const delCustomBtn = target?.closest?.('[data-del-custom]') as HTMLElement | null;
    if (delCustomBtn) {
      e.stopPropagation();
      const id = delCustomBtn.dataset.delCustom!;
      void rpc('sd_del_custom_dial', { id }).then((res) => {
        if (res?.state) state = res.state;
        preview = res?.preview || '';
        syncAll();
      });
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
        const next = [...state.antiSlop.customBans, phrase];
        void pushAntiSlop({ customBans: next, enabled: true });
      }
      return;
    }

    const actBtn = target?.closest?.('[data-act]') as HTMLElement | null;
    if (!actBtn) return;
    const act = actBtn.dataset.act;

    if (act === 'close') {
      closeSheet();
    } else if (act === 'toggleNewForm') {
      showNewForm = !showNewForm;
      syncDialsUI();
      if (showNewForm) newLabelEl.focus();
    } else if (act === 'saveCustomDial') {
      const icon = newIconEl.value.trim() || '✨';
      const label = newLabelEl.value.trim();
      const instruction = newInstEl.value.trim();
      if (!label || !instruction) return;
      void rpc('sd_add_custom_dial', { icon, label, instruction }).then((res) => {
        if (res?.state) state = res.state;
        preview = res?.preview || '';
        newIconEl.value = '✨';
        newLabelEl.value = '';
        newInstEl.value = '';
        showNewForm = false;
        syncAll();
      });
    } else if (act === 'togglePill') {
      pillHidden = !pillHidden;
      pill.hidden = pillHidden;
      try { localStorage.setItem(HIDE_KEY, pillHidden ? '1' : '0'); } catch {}
      syncPillAndComposer();
    } else if (act === 'clear') {
      void rpc('sd_clear_dials').then((res) => {
        if (res?.state) state = res.state;
        preview = res?.preview || '';
        syncAll();
      });
    } else if (act === 'toggleSlop') {
      void pushAntiSlop({ enabled: !state.antiSlop.enabled });
    } else if (act === 'addBan') {
      const val = banInputEl.value.trim();
      if (!val) return;
      if (!state.antiSlop.customBans.some((x) => x.toLowerCase() === val.toLowerCase())) {
        banInputEl.value = '';
        void pushAntiSlop({ customBans: [...state.antiSlop.customBans, val], enabled: true });
      }
    }
  });

  banInputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const val = banInputEl.value.trim();
      if (!val) return;
      if (!state.antiSlop.customBans.some((x) => x.toLowerCase() === val.toLowerCase())) {
        banInputEl.value = '';
        void pushAntiSlop({ customBans: [...state.antiSlop.customBans, val], enabled: true });
      }
    }
  });

  whisperEl.addEventListener('input', () => {
    state.whisper = whisperEl.value;
    syncPillAndComposer();
    clearBtnEl.disabled = armedCount() === 0;
    if (whisperTimer) clearTimeout(whisperTimer);
    whisperTimer = setTimeout(() => {
      void pushDials({ whisper: state.whisper });
    }, 280);
  });

  // Initial sync
  syncAll();
  void rpc('sd_get')
    .then((res) => {
      if (res?.state) state = res.state;
      preview = res?.preview || '';
      syncAll();
    })
    .catch(() => {});

  return () => {
    if (whisperTimer) clearTimeout(whisperTimer);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('keydown', onKeyDown);
    unsubBackend?.();
    unsubActionClick?.();
    composerAction?.destroy?.();
    for (const [, entry] of pending) entry.reject(new Error('Extension unloaded'));
    pending.clear();
    pill.remove();
    overlay.remove();
    styleEl.remove();
  };
      }
