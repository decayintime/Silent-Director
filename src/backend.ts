/**
 * Silent Director v1.2.1 — Lumiverse Spindle Backend
 *
 * 1. Client-side Living-World Pulse Clock (0 extra API calls):
 *    Auto-rotates Overheard Voices -> Off-Screen Contact -> Spontaneous Pivot -> NPC -> {{char}},
 *    with a Quiet vs. Public scene guard so intimate/sleeping scenes stay respectful.
 * 2. Mini Scene Cast (`living_world.json` in `spindle.userStorage`):
 *    Toggle recurring ties between Active (In Play), Off-Screen, and Muted.
 * 3. One-Turn / Sticky Dials (4 Living-World + 6 Pacing/Tone) + Custom Templates + Secret Whisper.
 * 4. Persistent Anti-Slop Shield (`antislop.json` in `spindle.userStorage`).
 *
 * Operator-scoped safe: isolates state per `userId` and replies with `frontendSessionId`.
 */

declare const spindle: any;

interface DialDef {
  id: string;
  label: string;
  group: 'world' | 'pacing';
  instruction: string;
}

const DIALS: DialDef[] = [
  // Living-World Dials (4)
  {
    id: 'npc_to_char',
    label: 'NPC -> Char',
    group: 'world',
    instruction:
      'Bring in a nearby NPC (familiar friend, regular, coworker, or fitting staff member) who speaks directly TO {{char}}—not solely {{user}}—with a distinct cadence, one crisp spoken line, and their own agenda, then lets the moment move on.',
  },
  {
    id: 'overheard_crowd',
    label: 'Overheard Crowd',
    group: 'world',
    instruction:
      'Avoid vague summaries like "quiet murmurs" or "background chatter." Render 1-2 concrete overheard spoken fragments from distinct passersby or nearby people with short visual or sound tags. Keep them passing texture unless {{char}} or {{user}} engages.',
  },
  {
    id: 'push_outside',
    label: 'Push Outside / Plan',
    group: 'world',
    instruction:
      'Give {{char}} an unprompted, personality-true urge to shift momentum—suggesting stepping outside, grabbing coffee or food, heading to another spot, or changing rooms. Frame it as an offer or small motion without railroading {{user}}.',
  },
  {
    id: 'offscreen_ping',
    label: 'Off-Screen Ping',
    group: 'world',
    instruction:
      'Include one crisp sign that life moves on off-screen: a buzzing phone with a short quoted text preview, a missed call, a reminder, or someone knocking/calling from outside—preferably from someone {{char}} knows—and let {{char}} react naturally.',
  },

  // Existing Pacing & Tone Dials (6)
  {
    id: 'slow_down',
    label: 'Slow Down / Linger',
    group: 'pacing',
    instruction:
      'Slow the pacing down. Linger on sensory details, micro-expressions, silence, and emotional subtext rather than rushing the scene forward.',
  },
  {
    id: 'raise_tension',
    label: 'Raise Tension',
    group: 'pacing',
    instruction:
      'Heighten the dramatic or emotional tension. Sharpen the stakes, undercurrents, proximity, or unspoken friction without breaking character.',
  },
  {
    id: 'more_dialogue',
    label: 'More Dialogue',
    group: 'pacing',
    instruction:
      'Prioritize spoken dialogue, natural back-and-forth, and character-driven banter over long blocks of internal narration.',
  },
  {
    id: 'obstacle',
    label: 'Introduce an Obstacle',
    group: 'pacing',
    instruction:
      'Introduce a small, organic complication, interruption, or unexpected hitch that forces the characters to react or adapt.',
  },
  {
    id: 'holds_back',
    label: 'Character Holds Back',
    group: 'pacing',
    instruction:
      'Have the character show restraint, guardedness, or deflection—keeping their deeper feelings or true intent partially concealed beneath the surface.',
  },
  {
    id: 'soften_tone',
    label: 'Soften Tone',
    group: 'pacing',
    instruction:
      'Soften the emotional atmosphere slightly. Allow a brief crack in the armor, quiet warmth, or understated vulnerability.',
  },
];

