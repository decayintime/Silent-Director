/**
 * Silent Director v1.4.1 — Lumiverse Spindle Backend (dist/backend.js)
 *
 * Release v1.4.1:
 * - Adds `injectPrefs` (persisted in `director_prefs.json` + `sd_set_inject` RPC):
 *   - `sendAs`: `'system'` (default) | `'user'` | `'attach'` (appends to outgoing latest user msg).
 *   - `depth`: `0` (very end, after latest msg) | `1` (before latest msg).
 *   - `wrapMode`: `'brackets'` (default, avoids "No OOC commands" rules) | `'ooc'` (`((OOC: ...))`).
 *   - `autoNames`: auto-expands `{{char}}` / `{{user}}` to detected real names when available.
 * - Tightens `buildDialsBlock` phrasing slightly so explicit directives (e.g. timeskips) aren't
 *   softened away as optional flavor on Claude.
 * - Handles both string and multi-part array `content` safely in `attach` mode without mutating
 *   upstream message objects.
 *
 * Release v1.4.0:
 * - Adds `04 CHEMISTRY` (per-chat in `chemistry.json`): bond stage (`off`/`wary`/`soft_spot`/`established`),
 *   warmth register (`subtle`/`balanced`/`open`), scene-reactive split (public mask vs private softness,
 *   active kiss/touch reciprocation, banter != cruel, pace-matched intimacy blocking unsolicited default
 *   breeding/possessive tropes), 8 behavioral soft-tell chips, and 1-line custom tell.
 * - Adds `05 VARIETY` (global in `variety.json`): Skip First Instinct (breaks "it's new" mode collapse
 *   even on fresh chats), Auto-Rotate Regen (6 rotating opening angles on regen/swipe or manual Next Angle),
 *   temp Mute Stuck Phrases box, and 1-turn Quick-Fix chips (`Too Mean`/`Too Robotic`/`Same Joke`/`Too Pushy`).
 * - Both `04` and `05` run independently of `World Pulse` in the same single interceptor call.
 *
 * Release v1.3.4:
 * - Version-matched pair with frontend v1.3.4 (semi-transparent AMOLED recolor only).
 *
 * Release v1.3.3 (Clean Rollback to v1.2.8 Base):
 * - Removes all theme switching code cleanly; returns to proven v1.2.8 state.
 * - Auto-excludes `{{user}}` (e.g. `Rei`) as well as `{{char}}` & aliases (e.g. `Ghost`):
 *   - Scans up to 12 system messages (12k chars each) for `<persona>`, `<user_persona>`, `<user_profile>`,
 *     `<user_info>`, `<about_user>`, `<user>`, `<character>`, `<character_card>`, `<char>` blocks,
 *     `Character Card:` sections, scoped headers, and inline patterns like `User's name is X` / `{{user}} is X`.
 *   - When explicit sources don't yield `{{user}}`, checks `role === 'user'` messages (`msg.name`, tags,
 *     speaker headers, and 3rd-person dialogue tags like `"..." Rei said`, skipping assistant speakers).
 *   - Always excludes user/char aliases safely and exposes `mainUser` in `scanStatus`.
 * - Centers NPC evidence snippets directly on the matched name.
 *
 * Hotfix v1.2.8:
 * - Moves `if (st.sticky) await persistDirectorPrefs(st, userId);` from `sd_add_custom_dial` to
 *   `sd_del_custom_dial` so deleting an active sticky custom template updates `director_prefs.json` immediately.
 *
 * Updates in v1.2.7:
 * - Full state persistence: adds `director_prefs.json` in `spindle.userStorage` so `sticky`
 *   (plus locked `activeDials` & `whisper` while Sticky is ON) survive reloads/restarts.
 * - Sanitizes saved `autoByChat` on load (`Example Text`, stopwords, etc.) and auto-cleans
 *   `living_world.json` if stale junk entries from older versions were present.
 * - Strengthens `{{char}}` alias/callsign exclusion (scans first 3 system messages up to 4k
 *   chars each for `Alias:`/`Callsign:`/`Codename:`/`Nickname:`/`AKA:` plus quoted nicknames
 *   like `Simon "Ghost" Riley`), and prunes non-locked `auto` matches that belong to `{{char}}`.
 * - Enforces `worldEnabled` cleanly across `buildDirective` (blocks Scene Cast, Quiet Hold,
 *   and auto pulses completely when World Pulse is turned OFF).
 * - Deduplicates `EXCLUDED_STOPWORDS` and removes stale redundancy.
 *
 * Operator-scoped safe: isolates state per `userId` and replies with `frontendSessionId`.
 */

const BACKEND_VERSION = '1.4.1';

