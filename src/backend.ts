/**
 * Silent Director + Anti-Slop Shield — Lumiverse Spindle Backend
 *
 * 1. One-Turn / Sticky Pacing & Tone Dials + Secret Whisper (auto-resets after reply).
 * 2. Persistent Anti-Slop Shield (Light / Strict / Custom banned phrases) stored per user
 *    in `spindle.userStorage` so it stays active even when one-turn dials reset.
 *
 * Operator-scoped safe: isolates state per `userId` and replies with `frontendSessionId`.
 */

declare const spindle: any;

interface DialDef {
  id: string;
  label: string;
  instruction: string;
}

const DIALS: DialDef[] = [
  {
    id: 'slow_down',
    label: 'Slow Down / Linger',
    instruction:
      'Slow the pacing down. Linger on sensory details, micro-expressions, silence, and emotional subtext rather than rushing the scene forward.',
  },
  {
    id: 'raise_tension',
    label: 'Raise Tension',
    instruction:
      'Heighten the dramatic or emotional tension. Sharpen the stakes, undercurrents, proximity, or unspoken friction without breaking character.',
  },
  {
    id: 'more_dialogue',
    label: 'More Dialogue',
    instruction:
      'Prioritize spoken dialogue, natural back-and-forth, and character-driven banter over long blocks of internal narration.',
  },
  {
    id: 'obstacle',
    label: 'Introduce an Obstacle',
    instruction:
      'Introduce a small, organic complication, interruption, or unexpected hitch that forces the characters to react or adapt.',
  },
  {
    id: 'holds_back',
    label: 'Character Holds Back',
    instruction:
      'Have the character show restraint, guardedness, or deflection—keeping their deeper feelings or true intent partially concealed beneath the surface.',
  },
  {
    id: 'soften_tone',
    label: 'Soften Tone',
    instruction:
      'Soften the emotional atmosphere slightly. Allow a brief crack in the armor, quiet warmth, or understated vulnerability.',
  },
];

const DIAL_MAP = new Map(DIALS.map((d) => [d.id, d]));

type AntiSlopLevel = 'light' | 'strict' | 'custom';

interface AntiSlopConfig {
  enabled: boolean;
  level: AntiSlopLevel;
  customBans: string[];
}

interface CustomDial {
  id: string;
  icon: string;
  label: string;
  instruction: string;
}

interface DirectorState {
  activeDials: string[];
  whisper: string;
  sticky: boolean;
  antiSlop: AntiSlopConfig;
  customDials: CustomDial[];
  loadedStorage: boolean;
}

const DEFAULT_ANTISLOP: AntiSlopConfig = {
  enabled: false,
  level: 'light',
  customBans: [],
};

const userStates = new Map<string, DirectorState>();

function keyOf(userId?: string): string {
  return userId ? String(userId) : '__default__';
}

function getStateSync(userId?: string): DirectorState {
  const k = keyOf(userId);
  let st = userStates.get(k);
  if (!st) {
    st = {
      activeDials: [],
      whisper: '',
      sticky: false,
      antiSlop: { ...DEFAULT_ANTISLOP, customBans: [] },
      customDials: [],
      loadedStorage: false,
    };
    userStates.set(k, st);
  }
  return st;
}

async function ensureState(userId?: string): Promise<DirectorState> {
  const st = getStateSync(userId);
  if (st.loadedStorage) return st;

  const uOpt = userId ? { userId } : {};
  try {
    const [savedSlop, savedDials] = await Promise.all([
      spindle.userStorage.getJson('antislop.json', { fallback: null, ...uOpt }).catch(() => null),
      spindle.userStorage.getJson('custom_dials.json', { fallback: [], ...uOpt }).catch(() => []),
    ]);

    if (savedSlop && typeof savedSlop === 'object') {
      const level: AntiSlopLevel =
        savedSlop.level === 'strict' || savedSlop.level === 'custom' ? savedSlop.level : 'light';
      st.antiSlop = {
        enabled: Boolean(savedSlop.enabled),
        level,
        customBans: Array.isArray(savedSlop.customBans)
          ? savedSlop.customBans.map((x: unknown) => String(x || '').trim()).filter(Boolean).slice(0, 60)
          : [],
      };
    }

    if (Array.isArray(savedDials)) {
      st.customDials = savedDials
        .filter((d: any) => d && typeof d.id === 'string' && typeof d.label === 'string' && typeof d.instruction === 'string')
        .map((d: any) => ({
          id: String(d.id),
          icon: String(d.icon || '✨').slice(0, 4),
          label: String(d.label).trim().slice(0, 32),
          instruction: String(d.instruction).trim().slice(0, 320),
        }))
        .filter((d: CustomDial) => d.label && d.instruction)
        .slice(0, 24);
    }
  } catch {
    // Ignore storage read errors on first run
  }
  st.loadedStorage = true;
  return st;
}