const DIAL_MAP = new Map<string, DialDef>(DIALS.map((d) => [d.id, d]));
const WORLD_DIAL_IDS = new Set<string>(DIALS.filter((d) => d.group === 'world').map((d) => d.id));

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

type PulseKind = 'voices' | 'contact' | 'pivot' | 'npc_char';
const VALID_PULSE_KINDS: PulseKind[] = ['voices', 'contact', 'pivot', 'npc_char'];
const PULSE_LABELS: Record<PulseKind, string> = {
  voices: 'Voices',
  contact: 'Contact',
  pivot: 'Pivot',
  npc_char: 'NPC -> Char',
};

type CastStatus = 'active' | 'offscreen' | 'muted';

interface SceneCastMember {
  id: string;
  name: string;
  tie: string;
  status: CastStatus;
}

interface LivingWorldConfig {
  autoPulse: boolean;
  interval: number;
  quietGuard: boolean;
  includeCast: boolean;
  pulseQueue: PulseKind[];
  cast: SceneCastMember[];
}

type SceneMode = 'quiet' | 'public' | 'neutral';

interface ChatPulseTracker {
  turnCount: number;
  pulseIdx: number;
  forcePulse: boolean;
  forcedKind: PulseKind | null;
  lastPulseKind: PulseKind | null;
  lastFiredTurn: number;
  lastSceneMode: SceneMode;
}

interface DirectorState {
  activeDials: string[];
  whisper: string;
  sticky: boolean;
  antiSlop: AntiSlopConfig;
  customDials: CustomDial[];
  livingWorld: LivingWorldConfig;
  trackers: Map<string, ChatPulseTracker>;
  lastChatKey: string;
  loadedStorage: boolean;
}

const DEFAULT_ANTISLOP: AntiSlopConfig = {
  enabled: false,
  level: 'light',
  customBans: [],
};

const DEFAULT_LIVING_WORLD: LivingWorldConfig = {
  autoPulse: true,
  interval: 4,
  quietGuard: true,
  includeCast: true,
  pulseQueue: ['voices', 'contact', 'pivot', 'npc_char'],
  cast: [],
};

const QUIET_SCENE_RE =
  /\b(?:asleep|half-asleep|doz(?:e|ing|ed)|nap(?:ping)?|back to sleep|go to sleep|bedroom|under the (?:covers|blanket|sheets)|cuddle(?:s|d|ing)?|shower|bath(?:room)?|undress(?:ed|ing)?|naked|shirtless|tangled|mattress|pillow|curtains? drawn|locked door|private room|in bed|into bed)\b/gi;

const PUBLIC_SCENE_RE =
  /\b(?:crowd(?:s|ed)?|street(?:s)?|sidewalk|cafe|coffee|bar|pub|restaurant|diner|hallway|corridor|lobby|market|store|shop|mall|convenience|grocery|bakery|party|club|bus|train|station|subway|plaza|park|alley|elevator|table|counter|booth|campus|office|clinic|hospital|salon|gym|beach|queue|outside|walk(?:ing|ed)?)\b/gi;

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
      livingWorld: {
        ...DEFAULT_LIVING_WORLD,
        pulseQueue: [...DEFAULT_LIVING_WORLD.pulseQueue],
        cast: [],
      },
      trackers: new Map<string, ChatPulseTracker>(),
      lastChatKey: '__default_chat__',
      loadedStorage: false,
    };
    userStates.set(k, st);
  }
  return st;
}

function resolveChatKey(context: any, fallback?: string): string {
  const raw =
    context?.chatId ||
    context?.conversationId ||
    context?.chat_id ||
    context?.sessionId ||
    context?.characterName ||
    fallback ||
    '__default_chat__';
  return String(raw).slice(0, 120);
}

