# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `npm run dev` — Start dev server (port 3000, auto-opens browser)
- `npm run build` — TypeScript check + Vite production build
- `npm run preview` — Preview production build
- No test framework configured

## Tech Stack

Phaser 3.80.1 + TypeScript 5.4 + Vite 5.4. Canvas is 960x640, pixel art mode (`pixelArt: true`, `roundPixels: true`), scaled with `Phaser.Scale.FIT`. Font: "Press Start 2P" loaded from Google Fonts. Path alias `@` maps to `src/` (configured in both tsconfig.json and vite.config.ts).

## Architecture

### Scene Flow
`BootScene` (asset preload) → `MainMenuScene` (title + save slots) → `TownScene` (main game loop)

### TownScene State Machine
`MORNING` → `DAY` → `EVENING` → next day's `MORNING`

- **MORNING:** Weather/event generation, player configures recipe/pricing/marketing/supplies, "Open for Business" advances to DAY
- **DAY:** Time ticks 8 AM–6 PM (~7s per game hour at 1x), customers spawn and buy, real-time sales
- **EVENING:** Day summary P&L, feedback, reputation update, spoilage, auto-save, advance to next day

### Separation of Concerns
- **Systems** (`src/systems/`) — Pure static business logic, no Phaser dependencies, no state. Return values; caller updates state.
- **Entities** (`src/entities/`) — Visual game objects extending `Phaser.GameObjects.Container`
- **UI** (`src/ui/`) — Phase-specific panels, created/destroyed on phase transitions. Use callbacks for interactions.
- **State** — Single `GameState` object owned by TownScene, passed to systems, mutated directly by TownScene

### Depth Layering
```
0-10:   Town background & entities
50-60:  Weather overlay & rain
100:    HUD
200:    UI panels (recipe, pricing, shop)
300:    Modal overlays
600+:   Tutorial overlays
900:    Floating text (feedback, money)
```

## Key Patterns

### Entity Container Cast
Entities extending Container must use this cast in constructor:
```typescript
scene.add.existing(this as Phaser.GameObjects.Container);
```

### Customer `state` Conflict
Customer class uses `customerState` property (not `state`) to avoid collision with Phaser Container's built-in `state` property.

### Phase UI Lifecycle
All phase-specific UI must be destroyed in `clearPhaseUI()` before entering a new phase to prevent overlaps.

### Save System
LocalStorage with keys `lemonade_empire_0/1/2` (3 slots). `SaveSystem.save(state, slot)` / `SaveSystem.load(slot)`. Migration merges old saves with new default fields.

### Graphics
Currently procedural (rectangles, ellipses, text). BootScene loads Legacy Collection assets but code has texture-existence checks and fallbacks. No sprites rendered yet.

## Gameplay Mechanics Worth Knowing

- Recipe quality = how close to weather-specific "ideal" recipe
- Price stubbornness: repeated price complaints without adjustment decrease traffic
- Supply spoilage: lemons spoil after 3 days, ice melts overnight
- Marketing carryover: 5% traffic bonus next day
- Unlocks gated by progression milestones (profitable days, cash, day count)
- Speed controls: 1x/2x/4x (keyboard 1/2/3, Space to pause)