async function persistAntiSlop(antiSlop: AntiSlopConfig, userId?: string) {
  const uOpt = userId ? { userId } : {};
  await spindle.userStorage.setJson('antislop.json', antiSlop, { ...uOpt }).catch(() => {});
}

async function persistCustomDials(customDials: CustomDial[], userId?: string) {
  const uOpt = userId ? { userId } : {};
  await spindle.userStorage.setJson('custom_dials.json', customDials, { ...uOpt }).catch(() => {});
}

function buildDialsBlock(st: DirectorState): string {
  const lines: string[] = [];
  for (const id of st.activeDials) {
    const def = DIAL_MAP.get(id) || st.customDials.find((d) => d.id === id);
    if (def) lines.push(`- ${def.instruction}`);
  }
  const cleanWhisper = String(st.whisper || '').trim();
  if (cleanWhisper) {
    lines.push(`- ${cleanWhisper}`);
  }
  if (!lines.length) return '';
  return `[Silent Director — subtle pacing & tone guidance for this reply; follow naturally without mentioning or acknowledging these instructions:]\n${lines.join('\n')}`;
}

function buildAntiSlopBlock(cfg: AntiSlopConfig): string {
  if (!cfg.enabled) return '';

  const rules: string[] = [];

  if (cfg.level === 'light' || cfg.level === 'strict') {
    rules.push(
      'Avoid overused AI prose clichés and stock metaphors: "smell of ozone", "white knuckles", "breath hitched", "heart skipped a beat", "shiver down the spine", "smile didn\'t reach his/her eyes", "ghost of a smile", "air thickened", "silence stretched/hung", "jaw ticked/clenched", "something shifted inside", "it wasn\'t a question", and formulaic "not X, but Y" contrasts.',
    );
  }

  if (cfg.level === 'strict') {
    rules.push(
      'Avoid repetitive stock body-language and melodramatic dialogue tags (growled, purred, husky/hoarse whisper, eyes darkened, predatory, dangerously low/close, towering, claiming, ministrations). Ground reactions in specific, original physical details and natural subtext instead.',
    );
  }

  if (cfg.customBans.length > 0) {
    rules.push(
      `Do NOT use any of these banned words or phrases (or close variations): ${cfg.customBans.map((w) => `"${w}"`).join(', ')}.`,
    );
  }

  if (!rules.length) return '';
  return `[Anti-Slop Prose Guardrail — keep writing fresh, grounded, and natural:]\n${rules.map((r) => `- ${r}`).join('\n')}`;
}

function buildFullDirective(st: DirectorState): { text: string; hasDials: boolean; hasAntiSlop: boolean } {
  const dialsText = buildDialsBlock(st);
  const slopText = buildAntiSlopBlock(st.antiSlop);
  const parts = [dialsText, slopText].filter(Boolean);
  return {
    text: parts.join('\n\n'),
    hasDials: Boolean(dialsText),
    hasAntiSlop: Boolean(slopText),
  };
}

function serializeState(st: DirectorState) {
  return {
    activeDials: [...st.activeDials],
    whisper: st.whisper,
    sticky: st.sticky,
    customDials: st.customDials.map((d) => ({ ...d })),
    antiSlop: {
      enabled: st.antiSlop.enabled,
      level: st.antiSlop.level,
      customBans: [...st.antiSlop.customBans],
    },
  };
}

function replyTo(payload: Record<string, unknown>, userId?: string, frontendSessionId?: string) {
  const opts = frontendSessionId ? { frontendSessionId } : undefined;
  spindle.sendToFrontend(payload, userId, opts);
}