function getTracker(st: DirectorState, chatKey: string): ChatPulseTracker {
  let t = st.trackers.get(chatKey);
  if (!t) {
    t = {
      turnCount: 0,
      pulseIdx: 0,
      forcePulse: false,
      forcedKind: null,
      lastPulseKind: null,
      lastFiredTurn: -1,
      lastSceneMode: 'neutral',
    };
    st.trackers.set(chatKey, t);
  }
  return t;
}

function clampInterval(v: unknown): number {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return 4;
  return Math.max(2, Math.min(8, n));
}

function normalizePulseQueue(input: unknown): PulseKind[] {
  if (!Array.isArray(input)) return [...DEFAULT_LIVING_WORLD.pulseQueue];
  const validSet = new Set<string>(VALID_PULSE_KINDS);
  const out: PulseKind[] = [];
  for (const item of input) {
    const s = String(item || '');
    if (validSet.has(s) && out.indexOf(s as PulseKind) === -1) {
      out.push(s as PulseKind);
    }
  }
  return out.length ? out : [...DEFAULT_LIVING_WORLD.pulseQueue];
}

function normalizeCast(input: unknown): SceneCastMember[] {
  if (!Array.isArray(input)) return [];
  const out: SceneCastMember[] = [];
  for (const item of input) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as any;
    const name = String(raw.name || '').trim().slice(0, 28);
    const tie = String(raw.tie || '').trim().slice(0, 120);
    if (!name) continue;
    const status: CastStatus =
      raw.status === 'active' || raw.status === 'offscreen' || raw.status === 'muted'
        ? raw.status
        : 'offscreen';
    out.push({
      id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 48) : `npc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      tie,
      status,
    });
    if (out.length >= 12) break;
  }
  return out;
}

async function ensureState(userId?: string): Promise<DirectorState> {
  const st = getStateSync(userId);
  if (st.loadedStorage) return st;

  const uOpt = userId ? { userId } : {};
  try {
    const [savedSlop, savedDials, savedWorld] = await Promise.all([
      spindle.userStorage.getJson('antislop.json', { fallback: null, ...uOpt }).catch(() => null),
      spindle.userStorage.getJson('custom_dials.json', { fallback: [], ...uOpt }).catch(() => []),
      spindle.userStorage.getJson('living_world.json', { fallback: null, ...uOpt }).catch(() => null),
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

    if (savedWorld && typeof savedWorld === 'object') {
      st.livingWorld = {
        autoPulse: typeof savedWorld.autoPulse === 'boolean' ? savedWorld.autoPulse : true,
        interval: clampInterval(savedWorld.interval),
        quietGuard: typeof savedWorld.quietGuard === 'boolean' ? savedWorld.quietGuard : true,
        includeCast: typeof savedWorld.includeCast === 'boolean' ? savedWorld.includeCast : true,
        pulseQueue: normalizePulseQueue(savedWorld.pulseQueue),
        cast: normalizeCast(savedWorld.cast),
      };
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

async function persistLivingWorld(livingWorld: LivingWorldConfig, userId?: string) {
  const uOpt = userId ? { userId } : {};
  await spindle.userStorage.setJson('living_world.json', livingWorld, { ...uOpt }).catch(() => {});
}

function extractMessageText(msg: any): string {
  if (!msg) return '';
  const content = msg.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part: any) => (typeof part === 'string' ? part : typeof part?.text === 'string' ? part.text : ''))
      .join(' ');
  }
  return '';
}

function detectSceneMode(messages: any[]): SceneMode {
  if (!Array.isArray(messages) || messages.length === 0) return 'neutral';
  const nonSystem = messages.filter((m) => m && String(m.role || '').toLowerCase() !== 'system');
  const recentText = nonSystem
    .slice(-2)
    .map(extractMessageText)
    .join(' ');

  if (!recentText.trim()) return 'neutral';
  QUIET_SCENE_RE.lastIndex = 0;
  PUBLIC_SCENE_RE.lastIndex = 0;
  const quietHits = (recentText.match(QUIET_SCENE_RE) || []).length;
  const publicHits = (recentText.match(PUBLIC_SCENE_RE) || []).length;

  // Bias gently toward preserving private/quiet scenes over stray mentions like "outside"
  if (quietHits > 0 && quietHits >= publicHits) return 'quiet';
  if (publicHits > 0) return 'public';
  return 'neutral';
}

function formatCastList(members: SceneCastMember[]): string {
  return members
    .map((m) => (m.tie ? `${m.name} (${m.tie})` : m.name))
    .join('; ');
}

function buildSceneCastBlock(cfg: LivingWorldConfig): string {
  if (!cfg.includeCast || !cfg.cast.length) return '';
  const active = cfg.cast.filter((m) => m.status === 'active');
  const offscreen = cfg.cast.filter((m) => m.status === 'offscreen');
  if (!active.length && !offscreen.length) return '';

  const lines: string[] = [];
  if (active.length) {
    lines.push(`- In-play/nearby ties: ${formatCastList(active)}.`);
  }
  if (offscreen.length) {
    lines.push(`- Off-screen ties (may text, call, or come up organically): ${formatCastList(offscreen)}.`); } return `[Scene Cast — recurring people in {{char}}'s world; keep their own voices & agendas:]\n${lines.join('\n')}`;
}

function buildPulseBlock(kind: PulseKind, sceneMode: SceneMode, cfg: LivingWorldConfig): string {
  const isQuiet = cfg.quietGuard && sceneMode === 'quiet';
  const activeNames = cfg.cast.filter((m) => m.status === 'active').map((m) => m.name);
  const offNames = cfg.cast.filter((m) => m.status === 'offscreen').map((m) => m.name);
  const activeHint = activeNames.length ? ` (e.g., ${activeNames.slice(0, 3).join(', ')})` : ''; const offHint = offNames.length ? ` (e.g., ${offNames.slice(0, 3).join(', ')})` : '';

  let body = '';
  switch (kind) {
    case 'voices':
      body = isQuiet
        ? 'Preserve the private setting, but let one faint thread from beyond the bubble slip in—muffled chatter in the hall, someone passing the window, or a neighbor downstairs—with one short quoted spoken fragment and a brief sound/visual cue. Let {{char}} briefly notice or ignore it in-character.'
        : 'Do NOT compress nearby people into vague summaries like "quiet murmurs" or "people chatted." Slip in 1-2 concrete overheard fragments from distinct people nearby, each with a quick visual tag and a short quoted line (mid-thought feels real). Invent fresh strangers and words; keep them passing texture unless {{char}} or {{user}} reacts.';
      break;

    case 'contact':
      body = isQuiet
        ? `Break the sealed bubble gently with one small off-screen trace: a phone lighting up face-down, a muted buzz with a short quoted text preview, a missed call, or a brief knock from someone {{char}} knows${offHint}. Have {{char}} react naturally in-character.`
        : `Slip in one small sign that life keeps moving off-screen: a buzzing phone with a short quoted text preview, a missed call, a reminder, or an errand ping from someone {{char}} knows${offHint || activeHint}. Have {{char}} react naturally—groaning, muttering, brushing it off, or mentioning who it is.`;
      break;

    case 'pivot':
      body = isQuiet
        ? 'Give {{char}} one unprompted, low-pressure impulse that fits their personality and the private mood—getting water or food, stepping to the window/balcony for air, pitching a casual spot to hit later or tomorrow, or switching things up—framed as an offer or small motion, never railroading {{user}}.'
        : 'Give {{char}} one unprompted, personality-true urge to shift momentum—suggesting a nearby spot, stepping outside for air/coffee/food, pulling {{user}} down a side street, or pitching an impulse plan. Keep it natural—an offer or small action, not railroading {{user}}.';
      break;

    case 'npc_char':
      if (isQuiet) {
        body = `Keep the private room intact: instead of dropping a stranger inside, have a known tie${offHint || activeHint} reach out directly TO {{char}} (a short quoted text preview, quick call, intercom, or voice through the door) with their own tone and agenda, letting {{char}} react naturally.`;
      } else if (activeNames.length) {
        body = `Let one of {{char}}'s active ties${activeHint} cross paths with the scene and speak directly TO {{char}}—not solely {{user}}—with a distinct cadence, one crisp quoted line (teasing, questioning, interrupting, or dropping a dry comment in front of {{user}}), then return to their own business.`;
      } else {
        body = 'Bring in one minor NPC—regular, coworker, neighbor, or familiar staff member—who speaks directly TO {{char}}, not solely {{user}}. Give them a distinct tone and one crisp quoted line aimed at {{char}} (teasing, asking, interrupting, or dry commentary), then let them drift back to their own business.';
      }
      break;
  }

  return `[World Pulse — ${PULSE_LABELS[kind]}; weave in 1 crisp beat naturally without mentioning instructions:]\n- ${body}`; }  function buildDialsBlock(st: DirectorState): string { const lines: string[] = []; for (const id of st.activeDials) { const def = DIAL_MAP.get(id) \vert{}\vert{} st.customDials.find((d) => d.id === id); if (def) lines.push(`- ${def.instruction}`);
  }
  const cleanWhisper = String(st.whisper || '').trim();
  if (cleanWhisper) {
    lines.push(`- ${cleanWhisper}`); } if (!lines.length) return ''; return `[Silent Director — subtle pacing & tone guidance for this reply; follow naturally without mentioning or acknowledging these instructions:]\n${lines.join('\n')}`;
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
      `Do NOT use any of these banned words or phrases (or close variations): ${cfg.customBans.map((w) => `"${w}"`).join(', ')}.`, ); }  if (!rules.length) return ''; return `[Anti-Slop Prose Guardrail — keep writing fresh, grounded, and natural:]\n${rules.map((r) => `- ${r}`).join('\n')}`;
}