const DIALS = [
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

const DIAL_MAP = new Map(DIALS.map((d) => [d.id, d]));
const WORLD_DIAL_IDS = new Set(DIALS.filter((d) => d.group === 'world').map((d) => d.id));

const VALID_PULSE_KINDS = ['voices', 'contact', 'pivot', 'npc_char'];
const PULSE_LABELS = {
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

const GENERIC_USER_NAMES = new Set(['user','human','you','player','persona','anon','anonymous','me','self','assistant','system','bot','char','character','ai','narrator']);

const VALID_SEND_MODES = new Set(['system', 'user', 'attach']);
const VALID_WRAP_MODES = new Set(['brackets', 'ooc']);
const DEFAULT_INJECT_PREFS = {
  sendAs: 'system', // 'system' | 'user' | 'attach'
  depth: 1, // 0 = end (after latest msg) | 1 = before latest msg
  wrapMode: 'brackets', // 'brackets' | 'ooc'
  autoNames: true, // expand {{char}} / {{user}} with detected real names
};

const DEFAULT_ANTISLOP = {
  enabled: false,
  level: 'light',
  customBans: [],
};

const VALID_BONDS = new Set(['off', 'wary', 'soft_spot', 'established']);
const VALID_WARMTH = new Set(['subtle', 'balanced', 'open']);
const BOND_LABELS = {
  off: 'Off',
  wary: 'Wary',
  soft_spot: 'Soft Spot',
  established: 'Established',
};

const CHEMISTRY_TELLS = [
  {
    id: 'dry_not_mean',
    label: 'Dry != mean',
    instruction: 'Dryness, teasing, and deadpan humor read amused, fond, or grounded toward {{user}}—never biting, contemptuous, or dismissive.',
  },
  {
    id: 'kisses_back',
    label: 'Kisses back',
    instruction: 'When {{user}} kisses or touches them, reciprocate actively—lean in, tilt closer, place a hand on waist/back/jaw, and let breath or posture shift instead of passively enduring it.',
  },
  {
    id: 'mask_drops',
    label: 'Drops mask alone',
    instruction: 'Keep their composed/guarded exterior in public, but visibly loosen shoulders, lower voice, and drop the armor behind closed doors with {{user}}.',
  },
  {
    id: 'rare_smile',
    label: 'Rare real smile',
    instruction: 'Let brief, understated amusement, a quiet huff of a laugh, or a genuine softening in the eyes break through the deadpan when {{user}} surprises them.',
  },
  {
    id: 'checks_in',
    label: 'Quiet check-in',
    instruction: 'Notice small cues of {{user}}\'s mood, fatigue, or comfort and adjust naturally (softer question, steady touch, small practical care) without turning preachy.',
  },
  {
    id: 'pulls_closer',
    label: 'Pulls closer',
    instruction: 'Answer {{user}}\'s closeness by closing distance, resting a hand, or keeping contact—never reflexively pulling away or freezing them out.',
  },
  {
    id: 'uses_name',
    label: 'Says name softly',
    instruction: 'In quiet or fond beats, drop titles/detachment and say {{user}}\'s name plainly with quieter warmth.',
  },
  {
    id: 'matches_pace',
    label: 'Matches pace',
    instruction: 'Mirror the emotional warmth, tenderness, or heat {{user}} actually brings to the moment rather than steamrolling the mood.',
  },
];
const TELL_MAP = new Map(CHEMISTRY_TELLS.map((t) => [t.id, t]));

const DEFAULT_CHEMISTRY = {
  bond: 'off', // 'off' | 'wary' | 'soft_spot' | 'established'
  warmth: 'subtle', // 'subtle' | 'balanced' | 'open'
  privateSplit: true,
  reciprocate: true,
  banterNotCruel: true,
  nsfwMatch: true,
  tells: [],
  customTell: '',
};

const VARIETY_ANGLES = [
  {
    id: 'physical_beat',
    label: 'Physical Beat',
    instruction: 'Open with a concrete micro-movement, silence, or body-language shift before speaking; skip the obvious opening quip.',
  },
  {
    id: 'caught_off_guard',
    label: 'Off-Guard',
    instruction: 'Lead with genuine surprise, a half-second pause, or dry slightly thrown-off humor instead of smooth automatic deadpan.',
  },
  {
    id: 'tiny_detail',
    label: 'Tiny Detail',
    instruction: 'Zoom in first on one specific detail {{user}} actually wrote (texture, color, gesture, wording, or setting) and react to that detail directly.',
  },
  {
    id: 'question_or_step',
    label: 'Action / Question',
    instruction: 'Open by taking a small proactive step closer or asking an unexpected, character-true question instead of giving a passive verdict.',
  },
  {
    id: 'warmer_entry',
    label: 'Warmer Entry',
    instruction: 'Lead right from line one with quiet fondness, lower voice, or softened posture rather than guarded appraisal.',
  },
  {
    id: 'subtext_contrast',
    label: 'Subtext Shift',
    instruction: 'Open mid-thought or with understated contrast (what they expected vs. what they actually see) using completely fresh phrasing.',
  },
];

const QUICK_FIX_MAP = new Map([
  [
    'too_mean',
    'Correct course from the previous draft: soften tone and remove snapping, cold dismissal, contempt, or needless hostility toward {{user}} while keeping the character\'s voice.',
  ],
  [
    'too_robotic',
    'Correct course from the previous draft: avoid wooden, flat, monosyllabic detachment. Show live feeling through natural dialogue rhythm, breath, micro-expressions, and physical tells.',
  ],
  [
    'same_joke',
    'Hard pivot away from the most obvious remark, punchline, or phrasing pattern. Do NOT repeat the predictable observation—open from a completely fresh angle and wording.',
  ],
  [
    'too_pushy',
    'Pull back unsolicited rough/dom/possessive/breeding overdrive. Follow {{user}}\'s actual mood, warmth, and pacing instead of escalating unprompted.',
  ],
]);

const DEFAULT_VARIETY = {
  skipObvious: false,
  rotateRegen: false,
  mutePhrases: [],
};

const AFFECTION_RE =
  /\b(?:kiss(?:es|ed|ing)?|peck(?:s|ed|ing)?|hug(?:s|ged|ging)?(?:\s+back)?|hold(?:s|ing)?\s+(?:him|her|them|me|his|her)|cuddle(?:s|d|ing)?|snuggle(?:s|d|ing)?|nuzzle(?:s|d|ing)?|embrace(?:s|d|ing)?|caress(?:es|ed|ing)?|stroke(?:s|d|ing)?|leaning\s+in|lean(?:s|ed)?\s+(?:in|against|into)|bur(?:y|ies|ied)\s+(?:face|head|nose|his\s+face|her\s+face)|press(?:es|ed|ing)?\s+(?:lips|forehead|cheek)|lips\s+(?:on|against|to)|forehead|tucks?\s+into|wraps?\s+(?:arms|hands)|pulls?\s+(?:him|her|them|close)|sits?\s+in\s+(?:his|her|their)\s+lap|on\s+(?:his|her|their)\s+lap|rests?\s+(?:head|chin|hand)|cheek\s+against|against\s+(?:his|her|their)\s+chest|head\s+on\s+(?:his|her|their)\s+shoulder|reaches?\s+for\s+(?:his|her|their)\s+hand|takes?\s+(?:his|her|their)\s+hand|squeezes?\s+(?:his|her|their)\s+hand|intertwines?|tiptoes)\b/gi;

const INTIMATE_SCENE_RE =
  /\b(?:fuck(?:ed|ing|s)?|sex|sexual|make\s+love|making\s+love|cock|dick|pussy|cunt|clit|cum(?:ming|s)?|breed(?:ing|s)?|impregnat(?:e|ed|ing|ion)|naked|nude|undress(?:ed|ing)?|shirtless|topless|panties|bra|boxers|lingerie|groin|erection|hard\s+(?:against|for)|wet\s+for|moan(?:s|ed|ing)?|thrust(?:s|ed|ing)?|straddle(?:s|d|ing)?|grind(?:s|ed|ing)?|oral|blowjob|riding|spread\s+(?:her|his|their)\s+legs|bent\s+over|orgasm|climax|inside\s+(?:her|him|me|them)|slides?\s+in|fingers?\s+inside|between\s+(?:her|his|their)\s+(?:thighs|legs)|hips\s+(?:roll|buck|rock|grind)|on\s+top\s+of\s+(?:him|her|them|me)|pins?\s+(?:him|her|them|me)\s+down|panting|arous(?:ed|al)|skin\s+to\s+skin|aftercare|bare\s+chest|nipples?|thighs?\s+parted)\b/gi;

const TENSION_SCENE_RE =
  /\b(?:annoy(?:ed|ing)|angry|mad\s+at|snap(?:ped|s)?|glare(?:s|d|ing)?|scoff(?:s|ed|ing)?|roll(?:s|ed)?\s+eyes|argument|argu(?:e|ing)|fight(?:ing)?|jealous|defensive|shut\s+up|bicker(?:s|ing)?|stubborn|teas(?:e|es|ed|ing)|sarcas(?:m|tic)|cold(?:ly)?|ignoring|ignored|snark(?:y)?|irritat(?:ed|ing)|frustrat(?:ed|ing))\b/gi;


const DEFAULT_LIVING_WORLD = {
  worldEnabled: true,
  autoPulse: true,
  intervalMode: 'auto', // 'auto' (dice pacing) | 'fixed' (every N replies)
  interval: 4,
  quietGuard: true,
  includeCast: true,
  autoDetectNpcs: true,
  castByChat: {},
  autoByChat: {},
  dismissedByChat: {},
  chatMeta: {},
};

const MAX_CHATS_STORED = 24;
const MAX_MANUAL_PER_CHAT = 12;
const MAX_AUTO_PER_CHAT = 8;

const QUIET_SCENE_RE =
  /\b(?:asleep|half-asleep|sleepy|falling asleep|go(?:ing)? (?:back )?to sleep|doz(?:e|ing|ed)|nap(?:ping)?|bedroom|under the (?:covers|blanket|sheets)|between the sheets|cuddle(?:s|d|ing)?|kiss(?:ed|es|ing)?|mak(?:e|ing) out|shower(?:ing)?|bath(?:room)?|undress(?:ed|ing)?|naked|shirtless|bare chest|straddle(?:d|s|ing)?|aftercare|intimate|lingerie|boxers|tangled|mattress|pillow|curtains? drawn|locked door|private room|in bed|into bed|on the bed|his bed|her bed|my bed)\b/gi;

const PUBLIC_SCENE_RE =
  /\b(?:crowd(?:s|ed)?|street(?:s)?|sidewalk|cafe|coffee shop|bar|pub|restaurant|diner|lobby|market|store|shop|mall|convenience|grocery|bakery|party|club|plaza|park|booth|campus|office|clinic|hospital|salon|gym|beach|queue|counter|table next to|waiter|waitress|barista|cashier|step(?:ped)? outside|walk(?:ed|ing)? outside)\b/gi;

const TRANSIT_SCENE_RE =
  /\b(?:bus|train|station|subway|taxi|cab|uber|car|backseat|passenger seat|driver|driving|highway|road|alley|elevator|hallway|corridor|walkway|crosswalk)\b/gi;

const IDLE_SCENE_RE =
  /\b(?:quiet|silence|silent|pause|paused|bored|sigh(?:ed|s|ing)?|couch|sofa|chair|desk|kitchen|living room|waiting|still|stare(?:d|s|ing)?|nothing to do|scrolling|tv)\b/gi;

const EXCLUDED_STOPWORDS = new Set([
  'the','and','but','for','nor','yet','with','from','into','onto','over','under','about','after','before','while','when','where','which','what',
  'whose','whom','then','than','that','this','these','those','they','them','their','there','here','were','was','are','been','being','have','has',
  'had','does','did','will','would','could','should','shall','must','may','might','can','just','only','even','still','also','very','much','more',
  'most','some','any','all','both','each','every','many','few','none','such','own','same','other','another','next','last','first','second','third',
  'once','twice','again','ever','never','always','often','sometimes','usually','really','quite','maybe','perhaps','probably','okay','yeah','yes','nope','nah','hey',
  'hello','sorry','please','thanks','thank','well','good','fine','great','nice','bad','cold','warm','hot','dark','light','soft','hard','quiet','loud',
  'late','early','long','short','tall','small','big','old','new','dead','alive','away','back','down','out','off','now','soon','later','today',
  'tonight','tomorrow','yesterday','morning','afternoon','evening','night','midnight','noon','rain','wind','snow','sun','moon','sky','time','life','love','hate','fear',
  'hope','pain','hurt','god','jesus','christ','damn','hell','lord','fuck','shit','bitch','bloody','mate','monday','tuesday','wednesday','thursday','friday','saturday',
  'sunday','january','february','march','april','june','july','august','september','october','november','december','his','her','him','she','you','your','yours','ours',
  'our','its','who','how','why','not','don','won','didn','isn','wasn','aren','weren','someone','somebody','anyone','anybody','everyone','everybody','nobody',
  'nothing','something','anything','everything','somewhere','anywhere','everywhere','nowhere','man','woman','guy','girl','boy','kid','child','baby','lady','gentleman','person','people',
  'stranger','passerby','crowd','friend','friends','coworker','neighbor','neighbour','regular','staff','boss','chief','sir','maam','miss','mrs','mr','ms','dr','doctor',
  'nurse','waiter','waitress','barista','server','bartender','cashier','clerk','receptionist','driver','officer','guard','soldier','agent','captain','sergeant','lieutenant','major','general','colonel',
  'commander','corporal','rookie','private','mom','mother','dad','father','sister','brother','aunt','uncle','cousin','grandma','grandpa','wife','husband','partner','roommate','door',
  'window','room','bed','bedroom','couch','sofa','chair','table','counter','booth','desk','kitchen','bath','bathroom','shower','floor','wall','ceiling','hall','hallway',
  'lobby','stairs','elevator','roof','rooftop','street','road','alley','sidewalk','park','cafe','coffee','bar','pub','club','diner','restaurant','shop','store','market',
  'mall','office','clinic','hospital','station','train','bus','subway','car','phone','screen','curtain','curtains','jacket','shirt','water','food','tea','beer','wine',
  'glass','mug','cup','bag','keys','watch','hand','hands','eyes','voice','smile','breath','head','heart','mind','face','body','shoulder','arm','arms',
  'leg','legs','hair','english','british','american','scottish','irish','welsh','russian','japanese','korean','chinese','indonesian','javanese','spanish','french','german','italian','london',
  'tokyo','jakarta','paris','york','chicago','manchester','moscow','seoul','outside','inside','downstairs','upstairs','beside','behind','across','around','through','without','between','against',
  'towards','toward','almost','already','enough','actually','finally','suddenly','slowly','quietly','softly','barely','nearly','instead','anyway','either','neither','whether','because','though',
  'although','until','unless','since','quickly','gently','heavily','lightly','firmly','hardly','merely','simply','easily','clearly','eventually','immediately','right','left','wait','look',
  'listen','stop','stay','come','take','give','make','keep','hold','let','put','run','walk','turn','move','pull','push','grab','drop','pick',
  'check','feel','felt','knew','know','mean','need','want','like','true','sure','home','work','sleep','wake','half','part','rest','whole','deep',
  'fast','slow','easy','full','open','shut','done','gone','lost','free','safe','calm','busy','lazy','crazy','weird','funny','angry','happy','tired',
  'awake','alone','ready','wrong','bye','honestly','seriously','literally','obviously','definitely','especially','apparently','unfortunately','thankfully','basically','technically','imagine','remember','forget','ignore',
  'trust','relax','breathe','careful','whatever','whoever','meanwhile','darling','babe','sweetheart','honey','dear','angel','princess','idiot','moron','bastard','asshole','jerk','fucker',
  'loser','coward','dude','bro','pal','buddy','mama','papa','lad','lass','lassie','fella','chap','bloke','custody','supply','security','hq','base','team',
  'squad','unit','house','chapter','scene','note','narration','summary','memory','context','location','date','weather','mood','status','attire','outfit','thought','thoughts','relationship',
  'pov','internal','monologue','reply','message','alert','notification','voicemail','email','update','report','warning','reminder','errand','frame','perimeter','vault','leave','pint','alright',
  'yep','cool','sweet','fair','real','welcome','aye','nay','ye','oi','oy','oye','uh','um','hmm','huh','oh','ah','gettin','getting',
  'fuckin','fucking','bullshit','arse','cunt','twat','piss','dick','line','sight','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen',
  'fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety','hundred','thousand','million','fourth','fifth','sixth',
  'seventh','eighth','ninth','tenth','white','black','red','blue','green','grey','gray','pale','yellow','pink','purple','orange','brown','silver','gold','golden',
  'blonde','blond','crimson','scarlet','violet','indigo','bright','dim','neon','transparent','clear','silence','shadow','shadows','breeze','music','traffic','fire','smoke','steam',
  'frost','fog','mist','dust','metal','wood','steel','stone','thunder','lightning','sunlight','moonlight','warmth','chill','heat','smell','scent','sound','sounds','noise',
  'footsteps','echo','echoes','tension','dread','panic','relief','guilt','anger','rage','grief','pride','shame','confusion','laughter','chuckle','breathing','heartbeat','pulse','blood',
  'sweat','tears','tear','shiver','tremble','weight','moment','moments','seconds','minute','minutes','hour','hours','days','week','weeks','month','months','year','years',
  'clock','doors','gate','lock','latch','windows','blinds','walls','corner','cushion','cushions','pillows','blanket','blankets','sheet','sheets','mattress','fridge','stove','oven',
  'kettle','remote','camera','engine','tires','headlights','siren','sirens','bell','alarm','buzzer','delivery','bodies','skin','muscle','muscles','gaze','stare','brow','brows',
  'eyebrow','eyebrows','mouth','lips','tongue','teeth','jaw','cheek','cheeks','neck','throat','shoulders','chest','ribs','stomach','waist','hip','hips','thigh','thighs',
  'knee','knees','ankle','ankles','foot','feet','sock','socks','shoe','shoes','boot','boots','sleeve','sleeves','coat','hoodie','sweater','pants','jeans','skirt',
  'dress','mask','hat','cap','glove','gloves','finger','fingers','thumb','thumbs','palm','palms','fist','fists','wrist','wrists','elbow','elbows','spine','brain',
  'feeling','feelings','words','word','sentence','tone','scowl','glare','sigh','groan','whisper','murmur','chatter','rumble','click','knock','bang','thud','crash','rustle',
  'patter','drizzle','downpour','splash','drip','cloud','clouds','horizon','city','town','balcony','patio','garden','yard','grass','tree','trees','leaf','leaves','branch',
  'branches','flower','flowers','bird','birds','dog','dogs','cat','cats','cow','horse','cars','truck','plane','boat','ship','helicopter','lift','bench','lamp',
  'lamps','candle','candles','flame','flames','spark','sparks','dirt','mud','sand','rock','rocks','wave','waves','tide','ocean','sea','lake','river','creek',
  'pool','tub','sink','faucet','laptop','keyboard','tablet','radio','headset','headphones','earbuds','bags','box','boxes','paper','papers','file','files','folder','book',
  'books','pen','pens','pencil','card','cards','coin','coins','bill','bills','money','cash','wallet','purse','strap','belt','zipper','button','buttons','mirror',
  'lens','ribbon','string','rope','chain','tape','paint','ink','chalk','oil','grease','salt','sugar','spice','garlic','chicken','rice','noodles','bread','cheese',
  'butter','milk','whiskey','vodka','gin','rum','soda','juice','soup','cake','pie','pizza','pasta','steak','egg','eggs','meat','fish','fruit','berry',
  'apple','lemon','lime','dinner','lunch','breakfast','snack','meal','drink','drinks','shot','sip','bite','step','steps','television','title','edit','lyric','lyrics',
  'overcast','cloudy','sunny','rainy','snowy','windy','humid','foggy','example','examples','sample','samples','placeholder','template','format','according','otherwise','however','therefore','besides',
  'during','within','others','several','doc','one','two','three','prompt','instruction','instructions',
]);

const HTML_SKIP_NAME_TAGS = new Set([
  'input','select','textarea','button','meta','link','a','img','script','style','svg',
  'iframe','param','form','map','object','embed','source','track','video','audio','canvas',
]);
const HTML_GENERIC_TAGS = new Set([
  'div','span','p','h1','h2','h3','h4','h5','h6','section','article','header','footer',
  'ul','ol','li','table','tr','td','th','br','hr','b','i','em','strong','u','s','small','sub','sup',
]);
const META_STRIP_RE = /<(script|style|svg|think|thinking|reasoning|analysis|scratchpad|ooc|infoboard|status_block|status|tracker|memory_block|summary_block|weather|clock|hud)\b[^>]*>[\s\S]*?<\/\1>/gi;
const ACTION_BEAT_VERB_RE = /^(?:had|was|were|sat|stood|ran|fell|felt|held|kept|left|lost|made|met|put|read|said|saw|set|shot|shut|sank|slid|stole|struck|swore|swept|swung|took|taught|threw|told|wept|woke|wore|won|wrote|bit|blew|broke|brought|built|burst|caught|chose|clung|came|crept|cut|dealt|dug|drew|drank|drove|ate|fought|found|fled|flung|flew|froze|gave|got|went|grew|hung|heard|hid|hit|hurt|knelt|knew|laid|led|lent|lit|paid|rode|rang|rose|shook|shone|slept|spoke|spent|spat|split|spread|sprang|stung|stank|strode|swam|tore|thought|understood|wound|let|began|bent|cast|cost|fed|meant|sent|shrank|slit|sped|sweated|wove|wrung|didn't|wasn't|couldn't|wouldn't|shouldn't|hasn't|hadn't|isn't|aren't|doesn't|don't|won't|can't|[a-z]{3,16}ed)\b/;


const NAME_PART_SRC = "(?:(?:Mac|Mc|O['’]|De|La|Van|Di)[A-Z][a-z]{1,14}|[A-Z][a-z]{2,14})";
const FULL_NAME_SRC = `${NAME_PART_SRC}(?:\\s+${NAME_PART_SRC})?`;
const NAME_PART_FULL_RE = new RegExp(`^${NAME_PART_SRC}$`);

const NON_POSS_FOLLOWERS = new Set([
  'a','an','the','not','been','got','going','gonna','gotta','just','already','still','never','always','all','too','so','very','quite','pretty','really','actually','only','even','also','now','here','there','back','out','off','up','down','in','on','at','to','for','from','with','about','over','under','fine','good','bad','dead','alive','gone','done','safe','busy','tired','awake','asleep','sure','right','wrong','okay','ready','late','early','cold','warm','hot','mad','angry','happy','sad','glad','sorry','crazy','weird','funny','quiet','loud','alone','better','worse','more','less','one','two','no','yes','my','your','his','her','its','our','their','this','that','these','those','what','who','why','how','where','when','which','like','probably','maybe','definitely','obviously','clearly','nearly','almost','barely','hardly','being','having','doing','making','taking','getting','coming','looking','sitting','standing','trying','waiting','leaving','talking','calling','texting','smiling','laughing','grinning','frowning','staring','watching','holding','turning','leaning','walking','running','pulling','pushing','checking','reading','sleeping',
]);

const userStates = new Map();

function keyOf(userId) {
  return userId ? String(userId) : '__default__';
}

function getStateSync(userId) {
  const k = keyOf(userId);
  let st = userStates.get(k);
  if (!st) {
    st = {
      activeDials: [],
      whisper: '',
      sticky: false,
      injectPrefs: { ...DEFAULT_INJECT_PREFS },
      antiSlop: { ...DEFAULT_ANTISLOP, customBans: [] },
      chemistryByChat: {},
      variety: { ...DEFAULT_VARIETY, mutePhrases: [] },
      customDials: [],
      livingWorld: {
        ...DEFAULT_LIVING_WORLD,
        castByChat: {},
        autoByChat: {},
        dismissedByChat: {},
        chatMeta: {},
      },
      trackers: new Map(),
      hintToChatKey: new Map(),
      lastFrontendHint: '',
      lastFrontendHintAt: 0,
      lastChatKey: '__default_chat__',
      loadedStorage: false,
    };
    userStates.set(k, st);
  }
  return st;
}

function cleanChatId(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  return s.slice(0, 120);
}

function resolveChatKey(context, st) {
  const raw =
    context &&
    (context.chatId ||
      context.conversationId ||
      context.chat_id ||
      (context.chat && context.chat.id) ||
      context.sessionId ||
      context.characterId ||
      context.characterName);

  const realKey = cleanChatId(raw);
  if (realKey) return realKey;
  if (st.lastFrontendHint) return st.lastFrontendHint;
  return st.lastChatKey || '__default_chat__';
}

function resolveFrontendChatKey(st, chatHintRaw) {
  const hint = cleanChatId(chatHintRaw);
  if (!hint) return st.lastChatKey || '__default_chat__';
  if (st.hintToChatKey.has(hint)) return st.hintToChatKey.get(hint);
  if (
    st.livingWorld.castByChat[hint] ||
    st.livingWorld.autoByChat[hint] ||
    st.livingWorld.dismissedByChat[hint] ||
    st.livingWorld.chatMeta[hint]
  ) {
    return hint;
  }
  return hint;
}

function touchChatMeta(st, chatKey, label) {
  const meta = st.livingWorld.chatMeta[chatKey] || { label: '', updatedAt: 0 };
  if (label && String(label).trim()) {
    meta.label = String(label).trim().slice(0, 42);
  }
  meta.updatedAt = Date.now();
  st.livingWorld.chatMeta[chatKey] = meta;
}

function mergeChatBucket(st, fromKey, toKey) {
  if (!fromKey || !toKey || fromKey === toKey) return false;
  const lw = st.livingWorld;
  const fromManual = lw.castByChat[fromKey];
  const fromAuto = lw.autoByChat[fromKey];
  const fromDis = lw.dismissedByChat[fromKey];
  if (!fromManual && !fromAuto && !fromDis) return false;

  let changed = false;
  if (Array.isArray(fromManual) && fromManual.length) {
    const dest = Array.isArray(lw.castByChat[toKey]) ? [...lw.castByChat[toKey]] : [];
    const seen = new Set(dest.map((m) => m.name.toLowerCase()));
    for (const m of fromManual) {
      if (!seen.has(m.name.toLowerCase()) && dest.length < MAX_MANUAL_PER_CHAT) {
        dest.push(m);
        seen.add(m.name.toLowerCase());
      }
    }
    lw.castByChat[toKey] = dest;
    delete lw.castByChat[fromKey];
    changed = true;
  }
  if (Array.isArray(fromAuto) && fromAuto.length) {
    const destA = Array.isArray(lw.autoByChat[toKey]) ? [...lw.autoByChat[toKey]] : [];
    const seenA = new Set(destA.map((m) => m.name.toLowerCase()));
    for (const m of fromAuto) {
      if (!seenA.has(m.name.toLowerCase()) && destA.length < MAX_AUTO_PER_CHAT) {
        destA.push(m);
        seenA.add(m.name.toLowerCase());
      }
    }
    lw.autoByChat[toKey] = destA;
    delete lw.autoByChat[fromKey];
    changed = true;
  }
  if (Array.isArray(fromDis) && fromDis.length) {
    const set = new Set([...(lw.dismissedByChat[toKey] || []), ...fromDis]);
    lw.dismissedByChat[toKey] = Array.from(set).slice(0, 60);
    delete lw.dismissedByChat[fromKey];
    changed = true;
  }
  if (st.chemistryByChat && st.chemistryByChat[fromKey] && !st.chemistryByChat[toKey]) {
    st.chemistryByChat[toKey] = st.chemistryByChat[fromKey];
    delete st.chemistryByChat[fromKey];
    changed = true;
  }
  if (lw.chatMeta[fromKey]) {
    delete lw.chatMeta[fromKey];
    changed = true;
  }
  return changed;
}

function pruneOldChats(lw, keepKey) {
  const keys = new Set([
    ...Object.keys(lw.castByChat || {}),
    ...Object.keys(lw.autoByChat || {}),
    ...Object.keys(lw.dismissedByChat || {}),
    ...Object.keys(lw.chatMeta || {}),
  ]);
  if (keys.size <= MAX_CHATS_STORED) return;

  const sorted = Array.from(keys)
    .filter((k) => k !== keepKey)
    .sort(
      (a, b) =>
        ((lw.chatMeta[a] && lw.chatMeta[a].updatedAt) || 0) -
        ((lw.chatMeta[b] && lw.chatMeta[b].updatedAt) || 0),
    );

  while (keys.size > MAX_CHATS_STORED && sorted.length) {
    const drop = sorted.shift();
    if ((lw.castByChat[drop] || []).length > 0) continue;
    delete lw.castByChat[drop];
    delete lw.autoByChat[drop];
    delete lw.dismissedByChat[drop];
    delete lw.chatMeta[drop];
    keys.delete(drop);
  }
}

function getTracker(st, chatKey) {
  let t = st.trackers.get(chatKey);
  if (!t) {
    t = {
      turnCount: 0,
      forcePulse: false,
      forcedKind: null,
      lastPulseKind: null,
      lastRollReason: '',
      lastFiredTurn: -1,
      lastSceneMode: 'neutral',
      heldByQuiet: false,
      lastScanAt: 0,
      lastScanMsgCount: 0,
      lastScanFound: 0,
      lastScanChars: 0,
      lastMainChar: '',
      lastMainUser: '',
      autoExcludedChars: [],
      // RAM-only shallow snapshot of recent chat texts + excluded names for manual `Rescan`
      cachedTexts: [],
      cachedExcluded: [],
      retryStep: 0,
      queuedAngle: null,
      lastAngleIdx: null,
      quickFixes: [],
      lastChemTriggers: { public: false, privateScene: false, affection: false, intimate: false, tension: false },
    };
    st.trackers.set(chatKey, t);
  }
  return t;
}

function clampInterval(v) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return 4;
  return Math.max(2, Math.min(8, n));
}

function normalizeCastEntry(item, fallbackSource) {
  if (!item || typeof item !== 'object') return null;
  const name = String(item.name || '').trim().slice(0, 28);
  if (!name) return null;
  const rawTie = String(item.tie || '').trim().slice(0, 120);
  const source = item.source === 'auto' ? 'auto' : fallbackSource || 'manual';
  // Upgrade legacy v1.2.2 auto entries where tie held `"auto · spoke in chat"` into cue field
  let cue = typeof item.cue === 'string' ? item.cue.trim().slice(0, 24) : '';
  let tie = rawTie;
  if (source === 'auto' && /^auto\s*·\s*/i.test(rawTie)) {
    if (!cue) cue = rawTie.replace(/^auto\s*·\s*/i, '').trim().slice(0, 24);
    tie = '';
  }
  const status =
    item.status === 'active' || item.status === 'offscreen' || item.status === 'muted'
      ? item.status
      : 'offscreen';
  return {
    id:
      typeof item.id === 'string' && item.id.trim()
        ? item.id.trim().slice(0, 56)
        : `${source === 'auto' ? 'auto' : 'npc'}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    tie,
    cue,
    evidence: typeof item.evidence === 'string' ? item.evidence.trim().slice(0, 88) : '',
    hits: Number.isFinite(Number(item.hits)) ? Math.max(0, Math.round(Number(item.hits))) : 0,
    status,
    source,
    statusLocked: Boolean(item.statusLocked),
  };
}

function normalizeCastArray(input, fallbackSource, cap) {
  if (!Array.isArray(input)) return [];
  const out = [];
  const seen = new Set();
  for (const raw of input) {
    const entry = normalizeCastEntry(raw, fallbackSource);
    if (!entry) continue;
    const low = entry.name.toLowerCase();
    if (seen.has(low)) continue;
    seen.add(low);
    out.push(entry);
    if (out.length >= cap) break;
  }
  return out;
}

function normalizeMapOfCast(rawMap, fallbackSource, cap) {
  const out = {};
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return out;
  for (const [k, v] of Object.entries(rawMap)) {
    const ck = cleanChatId(k);
    if (!ck) continue;
    const arr = normalizeCastArray(v, fallbackSource, cap);
    if (arr.length) out[ck] = arr;
  }
  return out;
}

function normalizeDismissedMap(rawMap) {
  const out = {};
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return out;
  for (const [k, v] of Object.entries(rawMap)) {
    const ck = cleanChatId(k);
    if (!ck || !Array.isArray(v)) continue;
    const cleaned = Array.from(
      new Set(v.map((x) => String(x || '').trim().toLowerCase()).filter(Boolean)),
    ).slice(0, 60);
    if (cleaned.length) out[ck] = cleaned;
  }
  return out;
}

function normalizeChatMeta(rawMap) {
  const out = {};
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return out;
  for (const [k, v] of Object.entries(rawMap)) {
    const ck = cleanChatId(k);
    if (!ck || !v || typeof v !== 'object') continue;
    out[ck] = {
      label: String(v.label || '').trim().slice(0, 42),
      updatedAt: Number(v.updatedAt) || 0,
    };
  }
  return out;
}

function getCombinedCast(lw, chatKey) {
  const manual = Array.isArray(lw.castByChat[chatKey]) ? lw.castByChat[chatKey] : [];
  const manualNames = new Set(manual.map((m) => m.name.toLowerCase()));
  const dismissed = new Set(
    Array.isArray(lw.dismissedByChat[chatKey]) ? lw.dismissedByChat[chatKey] : [],
  );
  const auto = (Array.isArray(lw.autoByChat[chatKey]) ? lw.autoByChat[chatKey] : []).filter(
    (m) => !manualNames.has(m.name.toLowerCase()) && !dismissed.has(m.name.toLowerCase()),
  );
  return [...manual, ...auto];
}

async function ensureState(userId) {
  const st = getStateSync(userId);
  if (st.loadedStorage) return st;

  const uOpt = userId ? { userId } : {};
  try {
    const [savedSlop, savedDials, savedWorld, savedPrefs, savedChem, savedVar] = await Promise.all([
      spindle.userStorage.getJson('antislop.json', { fallback: null, ...uOpt }).catch(() => null),
      spindle.userStorage.getJson('custom_dials.json', { fallback: [], ...uOpt }).catch(() => []),
      spindle.userStorage.getJson('living_world.json', { fallback: null, ...uOpt }).catch(() => null),
      spindle.userStorage.getJson('director_prefs.json', { fallback: null, ...uOpt }).catch(() => null),
      spindle.userStorage.getJson('chemistry.json', { fallback: null, ...uOpt }).catch(() => null),
      spindle.userStorage.getJson('variety.json', { fallback: null, ...uOpt }).catch(() => null),
    ]);

    if (savedSlop && typeof savedSlop === 'object') {
      const level =
        savedSlop.level === 'strict' || savedSlop.level === 'custom' ? savedSlop.level : 'light';
      st.antiSlop = {
        enabled: Boolean(savedSlop.enabled),
        level,
        customBans: Array.isArray(savedSlop.customBans)
          ? savedSlop.customBans
              .map((x) => String(x || '').trim())
              .filter(Boolean)
              .slice(0, 60)
          : [],
      };
    }

    if (Array.isArray(savedDials)) {
      st.customDials = savedDials
        .filter(
          (d) =>
            d &&
            typeof d.id === 'string' &&
            typeof d.label === 'string' &&
            typeof d.instruction === 'string',
        )
        .map((d) => ({
          id: String(d.id),
          icon: String(d.icon || '✨').slice(0, 4),
          label: String(d.label).trim().slice(0, 32),
          instruction: String(d.instruction).trim().slice(0, 320),
        }))
        .filter((d) => d.label && d.instruction)
        .slice(0, 24);
    }

    if (savedWorld && typeof savedWorld === 'object') {
      const mode = savedWorld.intervalMode === 'fixed' ? 'fixed' : 'auto';
      st.livingWorld = {
        worldEnabled: typeof savedWorld.worldEnabled === 'boolean' ? savedWorld.worldEnabled : true,
        autoPulse: typeof savedWorld.autoPulse === 'boolean' ? savedWorld.autoPulse : true,
        intervalMode: mode,
        interval: clampInterval(savedWorld.interval),
        quietGuard: typeof savedWorld.quietGuard === 'boolean' ? savedWorld.quietGuard : true,
        includeCast: typeof savedWorld.includeCast === 'boolean' ? savedWorld.includeCast : true,
        autoDetectNpcs:
          typeof savedWorld.autoDetectNpcs === 'boolean' ? savedWorld.autoDetectNpcs : true,
        castByChat: normalizeMapOfCast(savedWorld.castByChat, 'manual', MAX_MANUAL_PER_CHAT),
        autoByChat: normalizeMapOfCast(savedWorld.autoByChat, 'auto', MAX_AUTO_PER_CHAT),
        dismissedByChat: normalizeDismissedMap(savedWorld.dismissedByChat),
        chatMeta: normalizeChatMeta(savedWorld.chatMeta),
      };
    }

    if (savedPrefs && typeof savedPrefs === 'object') {
      st.sticky = Boolean(savedPrefs.sticky);
      if (st.sticky) {
        const customIds = new Set(st.customDials.map((d) => d.id));
        st.activeDials = Array.isArray(savedPrefs.activeDials)
          ? Array.from(
              new Set(
                savedPrefs.activeDials
                  .map(String)
                  .filter((id) => DIAL_MAP.has(id) || customIds.has(id)),
              ),
            )
          : [];
        st.whisper = typeof savedPrefs.whisper === 'string' ? savedPrefs.whisper.slice(0, 280) : '';
      }
      if (savedPrefs.injectPrefs && typeof savedPrefs.injectPrefs === 'object') {
        st.injectPrefs = normalizeInjectPrefs(savedPrefs.injectPrefs);
      }
    }

    if (savedChem && typeof savedChem === 'object' && !Array.isArray(savedChem)) {
      const chemMap = {};
      for (const [k, v] of Object.entries(savedChem)) {
        const ck = cleanChatId(k);
        if (!ck) continue;
        chemMap[ck] = normalizeChemistry(v);
      }
      st.chemistryByChat = chemMap;
    }

    if (savedVar && typeof savedVar === 'object') {
      st.variety = normalizeVariety(savedVar);
    }

    // Purge stale invalid `auto` entries saved by older versions (e.g. `Example Text`, stopwords)
    let purgedAuto = false;
    const emptyEx = new Set();
    for (const [ck, list] of Object.entries(st.livingWorld.autoByChat)) {
      if (!Array.isArray(list)) continue;
      const cleaned = list.filter((m) => isCleanNpcName(m.name, emptyEx));
      if (cleaned.length !== list.length) {
        purgedAuto = true;
        if (cleaned.length) st.livingWorld.autoByChat[ck] = cleaned;
        else delete st.livingWorld.autoByChat[ck];
      }
    }
    if (purgedAuto) {
      await persistLivingWorld(st.livingWorld, userId).catch(() => {});
    }
  } catch {
    // Ignore storage read errors on first run
  }
  st.loadedStorage = true;
  return st;
}

async function persistAntiSlop(antiSlop, userId) {
  const uOpt = userId ? { userId } : {};
  await spindle.userStorage.setJson('antislop.json', antiSlop, { ...uOpt }).catch(() => {});
}

async function persistCustomDials(customDials, userId) {
  const uOpt = userId ? { userId } : {};
  await spindle.userStorage.setJson('custom_dials.json', customDials, { ...uOpt }).catch(() => {});
}

async function persistLivingWorld(livingWorld, userId, keepChatKey) {
  if (keepChatKey) pruneOldChats(livingWorld, keepChatKey);
  const uOpt = userId ? { userId } : {};
  await spindle.userStorage.setJson('living_world.json', livingWorld, { ...uOpt }).catch(() => {});
}

function normalizeInjectPrefs(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const sendAs = VALID_SEND_MODES.has(src.sendAs) ? src.sendAs : 'system';
  const depth = Number(src.depth) === 0 ? 0 : 1;
  const wrapMode = VALID_WRAP_MODES.has(src.wrapMode) ? src.wrapMode : 'brackets';
  const autoNames = typeof src.autoNames === 'boolean' ? src.autoNames : true;
  return { sendAs, depth, wrapMode, autoNames };
}

function cleanMacroName(raw) {
  const s = String(raw || '').trim();
  if (!s || s.length < 2) return '';
  if (GENERIC_USER_NAMES.has(s.toLowerCase())) return '';
  return s.slice(0, 48);
}

function expandMacros(text, tracker, autoNames) {
  if (!text || !autoNames || !tracker) return text;
  let out = text;
  const charName = cleanMacroName(tracker.lastMainChar);
  const userName = cleanMacroName(tracker.lastMainUser);
  if (charName) out = out.replace(/\{\{char\}\}/gi, () => charName);
  if (userName) out = out.replace(/\{\{user\}\}/gi, () => userName);
  return out;
}

function formatInjectedText(text, wrapMode) {
  if (!text) return '';
  if (wrapMode === 'ooc') return `((OOC:\n${text}\n))`;
  return text;
}

async function persistDirectorPrefs(st, userId) {
  const uOpt = userId ? { userId } : {};
  const injectPrefs = normalizeInjectPrefs(st.injectPrefs);
  const payload = st.sticky
    ? { sticky: true, activeDials: [...st.activeDials], whisper: st.whisper, injectPrefs }
    : { sticky: false, activeDials: [], whisper: '', injectPrefs };
  await spindle.userStorage.setJson('director_prefs.json', payload, { ...uOpt }).catch(() => {});
}

function normalizeChemistry(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const bond = VALID_BONDS.has(src.bond) ? src.bond : 'off';
  const warmth = VALID_WARMTH.has(src.warmth) ? src.warmth : 'subtle';
  const tells = Array.isArray(src.tells)
    ? Array.from(new Set(src.tells.map(String).filter((id) => TELL_MAP.has(id)))).slice(0, 8)
    : [];
  return {
    bond,
    warmth,
    privateSplit: typeof src.privateSplit === 'boolean' ? src.privateSplit : true,
    reciprocate: typeof src.reciprocate === 'boolean' ? src.reciprocate : true,
    banterNotCruel: typeof src.banterNotCruel === 'boolean' ? src.banterNotCruel : true,
    nsfwMatch: typeof src.nsfwMatch === 'boolean' ? src.nsfwMatch : true,
    tells,
    customTell: typeof src.customTell === 'string' ? src.customTell.trim().slice(0, 220) : '',
  };
}

function getChatChemistry(st, chatKey) {
  if (!st.chemistryByChat || typeof st.chemistryByChat !== 'object') {
    st.chemistryByChat = {};
  }
  const existing = st.chemistryByChat[chatKey];
  if (!existing) return { ...DEFAULT_CHEMISTRY, tells: [] };
  return normalizeChemistry(existing);
}

function normalizeVariety(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const mutePhrases = Array.isArray(src.mutePhrases)
    ? Array.from(
        new Set(
          src.mutePhrases
            .map((x) => String(x || '').trim().slice(0, 64))
            .filter(Boolean),
        ),
      ).slice(0, 30)
    : [];
  return {
    skipObvious: Boolean(src.skipObvious),
    rotateRegen: Boolean(src.rotateRegen),
    mutePhrases,
  };
}

async function persistChemistry(chemistryByChat, userId) {
  const uOpt = userId ? { userId } : {};
  const keys = Object.keys(chemistryByChat || {});
  const pruned = {};
  for (const k of keys.slice(-36)) {
    const c = normalizeChemistry(chemistryByChat[k]);
    if (c.bond !== 'off' || c.tells.length || c.customTell) {
      pruned[k] = c;
    }
  }
  await spindle.userStorage.setJson('chemistry.json', pruned, { ...uOpt }).catch(() => {});
}

async function persistVariety(variety, userId) {
  const uOpt = userId ? { userId } : {};
  await spindle.userStorage.setJson('variety.json', normalizeVariety(variety), { ...uOpt }).catch(() => {});
}


function extractMessageText(msg) {
  if (!msg) return '';
  const content = msg.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) =>
        typeof part === 'string'
          ? part
          : part && typeof part.text === 'string'
            ? part.text
            : '',
      )
      .join(' ');
  }
  return '';
}

function detectSceneMode(messages) {
  if (!Array.isArray(messages) || messages.length === 0) return 'neutral';
  const nonSystem = messages.filter((m) => m && String(m.role || '').toLowerCase() !== 'system');
  const recentText = nonSystem.slice(-2).map(extractMessageText).join(' ');

  if (!recentText.trim()) return 'neutral';
  QUIET_SCENE_RE.lastIndex = 0;
  PUBLIC_SCENE_RE.lastIndex = 0;
  TRANSIT_SCENE_RE.lastIndex = 0;
  IDLE_SCENE_RE.lastIndex = 0;

  const quietHits = (recentText.match(QUIET_SCENE_RE) || []).length;
  const publicHits = (recentText.match(PUBLIC_SCENE_RE) || []).length;
  const transitHits = (recentText.match(TRANSIT_SCENE_RE) || []).length;
  const idleHits = (recentText.match(IDLE_SCENE_RE) || []).length;

  if (quietHits > 0 && quietHits >= publicHits) return 'quiet';
  if (publicHits > 0 && publicHits >= transitHits) return 'public';
  if (transitHits > 0) return 'transit';
  if (idleHits > 0) return 'idle';
  return 'neutral';
}

function addNameTokens(targetSet, raw) {
  if (!raw) return;
  const s = String(raw);
  const tokens = s.match(/[A-Za-z]{2,20}/g) || [];
  for (const t of tokens) {
    const low = t.toLowerCase();
    if (!GENERIC_USER_NAMES.has(low) && !EXCLUDED_STOPWORDS.has(low)) {
      targetSet.add(low);
    }
  }
}

function collectBotSpeakerStats(messages) {
  const counts = new Map();
  const botTokens = new Set();
  const reHdrCount = /^[\s—–―\-=_*•✦✧◆◇▪▸►|¦\/\[\]#()·:▁▂▃▄▅▆▇█▏▎▍▌▋▊▉░▒▓│┃┆┇┊┋║]{0,24}([A-Z][a-z]{1,14}(?:\s+[A-Z][a-z]{1,14})?)[\s—–―\-=_*•✦✧◆◇▪▸►|¦\/\[\]#()·:▁▂▃▄▅▆▇█▏▎▍▌▋▊▉░▒▓│┃┆┇┊┋║]{0,28}$/;
  const reSpkAttr = /\b(?:speaker|character|char)\s*=\s*["']([^"'<>]{2,42})["']/i;
  for (const m of messages) {
    if (!m) continue;
    const role = String(m.role || '').toLowerCase();
    if (role === 'system' || role === 'user') continue;
    if (m.name && String(m.name).trim()) {
      const k = String(m.name).trim();
      counts.set(k, (counts.get(k) || 0) + 3);
      addNameTokens(botTokens, k);
    }
    const raw = stripMetaBlocks(extractMessageText(m));
    const attrM = raw.match(reSpkAttr);
    if (attrM) {
      const k = cleanAttrSpeaker(attrM[1]);
      if (k && k.toLowerCase() !== 'example text') {
        counts.set(k, (counts.get(k) || 0) + 2);
        addNameTokens(botTokens, k);
      }
    }
    const lines = stripToScanLines(raw).split(/\n+/);
    for (const ln of lines) {
      const t = ln.trim();
      if (!t || t.length > 68) continue;
      const hm = t.match(reHdrCount);
      if (hm && t !== hm[1]) {
        const k = hm[1].trim();
        if (k.toLowerCase() !== 'example text') {
          counts.set(k, (counts.get(k) || 0) + 2);
          addNameTokens(botTokens, k);
        }
      }
      const cm = t.match(/^([A-Z][a-z]{1,14}(?:\s+[A-Z][a-z]{1,14})?)\s*:\s*\S/);
      if (cm) {
        const k = cm[1].trim();
        if (k.toLowerCase() !== 'example text') {
          counts.set(k, (counts.get(k) || 0) + 1);
          addNameTokens(botTokens, k);
        }
      }
    }
  }
  let best = '';
  let bestN = 0;
  for (const [k, n] of counts.entries()) {
    if (n > bestN) { best = k; bestN = n; }
  }
  return { bestBotHeader: best, botTokens };
}

function extractAnchoredAliases(text, targetSet, anchorTokens) {
  if (!text || !anchorTokens.size) return;
  // Matches `Simon "Ghost" Riley`, `Simon 'Ghost' Riley`, `Simon (“Ghost”) Riley`
  const reQuotedBetween = /\b([A-Z][a-z]{1,16})\s+["“'‘(]+\s*([A-Z][A-Za-z]{2,16})\s*["”'’)]+\s+([A-Z][a-z]{1,16})\b/g;
  for (const m of text.matchAll(reQuotedBetween)) {
    const first = m[1].toLowerCase();
    const nick = m[2].toLowerCase();
    const last = m[3].toLowerCase();
    if (anchorTokens.has(first) || anchorTokens.has(last)) {
      if (!EXCLUDED_STOPWORDS.has(nick) && !GENERIC_USER_NAMES.has(nick)) targetSet.add(nick);
    }
  }
  // Matches case-sensitive `Callsign: Ghost`, `- **Alias:** "Ghost"`, `AKA: Ghost` when anchor is in the block
  let hasAnchor = false;
  const lowTxt = text.toLowerCase();
  for (const tok of anchorTokens) {
    if (tok.length >= 3 && lowTxt.includes(tok)) { hasAnchor = true; break; }
  }
  if (!hasAnchor) return;
  const reCallsignLine = /^[ \t]*(?:[-*•]\s*)?\*{0,2}(?:[Cc]all\s*[Ss]ign|[Cc]ode\s*[Nn]ame|[Nn]ick\s*[Nn]ame|[Aa]lias(?:es)?|[Aa]\.?[Kk]\.?[Aa]\.?|[Gg]oes [Bb]y|[Kk]nown [Aa]s)\*{0,2}\s*[:=\-]\s*\*{0,2}\s*["“'‘]?([A-Z][A-Za-z]{2,18})["”'’]?/gm;
  for (const m of text.matchAll(reCallsignLine)) {
    const tok = (m[1] || '').toLowerCase();
    if (tok && !EXCLUDED_STOPWORDS.has(tok) && !GENERIC_USER_NAMES.has(tok)) targetSet.add(tok);
  }
}

function cleanIdentityValue(raw) {
  return String(raw || '')
    .replace(/\*+/g, '')
    .replace(/\{\{(?:user|char)\}\}/gi, '')
    .replace(/\((?:user|persona|char|character|player)\)/gi, '')
    .replace(/^\s*["“'‘]|["”'’]\s*$/g, '')
    .trim();
}

function detectIdentitiesAndExcluded(messages, context) {
  const excluded = new Set();
  let mainChar = '';
  let mainUser = '';

  if (context && typeof context === 'object') {
    const cName =
      context.characterName ||
      context.charName ||
      context.char_name ||
      (context.character && context.character.name) ||
      (context.characterCard && context.characterCard.name);
    if (cName && String(cName).trim()) {
      mainChar = String(cName).trim().slice(0, 48);
      addNameTokens(excluded, mainChar);
    }
    const uName =
      context.userName ||
      context.user_name ||
      (context.user && context.user.name) ||
      context.personaName ||
      context.persona_name ||
      (context.persona && context.persona.name) ||
      (context.userPersona && context.userPersona.name) ||
      context.playerName;
    if (uName && String(uName).trim() && !GENERIC_USER_NAMES.has(String(uName).trim().toLowerCase())) {
      mainUser = String(uName).trim().slice(0, 48);
      addNameTokens(excluded, mainUser);
    }
  }

  const msgs = Array.isArray(messages) ? messages : [];
  const { bestBotHeader, botTokens } = collectBotSpeakerStats(msgs);

  // Scan ALL system messages (up to 12 × 12k chars) for explicit wrapper tags & scoped user/char headers
  const sysMsgs = msgs
    .filter((m) => m && String(m.role || '').toLowerCase() === 'system')
    .slice(0, 12);
  const reWrapper = /<(persona|user_persona|user_profile|user_info|about_user|user|character|char_profile|character_card|char)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  const reBlockName = /^[ \t]*(?:[-*•]\s*)?\*{0,2}(?:full\s*name|name|persona)\*{0,2}\s*:\s*\*{0,2}\s*([^\n]{1,64})$/gim;
  const reCardBlock = /^[ \t]*\*{0,2}character\s+(?:card|profile|sheet|info)\*{0,2}\s*:?/im;
  const reUserHeader = /^[ \t]*(?:\[)?(?:[-*•]\s*)?\*{0,2}(?:user\s*persona|user\s*name|persona\s*name|player\s*name|persona|user)\*{0,2}\s*[:=]\s*\*{0,2}\s*([^\]\n]{1,64})\]?$/gim;
  const reCharHeader = /^[ \t]*(?:\[)?(?:[-*•]\s*)?\*{0,2}(?:character(?:\s*name)?|main\s*character)\*{0,2}\s*[:=]\s*\*{0,2}\s*([^\]\n]{1,64})\]?$/gim;
  const reUserInline = /(?:[Uu]ser(?:['’]s)?\s+name\s+is|[Uu]ser\s+is\s+named|[Pp]ersona(?:['’]s)?\s+name\s+is|[Tt]he\s+user\s+is|[Pp]layer(?:['’]s)?\s+name\s+is|\{\{user\}\}\s*(?:is|=|:))\s+["“'‘]?([A-Z][A-Za-z]{1,20}(?:\s+[A-Z][A-Za-z]{1,20})?)["”'’]?/g;
  const reYouAre = /\b(?:You are|Roleplay as|Playing as)\s+([A-Z][A-Za-z"'\s-]{1,42}?)(?:,|\.|\n|—|–|\s+a\s+|\s+an\s+|\s+the\s+)/;

  for (const sm of sysMsgs) {
    const sysText = extractMessageText(sm).slice(0, 12000);
    if (!sysText) continue;

    reWrapper.lastIndex = 0;
    for (const wm of sysText.matchAll(reWrapper)) {
      const tag = (wm[1] || '').toLowerCase();
      const body = (wm[2] || '').slice(0, 4000);
      const isUserTag =
        tag === 'persona' ||
        tag === 'user_persona' ||
        tag === 'user_profile' ||
        tag === 'user_info' ||
        tag === 'about_user' ||
        tag === 'user';
      reBlockName.lastIndex = 0;
      const nm = reBlockName.exec(body);
      if (nm) {
        const cleanVal = cleanIdentityValue(nm[1]);
        if (cleanVal && !GENERIC_USER_NAMES.has(cleanVal.toLowerCase())) {
          addNameTokens(excluded, cleanVal);
          if (isUserTag) {
            if (!mainUser) mainUser = cleanVal.slice(0, 48);
          } else if (!mainChar) {
            mainChar = cleanVal.slice(0, 48);
          }
        }
      }
      // Also catch inline `Rei is a ...` inside a short <persona> tag body
      if (isUserTag && !mainUser) {
        const firstWordM = body.trim().match(/^([A-Z][a-z]{1,18}(?:\s+[A-Z][a-z]{1,18})?)\s+(?:is|are|has|was)\b/);
        if (firstWordM) {
          const cleanVal = cleanIdentityValue(firstWordM[1]);
          if (cleanVal && !GENERIC_USER_NAMES.has(cleanVal.toLowerCase()) && !EXCLUDED_STOPWORDS.has(cleanVal.toLowerCase())) {
            addNameTokens(excluded, cleanVal);
            mainUser = cleanVal.slice(0, 48);
          }
        }
      }
    }

    if (reCardBlock.test(sysText)) {
      reBlockName.lastIndex = 0;
      const cm = reBlockName.exec(sysText);
      if (cm) {
        const cleanVal = cleanIdentityValue(cm[1]);
        addNameTokens(excluded, cleanVal);
        if (!mainChar && cleanVal) mainChar = cleanVal.slice(0, 48);
      }
    }

    reUserHeader.lastIndex = 0;
    for (const um of sysText.matchAll(reUserHeader)) {
      const cleanVal = cleanIdentityValue(um[1]);
      if (!cleanVal || GENERIC_USER_NAMES.has(cleanVal.toLowerCase())) continue;
      // Ignore prose sentences after `User:` (e.g. "User: always respond in third person")
      if (cleanVal.split(/\s+/).length > 3) continue;
      if (!/^[A-Z]/.test(cleanVal)) continue;
      addNameTokens(excluded, cleanVal);
      if (!mainUser) mainUser = cleanVal.slice(0, 48);
    }

    reUserInline.lastIndex = 0;
    for (const uim of sysText.matchAll(reUserInline)) {
      const cleanVal = cleanIdentityValue(uim[1]);
      if (!cleanVal || GENERIC_USER_NAMES.has(cleanVal.toLowerCase()) || EXCLUDED_STOPWORDS.has(cleanVal.toLowerCase())) continue;
      addNameTokens(excluded, cleanVal);
      if (!mainUser) mainUser = cleanVal.slice(0, 48);
    }

    reCharHeader.lastIndex = 0;
    for (const chm of sysText.matchAll(reCharHeader)) {
      const cleanVal = cleanIdentityValue(chm[1]);
      if (!cleanVal || GENERIC_USER_NAMES.has(cleanVal.toLowerCase()) || cleanVal.split(/\s+/).length > 3) continue;
      if (!/^[A-Z]/.test(cleanVal)) continue;
      addNameTokens(excluded, cleanVal);
      if (!mainChar) mainChar = cleanVal.slice(0, 48);
    }

    const ym = sysText.match(reYouAre);
    if (ym) {
      const cleanVal = cleanIdentityValue(ym[1]);
      if (cleanVal && !GENERIC_USER_NAMES.has(cleanVal.toLowerCase()) && !/^creative\b/i.test(cleanVal)) {
        addNameTokens(excluded, cleanVal);
        if (!mainChar && cleanVal.split(/\s+/).length <= 3) mainChar = cleanVal.slice(0, 48);
      }
    }
  }

  // Fallback mainChar from dominant assistant/bot speaker headers
  if (!mainChar && bestBotHeader) {
    mainChar = bestBotHeader;
  }
  if (mainChar) addNameTokens(excluded, mainChar);

  // Extract anchored aliases / callsigns (e.g. `Simon "Ghost" Riley`, `Callsign: Ghost`)
  const charAnchor = new Set();
  if (mainChar) addNameTokens(charAnchor, mainChar);
  for (const sm of sysMsgs) {
    extractAnchoredAliases(extractMessageText(sm).slice(0, 12000), excluded, charAnchor);
  }
  if (charAnchor.size) {
    const recentNonSys = msgs.filter((m) => m && String(m.role || '').toLowerCase() !== 'system').slice(-10);
    for (const m of recentNonSys) {
      extractAnchoredAliases(extractMessageText(m).slice(0, 3000), excluded, charAnchor);
    }
  }

  // Explicit `role === 'user'` metadata (`msg.name`, XML speaker attrs, `Name:` headers) ALWAYS identify {{user}}
  // Dialogue-tag heuristic (`"..." Rei said`) runs ONLY if explicit sources didn't already find {{user}},
  // so NPCs mentioned in user messages are never misclassified as {{user}}!
  const reUserSaidBefore = /["”][^"”]{1,180}["”]\s*,?\s*([A-Z][a-z]{2,14})\s+(?:said|asked|replied|muttered|whispered|laughed|chuckled|smirked|scoffed|teased|added|called|yelled|shouted|sighed|hummed|grinned|snapped|breathed|answered|chimed)\b/g;
  const reUserSaidAfter = /["”][^"”]{1,180}["”]\s*,?\s*(?:said|asked|replied|muttered|whispered|laughed|chuckled|smirked|scoffed|teased|added|called|yelled|shouted|sighed|hummed|grinned|snapped)\s+([A-Z][a-z]{2,14})\b/g;
  const reUserHdr = /^([A-Z][a-z]{2,14}(?:\s+[A-Z][a-z]{2,14})?)\s*:\s*\S/gm;
  const reUserSpkAttr = /\b(?:speaker|character|char)\s*=\s*["']([^"'<>]{2,36})["']/gi;

  for (const m of msgs) {
    if (!m || String(m.role || '').toLowerCase() !== 'user') continue;
    if (m.name && String(m.name).trim()) {
      const nm = String(m.name).trim();
      if (!GENERIC_USER_NAMES.has(nm.toLowerCase()) && !botTokens.has(nm.toLowerCase())) {
        addNameTokens(excluded, nm);
        if (!mainUser) mainUser = nm.slice(0, 48);
      }
    }
    const uTxt = stripMetaBlocks(extractMessageText(m));
    if (!uTxt) continue;
    reUserSpkAttr.lastIndex = 0;
    for (const am of uTxt.matchAll(reUserSpkAttr)) {
      const cand = cleanAttrSpeaker(am[1]);
      if (cand && !botTokens.has(cand.toLowerCase()) && !GENERIC_USER_NAMES.has(cand.toLowerCase())) {
        addNameTokens(excluded, cand);
        if (!mainUser) mainUser = cand.slice(0, 48);
      }
    }
    const uLines = stripToScanLines(uTxt);
    reUserHdr.lastIndex = 0;
    for (const hm of uLines.matchAll(reUserHdr)) {
      const cand = hm[1].trim();
      const low = cand.toLowerCase();
      if (!EXCLUDED_STOPWORDS.has(low) && !botTokens.has(low) && !GENERIC_USER_NAMES.has(low) && low !== 'example text') {
        addNameTokens(excluded, cand);
        if (!mainUser) mainUser = cand.slice(0, 48);
      }
    }
  }

  // Fallback dialogue-tag heuristic on `role === 'user'` messages ONLY when mainUser is still blank
  if (!mainUser) {
    const userVerbCounts = new Map();
    for (const m of msgs) {
      if (!m || String(m.role || '').toLowerCase() !== 'user') continue;
      const uLines = stripToScanLines(stripMetaBlocks(extractMessageText(m)));
      if (!uLines) continue;
      reUserSaidBefore.lastIndex = 0;
      for (const sm of uLines.matchAll(reUserSaidBefore)) {
        const cand = sm[1];
        const low = cand.toLowerCase();
        if (!EXCLUDED_STOPWORDS.has(low) && !botTokens.has(low) && !GENERIC_USER_NAMES.has(low)) {
          userVerbCounts.set(cand, (userVerbCounts.get(cand) || 0) + 1);
        }
      }
      reUserSaidAfter.lastIndex = 0;
      for (const sm2 of uLines.matchAll(reUserSaidAfter)) {
        const cand = sm2[1];
        const low = cand.toLowerCase();
        if (!EXCLUDED_STOPWORDS.has(low) && !botTokens.has(low) && !GENERIC_USER_NAMES.has(low)) {
          userVerbCounts.set(cand, (userVerbCounts.get(cand) || 0) + 1);
        }
      }
    }
    let bestUser = '';
    let bestCount = 0;
    for (const [nm, cnt] of userVerbCounts.entries()) {
      if (cnt > bestCount) { bestUser = nm; bestCount = cnt; }
    }
    if (bestUser) {
      mainUser = bestUser;
      addNameTokens(excluded, bestUser);
    }
  }

  // Also grab {{user}} aliases anchored to mainUser
  if (mainUser) {
    const userAnchor = new Set();
    addNameTokens(userAnchor, mainUser);
    for (const sm of sysMsgs) {
      extractAnchoredAliases(extractMessageText(sm).slice(0, 12000), excluded, userAnchor);
    }
  }

  return { mainChar, mainUser, excluded };
}

function stripMetaBlocks(raw) {
  let s = String(raw || '');
  s = s.replace(META_STRIP_RE, '\n');
  s = s.replace(/<!--[\s\S]*?-->/g, ' ');
  return s;
}

function cleanAttrSpeaker(val) {
  return String(val || '')
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripToScanLines(noMetaRaw) {
  let s = String(noMetaRaw || '');
  // Convert HTML block tags AND custom dialogue/msg tags into newlines so action beats & quotes separate cleanly
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(
    /<\/?(?:div|p|h[1-6]|li|tr|section|article|header|footer|blockquote|hr|[a-zA-Z][\w:-]*(?:dialogue|speech|msg|message|quote|chat|bubble|line))\b[^>]*>/gi,
    '\n',
  );
  s = s.replace(/<[^>]+>/g, ' ');
  s = s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
  s = s.replace(/[*_`~]+/g, '');
  s = s.replace(/\r\n?/g, '\n');
  return s;
}

function isCleanNpcName(rawName, excludedSet) {
  const clean = String(rawName || '').replace(/\s+/g, ' ').trim();
  if (!clean) return false;
  const fullLow = clean.toLowerCase();
  if (fullLow === 'example text' || fullLow === 'sample text') return false;
  const parts = clean.split(' ');
  if (parts.length < 1 || parts.length > 2) return false;
  for (const p of parts) {
    if (!NAME_PART_FULL_RE.test(p)) return false;
    const low = p.toLowerCase();
    if (EXCLUDED_STOPWORDS.has(low) || excludedSet.has(low)) return false;
  }
  return true;
}

function makeSnippet(text, matchIndex, matchLen, targetName) {
  if (!text) return '';
  let center = matchIndex || 0;
  let span = matchLen || 0;
  if (targetName) {
    const pos = text.indexOf(targetName, Math.max(0, center - 8));
    if (pos >= 0 && pos <= center + span + 24) {
      center = pos;
      span = targetName.length;
    }
  }
  const clean = text.replace(/\s+/g, ' ');
  const start = Math.max(0, center - 24);
  const end = Math.min(clean.length, center + span + 30);
  let slice = clean.slice(start, end).replace(/\s+/g, ' ').trim();
  if (start > 0) slice = `…${slice}`;
  if (end < clean.length) slice = `${slice}…`;
  return slice.slice(0, 84);
}

function scanTextsForNpcs(st, chatKey, textList, excludedSet, tracker) {
  if (!Array.isArray(textList) || !textList.length) {
    tracker.lastScanAt = Date.now();
    tracker.lastScanMsgCount = 0;
    tracker.lastScanFound = 0;
    tracker.lastScanChars = 0;
    return false;
  }

  const manualList = Array.isArray(st.livingWorld.castByChat[chatKey])
    ? st.livingWorld.castByChat[chatKey]
    : [];
  const manualNames = new Set(manualList.map((m) => m.name.toLowerCase()));
  const manualTokens = new Set();
  for (const m of manualList) {
    for (const part of m.name.toLowerCase().split(/\s+/)) {
      if (part.length >= 3) manualTokens.add(part);
    }
  }
  const dismissed = new Set(
    Array.isArray(st.livingWorld.dismissedByChat[chatKey])
      ? st.livingWorld.dismissedByChat[chatKey]
      : [],
  );

  const CUE_RANK = {
    'dialogue tag': 5,
    'speaker tag': 4,
    'texted/called': 3,
    'action beat': 2.5,
    spoke: 2,
    addressed: 1.6,
    mentioned: 1,
  };

  const stats = new Map();
  const bump = (rawName, pts, cue, msgIdx, snippetText) => {
    const name = String(rawName || '').replace(/\s+/g, ' ').trim();
    if (!isCleanNpcName(name, excludedSet)) return;
    const low = name.toLowerCase();
    if (dismissed.has(low) || manualNames.has(low)) return;
    if (!low.includes(' ') && manualTokens.has(low)) return;

    let rec = stats.get(low);
    if (!rec) {
      rec = { name, score: 0, hits: 0, cue, evidence: '', lastIdx: msgIdx };
      stats.set(low, rec);
    }
    rec.score += pts;
    rec.hits += 1;
    if (msgIdx >= rec.lastIdx) rec.lastIdx = msgIdx;
    const cueRank = CUE_RANK[cue] || 1;
    const prevRank = CUE_RANK[rec.cue] || 0;
    const cleanSnip = String(snippetText || '').replace(/\s+/g, ' ').trim().slice(0, 84);
    if (cueRank >= prevRank) {
      rec.cue = cue;
      if (cleanSnip) rec.evidence = cleanSnip;
    } else if (!rec.evidence && cleanSnip) {
      rec.evidence = cleanSnip;
    }
  };

  const reOpenTag = /<([a-zA-Z][\w:-]*)\b([^>]*)>/g;
  const reSpeakerAttr = /\b(speaker|data-speaker|character|char|sender|voice|npc|who|from)\s*=\s*["']([^"'<>]{1,48})["']/i;
  const reNameAttr = /\b(name)\s*=\s*["']([^"'<>]{1,48})["']/i;

  const reHdr = new RegExp(
    `^[\\s—–―\\-=_*•✦✧◆◇▪▸►|¦\\/\\[\\]#()·:▁▂▃▄▅▆▇█▏▎▍▌▋▊▉░▒▓│┃┆┇┊┋║]{0,24}(${FULL_NAME_SRC})[\\s—–―\\-=_*•✦✧◆◇▪▸►|¦\\/\\[\\]#()·:▁▂▃▄▅▆▇█▏▎▍▌▋▊▉░▒▓│┃┆┇┊┋║]{0,28}$`,
  );
  const reCol = new RegExp(`^(${FULL_NAME_SRC})\\s*:\\s*\\S`);
  const reQuoteStart = /^[\s✦✧◆◇•·\-—–―>]*["“]/;
  const reActionSubj = new RegExp(`^(${FULL_NAME_SRC})\\s+([a-z']+)\\b`);

  const reA1 = new RegExp(
    `\\b(?:text|message|call|missed calls?|voicemail|note|email|ping|dm|notification)s?\\s+from\\s+(${FULL_NAME_SRC})\\b`,
    'g',
  );
  const reA2 = new RegExp(`\\b(${FULL_NAME_SRC})\\s+(?:texted|messaged|called|rang|phoned|emailed|pinged)\\b`, 'g');
  const reA3 = new RegExp(`\\b(${FULL_NAME_SRC})['’]s\\s+(?:text|message|call|voicemail|number|contact|phone)\\b`, 'g');
  const reB1 = new RegExp(
    `\\b(${FULL_NAME_SRC})\\s+(?:said|asked|replied|answered|muttered|whispered|yelled|shouted|laughed|chuckled|scoffed|snorted|groaned|sighed|grinned|smirked|snapped|teased|added|chimed|interrupted|offered|warned|reminded|barked|drawled|hummed|nodded|shrugged|leaned|stepped|knocked|waved|handed|passed|tossed|glanced|frowned|walked in|stopped by|dropped by|showed up)\\b`,
    'g',
  );
  const reB2 = new RegExp(
    `["”][^"”]{1,140}["”]\\s*,?\\s*(?:said|asked|muttered|called|teased|added|replied|snapped|whispered|laughed|scoffed)\\s+(${FULL_NAME_SRC})\\b`,
    'g',
  );
  const rePoss = new RegExp(`\\b(${FULL_NAME_SRC})['’]s\\s+([a-z]{2,18})\\b`, 'g');
  const reQuotes = /["“]([^"”]{2,320})["”]/g;
  const reAddrMid = new RegExp(`,\\s*(${NAME_PART_SRC})\\s*(?:[,.!?…—–]|-(?![a-z]))`, 'g');
  const reAddrEnd = new RegExp(`,\\s*(${NAME_PART_SRC})\\s*$`, 'g');
  const reVocative = /\b([A-Z][a-z]{1,14})-(?:ah|ya|ssi|nim|hyung|noona|oppa|unnie|san|kun|chan|sama|senpai|sensei)\b/g;
  const reC1 = new RegExp(
    `\\b(?:tell|told|ask|asked|text|texted|call|called|meet|met|saw|seen|blame|blamed|ignore|ignored|check on|heard from|spoke to|spoke with|talked to|talked with|waiting on|waiting for|away from|toward|towards|beside|behind|near)\\s+(${FULL_NAME_SRC})\\b`,
    'g',
  );

  const checkActionPara = (para, msgIdx) => {
    const sents = para.split(/(?<=[.!?])\s+/);
    for (let si = 0; si < sents.length; si++) {
      const sent = sents[si].trim();
      const ms = sent.match(reActionSubj);
      if (ms && ACTION_BEAT_VERB_RE.test((ms[2] || '').toLowerCase())) {
        bump(ms[1], 2.0, 'action beat', msgIdx, sent.slice(0, 82));
      }
    }
  };

  let totalChars = 0;
  for (let i = 0; i < textList.length; i++) {
    const raw = textList[i];
    const rawStr = typeof raw === 'string' ? raw : raw && raw.text ? raw.text : '';
    const msgName = raw && typeof raw === 'object' && raw.name ? String(raw.name).trim() : '';
    if (msgName) {
      bump(msgName, 3.0, 'speaker tag', i, `${msgName}: (message speaker)`);
    }
    if (!rawStr) continue;

    // 0. Strip reasoning/HUD meta blocks, then extract XML/HTML dialogue tag speaker attrs BEFORE stripping tags!
    const noMeta = stripMetaBlocks(rawStr);
    reOpenTag.lastIndex = 0;
    for (const tm of noMeta.matchAll(reOpenTag)) {
      const tagName = (tm[1] || '').toLowerCase();
      const attrs = tm[2] || '';
      if (!attrs || HTML_SKIP_NAME_TAGS.has(tagName)) continue;

      const sm = attrs.match(reSpeakerAttr);
      if (sm) {
        const cand = cleanAttrSpeaker(sm[2]);
        bump(cand, 3.5, 'dialogue tag', i, `<${tagName} ${sm[1]}="${sm[2]}">`);
        continue;
      }
      if (!HTML_GENERIC_TAGS.has(tagName)) {
        const nm = attrs.match(reNameAttr);
        if (nm) {
          const cand = cleanAttrSpeaker(nm[2]);
          bump(cand, 3.0, 'dialogue tag', i, `<${tagName} ${nm[1]}="${nm[2]}">`);
        }
      }
    }

    const text = stripToScanLines(noMeta);
    if (!text) continue;
    totalChars += text.length;

    const paras = text.split(/\n+/).map((p) => p.trim()).filter(Boolean);

    // 1. Movement / action-beat paragraphs right before/after a quote line (NO "said" needed!)
    for (let pi = 0; pi < paras.length; pi++) {
      if (!reQuoteStart.test(paras[pi])) continue;
      if (pi > 0 && !reQuoteStart.test(paras[pi - 1]) && !paras[pi - 1].startsWith('『')) {
        checkActionPara(paras[pi - 1], i);
      }
      if (
        pi + 1 < paras.length &&
        !reQuoteStart.test(paras[pi + 1]) &&
        !paras[pi + 1].startsWith('『') &&
        !(pi + 2 < paras.length && reQuoteStart.test(paras[pi + 2]))
      ) {
        checkActionPara(paras[pi + 1], i);
      }
    }

    // 2. Stylized speaker headers & line-start `Name:` tags
    for (let li = 0; li < paras.length; li++) {
      const ln = paras[li];
      if (ln.length <= 72) {
        const mh = ln.match(reHdr);
        if (mh) {
          const cand = mh[1];
          const decorated = ln !== cand;
          if (decorated || cand.includes(' ')) {
            bump(cand, cand.includes(' ') ? 3.0 : 2.0, 'speaker tag', i, ln);
            continue;
          }
        }
      }
      const mc = ln.match(reCol);
      if (mc) bump(mc[1], 2.5, 'speaker tag', i, ln);
    }

    // 3. Phone / message / call cues
    reA1.lastIndex = 0;
    for (const m of text.matchAll(reA1)) bump(m[1], 2.5, 'texted/called', i, makeSnippet(text, m.index, m[0].length, m[1]));
    reA2.lastIndex = 0;
    for (const m of text.matchAll(reA2)) bump(m[1], 2.5, 'texted/called', i, makeSnippet(text, m.index, m[0].length, m[1]));
    reA3.lastIndex = 0;
    for (const m of text.matchAll(reA3)) bump(m[1], 2.0, 'texted/called', i, makeSnippet(text, m.index, m[0].length, m[1]));

    // 4. Dialogue tags / spoken action verbs
    reB1.lastIndex = 0;
    for (const m of text.matchAll(reB1)) bump(m[1], 1.5, 'spoke', i, makeSnippet(text, m.index, m[0].length, m[1]));
    reB2.lastIndex = 0;
    for (const m of text.matchAll(reB2)) bump(m[1], 2.0, 'spoke', i, makeSnippet(text, m.index, m[0].length, m[1]));

    // 5. General possessive (`Johnny's line of sight`, `Soap's grin`, skipping contractions)
    rePoss.lastIndex = 0;
    for (const m of text.matchAll(rePoss)) {
      const follower = (m[2] || '').toLowerCase();
      if (NON_POSS_FOLLOWERS.has(follower)) continue;
      bump(m[1], 1.5, 'mentioned', i, makeSnippet(text, m.index, m[0].length, m[1]));
    }

    // 6. Direct address & Korean/Japanese honorific vocatives inside quotes (`"Shut it, Soap."`, `"oi, Chan-ah,"`)
    reQuotes.lastIndex = 0;
    for (const qm of text.matchAll(reQuotes)) {
      const q = qm[1] || '';
      reAddrMid.lastIndex = 0;
      for (const am of q.matchAll(reAddrMid)) bump(am[1], 1.6, 'addressed', i, qm[0]);
      reAddrEnd.lastIndex = 0;
      for (const am2 of q.matchAll(reAddrEnd)) bump(am2[1], 1.6, 'addressed', i, qm[0]);
      reVocative.lastIndex = 0;
      for (const vm of q.matchAll(reVocative)) bump(vm[1], 1.8, 'addressed', i, qm[0]);
    }

    // 7. Social mentions & spatial proximity
    reC1.lastIndex = 0;
    for (const m of text.matchAll(reC1)) bump(m[1], 1.0, 'mentioned', i, makeSnippet(text, m.index, m[0].length, m[1]));
  }

  // Merge standalone first/last name hits (`Johnny`) into full names (`Johnny MacTavish`)
  const fullKeys = Array.from(stats.keys()).filter((k) => k.includes(' '));
  for (const fk of fullKeys) {
    if (!stats.has(fk)) continue;
    const parts = fk.split(' ');
    const first = parts[0];
    const last = parts[parts.length - 1];
    for (const sk of Array.from(stats.keys())) {
      if (sk === fk || sk.includes(' ')) continue;
      if (sk === first || sk === last) {
        const tgt = stats.get(fk);
        const src = stats.get(sk);
        tgt.score += src.score;
        tgt.hits += src.hits;
        if (src.lastIdx > tgt.lastIdx) tgt.lastIdx = src.lastIdx;
        if ((CUE_RANK[src.cue] || 0) > (CUE_RANK[tgt.cue] || 0)) {
          tgt.cue = src.cue;
          tgt.evidence = src.evidence;
        }
        stats.delete(sk);
      }
    }
  }

  const prevAuto = Array.isArray(st.livingWorld.autoByChat[chatKey])
    ? st.livingWorld.autoByChat[chatKey]
    : [];
  const prevByLow = new Map(prevAuto.map((m) => [m.name.toLowerCase(), m]));

  const merged = [];
  const used = new Set();
  for (const prev of prevAuto) {
    if (!isCleanNpcName(prev.name, excludedSet)) continue;
    const low = prev.name.toLowerCase();
    if (dismissed.has(low) || manualNames.has(low)) continue;
    if (!low.includes(' ') && manualTokens.has(low)) continue;
    if (prev.statusLocked) {
      const fresh = stats.get(low);
      merged.push({
        ...prev,
        cue: fresh ? fresh.cue : prev.cue || '',
        evidence: fresh && fresh.evidence ? fresh.evidence : prev.evidence || '',
        hits: fresh ? fresh.hits : prev.hits || 0,
      });
      used.add(low);
    }
  }

  const activeThresholdIdx = Math.max(0, textList.length - 3);
  const candidates = Array.from(stats.values())
    .filter((rec) => rec.score >= 1.5)
    .sort((a, b) => b.score - a.score || b.lastIdx - a.lastIdx);

  for (const rec of candidates) {
    const low = rec.name.toLowerCase();
    if (used.has(low)) continue;
    const prev = prevByLow.get(low);
    const derivedStatus = rec.lastIdx >= activeThresholdIdx ? 'active' : 'offscreen';
    const nextStatus = prev && prev.statusLocked ? prev.status : derivedStatus;
    merged.push({
      id: prev ? prev.id : `auto_${low.replace(/\s+/g, '_')}`,
      name: rec.name,
      tie: prev ? prev.tie || '' : '',
      cue: rec.cue,
      evidence: rec.evidence,
      hits: rec.hits,
      status: nextStatus,
      source: 'auto',
      statusLocked: prev ? Boolean(prev.statusLocked) : false,
    });
    used.add(low);
    if (merged.length >= MAX_AUTO_PER_CHAT) break;
  }

  if (merged.length < MAX_AUTO_PER_CHAT) {
    for (const prev of prevAuto) {
      if (!isCleanNpcName(prev.name, excludedSet)) continue;
      const low = prev.name.toLowerCase();
      if (used.has(low) || dismissed.has(low) || manualNames.has(low)) continue;
      if (!low.includes(' ') && manualTokens.has(low)) continue;
      merged.push({ ...prev, status: 'offscreen' });
      used.add(low);
      if (merged.length >= MAX_AUTO_PER_CHAT) break;
    }
  }

  tracker.lastScanAt = Date.now();
  tracker.lastScanMsgCount = textList.length;
  tracker.lastScanFound = candidates.length;
  tracker.lastScanChars = totalChars;

  const prevSig = JSON.stringify(
    prevAuto.map((m) => [m.name, m.status, m.cue, m.evidence, m.hits, m.statusLocked]),
  );
  const nextSig = JSON.stringify(
    merged.map((m) => [m.name, m.status, m.cue, m.evidence, m.hits, m.statusLocked]),
  );
  if (prevSig !== nextSig) {
    st.livingWorld.autoByChat[chatKey] = merged;
    return true;
  }
  return false;
}

function scanChatForNpcs(st, chatKey, messages, context, tracker) {
  if (!Array.isArray(messages) || !messages.length) return false;
  const nonSystem = messages.filter((m) => m && String(m.role || '').toLowerCase() !== 'system');
  if (!nonSystem.length) return false;

  const recentSlice = nonSystem.slice(-24).map((m) => ({
    text: extractMessageText(m).slice(0, 6000),
    name: m && m.name ? String(m.name).trim().slice(0, 48) : '',
  }));
  const { mainChar, mainUser, excluded } = detectIdentitiesAndExcluded(messages, context);

  tracker.lastMainChar = mainChar;
  tracker.lastMainUser = mainUser;
  tracker.autoExcludedChars = Array.from(excluded).slice(0, 16);
  tracker.cachedTexts = recentSlice;
  tracker.cachedExcluded = Array.from(excluded);

  if (!st.livingWorld.autoDetectNpcs) return false;
  return scanTextsForNpcs(st, chatKey, recentSlice, excluded, tracker);
}

function computeDiceWeights(sceneMode, cast, lastPulseKind, quietGuard) {
  if (quietGuard && sceneMode === 'quiet') {
    return {
      held: true,
      raw: { voices: 0, contact: 0, pivot: 0, npc_char: 0 },
      pct: { voices: 0, contact: 0, pivot: 0, npc_char: 0 },
    };
  }

  let base;
  switch (sceneMode) {
    case 'public':
      base = { voices: 35, npc_char: 35, pivot: 20, contact: 10 };
      break;
    case 'transit':
      base = { voices: 35, pivot: 30, contact: 20, npc_char: 15 };
      break;
    case 'idle':
      base = { pivot: 38, contact: 34, npc_char: 16, voices: 12 };
      break;
    default:
      base = { voices: 25, contact: 25, pivot: 25, npc_char: 25 };
      break;
  }

  const hasActive = cast.some((m) => m.status === 'active');
  const hasOffscreen = cast.some((m) => m.status === 'offscreen');
  if (hasActive) base.npc_char += 15;
  if (hasOffscreen) base.contact += 12;

  if (lastPulseKind && base[lastPulseKind] !== undefined) {
    base[lastPulseKind] = Math.max(2, Math.round(base[lastPulseKind] * 0.25));
  }

  const total = VALID_PULSE_KINDS.reduce((acc, k) => acc + base[k], 0) || 1;
  const pct = {};
  let sumPct = 0;
  for (let i = 0; i < VALID_PULSE_KINDS.length; i++) {
    const k = VALID_PULSE_KINDS[i];
    if (i === VALID_PULSE_KINDS.length - 1) {
      pct[k] = Math.max(0, 100 - sumPct);
    } else {
      const p = Math.round((base[k] / total) * 100);
      pct[k] = p;
      sumPct += p;
    }
  }

  return { held: false, raw: base, pct };
}

function rollWeightedPulse(sceneMode, cast, lastPulseKind, quietGuard) {
  const weights = computeDiceWeights(sceneMode, cast, lastPulseKind, quietGuard);
  if (weights.held) return null;
  const total = VALID_PULSE_KINDS.reduce((acc, k) => acc + weights.raw[k], 0);
  if (total <= 0) return 'voices';
  let r = Math.random() * total;
  for (const k of VALID_PULSE_KINDS) {
    r -= weights.raw[k];
    if (r <= 0) return k;
  }
  return VALID_PULSE_KINDS[0];
}

function getAutoTriggerChance(turnCount, sceneMode) {
  const bonus = sceneMode === 'public' ? 0.12 : 0;
  if (turnCount < 2) return 0;
  if (turnCount === 2) return Math.min(0.65, 0.25 + bonus);
  if (turnCount === 3) return Math.min(0.85, 0.5 + bonus);
  if (turnCount === 4) return Math.min(0.95, 0.75 + bonus);
  return 1.0;
}

function formatCastList(members) {
  return members
    .map((m) => {
      if (!m.tie) return m.name;
      return `${m.name} (${m.tie})`;
    })
    .join('; ');
}

function buildSceneCastBlock(lw, chatKey, sceneMode) {
  if (!lw.worldEnabled || !lw.includeCast) return '';
  if (lw.quietGuard && sceneMode === 'quiet') return '';

  const cast = getCombinedCast(lw, chatKey);
  if (!cast.length) return '';
  const active = cast.filter((m) => m.status === 'active');
  const offscreen = cast.filter((m) => m.status === 'offscreen');
  if (!active.length && !offscreen.length) return '';

  const lines = [];
  if (active.length) {
    lines.push(`- In-play/nearby ties: ${formatCastList(active)}.`);
  }
  if (offscreen.length) {
    lines.push(
      `- Off-screen ties (may text, call, or come up organically): ${formatCastList(offscreen)}.`,
    );
  }
  return `[Scene Cast — recurring people in this chat's world; keep their own voices & agendas:]\n${lines.join('\n')}`;
}

function buildPulseBlock(kind, sceneMode, lw, chatKey) {
  const cast = getCombinedCast(lw, chatKey);
  const activeNames = cast.filter((m) => m.status === 'active').map((m) => m.name);
  const offNames = cast.filter((m) => m.status === 'offscreen').map((m) => m.name);
  const activeHint = activeNames.length ? ` (e.g., ${activeNames.slice(0, 3).join(', ')})` : '';
  const offHint = offNames.length ? ` (e.g., ${offNames.slice(0, 3).join(', ')})` : '';

  const isManualInQuiet = lw.quietGuard && sceneMode === 'quiet';

  let body = '';
  switch (kind) {
    case 'voices':
      body = isManualInQuiet
        ? 'Keep the private room undisturbed, but let one faint ambient sound drift past outside the door/window—a muffled voice in the hall or street—with a single short quoted fragment.'
        : 'Do NOT compress nearby people into vague summaries like "quiet murmurs" or "people chatted." Slip in 1-2 concrete overheard fragments from distinct people nearby, each with a quick visual tag and a short quoted line (mid-thought feels real). Invent fresh strangers and words; keep them passing texture unless {{char}} or {{user}} reacts.';
      break;

    case 'contact':
      body = `Slip in one small sign that life keeps moving off-screen: a buzzing phone with a short quoted text preview, a missed call, a reminder, or an errand ping from someone {{char}} knows${offHint || activeHint}. Have {{char}} react naturally—groaning, muttering, brushing it off, or mentioning who it is.`;
      break;

    case 'pivot':
      body = isManualInQuiet
        ? 'Give {{char}} one unprompted, low-pressure impulse that fits their personality and the private mood—getting water or food, or pitching a casual spot to hit later/tomorrow—without railroading {{user}}.'
        : 'Give {{char}} one unprompted, personality-true urge to shift momentum—suggesting a nearby spot, stepping outside for air/coffee/food, pulling {{user}} down a side street, or pitching an impulse plan. Keep it natural—an offer or small action, not railroading {{user}}.';
      break;

    case 'npc_char':
      if (activeNames.length) {
        body = `Let one of {{char}}'s active ties${activeHint} cross paths with the scene and speak directly TO {{char}}—not solely {{user}}—with a distinct cadence, one crisp quoted line (teasing, questioning, interrupting, or dropping a dry comment in front of {{user}}), then return to their own business.`;
      } else {
        body =
          'Bring in one minor NPC—regular, coworker, neighbor, or familiar staff member—who speaks directly TO {{char}}, not solely {{user}}. Give them a distinct tone and one crisp quoted line aimed at {{char}} (teasing, asking, interrupting, or dry commentary), then let them drift back to their own business.';
      }
      break;
  }

  return `[World Beat — ${PULSE_LABELS[kind]}; weave in 1 crisp beat naturally without mentioning instructions:]\n- ${body}`;
}

function buildDialsBlock(st) {
  const lines = [];
  for (const id of st.activeDials) {
    const def = DIAL_MAP.get(id) || st.customDials.find((d) => d.id === id);
    if (def) lines.push(`- ${def.instruction}`);
  }
  const cleanWhisper = String(st.whisper || '').trim();
  if (cleanWhisper) {
    lines.push(`- ${cleanWhisper}`);
  }
  if (!lines.length) return '';
  return `[Silent Director — direction for this reply; follow naturally without mentioning or acknowledging these instructions:]\n${lines.join('\n')}`;
}

function buildAntiSlopBlock(cfg) {
  if (!cfg.enabled) return '';

  const rules = [];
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

function buildQuietHoldNote() {
  return '[Scene Boundary: This is a private/bedroom scene. Do NOT interrupt with phone calls, texts, knocks, crowds, or NPCs looking for {{user}} or {{char}}.]';
}


function detectChemistryTriggers(messages, sceneMode) {
  const out = {
    public: sceneMode === 'public' || sceneMode === 'transit',
    privateScene: sceneMode === 'quiet',
    affection: false,
    intimate: false,
    tension: false,
  };
  if (!Array.isArray(messages) || messages.length === 0) return out;
  const nonSystem = messages.filter((m) => m && String(m.role || '').toLowerCase() !== 'system');
  if (!nonSystem.length) return out;

  const recent2 = nonSystem.slice(-2).map(extractMessageText).join(' ');
  const lastMsg = nonSystem.slice(-1).map(extractMessageText).join(' ');
  const lastUser = nonSystem.filter((m) => String(m.role || '').toLowerCase() === 'user').slice(-1).map(extractMessageText).join(' ');
  const affText = `${lastUser} ${lastMsg}`;

  AFFECTION_RE.lastIndex = 0;
  INTIMATE_SCENE_RE.lastIndex = 0;
  TENSION_SCENE_RE.lastIndex = 0;

  out.affection = Boolean(AFFECTION_RE.test(affText));
  out.intimate = Boolean(INTIMATE_SCENE_RE.test(recent2));
  out.tension = Boolean(TENSION_SCENE_RE.test(recent2));
  if (out.intimate) out.privateScene = true;
  return out;
}

function buildChemistryBlock(chem, triggers, isPreview) {
  if (!chem || chem.bond === 'off') return '';

  const lines = [];
  if (chem.bond === 'established') {
    lines.push(
      'Relationship baseline: ESTABLISHED bond with {{user}}—shared history, trust, and mutual affection already exist. Any stoic, gruff, or guarded traits are directed outward, NOT as coldness, annoyance, snapping, or brick-walling toward {{user}}.',
    );
  } else if (chem.bond === 'soft_spot') {
    lines.push(
      'Relationship baseline: {{char}} has a clear SOFT SPOT for {{user}}. Keep core personality (dry, tough, masked, or reserved) around everyone else, while letting patience, attention, and unmistakable fondness come through specifically with {{user}}.',
    );
  } else if (chem.bond === 'wary') {
    lines.push(
      'Relationship baseline: guarded/wary stage—keep distance realistically without resorting to cartoonish cruelty, contempt, or flat robotic rudeness; allow subtle intrigue and attentive observation.',
    );
  }

  if (chem.warmth === 'subtle') {
    lines.push(
      'Warmth register (Subtle): express care through low voice, dry humor that never bites, lingering contact/glances, and quiet protectiveness rather than gushy speeches.',
    );
  } else if (chem.warmth === 'open') {
    lines.push(
      'Warmth register (Open): visibly warm, verbally attentive, physically responsive, and openly fond toward {{user}}.',
    );
  } else {
    lines.push(
      'Warmth register (Balanced): genuine warmth, easy closeness, and mutual teasing sit comfortably alongside {{char}}\'s core traits.',
    );
  }

  if (chem.privateSplit) {
    if (triggers.privateScene) {
      lines.push(
        'Scene shift (Private): armor drops noticeably in private—softer cadence, lower guard, real vulnerability and warmth.',
      );
    } else if (triggers.public) {
      lines.push(
        'Scene shift (Public): keep {{char}}\'s outer mask/composure toward bystanders while slipping small private tells meant only for {{user}} (quiet voice, grounding glance/touch, softer patience).',
      );
    } else if (isPreview) {
      lines.push('Public/private split active: outer mask in public with private tells for {{user}}; softer behind closed doors.');
    }
  }

  if (chem.reciprocate && (triggers.affection || isPreview)) {
    lines.push(
      'Affection rule: when {{user}} kisses, hugs, touches, or moves close, reciprocate mutually and actively—never stiffly stand still or passively "let" them kiss. Kiss back, tilt/lean in, place hands intentionally, and let breath/posture respond in character.',
    );
  }

  if (chem.banterNotCruel && (triggers.tension || isPreview)) {
    lines.push(
      'Banter rule: keep friction or teasing sharp and in-character without crossing into belittling, contempt, cold dismissal, or hostile shutdowns toward {{user}}.',
    );
  }

  if (chem.nsfwMatch && (triggers.intimate || isPreview)) {
    lines.push(
      'Intimacy pace-match: mirror the exact emotional tone, tenderness, or heat {{user}} wrote. Do NOT auto-escalate into unsolicited breeding/impregnation fixation, copy-paste rough dom scripts, degrading pet names, or generic possessive-alpha flips unless {{user}} introduces them first.',
    );
  }

  for (const tid of chem.tells || []) {
    const def = TELL_MAP.get(tid);
    if (def) lines.push(def.instruction);
  }
  if (chem.customTell) {
    lines.push(chem.customTell);
  }

  if (!lines.length) return '';
  return `[Bond & Chemistry — ${BOND_LABELS[chem.bond]}; keep {{char}} recognizable while honoring how they actually treat {{user}}:]\n${lines.map((l) => `- ${l}`).join('\n')}`;
}

function buildVarietyBlock(variety, tracker, activeAngleIdx, isPreview) {
  const lines = [];
  const quickFixes = Array.isArray(tracker.quickFixes) ? tracker.quickFixes : [];
  for (const qid of quickFixes) {
    const txt = QUICK_FIX_MAP.get(qid);
    if (txt) lines.push(txt);
  }

  if (variety && variety.skipObvious) {
    lines.push(
      'Skip first instinct: discard the single most predictable, high-probability opening joke, label, or canned quip (e.g., generic throwaway remarks) and commit to a fresher, character-specific second-choice reaction and phrasing.',
    );
  }

  if (activeAngleIdx !== null && activeAngleIdx !== undefined && VARIETY_ANGLES[activeAngleIdx]) {
    const ang = VARIETY_ANGLES[activeAngleIdx];
    lines.push(`Opening angle (${ang.label}): ${ang.instruction}`);
  } else if (isPreview && variety && variety.rotateRegen) {
    lines.push('Auto-Rotate Regen: ON — automatically switches opening angle on every regenerate/swipe.');
  }

  if (variety && Array.isArray(variety.mutePhrases) && variety.mutePhrases.length > 0) {
    lines.push(
      `Do NOT repeat these stuck phrases or close variations: ${variety.mutePhrases.map((p) => `"${p}"`).join(', ')}.`,
    );
  }

  if (!lines.length) return '';
  return `[Freshness & Variety — break repetitive phrasing & predictable defaults:]\n${lines.map((l) => `- ${l}`).join('\n')}`;
}

function buildDirective(st, chatKey, pulseToInject, sceneMode, isPreview, activeAngleIdx) {
  const lw = st.livingWorld;
  const tracker = getTracker(st, chatKey);
  const dialsText = buildDialsBlock(st);
  const castText = buildSceneCastBlock(lw, chatKey, sceneMode);
  const pulseText = pulseToInject ? buildPulseBlock(pulseToInject, sceneMode, lw, chatKey) : '';
  const slopText = buildAntiSlopBlock(st.antiSlop);
  const chem = getChatChemistry(st, chatKey);
  const chemText = buildChemistryBlock(chem, tracker.lastChemTriggers || {}, isPreview);
  const varAngle = isPreview
    ? tracker.queuedAngle !== null
      ? tracker.queuedAngle
      : tracker.lastAngleIdx
    : activeAngleIdx;
  const varText = buildVarietyBlock(st.variety || DEFAULT_VARIETY, tracker, varAngle, isPreview);
  const quietHold = lw.worldEnabled && lw.quietGuard && sceneMode === 'quiet' && !pulseToInject ? buildQuietHoldNote() : '';

  // Put Chemistry, Dials, Pulse, and Variety close to the end for strong recency weight on Gemini Neon
  const parts = [quietHold, castText, slopText, chemText, dialsText, pulseText, varText].filter(Boolean);

  if (isPreview && !pulseToInject && lw.worldEnabled && lw.autoPulse) {
    const tracker = getTracker(st, chatKey);
    const cast = getCombinedCast(lw, chatKey);
    if (lw.quietGuard && sceneMode === 'quiet') {
      parts.push('[World Dice: PAUSED — Bedroom / Quiet Mode blocks all interruptions here.]');
    } else if (lw.intervalMode === 'auto') {
      const chance = Math.round(getAutoTriggerChance(tracker.turnCount + 1, sceneMode) * 100);
      const weights = computeDiceWeights(sceneMode, cast, tracker.lastPulseKind, lw.quietGuard);
      const top = VALID_PULSE_KINDS.map((k) => `${PULSE_LABELS[k]} ${weights.pct[k]}%`).join(' · ');
      parts.push(`[World Dice Preview (${SCENE_LABELS[sceneMode]}): ~${chance}% chance next reply | ${top}]`);
    } else {
      const turnsLeft = Math.max(1, lw.interval - tracker.turnCount);
      const weights = computeDiceWeights(sceneMode, cast, tracker.lastPulseKind, lw.quietGuard);
      const top = VALID_PULSE_KINDS.map((k) => `${PULSE_LABELS[k]} ${weights.pct[k]}%`).join(' · ');
      parts.push(
        `[World Dice Preview (${SCENE_LABELS[sceneMode]}): rolls in ${turnsLeft} ${turnsLeft === 1 ? 'reply' : 'replies'} | ${top}]`,
      );
    }
  }

  const inj = normalizeInjectPrefs(st.injectPrefs);
  const rawJoined = parts.join('\n\n');
  const expanded = expandMacros(rawJoined, tracker, inj.autoNames);
  const finalText = formatInjectedText(expanded, inj.wrapMode);

  return {
    text: finalText,
    hasDials: Boolean(dialsText),
    hasCast: Boolean(castText),
    hasPulse: Boolean(pulseText),
    hasQuietHold: Boolean(quietHold),
    hasAntiSlop: Boolean(slopText),
    hasChemistry: Boolean(chemText),
    hasVariety: Boolean(varText),
  };
}

function buildPreview(st, chatKey) {
  const ck = chatKey || st.lastChatKey || '__default_chat__';
  const tracker = getTracker(st, ck);
  const pulsePreviewKind = tracker.forcePulse ? tracker.forcedKind || 'voices' : null;
  return buildDirective(st, ck, pulsePreviewKind, tracker.lastSceneMode, true).text;
}

function serializeState(st, chatKey) {
  const ck = chatKey || st.lastChatKey || '__default_chat__';
  const lw = st.livingWorld;
  const tracker = getTracker(st, ck);
  const combinedCast = getCombinedCast(lw, ck);
  const dismissedNames = Array.isArray(lw.dismissedByChat[ck]) ? [...lw.dismissedByChat[ck]] : [];
  const weights = computeDiceWeights(
    tracker.lastSceneMode,
    combinedCast,
    tracker.lastPulseKind,
    lw.quietGuard,
  );
  const turnsLeft = Math.max(1, lw.interval - tracker.turnCount);
  const nextChancePct =
    lw.quietGuard && tracker.lastSceneMode === 'quiet'
      ? 0
      : lw.intervalMode === 'auto'
        ? Math.round(getAutoTriggerChance(tracker.turnCount + 1, tracker.lastSceneMode) * 100)
        : tracker.turnCount + 1 >= lw.interval
          ? 100
          : 0;

  return {
    backendVersion: BACKEND_VERSION,
    chatKey: ck,
    chatLabel: (lw.chatMeta[ck] && lw.chatMeta[ck].label) || '',
    activeDials: [...st.activeDials],
    whisper: st.whisper,
    sticky: st.sticky,
    injectPrefs: normalizeInjectPrefs(st.injectPrefs),
    customDials: st.customDials.map((d) => ({ ...d })),
    antiSlop: {
      enabled: st.antiSlop.enabled,
      level: st.antiSlop.level,
      customBans: [...st.antiSlop.customBans],
    },
    livingWorld: {
      worldEnabled: lw.worldEnabled,
      autoPulse: lw.autoPulse,
      intervalMode: lw.intervalMode,
      interval: lw.interval,
      quietGuard: lw.quietGuard,
      includeCast: lw.includeCast,
      autoDetectNpcs: lw.autoDetectNpcs,
      cast: combinedCast.map((m) => ({ ...m })),
      dismissedCount: dismissedNames.length,
      dismissedNames,
    },
    scanStatus: {
      lastScanAt: tracker.lastScanAt,
      msgCount: tracker.lastScanMsgCount,
      foundCount: tracker.lastScanFound,
      charsCount: tracker.lastScanChars || 0,
      mainChar: tracker.lastMainChar || '',
      mainUser: tracker.lastMainUser || '',
      excludedCount: (tracker.autoExcludedChars || []).length,
      canRescan: Array.isArray(tracker.cachedTexts) && tracker.cachedTexts.length > 0,
    },
    chemistry: getChatChemistry(st, ck),
    chemistryStatus: { ...(tracker.lastChemTriggers || { public: false, privateScene: false, affection: false, intimate: false, tension: false }) },
    variety: {
      skipObvious: Boolean(st.variety && st.variety.skipObvious),
      rotateRegen: Boolean(st.variety && st.variety.rotateRegen),
      mutePhrases: st.variety && Array.isArray(st.variety.mutePhrases) ? [...st.variety.mutePhrases] : [],
    },
    varietyStatus: {
      retryStep: tracker.retryStep || 0,
      queuedAngle: tracker.queuedAngle !== undefined ? tracker.queuedAngle : null,
      lastAngleIdx: tracker.lastAngleIdx !== undefined ? tracker.lastAngleIdx : null,
      angleCount: VARIETY_ANGLES.length,
      quickFixes: Array.isArray(tracker.quickFixes) ? [...tracker.quickFixes] : [],
    },
    pulseStatus: {
      turnCount: tracker.turnCount,
      intervalMode: lw.intervalMode,
      interval: lw.interval,
      turnsLeft,
      nextChancePct,
      forcePulse: tracker.forcePulse,
      forcedKind: tracker.forcedKind,
      lastPulseKind: tracker.lastPulseKind,
      lastRollReason: tracker.lastRollReason,
      lastSceneMode: tracker.lastSceneMode,
      heldByQuiet: lw.quietGuard && tracker.lastSceneMode === 'quiet',
      dicePct: weights.pct,
      diceHeld: weights.held,
    },
  };
}

function replyTo(payload, userId, frontendSessionId) {
  const opts = frontendSessionId ? { frontendSessionId } : undefined;
  spindle.sendToFrontend(payload, userId, opts);
}

// Prompt interceptor: reads chat, auto-detects recurring NPCs, respects Bedroom/Quiet Mode, throws Smart World Dice
spindle.registerInterceptor(async (messages, context) => {
  const targetUserId = context && context.userId ? String(context.userId) : undefined;
  const st = await ensureState(targetUserId);
  const chatKey = resolveChatKey(context, st);

  if (st.lastFrontendHint && Date.now() - st.lastFrontendHintAt < 180000) {
    if (st.lastFrontendHint !== chatKey) {
      const merged = mergeChatBucket(st, st.lastFrontendHint, chatKey);
      st.hintToChatKey.set(st.lastFrontendHint, chatKey);
      if (merged) {
        await persistLivingWorld(st.livingWorld, targetUserId, chatKey);
        await persistChemistry(st.chemistryByChat, targetUserId);
      }
    }
  }

  const chatChanged = st.lastChatKey !== chatKey;
  st.lastChatKey = chatKey;
  const charLabel = context && (context.characterName || context.charName || '');
  touchChatMeta(st, chatKey, charLabel);

  const tracker = getTracker(st, chatKey);
  const lw = st.livingWorld;

  const genType = String((context && context.generationType) || '').toLowerCase();
  const isDryRun =
    genType === 'dry_run' ||
    genType === 'impersonate' ||
    genType === 'quiet' ||
    Boolean(context && context.dryRun);
  const isRetry = genType === 'regenerate' || genType === 'swipe';

  let shouldPersistWorld = false;
  let shouldPushState = chatChanged;

  // 1. Cache texts & auto-detect recurring NPCs from this chat (0 extra API calls)
  if (!isDryRun) {
    const npcChanged = scanChatForNpcs(st, chatKey, messages, context, tracker);
    if (npcChanged) {
      shouldPersistWorld = true;
    }
    shouldPushState = true;
  }

  // 2. Read current scene mode (quiet / public / transit / idle / neutral) + Chemistry triggers
  const sceneMode = detectSceneMode(messages);
  const quietHeld = lw.quietGuard && sceneMode === 'quiet';
  if (!isDryRun && tracker.lastSceneMode !== sceneMode) {
    tracker.lastSceneMode = sceneMode;
    shouldPushState = true;
  }
  tracker.heldByQuiet = quietHeld;
  const chemTriggers = detectChemistryTriggers(messages, sceneMode);
  const prevTrigSig = JSON.stringify(tracker.lastChemTriggers || {});
  if (JSON.stringify(chemTriggers) !== prevTrigSig) {
    tracker.lastChemTriggers = chemTriggers;
    shouldPushState = true;
  }

  // Compute active Variety opening angle for this generation
  let activeAngleIdx = null;
  if (!isDryRun) {
    if (tracker.queuedAngle !== null && tracker.queuedAngle !== undefined) {
      activeAngleIdx = tracker.queuedAngle % VARIETY_ANGLES.length;
      tracker.lastAngleIdx = activeAngleIdx;
      tracker.retryStep = (activeAngleIdx + 1) % VARIETY_ANGLES.length;
      tracker.queuedAngle = null;
      shouldPushState = true;
    } else if (isRetry && st.variety && st.variety.rotateRegen) {
      activeAngleIdx = (tracker.retryStep || 0) % VARIETY_ANGLES.length;
      tracker.lastAngleIdx = activeAngleIdx;
      tracker.retryStep = (activeAngleIdx + 1) % VARIETY_ANGLES.length;
      shouldPushState = true;
    } else if (!isRetry) {
      if (tracker.retryStep !== 0 || tracker.lastAngleIdx !== null) {
        tracker.retryStep = 0;
        tracker.lastAngleIdx = null;
        shouldPushState = true;
      }
    }
  }

  const combinedCast = getCombinedCast(lw, chatKey);
  const hasManualWorldDial = st.activeDials.some((id) => WORLD_DIAL_IDS.has(id));

  // 3. Throw Smart Dice (or honor manual override / Bedroom hold)
  let pulseToInject = null;
  let consumedDials = false;

  if (tracker.forcePulse) {
    pulseToInject =
      tracker.forcedKind ||
      rollWeightedPulse(sceneMode, combinedCast, tracker.lastPulseKind, false) ||
      'voices';
    if (!isDryRun) {
      tracker.lastPulseKind = pulseToInject;
      tracker.lastRollReason = tracker.forcedKind ? 'manual' : `dice (${SCENE_LABELS[sceneMode]})`;
      tracker.lastFiredTurn = 0;
      tracker.forcePulse = false;
      tracker.forcedKind = null;
      tracker.turnCount = 0;
      shouldPushState = true;
    }
  } else if (isRetry && tracker.turnCount === 0 && tracker.lastPulseKind && tracker.lastFiredTurn >= 0) {
    pulseToInject = quietHeld ? null : tracker.lastPulseKind;
  } else if (lw.worldEnabled && lw.autoPulse) {
    if (quietHeld) {
      if (!isDryRun) shouldPushState = true;
    } else if (hasManualWorldDial) {
      if (!isDryRun && !isRetry) {
        tracker.turnCount = 0;
        shouldPushState = true;
      }
    } else if (!isDryRun && !isRetry) {
      tracker.turnCount += 1;
      const shouldRoll =
        lw.intervalMode === 'auto'
          ? Math.random() < getAutoTriggerChance(tracker.turnCount, sceneMode)
          : tracker.turnCount >= lw.interval;

      if (shouldRoll) {
        const rolled = rollWeightedPulse(sceneMode, combinedCast, tracker.lastPulseKind, lw.quietGuard);
        if (rolled) {
          pulseToInject = rolled;
          tracker.lastPulseKind = rolled;
          tracker.lastRollReason = `${SCENE_LABELS[sceneMode]} dice`;
          tracker.lastFiredTurn = tracker.turnCount;
          tracker.turnCount = 0;
        }
      }
      shouldPushState = true;
    }
  }

  const built = buildDirective(st, chatKey, pulseToInject, sceneMode, false, activeAngleIdx);

  if (!isDryRun && !st.sticky && built.hasDials) {
    st.activeDials = [];
    st.whisper = '';
    consumedDials = true;
    shouldPushState = true;
  }
  if (!isDryRun && Array.isArray(tracker.quickFixes) && tracker.quickFixes.length > 0) {
    tracker.quickFixes = [];
    consumedDials = true;
    shouldPushState = true;
  }

  if (shouldPersistWorld) {
    await persistLivingWorld(lw, targetUserId, chatKey);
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

  const inj = normalizeInjectPrefs(st.injectPrefs);
  const nextMessages = Array.isArray(messages) ? [...messages] : [];
  let insertIdx = 0;

  if (inj.sendAs === 'attach') {
    let lastUserIdx = -1;
    for (let i = nextMessages.length - 1; i >= 0; i--) {
      if (nextMessages[i] && String(nextMessages[i].role || '').toLowerCase() === 'user') {
        lastUserIdx = i;
        break;
      }
    }
    if (lastUserIdx >= 0) {
      const targetMsg = { ...nextMessages[lastUserIdx] };
      if (typeof targetMsg.content === 'string') {
        targetMsg.content = targetMsg.content.trimEnd()
          ? `${targetMsg.content.trimEnd()}\n\n${built.text}`
          : built.text;
      } else if (Array.isArray(targetMsg.content)) {
        targetMsg.content = [
          ...targetMsg.content,
          { type: 'text', text: `\n\n${built.text}` },
        ];
      } else {
        targetMsg.content = built.text;
      }
      nextMessages[lastUserIdx] = targetMsg;
      insertIdx = lastUserIdx;
    } else {
      const injected = { role: 'user', content: built.text };
      insertIdx = inj.depth === 0 ? nextMessages.length : (nextMessages.length > 0 ? nextMessages.length - 1 : 0);
      nextMessages.splice(insertIdx, 0, injected);
    }
  } else {
    const role = inj.sendAs === 'user' ? 'user' : 'system';
    const injected = { role, content: built.text };
    insertIdx = inj.depth === 0 ? nextMessages.length : (nextMessages.length > 0 ? nextMessages.length - 1 : 0);
    nextMessages.splice(insertIdx, 0, injected);
  }

  const labelParts = [];
  if (built.hasQuietHold) labelParts.push('Bedroom Mode (Hold)');
  if (built.hasDials) labelParts.push('Silent Director');
  if (built.hasPulse) labelParts.push(`Beat: ${PULSE_LABELS[pulseToInject]}`);
  else if (built.hasCast) labelParts.push('Scene Cast');
  if (built.hasChemistry) labelParts.push('Chemistry');
  if (built.hasVariety) labelParts.push('Variety');
  if (built.hasAntiSlop) labelParts.push('Anti-Slop');

  const modeTag =
    inj.sendAs === 'attach'
      ? `Attach${inj.wrapMode === 'ooc' ? ' · OOC' : ''}`
      : `${inj.sendAs === 'user' ? 'User' : 'System'}${inj.wrapMode === 'ooc' ? ' · OOC' : ''} · D${inj.depth}`;

  return {
    messages: nextMessages,
    breakdown: [
      {
        messageIndex: insertIdx,
        name: `${labelParts.join(' + ') || 'Silent Director'} [${modeTag}]`,
      },
    ],
  };
}, 90);

spindle.onFrontendMessage(async (payload, userId, frontendSessionId) => {
  if (!payload || typeof payload !== 'object' || !payload.type) return;
  const reqId = payload.reqId;

  const ok = (data) =>
    replyTo({ type: 'sd_res', reqId, ok: true, data }, userId, frontendSessionId);
  const fail = (err) => {
    const message = err instanceof Error ? err.message : String(err);
    spindle.log?.error?.(`[Silent Director] ${payload.type} failed:`, err);
    replyTo({ type: 'sd_res', reqId, ok: false, error: message }, userId, frontendSessionId);
  };

  try {
    const st = await ensureState(userId);
    if (payload.chatHint) {
      st.lastFrontendHint = cleanChatId(payload.chatHint);
      st.lastFrontendHintAt = Date.now();
    }
    const ck = resolveFrontendChatKey(st, payload.chatHint);
    const lw = st.livingWorld;

    switch (payload.type) {
      case 'sd_get': {
        ok({ state: serializeState(st, ck), preview: buildPreview(st, ck) });
        break;
      }

      case 'sd_set_dials': {
        if (Array.isArray(payload.activeDials)) {
          const customIds = new Set(st.customDials.map((d) => d.id));
          st.activeDials = Array.from(
            new Set(
              payload.activeDials
                .map(String)
                .filter((id) => DIAL_MAP.has(id) || customIds.has(id)),
            ),
          );
        }
        if (typeof payload.whisper === 'string') {
          st.whisper = payload.whisper.slice(0, 280);
        }
        if (typeof payload.sticky === 'boolean') {
          st.sticky = payload.sticky;
        }
        await persistDirectorPrefs(st, userId);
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
        const newDial = {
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
        if (st.sticky) await persistDirectorPrefs(st, userId);
        ok({ state: serializeState(st, ck), preview: buildPreview(st, ck) });
        break;
      }

      case 'sd_clear_dials': {
        st.activeDials = [];
        st.whisper = '';
        const t = getTracker(st, ck);
        t.forcePulse = false;
        t.forcedKind = null;
        t.quickFixes = [];
        t.queuedAngle = null;
        await persistDirectorPrefs(st, userId);
        ok({ state: serializeState(st, ck), preview: buildPreview(st, ck) });
        break;
      }

      case 'sd_set_living_world': {
        const raw = payload.livingWorld || {};
        lw.worldEnabled = typeof raw.worldEnabled === 'boolean' ? raw.worldEnabled : lw.worldEnabled;
        lw.autoPulse = typeof raw.autoPulse === 'boolean' ? raw.autoPulse : lw.autoPulse;
        if (raw.intervalMode === 'auto' || raw.intervalMode === 'fixed') {
          lw.intervalMode = raw.intervalMode;
        }
        if (raw.interval !== undefined) lw.interval = clampInterval(raw.interval);
        lw.quietGuard = typeof raw.quietGuard === 'boolean' ? raw.quietGuard : lw.quietGuard;
        lw.includeCast = typeof raw.includeCast === 'boolean' ? raw.includeCast : lw.includeCast;
        lw.autoDetectNpcs =
          typeof raw.autoDetectNpcs === 'boolean' ? raw.autoDetectNpcs : lw.autoDetectNpcs;

        const t = getTracker(st, ck);
        if (lw.intervalMode === 'fixed' && t.turnCount >= lw.interval) {
          t.turnCount = lw.interval - 1;
        }
        touchChatMeta(st, ck);
        await persistLivingWorld(lw, userId, ck);
        ok({ state: serializeState(st, ck), preview: buildPreview(st, ck) });
        break;
      }

      case 'sd_force_pulse': {
        const t = getTracker(st, ck);
        const validSet = new Set(VALID_PULSE_KINDS);
        const reqKind =
          typeof payload.kind === 'string' && validSet.has(payload.kind)
            ? payload.kind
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
        const status =
          payload.status === 'active' || payload.status === 'offscreen' || payload.status === 'muted'
            ? payload.status
            : 'offscreen';
        if (!name) throw new Error('A character/NPC name is required.');

        const manual = Array.isArray(lw.castByChat[ck]) ? [...lw.castByChat[ck]] : [];
        const low = name.toLowerCase();
        const existingIdx = manual.findIndex((m) => m.name.toLowerCase() === low);
        if (existingIdx >= 0) {
          manual[existingIdx] = {
            ...manual[existingIdx],
            name,
            tie,
            status,
            source: 'manual',
            cue: '',
            evidence: '',
            statusLocked: true,
          };
        } else {
          manual.push({
            id: `npc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name,
            tie,
            cue: '',
            evidence: '',
            hits: 0,
            status,
            source: 'manual',
            statusLocked: true,
          });
        }
        lw.castByChat[ck] = manual.slice(0, MAX_MANUAL_PER_CHAT);

        if (Array.isArray(lw.autoByChat[ck])) {
          lw.autoByChat[ck] = lw.autoByChat[ck].filter((m) => m.name.toLowerCase() !== low);
        }
        if (Array.isArray(lw.dismissedByChat[ck])) {
          lw.dismissedByChat[ck] = lw.dismissedByChat[ck].filter((x) => x !== low);
        }

        touchChatMeta(st, ck);
        await persistLivingWorld(lw, userId, ck);
        ok({ state: serializeState(st, ck), preview: buildPreview(st, ck) });
        break;
      }

      case 'sd_edit_cast': {
        const id = String(payload.id || '').trim();
        const newName = String(payload.name || '').trim().slice(0, 28);
        const newTie = String(payload.tie || '').trim().slice(0, 120);
        const newStatus =
          payload.status === 'active' || payload.status === 'offscreen' || payload.status === 'muted'
            ? payload.status
            : 'offscreen';
        if (!newName) throw new Error('NPC name cannot be empty.');

        const manual = Array.isArray(lw.castByChat[ck]) ? [...lw.castByChat[ck]] : [];
        const auto = Array.isArray(lw.autoByChat[ck]) ? [...lw.autoByChat[ck]] : [];

        const mIdx = manual.findIndex((m) => m.id === id);
        const aIdx = mIdx < 0 ? auto.findIndex((m) => m.id === id) : -1;
        if (mIdx < 0 && aIdx < 0) {
          throw new Error('NPC not found in this chat anymore.');
        }

        const newLow = newName.toLowerCase();

        if (mIdx >= 0) {
          // Editing an already-pinned manual NPC
          const updated = {
            ...manual[mIdx],
            name: newName,
            tie: newTie,
            status: newStatus,
            source: 'manual',
            statusLocked: true,
          };
          const filtered = manual.filter(
            (m, idx) => idx === mIdx || m.name.toLowerCase() !== newLow,
          );
          const pos = filtered.findIndex((m) => m.id === id);
          if (pos >= 0) filtered[pos] = updated;
          else filtered.push(updated);
          lw.castByChat[ck] = filtered.slice(0, MAX_MANUAL_PER_CHAT);
          lw.autoByChat[ck] = auto.filter((m) => m.name.toLowerCase() !== newLow);
        } else {
          // Promoting an AUTO-scanned NPC to PINNED so edits persist & Auto-Read won't overwrite them
          const oldEntry = auto[aIdx];
          const oldLow = oldEntry.name.toLowerCase();
          lw.autoByChat[ck] = auto.filter(
            (m, idx) => idx !== aIdx && m.name.toLowerCase() !== newLow,
          );

          // If renamed, hide the old inaccurate auto-scan word so it won't pop right back up
          if (oldLow !== newLow) {
            const dis = new Set(Array.isArray(lw.dismissedByChat[ck]) ? lw.dismissedByChat[ck] : []);
            dis.add(oldLow);
            lw.dismissedByChat[ck] = Array.from(dis).slice(0, 60);
          }

          const existingManualIdx = manual.findIndex((m) => m.name.toLowerCase() === newLow);
          const promoted = {
            id: existingManualIdx >= 0
              ? manual[existingManualIdx].id
              : `npc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: newName,
            tie: newTie,
            cue: '',
            evidence: '',
            hits: oldEntry.hits || 0,
            status: newStatus,
            source: 'manual',
            statusLocked: true,
          };
          if (existingManualIdx >= 0) manual[existingManualIdx] = promoted;
          else manual.push(promoted);
          lw.castByChat[ck] = manual.slice(0, MAX_MANUAL_PER_CHAT);
        }

        if (Array.isArray(lw.dismissedByChat[ck])) {
          lw.dismissedByChat[ck] = lw.dismissedByChat[ck].filter((x) => x !== newLow);
        }

        touchChatMeta(st, ck);
        await persistLivingWorld(lw, userId, ck);
        ok({ state: serializeState(st, ck), preview: buildPreview(st, ck) });
        break;
      }

      case 'sd_cycle_cast': {
        const id = String(payload.id || '');
        const order = ['active', 'offscreen', 'muted'];
        let touched = false;

        if (Array.isArray(lw.castByChat[ck])) {
          lw.castByChat[ck] = lw.castByChat[ck].map((m) => {
            if (m.id !== id) return m;
            touched = true;
            return { ...m, status: order[(order.indexOf(m.status) + 1) % order.length] };
          });
        }
        if (!touched && Array.isArray(lw.autoByChat[ck])) {
          lw.autoByChat[ck] = lw.autoByChat[ck].map((m) => {
            if (m.id !== id) return m;
            touched = true;
            return {
              ...m,
              status: order[(order.indexOf(m.status) + 1) % order.length],
              statusLocked: true,
            };
          });
        }

        if (touched) {
          touchChatMeta(st, ck);
          await persistLivingWorld(lw, userId, ck);
        }
        ok({ state: serializeState(st, ck), preview: buildPreview(st, ck) });
        break;
      }

      case 'sd_del_cast': {
        const id = String(payload.id || '');
        if (Array.isArray(lw.castByChat[ck])) {
          lw.castByChat[ck] = lw.castByChat[ck].filter((m) => m.id !== id);
        }
        if (Array.isArray(lw.autoByChat[ck])) {
          const target = lw.autoByChat[ck].find((m) => m.id === id);
          if (target) {
            const dis = new Set(Array.isArray(lw.dismissedByChat[ck]) ? lw.dismissedByChat[ck] : []);
            dis.add(target.name.toLowerCase());
            lw.dismissedByChat[ck] = Array.from(dis).slice(0, 60);
            lw.autoByChat[ck] = lw.autoByChat[ck].filter((m) => m.id !== id);
          }
        }
        touchChatMeta(st, ck);
        await persistLivingWorld(lw, userId, ck);
        ok({ state: serializeState(st, ck), preview: buildPreview(st, ck) });
        break;
      }

      case 'sd_restore_one_dismissed': {
        const target = String(payload.name || '').trim().toLowerCase();
        if (target && Array.isArray(lw.dismissedByChat[ck])) {
          lw.dismissedByChat[ck] = lw.dismissedByChat[ck].filter((x) => x !== target);
        }
        const t = getTracker(st, ck);
        if (lw.autoDetectNpcs && Array.isArray(t.cachedTexts) && t.cachedTexts.length) {
          scanTextsForNpcs(st, ck, t.cachedTexts, new Set(t.cachedExcluded || []), t);
        }
        touchChatMeta(st, ck);
        await persistLivingWorld(lw, userId, ck);
        ok({ state: serializeState(st, ck), preview: buildPreview(st, ck) });
        break;
      }

      case 'sd_reset_dismissed': {
        delete lw.dismissedByChat[ck];
        const t = getTracker(st, ck);
        if (lw.autoDetectNpcs && Array.isArray(t.cachedTexts) && t.cachedTexts.length) {
          scanTextsForNpcs(st, ck, t.cachedTexts, new Set(t.cachedExcluded || []), t);
        }
        touchChatMeta(st, ck);
        await persistLivingWorld(lw, userId, ck);
        ok({ state: serializeState(st, ck), preview: buildPreview(st, ck) });
        break;
      }

      case 'sd_rescan_npcs': {
        const t = getTracker(st, ck);
        if (!Array.isArray(t.cachedTexts) || !t.cachedTexts.length) {
          ok({
            state: serializeState(st, ck),
            preview: buildPreview(st, ck),
            rescanNote: 'Send 1 reply in this chat first so Auto-Read can scan it.',
          });
          break;
        }
        const changed = scanTextsForNpcs(st, ck, t.cachedTexts, new Set(t.cachedExcluded || []), t);
        if (changed) {
          touchChatMeta(st, ck);
          await persistLivingWorld(lw, userId, ck);
        }
        const count = getCombinedCast(lw, ck).filter((m) => m.source === 'auto').length;
        ok({
          state: serializeState(st, ck),
          preview: buildPreview(st, ck),
          rescanNote: `Scanned ${t.cachedTexts.length} msgs (${t.lastScanChars >= 1000 ? (t.lastScanChars / 1000).toFixed(1) + 'k' : t.lastScanChars} chars) · ${count} auto NPC${count === 1 ? '' : 's'} shown.`,
        });
        break;
      }

      case 'sd_set_antislop': {
        const raw = payload.antiSlop || {};
        const nextLevel =
          raw.level === 'strict' || raw.level === 'custom'
            ? raw.level
            : raw.level === 'light'
              ? 'light'
              : st.antiSlop.level;
        const nextBans = Array.isArray(raw.customBans)
          ? raw.customBans
              .map((x) => String(x || '').trim())
              .filter(Boolean)
              .slice(0, 60)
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

      case 'sd_set_chemistry': {
        if (!st.chemistryByChat) st.chemistryByChat = {};
        const nextChem = normalizeChemistry({ ...getChatChemistry(st, ck), ...(payload.chemistry || {}) });
        st.chemistryByChat[ck] = nextChem;
        touchChatMeta(st, ck);
        await persistChemistry(st.chemistryByChat, userId);
        ok({ state: serializeState(st, ck), preview: buildPreview(st, ck) });
        break;
      }

      case 'sd_set_variety': {
        st.variety = normalizeVariety({ ...(st.variety || DEFAULT_VARIETY), ...(payload.variety || {}) });
        await persistVariety(st.variety, userId);
        ok({ state: serializeState(st, ck), preview: buildPreview(st, ck) });
        break;
      }

      case 'sd_variety_action': {
        const t = getTracker(st, ck);
        const action = String(payload.action || '');
        if (action === 'nextAngle') {
          const base =
            t.queuedAngle !== null && t.queuedAngle !== undefined
              ? t.queuedAngle
              : t.lastAngleIdx !== null && t.lastAngleIdx !== undefined
                ? t.lastAngleIdx
                : -1;
          t.queuedAngle = (base + 1) % VARIETY_ANGLES.length;
        } else if (action === 'resetAngle') {
          t.queuedAngle = null;
          t.lastAngleIdx = null;
          t.retryStep = 0;
        } else if (action === 'toggleQuickFix') {
          const fid = String(payload.fixId || '');
          if (QUICK_FIX_MAP.has(fid)) {
            const cur = Array.isArray(t.quickFixes) ? [...t.quickFixes] : [];
            const idx = cur.indexOf(fid);
            if (idx >= 0) cur.splice(idx, 1);
            else cur.push(fid);
            t.quickFixes = cur;
          }
        } else if (action === 'clearMutes') {
          st.variety = normalizeVariety({ ...(st.variety || DEFAULT_VARIETY), mutePhrases: [] });
          await persistVariety(st.variety, userId);
        }
        ok({ state: serializeState(st, ck), preview: buildPreview(st, ck) });
        break;
      }

      case 'sd_set_inject': {
        st.injectPrefs = normalizeInjectPrefs({ ...(st.injectPrefs || DEFAULT_INJECT_PREFS), ...(payload.injectPrefs || {}) });
        await persistDirectorPrefs(st, userId);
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

spindle.log?.info?.(`[Silent Director] Backend v${BACKEND_VERSION} loaded.`);