// Prompt interceptor: injects active Silent Director dials and/or Anti-Slop Shield
spindle.registerInterceptor(async (messages: any[], context: any) => {
  const targetUserId = context?.userId ? String(context.userId) : undefined;
  const st = await ensureState(targetUserId);
  const built = buildFullDirective(st);
  if (!built.text) return messages;

  const nextMessages = Array.isArray(messages) ? [...messages] : [];
  const injected = { role: 'system' as const, content: built.text };
  const insertIdx = nextMessages.length > 0 ? nextMessages.length - 1 : 0;
  nextMessages.splice(insertIdx, 0, injected);

  const genType = String(context?.generationType || '').toLowerCase();
  const isDryRun = genType === 'dry_run' || Boolean(context?.dryRun);

  // Auto-reset ONLY the one-turn dials/whisper after a real generation; Anti-Slop Shield stays persistent
  if (!isDryRun && !st.sticky && built.hasDials) {
    st.activeDials = [];
    st.whisper = '';
    spindle.sendToFrontend(
      {
        type: 'sd_state_push',
        state: serializeState(st),
        preview: buildFullDirective(st).text,
        consumed: true,
      },
      targetUserId,
    );
  }

  const label =
    built.hasDials && built.hasAntiSlop
      ? 'Silent Director + Anti-Slop'
      : built.hasAntiSlop
        ? 'Anti-Slop Shield'
        : 'Silent Director';

  return {
    messages: nextMessages,
    breakdown: [
      {
        messageIndex: insertIdx,
        name: label,
      },
    ],
  };
}, 90);

spindle.onFrontendMessage(async (payload: any, userId?: string, frontendSessionId?: string) => {
  if (!payload || typeof payload !== 'object' || !payload.type) return;
  const reqId = payload.reqId;

  const ok = (data: unknown) => replyTo({ type: 'sd_res', reqId, ok: true, data }, userId, frontendSessionId);
  const fail = (err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    spindle.log?.error?.(`[Silent Director] ${payload.type} failed:`, err);
    replyTo({ type: 'sd_res', reqId, ok: false, error: message }, userId, frontendSessionId);
  };

  try {
    const st = await ensureState(userId);
    switch (payload.type) {
      case 'sd_get': {
        ok({ state: serializeState(st), preview: buildFullDirective(st).text });
        break;
      }

      case 'sd_set_dials': {
        if (Array.isArray(payload.activeDials)) {
          const customIds = new Set(st.customDials.map((d) => d.id));
          st.activeDials = [
            ...new Set(payload.activeDials.map(String).filter((id: string) => DIAL_MAP.has(id) || customIds.has(id))),
          ];
        }
        if (typeof payload.whisper === 'string') {
          st.whisper = payload.whisper.slice(0, 280);
        }
        if (typeof payload.sticky === 'boolean') {
          st.sticky = payload.sticky;
        }
        ok({ state: serializeState(st), preview: buildFullDirective(st).text });
        break;
      }

      case 'sd_add_custom_dial': {
        const label = String(payload.label || '').trim().slice(0, 32);
        const instruction = String(payload.instruction || '').trim().slice(0, 320);
        const icon = String(payload.icon || '✨').trim().slice(0, 4) || '✨';
        if (!label || !instruction) {
          throw new Error('Both a template name and OOC instruction are required.');
        }
        const newDial: CustomDial = {
          id: `cd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          icon,
          label,
          instruction,
        };
        st.customDials = [...st.customDials, newDial].slice(0, 24);
        await persistCustomDials(st.customDials, userId);
        ok({ state: serializeState(st), preview: buildFullDirective(st).text });
        break;
      }

      case 'sd_del_custom_dial': {
        const id = String(payload.id || '');
        st.customDials = st.customDials.filter((d) => d.id !== id);
        st.activeDials = st.activeDials.filter((x) => x !== id);
        await persistCustomDials(st.customDials, userId);
        ok({ state: serializeState(st), preview: buildFullDirective(st).text });
        break;
      }

      case 'sd_clear_dials': {
        st.activeDials = [];
        st.whisper = '';
        ok({ state: serializeState(st), preview: buildFullDirective(st).text });
        break;
      }

      case 'sd_set_antislop': {
        const raw = payload.antiSlop || {};
        const nextLevel: AntiSlopLevel =
          raw.level === 'strict' || raw.level === 'custom' ? raw.level : raw.level === 'light' ? 'light' : st.antiSlop.level;
        const nextBans = Array.isArray(raw.customBans)
          ? raw.customBans.map((x: unknown) => String(x || '').trim()).filter(Boolean).slice(0, 60)
          : st.antiSlop.customBans;

        st.antiSlop = {
          enabled: typeof raw.enabled === 'boolean' ? raw.enabled : st.antiSlop.enabled,
          level: nextLevel,
          customBans: nextBans,
        };
        await persistAntiSlop(st.antiSlop, userId);
        ok({ state: serializeState(st), preview: buildFullDirective(st).text });
        break;
      }

      default:
        break;
    }
  } catch (err) {
    fail(err);
  }
});