function getNextPulseKind(st: DirectorState, tracker: ChatPulseTracker): PulseKind {
  if (tracker.forcePulse && tracker.forcedKind) return tracker.forcedKind;
  const q = st.livingWorld.pulseQueue.length ? st.livingWorld.pulseQueue : DEFAULT_LIVING_WORLD.pulseQueue;
  return q[tracker.pulseIdx % q.length];
}

function buildDirective(
  st: DirectorState,
  chatKey: string,
  pulseToInject: PulseKind | null,
  sceneMode: SceneMode,
  isPreview: boolean,
): { text: string; hasDials: boolean; hasCast: boolean; hasPulse: boolean; hasAntiSlop: boolean } {
  const dialsText = buildDialsBlock(st);
  const castText = buildSceneCastBlock(st.livingWorld);
  const pulseText = pulseToInject ? buildPulseBlock(pulseToInject, sceneMode, st.livingWorld) : '';
  const slopText = buildAntiSlopBlock(st.antiSlop);

  const parts = [castText, dialsText, pulseText, slopText].filter(Boolean);

  if (isPreview && !pulseToInject && st.livingWorld.autoPulse) {
    const tracker = getTracker(st, chatKey);
    const turnsLeft = Math.max(1, st.livingWorld.interval - tracker.turnCount);
    const nextKind = getNextPulseKind(st, tracker);
    parts.push(`[Auto-Pulse Preview: fires in ${turnsLeft} ${turnsLeft === 1 ? 'reply' : 'replies'} ->${PULSE_LABELS[nextKind]}]`);
  }

  return {
    text: parts.join('\n\n'),
    hasDials: Boolean(dialsText),
    hasCast: Boolean(castText),
    hasPulse: Boolean(pulseText),
    hasAntiSlop: Boolean(slopText),
  };
}

