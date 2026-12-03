<div align="center">

# 🎛️ Silent Director for Lumiverse

**1-tap pacing & tone dials, custom OOC templates, and a persistent Anti-Slop Shield—right in your Chat Composer.**

[![Lumiverse](https://img.shields.io/badge/Platform-Lumiverse_(Spindle)-e5c07b?style=for-the-badge)](https://docs.lumiverse.chat)
[![Author](https://img.shields.io/badge/By-decayintime-f472b6?style=for-the-badge&logo=github)](https://github.com/decayintime)
[![UI](https://img.shields.io/badge/Placement-Chat_Composer-17171d?style=for-the-badge)](#composer-first-design)

<br />

`Chat Composer Icon` · `One-Turn Dials` · `Custom OOC Templates` · `Secret Whisper` · `Anti-Slop Shield`

</div>

---

## ✨ Features

<a id="composer-first-design"></a>

### ⌨️ Composer-First Design (Zero Sidebar Clutter)
- **Lives in Your Chat Composer:** Opens right from your native Lumiverse composer bar (and can be dragged, reordered, or toggled in **Customize composer**)—no extra sidebar tab taking up space.
- **Optional Floating Mini-Pill:** Turned **Off** by default to keep your screen clean, with a 1-tap `Pill: On / Off` toggle in the sheet header if you ever want a draggable status pill.
- **Zero `((OOC))` Pollution:** Injects guidance silently via Lumiverse's `spindle.registerInterceptor()` so your chat transcript stays 100% immersive.

### 🎛️ 1-Tap Pacing & Tone Dials + Custom Templates
Toggle switches in a smooth, zero-blink glassmorphic bottom sheet before hitting send:
- **⏳ Slow Down / Linger** — Sensory detail, pauses, and quiet subtext.
- **⚡ Raise Tension** — Sharper stakes, proximity, and unspoken friction.
- **💬 More Dialogue** — Spoken banter over heavy narration.
- **🚧 Introduce Obstacle** — Organic interruption or complication.
- **🕯️ Character Holds Back** — Guardedness, restraint, and deflection.
- **🌙 Soften Tone** — Quiet warmth and lower defenses.
- **✨ My Templates (Custom OOC Dials)** — Save your most-used OOC commands with a custom emoji and label as 1-tap toggleable cards (persisted per user).
- **Optional Secret Whisper** — Drop a quick 1-line private stage direction for just the next reply.
- **One-Turn Auto-Reset vs. Sticky** — Automatically clears dials and whispers after the bot replies, or lock them across multiple turns.

### 🛡️ Persistent Anti-Slop Shield
Lives in its own tab right inside the sheet and **stays active across every reply** even after your one-turn dials reset:
- **Light** — Blocks classic AI clichés (*smell of ozone, white knuckles, breath hitched, smile didn't reach eyes, not X but Y*).
- **Strict** — Blocks clichés plus repetitive stock body-language tags (*growled, purred, predatory, eyes darkened, ministrations*).
- **Custom Only** — Enforces only your personal banned-words list.
- **Custom Banned Phrases** — Add your own pet-peeve phrases (or tap quick-add suggestions), stored privately per user in `spindle.userStorage`.

---

## 📦 Installation

1. Open **Settings → Extensions** in Lumiverse.
2. Click **Install from URL** and paste:
   ```text
   https://github.com/decayintime/SilentDirector-Lumiverse
   ```
3. Approve the `interceptor` permission.
4. Tap the **Sliders** icon in your Chat Composer bar (or arrange its position via **Customize composer**).

---

<details>
<summary><strong>📁 Repository Layout</strong></summary>

```text
SilentDirector-Lumiverse/
├── spindle.json
├── README.md
└── src/
    ├── backend.ts
    └── frontend.ts
```

</details>

## 🔒 Privacy & Safety

- Makes zero external network calls and never reads or touches your API keys.
- All custom templates and Anti-Slop wordlists are stored locally in your Lumiverse instance's isolated `userStorage` (safe for both user-scoped and operator-scoped installs).

---

<div align="center">

Crafted for Lumiverse by [**decayintime**](https://github.com/decayintime) ✦

</div>