/**
 * Silent Director + World Pulse + Anti-Slop Shield — Lumiverse Spindle Backend
 *
 * 1. One-Turn / Sticky Pacing & Tone Dials + Secret Whisper (auto-resets after reply).
 * 2. Zero-API-Call World Pulse (overheard voices, NPC-to-{{char}} lines, off-screen pings,
 *    spontaneous "let's go" pivots, ambient shifts) with anti-repeat & swipe-safe counters.
 * 3. Persistent Anti-Slop Shield (Light / Strict / Custom banned phrases) stored per user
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

type PulseMode = 'off' | 'once' | 'auto';
type PulseType = 'voices' | 'npc' | 'contact' | 'pivot' | 'atmosphere';

const ALL_PULSE_TYPES: PulseType[] = ['voices', 'npc', 'contact', 'pivot', 'atmosphere'];
const PULSE_TYPE_SET = new Set<string>(ALL_PULSE_TYPES);

const PULSE_LABELS: Record<PulseType, string> = {
  voices: 'Voices',
  npc: 'NPC → {{char}}',
  contact: 'Ping',
  pivot: 'Pivot',
  atmosphere: 'Ambient',
};

interface WorldPulseConfig {
  mode: PulseMode;
  every: number;
  pool: PulseType[];
  customNpcs: string[];
  customSpots: string[];
}

interface ChatPulseState {
  turnsSinceLast: number;
  lastType: PulseType | null;
  lastNpc: string | null;
  lastSpot: string | null;
  lastPrompt: string | null;
}

interface DirectorState {
  activeDials: string[];
  whisper: string;
  sticky: boolean;
  antiSlop: AntiSlopConfig;
  customDials: CustomDial[];
  worldPulse: WorldPulseConfig;
  chatPulses: Map<string, ChatPulseState>;
  lastChatKey: string;
  loadedStorage: boolean;
}

const DEFAULT_ANTISLOP: AntiSlopConfig = {
  enabled: false,
  level: 'light',
  customBans: [],
};

const DEFAULT_WORLD_PULSE: WorldPulseConfig = {
  mode: 'off',
  every: 3,
  pool: [...ALL_PULSE_TYPES],
  customNpcs: [],
  customSpots: [],
};

const userStates = new Map<string, DirectorState>();

function keyOf(userId?: string): string {
  return userId ? String(userId) : '__default__';
}

function resolveChatKey(context: any): string {
  const raw =
    context?.chatId ??
    context?.conversationId ??
    context?.chat_id ??
    context?.chat?.id ??
    context?.threadId;
  return raw ? String(raw) : '__default_chat__';
}

function getChatPulseState(st: DirectorState, chatKey?: string): ChatPulseState {
  const ck = chatKey || st.lastChatKey || '__default_chat__';
  let cs = st.chatPulses.get(ck);
  if (!cs) {
    cs = { turnsSinceLast: 0, lastType: null, lastNpc: null, lastSpot: null, lastPrompt: null };
    st.chatPulses.set(ck, cs);
  }
  return cs;
}

function sanitizeStringList(raw: unknown, maxItems = 30, maxLen = 48): string[] {
  let items: string[] = [];
  if (Array.isArray(raw)) {
    items = raw.map((x) => String(x || '').trim());
  } else if (typeof raw === 'string') {
    items = raw.split(',').map((x) => x.trim());
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    if (!item) continue;
    const clipped = item.slice(0, maxLen);
    const lower = clipped.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    out.push(clipped);
    if (out.length >= maxItems) break;
  }
  return out;
}

function sanitizeWorldPulse(raw: any, fallback: WorldPulseConfig): WorldPulseConfig {
  const mode: PulseMode =
    raw?.mode === 'once' || raw?.mode === 'auto' || raw?.mode === 'off' ? raw.mode : fallback.mode;

  const rawEvery = Number(raw?.every);
  const every = Number.isFinite(rawEvery)
    ? Math.max(1, Math.min(12, Math.round(rawEvery)))
    : fallback.every;

  const pool = Array.isArray(raw?.pool)
    ? [
        ...new Set<PulseType>(
          raw.pool.map(String).filter((id: string): id is PulseType => PULSE_TYPE_SET.has(id)),
        ),
      ]
    : [...fallback.pool];

  const customNpcs =
    raw && 'customNpcs' in raw ? sanitizeStringList(raw.customNpcs) : [...fallback.customNpcs];
  const customSpots =
    raw && 'customSpots' in raw ? sanitizeStringList(raw.customSpots) : [...fallback.customSpots];

  return { mode, every, pool, customNpcs, customSpots };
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
      worldPulse: {
        ...DEFAULT_WORLD_PULSE,
        pool: [...ALL_PULSE_TYPES],
        customNpcs: [],
        customSpots: [],
      },
      chatPulses: new Map(),
      lastChatKey: '__default_chat__',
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
    const [savedSlop, savedDials, savedPulse] = await Promise.all([
      spindle.userStorage.getJson('antislop.json', { fallback: null, ...uOpt }).catch(() => null),
      spindle.userStorage.getJson('custom_dials.json', { fallback: [], ...uOpt }).catch(() => []),
      spindle.userStorage.getJson('world_pulse.json', { fallback: null, ...uOpt }).catch(() => null),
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

    if (savedPulse && typeof savedPulse === 'object') {
      st.worldPulse = sanitizeWorldPulse(savedPulse, DEFAULT_WORLD_PULSE);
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

async function persistWorldPulse(worldPulse: WorldPulseConfig, userId?: string) {
  const uOpt = userId ? { userId } : {};
  await spindle.userStorage.setJson('world_pulse.json', worldPulse, { ...uOpt }).catch(() => {});
}

function pickRandomAvoid<T>(arr: T[], avoid: T | null): T {
  const pool = arr.length > 1 && avoid !== null ? arr.filter((x) => x !== avoid) : arr;
  return pool[Math.floor(Math.random() * pool.length)];
}

function composePulseInstruction(type: PulseType, npc: string, spot: string): string {
  switch (type) {
    case 'voices':
      return 'Overheard voice: render 1 brief, concrete stranger snippet from nearby (hallway, street, next table, window) with an actual short quoted spoken fragment and a quick visual or sound cue—never vague summaries like "quiet murmurs". Let {{char}} briefly notice or brush it off in-character.';
    case 'npc':
      return `NPC to {{char}}: bring in ${npc || 'a minor NPC (staff, neighbor, regular, coworker, or recurring side character)'} with a brief spoken line aimed directly TO {{char}}—teasing, questioning, interrupting, handing something over, or dropping a dry comment in front of {{user}}—not only {{user}}. Give them their own tone and let them drift back to their own business.`;
    case 'contact':
      return `Off-screen ping: slip in a tiny sign that life keeps moving outside this room—a vibrating phone, a short quoted text or missed call${npc ? ` from ${npc}` : ' from a friend, coworker, or recurring NPC'}, or a minor errand/reminder popping up. Let {{char}} react naturally.`;
    case 'pivot':
      return `Spontaneous micro-pivot: give {{char}} one unprompted, personality-true urge to shift momentum—${spot ? `casually suggesting heading to ${spot}, ` : ''}stepping out for air/food/coffee, moving seats, grabbing something from another room, or proposing an impulse plan. Keep it a natural offer or small action without railroading {{user}}.`;
    case 'atmosphere':
      return 'Ambient shift: introduce 1 subtle shift in the surrounding environment (rain tapping harder, headlights sweeping past, music bleeding through a wall, passing siren, wind catching a sign) paired with 1 tiny human trace—a distant laugh, hurried footsteps, or a cut-off line.';
  }
}

function buildPulseBlock(instruction: string): string {
  if (!instruction) return '';
  return `[World Pulse — subtle outside-world beat for this reply; weave in naturally without mentioning or acknowledging these instructions:]\n- ${instruction}`;
}

function buildPulsePreviewNote(st: DirectorState): string {
  const wp = st.worldPulse;
  if (wp.mode === 'off' || wp.pool.length === 0) return '';
  const names = wp.pool.map((p) => PULSE_LABELS[p]).join(', ');
  if (wp.mode === 'once') {
    return `[World Pulse — armed for next reply; will pick 1 of: ${names}]`;
  }
  const cs = getChatPulseState(st);
  const remaining = Math.max(1, wp.every - cs.turnsSinceLast);
  return `[World Pulse — auto every ${wp.every} turn${wp.every === 1 ? '' : 's'} (next in ${remaining}); pool: ${names}]`;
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

function buildFullDirective(
  st: DirectorState,
  pulseInstruction = '',
  includePulsePreview = false,
): { text: string; hasDials: boolean; hasPulse: boolean; hasAntiSlop: boolean } {
  const dialsText = buildDialsBlock(st);
  const pulseText = pulseInstruction
    ? buildPulseBlock(pulseInstruction)
    : includePulsePreview
      ? buildPulsePreviewNote(st)
      : '';
  const slopText = buildAntiSlopBlock(st.antiSlop);
  const parts = [dialsText, pulseText, slopText].filter(Boolean);
  return {
    text: parts.join('\n\n'),
    hasDials: Boolean(dialsText),
    hasPulse: Boolean(pulseInstruction),
    hasAntiSlop: Boolean(slopText),
  };
}

function serializeState(st: DirectorState) {
  const cs = getChatPulseState(st);
  const wp = st.worldPulse;
  const turnsUntilNext =
    wp.mode === 'once'
      ? 1
      : wp.mode === 'auto' && wp.pool.length > 0
        ? Math.max(1, wp.every - cs.turnsSinceLast)
        : 0;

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
    worldPulse: {
      mode: wp.mode,
      every: wp.every,
      pool: [...wp.pool],
      customNpcs: [...wp.customNpcs],
      customSpots: [...wp.customSpots],
      turnsSinceLast: cs.turnsSinceLast,
      turnsUntilNext,
      lastType: cs.lastType,
    },
  };
}

function replyTo(payload: Record<string, unknown>, userId?: string, frontendSessionId?: string) {
  const opts = frontendSessionId ? { frontendSessionId } : undefined;
  spindle.sendToFrontend(payload, userId, opts);
}

// Prompt interceptor: injects active Silent Director dials, World Pulse beat, and/or Anti-Slop Shield
spindle.registerInterceptor(async (messages: any[], context: any) => {
  const targetUserId = context?.userId ? String(context.userId) : undefined;
  const st = await ensureState(targetUserId);

  const genType = String(context?.generationType || '').toLowerCase();
  const isDryRun = genType === 'dry_run' || Boolean(context?.dryRun);
  const isSwipeOrRegen =
    genType === 'swipe' || genType === 'regenerate' || genType === 'regen';
  const isSkipPulseGen = genType === 'impersonate' || genType === 'continue';

  const chatKey = resolveChatKey(context);
  if (!isDryRun) st.lastChatKey = chatKey;
  const cs = getChatPulseState(st, chatKey);

  // ---------- World Pulse selection (zero extra LLM calls) ----------
  let pulseInstruction = '';
  let shouldPushState = false;
  let pulseOnceConsumed = false;
  const wp = st.worldPulse;

  if (isDryRun) {
    if (wp.mode !== 'off' && wp.pool.length > 0) {
      if (wp.mode === 'once' || cs.turnsSinceLast + 1 >= wp.every) {
        const previewType = pickRandomAvoid(wp.pool, cs.lastType);
        pulseInstruction = composePulseInstruction(
          previewType,
          wp.customNpcs.length ? pickRandomAvoid(wp.customNpcs, cs.lastNpc) : '',
          wp.customSpots.length ? pickRandomAvoid(wp.customSpots, cs.lastSpot) : '',
        );
      }
    }
  } else if (isSwipeOrRegen) {
    // Re-use the exact same pulse on swipes/regens so a one-turn pulse isn't lost
    if (cs.lastPrompt) {
      pulseInstruction = cs.lastPrompt;
    }
  } else if (!isSkipPulseGen) {
    if (wp.mode === 'once' && wp.pool.length > 0) {
      const chosen = pickRandomAvoid(wp.pool, cs.lastType);
      const chosenNpc =
        (chosen === 'npc' || chosen === 'contact') && wp.customNpcs.length
          ? pickRandomAvoid(wp.customNpcs, cs.lastNpc)
          : '';
      const chosenSpot =
        chosen === 'pivot' && wp.customSpots.length
          ? pickRandomAvoid(wp.customSpots, cs.lastSpot)
          : '';

      pulseInstruction = composePulseInstruction(chosen, chosenNpc, chosenSpot);
      cs.lastType = chosen;
      if (chosenNpc) cs.lastNpc = chosenNpc;
      if (chosenSpot) cs.lastSpot = chosenSpot;
      cs.lastPrompt = pulseInstruction;
      cs.turnsSinceLast = 0;

      wp.mode = 'off';
      pulseOnceConsumed = true;
      shouldPushState = true;
    } else if (wp.mode === 'auto' && wp.pool.length > 0) {
      if (cs.turnsSinceLast + 1 >= wp.every) {
        const chosen = pickRandomAvoid(wp.pool, cs.lastType);
        const chosenNpc =
          (chosen === 'npc' || chosen === 'contact') && wp.customNpcs.length
            ? pickRandomAvoid(wp.customNpcs, cs.lastNpc)
            : '';
        const chosenSpot =
          chosen === 'pivot' && wp.customSpots.length
            ? pickRandomAvoid(wp.customSpots, cs.lastSpot)
            : '';

        pulseInstruction = composePulseInstruction(chosen, chosenNpc, chosenSpot);
        cs.lastType = chosen;
        if (chosenNpc) cs.lastNpc = chosenNpc;
        if (chosenSpot) cs.lastSpot = chosenSpot;
        cs.lastPrompt = pulseInstruction;
        cs.turnsSinceLast = 0;
      } else {
        cs.turnsSinceLast += 1;
        cs.lastPrompt = null;
      }
      shouldPushState = true;
    } else {
      cs.lastPrompt = null;
    }
  }

  const built = buildFullDirective(st, pulseInstruction, false);

  // Auto-reset ONLY the one-turn dials/whisper after a real generation; Anti-Slop stays persistent
  let dialsConsumed = false;
  if (!isDryRun && !st.sticky && built.hasDials) {
    st.activeDials = [];
    st.whisper = '';
    dialsConsumed = true;
    shouldPushState = true;
  }

  if (pulseOnceConsumed) {
    await persistWorldPulse(st.worldPulse, targetUserId);
  }

  if (shouldPushState && !isDryRun) {
    spindle.sendToFrontend(
      {
        type: 'sd_state_push',
        state: serializeState(st),
        preview: buildFullDirective(st, '', true).text,
        consumed: dialsConsumed || pulseOnceConsumed,
      },
      targetUserId,
    );
  }

  if (!built.text) return messages;

  const nextMessages = Array.isArray(messages) ? [...messages] : [];
  const injected = { role: 'system' as const, content: built.text };
  const insertIdx = nextMessages.length > 0 ? nextMessages.length - 1 : 0;
  nextMessages.splice(insertIdx, 0, injected);

  const labelParts: string[] = [];
  if (built.hasDials) labelParts.push('Silent Director');
  if (built.hasPulse) labelParts.push('World Pulse');
  if (built.hasAntiSlop) labelParts.push('Anti-Slop');

  return {
    messages: nextMessages,
    breakdown: [
      {
        messageIndex: insertIdx,
        name: labelParts.join(' + ') || 'Silent Director',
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
        ok({ state: serializeState(st), preview: buildFullDirective(st, '', true).text });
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
        ok({ state: serializeState(st), preview: buildFullDirective(st, '', true).text });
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
        ok({ state: serializeState(st), preview: buildFullDirective(st, '', true).text });
        break;
      }

      case 'sd_del_custom_dial': {
        const id = String(payload.id || '');
        st.customDials = st.customDials.filter((d) => d.id !== id);
        st.activeDials = st.activeDials.filter((x) => x !== id);
        await persistCustomDials(st.customDials, userId);
        ok({ state: serializeState(st), preview: buildFullDirective(st, '', true).text });
        break;
      }

      case 'sd_clear_dials': {
        st.activeDials = [];
        st.whisper = '';
        ok({ state: serializeState(st), preview: buildFullDirective(st, '', true).text });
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
        ok({ state: serializeState(st), preview: buildFullDirective(st, '', true).text });
        break;
      }

      case 'sd_set_pulse': {
        const prevMode = st.worldPulse.mode;
        st.worldPulse = sanitizeWorldPulse(payload.worldPulse || {}, st.worldPulse);
        if (prevMode !== 'auto' && st.worldPulse.mode === 'auto') {
          const cs = getChatPulseState(st);
          cs.turnsSinceLast = 0;
        }
        await persistWorldPulse(st.worldPulse, userId);
        ok({ state: serializeState(st), preview: buildFullDirective(st, '', true).text });
        break;
      }

      case 'sd_reset_pulse': {
        const cs = getChatPulseState(st);
        cs.turnsSinceLast = 0;
        cs.lastType = null;
        cs.lastNpc = null;
        cs.lastSpot = null;
        cs.lastPrompt = null;
        ok({ state: serializeState(st), preview: buildFullDirective(st, '', true).text });
        break;
      }

      default:
        break;
    }
  } catch (err) {
    fail(err);
  }
});