function buildPreview(st: DirectorState, chatKey?: string): string {
  const ck = chatKey || st.lastChatKey || '__default_chat__';
  const tracker = getTracker(st, ck);
  const turnsLeft = Math.max(1, st.livingWorld.interval - tracker.turnCount);
  const hasManualWorld = st.activeDials.some((id) => WORLD_DIAL_IDS.has(id));
  const dueNow =
    tracker.forcePulse ||
    (st.livingWorld.autoPulse && !hasManualWorld && turnsLeft === 1);
  const pulsePreviewKind = dueNow ? getNextPulseKind(st, tracker) : null;
  return buildDirective(st, ck, pulsePreviewKind, tracker.lastSceneMode, true).text;
}

function serializeState(st: DirectorState, chatKey?: string) {
  const ck = chatKey || st.lastChatKey || '__default_chat__';
  const tracker = getTracker(st, ck);
  const nextKind = getNextPulseKind(st, tracker);
  const turnsLeft = Math.max(1, st.livingWorld.interval - tracker.turnCount);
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
    livingWorld: {
      autoPulse: st.livingWorld.autoPulse,
      interval: st.livingWorld.interval,
      quietGuard: st.livingWorld.quietGuard,
      includeCast: st.livingWorld.includeCast,
      pulseQueue: [...st.livingWorld.pulseQueue],
      cast: st.livingWorld.cast.map((m) => ({ ...m })),
    },
    pulseStatus: {
      turnCount: tracker.turnCount,
      interval: st.livingWorld.interval,
      turnsLeft,
      nextKind,
      forcePulse: tracker.forcePulse,
      forcedKind: tracker.forcedKind,
      lastPulseKind: tracker.lastPulseKind,
      lastSceneMode: tracker.lastSceneMode,
    },
  };
}

function replyTo(payload: Record<string, unknown>, userId?: string, frontendSessionId?: string) {
  const opts = frontendSessionId ? { frontendSessionId } : undefined;
  spindle.sendToFrontend(payload, userId, opts);
}

// Prompt interceptor: injects Scene Cast, Silent Director dials, World Pulse, and/or Anti-Slop Shield at prompt tail
spindle.registerInterceptor(async (messages: any[], context: any) => {
  const targetUserId = context?.userId ? String(context.userId) : undefined;
  const st = await ensureState(targetUserId);
  const chatKey = resolveChatKey(context, st.lastChatKey);
  st.lastChatKey = chatKey;
  const tracker = getTracker(st, chatKey);

  const genType = String(context?.generationType || '').toLowerCase();
  const isDryRun =
    genType === 'dry_run' ||
    genType === 'impersonate' ||
    genType === 'quiet' ||
    Boolean(context?.dryRun);
  const isRetry = genType === 'regenerate' || genType === 'swipe';

  const sceneMode = detectSceneMode(messages);
  const queue = st.livingWorld.pulseQueue.length ? st.livingWorld.pulseQueue : DEFAULT_LIVING_WORLD.pulseQueue;
  const hasManualWorldDial = st.activeDials.some((id) => WORLD_DIAL_IDS.has(id));

  let pulseToInject: PulseKind | null = null;
  let shouldPushState = false;
  let consumedDials = false;

  if (tracker.forcePulse) {
    pulseToInject = tracker.forcedKind || queue[tracker.pulseIdx % queue.length];
    if (!isDryRun) {
      const usedRotation = !tracker.forcedKind;
      tracker.lastPulseKind = pulseToInject;
      tracker.lastFiredTurn = 0;
      tracker.forcePulse = false;
      tracker.forcedKind = null;
      tracker.turnCount = 0;
      if (usedRotation) {
        tracker.pulseIdx = (tracker.pulseIdx + 1) % queue.length;
      }
      shouldPushState = true;
    }
  } else if (isRetry && tracker.turnCount === 0 && tracker.lastPulseKind && tracker.lastFiredTurn >= 0) {
    // Keep same pulse on swipe/regenerate instead of skipping ahead
    pulseToInject = tracker.lastPulseKind;
  } else if (st.livingWorld.autoPulse) {
    if (hasManualWorldDial) {
      // Avoid stacking an auto-pulse on top of a manual Living-World dial
      if (!isDryRun && !isRetry) {
        tracker.turnCount = 0;
        shouldPushState = true;
      }
    } else if (isDryRun || isRetry) {
      if (tracker.turnCount + 1 >= st.livingWorld.interval) {
        pulseToInject = queue[tracker.pulseIdx % queue.length];
      }
    } else {
      tracker.turnCount += 1;
      if (tracker.turnCount >= st.livingWorld.interval) {
        pulseToInject = queue[tracker.pulseIdx % queue.length];
        tracker.lastPulseKind = pulseToInject;
        tracker.lastFiredTurn = tracker.turnCount;
        tracker.turnCount = 0;
        tracker.pulseIdx = (tracker.pulseIdx + 1) % queue.length;
      }
      shouldPushState = true;
    }
  }

  if (!isDryRun && tracker.lastSceneMode !== sceneMode) {
    tracker.lastSceneMode = sceneMode;
    shouldPushState = true;
  }

  const built = buildDirective(st, chatKey, pulseToInject, sceneMode, false);

  // Auto-reset ONLY one-turn dials/whisper after a real generation; Anti-Slop & Living-World stay persistent
  if (!isDryRun && !st.sticky && built.hasDials) {
    st.activeDials = [];
    st.whisper = '';
    consumedDials = true;
    shouldPushState = true;
  }

  if (shouldPushState) {
    spindle.sendToFrontend(
      {
        type: 'sd_state_push',
        state: serializeState(st, chatKey),
        preview: buildPreview(st, chatKey),
        consumed: consumedDials,
        pulsed: pulseToInject,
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
  if (built.hasPulse) labelParts.push(`Pulse: ${PULSE_LABELS[pulseToInject!]}`); else if (built.hasCast) labelParts.push('Scene Cast'); if (built.hasAntiSlop) labelParts.push('Anti-Slop');  return { messages: nextMessages, breakdown: [ { messageIndex: insertIdx, name: labelParts.join(' + ') \vert{}\vert{} 'Silent Director', }, ], }; }, 90);  spindle.onFrontendMessage(async (payload: any, userId?: string, frontendSessionId?: string) => { if (!payload \vert{}\vert{} typeof payload !== 'object' \vert{}\vert{} !payload.type) return; const reqId = payload.reqId;  const ok = (data: unknown) => replyTo({ type: 'sd_res', reqId, ok: true, data }, userId, frontendSessionId); const fail = (err: unknown) => { const message = err instanceof Error ? err.message : String(err); spindle.log?.error?.(`[Silent Director] ${payload.type} failed:`, err);
    replyTo({ type: 'sd_res', reqId, ok: false, error: message }, userId, frontendSessionId);
  };

  try {
    const st = await ensureState(userId);
    const ck = st.lastChatKey || '__default_chat__';

    switch (payload.type) {
      case 'sd_get': {
        ok({ state: serializeState(st, ck), preview: buildPreview(st, ck) });
        break;
      }

      case 'sd_set_dials': {
        if (Array.isArray(payload.activeDials)) {
          const customIds = new Set(st.customDials.map((d) => d.id));
          st.activeDials = Array.from(
            new Set(payload.activeDials.map(String).filter((id: string) => DIAL_MAP.has(id) || customIds.has(id))),
          );
        }
        if (typeof payload.whisper === 'string') {
          st.whisper = payload.whisper.slice(0, 280);
        }
        if (typeof payload.sticky === 'boolean') {
          st.sticky = payload.sticky;
        }
        ok({ state: serializeState(st, ck), preview: buildPreview(st, ck) });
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
        ok({ state: serializeState(st, ck), preview: buildPreview(st, ck) });
        break;
      }

      case 'sd_del_custom_dial': {
        const id = String(payload.id || '');
        st.customDials = st.customDials.filter((d) => d.id !== id);
        st.activeDials = st.activeDials.filter((x) => x !== id);
        await persistCustomDials(st.customDials, userId);
        ok({ state: serializeState(st, ck), preview: buildPreview(st, ck) });
        break;
      }

      case 'sd_clear_dials': {
        st.activeDials = [];
        st.whisper = '';
        const t = getTracker(st, ck);
        t.forcePulse = false;
        t.forcedKind = null;
        ok({ state: serializeState(st, ck), preview: buildPreview(st, ck) });
        break;
      }

      case 'sd_set_living_world': {
        const raw = payload.livingWorld || {};
        st.livingWorld = {
          autoPulse: typeof raw.autoPulse === 'boolean' ? raw.autoPulse : st.livingWorld.autoPulse,
          interval: raw.interval !== undefined ? clampInterval(raw.interval) : st.livingWorld.interval,
          quietGuard: typeof raw.quietGuard === 'boolean' ? raw.quietGuard : st.livingWorld.quietGuard,
          includeCast: typeof raw.includeCast === 'boolean' ? raw.includeCast : st.livingWorld.includeCast,
          pulseQueue: raw.pulseQueue !== undefined ? normalizePulseQueue(raw.pulseQueue) : st.livingWorld.pulseQueue,
          cast: raw.cast !== undefined ? normalizeCast(raw.cast) : st.livingWorld.cast,
        };
        const t = getTracker(st, ck);
        if (t.turnCount >= st.livingWorld.interval) {
          t.turnCount = st.livingWorld.interval - 1;
        }
        await persistLivingWorld(st.livingWorld, userId);
        ok({ state: serializeState(st, ck), preview: buildPreview(st, ck) });
        break;
      }

      case 'sd_force_pulse': {
        const t = getTracker(st, ck);
        const validSet = new Set<string>(VALID_PULSE_KINDS);
        const reqKind = typeof payload.kind === 'string' && validSet.has(payload.kind)
          ? (payload.kind as PulseKind)
          : null;

        if (t.forcePulse && (t.forcedKind || null) === reqKind) {
          t.forcePulse = false;
          t.forcedKind = null;
        } else {
          t.forcePulse = true;
          t.forcedKind = reqKind;
        }
        ok({ state: serializeState(st, ck), preview: buildPreview(st, ck) });
        break;
      }

      case 'sd_add_cast': {
        const name = String(payload.name || '').trim().slice(0, 28);
        const tie = String(payload.tie || '').trim().slice(0, 120);
        const status: CastStatus =
          payload.status === 'active' || payload.status === 'offscreen' || payload.status === 'muted'
            ? payload.status
            : 'offscreen';
        if (!name) throw new Error('A character/NPC name is required.');
        const member: SceneCastMember = {
          id: `npc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name,
          tie,
          status,
        };
        st.livingWorld.cast = [...st.livingWorld.cast, member].slice(0, 12);
        await persistLivingWorld(st.livingWorld, userId);
        ok({ state: serializeState(st, ck), preview: buildPreview(st, ck) });
        break;
      }

      case 'sd_cycle_cast': {
        const id = String(payload.id || '');
        const order: CastStatus[] = ['active', 'offscreen', 'muted'];
        st.livingWorld.cast = st.livingWorld.cast.map((m) => {
          if (m.id !== id) return m;
          const next = order[(order.indexOf(m.status) + 1) % order.length];
          return { ...m, status: next };
        });
        await persistLivingWorld(st.livingWorld, userId);
        ok({ state: serializeState(st, ck), preview: buildPreview(st, ck) });
        break;
      }

      case 'sd_del_cast': {
        const id = String(payload.id || '');
        st.livingWorld.cast = st.livingWorld.cast.filter((m) => m.id !== id);
        await persistLivingWorld(st.livingWorld, userId);
        ok({ state: serializeState(st, ck), preview: buildPreview(st, ck) });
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
        ok({ state: serializeState(st, ck), preview: buildPreview(st, ck) });
        break;
      }

      default:
        break;
    }
  } catch (err) {
    fail(err);
  }
});
