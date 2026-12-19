# Core Game Engine + Backend Gameplay Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement complete Bang! base-set rule engine for modes `bang-classic`, `ffa`, `ffa-turbo` (initial 16 characters + 80-card base deck, data-driven for expansions) and wire it into the authoritative Socket.IO backend with hidden-info filtering, semantic events, reconnect and rematch.

**Architecture:** `packages/game` owns pure deterministic engine: seeded RNG state, card/character registries, `createGame`, `applyAction`, `getGameView`/event filtering. Pending decisions are serialized in state (no timers/closures). `apps/server` stores a `GameState` per playing room and forwards validated actions/views/events over Socket.IO; `RoomView.match` becomes public summary only (never leaks hidden state). Frontend is owned by another AI agent; provide `docs/api/protocol.md` + shared TS types.

**Tech Stack:** TypeScript strict ESM, Vitest, existing Fastify/Socket.IO server, pnpm workspace.

**Spec:** `docs/design/bang-online-design.md` §8.

## Global Constraints

- Modes: `bang-classic` (4–7, roles, draft 3 pick 1, hp base +1 for Sheriff, official rewards/end), `ffa` (2–7, no roles, draft 5 pick 1, hp base+1, killer draw 3/elimination), `ffa-turbo` (2–7, no roles, draft 5 pick 2, hp min(baseHp)+1, killer draw 3/elimination).
- Draft simultaneous/private; unchosen discarded; no timer; `INSUFFICIENT_CHARACTERS` when pool < players * draftOptions.
- Starting player order: players shuffled at game start; classic starts at Sheriff; FFA/FFA Turbo starts at seat 0.
- Official Fourth Edition rules: initial hand = max HP; turn = draw 2 / play / discard to current HP; max 1 BANG! per turn (unlimited with Volcanic/Willy; Calamity Missed-as-Bang counts); 1 copy per card name in play; 1 weapon; Colt .45 default range 1; Beer null when only 2 alive; lethal Beer save allowed only by playing Beer(s) when HP <= 0; hand limit at end of turn = current HP.
- Hidden info: never send other players' hands, unrevealed roles, draft options, deck order, Kit Carlson top cards, or private pending options to unauthorized viewers.
- No timers; disconnected players keep seat/pending; reconnect returns current filtered view.
- Expansion cards/characters deferred until scans arrive; registry is data-driven; base 16 characters + 80-card deck now.

## Review Focus

1. **Hidden info leaks** in `getGameView` and events for other hands, roles (except Sheriff), draft options, Kit Carlson top 3, Lucky Duke private decisions, deck order.
2. **Pending/action authorization**: only pending player may respond; only active player may play/end turn; invalid actions never mutate state.
3. **Rule edge cases**: Slab 2 Missed + Barrel counting 1; Calamity Bang↔Missed and Bang limit; Beer lethal save (incl. negative HP multi-Beer) and 2-player Beer null; Dynamite order before Jail and no killer credit; Jail skip turn; hand limit discard; 2+ simultaneous triggers (Bart/El Gringo/Suzy/Vulture Sam/penalties/rewards).
4. **Determinism/reconnect**: same seed/actions = same state; serializable state (no functions/classes/Map); shuffle discard when deck empties; removed cards leave hands/inPlay correctly.
5. **FFA vs classic**: Fire/HP/draft/starting player/elimination rewards/victory conditions per mode; FFA Turbo dual abilities + HP rule.

---

### Task 1: Mode configs, base card/character data, RNG, draft + initial setup

**Files:**
- Modify: `packages/game/src/modes.ts`, `packages/game/src/index.ts`
- Create: `packages/game/src/core/cards.ts`, `characters.ts`, `rng.ts`, `types.ts`, `setup.ts`
- Tests: `packages/game/src/modes.test.ts`, `packages/game/src/core/cards.test.ts`, `setup.test.ts`

**Interfaces:**
- `ModeId = 'bang-classic' | 'ffa' | 'ffa-turbo'`; `ModeConfig` adds `draftOptions`, `draftPick`, `hpRule`, `eliminationReward`.
- `CardInstance { id; key; suit; rank }`, `CardDefinition { key; name; color; weaponRange?; equip? }`; `createBaseDeck(): CardInstance[]` = 80 cards matching official Fourth Edition card list (Barrel 2, Dynamite 1, Scope 1, Mustang 2, Jail 3, Remington 1, Rev. Carabine 1, Schofield 3, Volcanic 2, Winchester 1, Bang 25, Beer 6, Cat Balou 4, Stagecoach 2, Duel 3, General Store 2, Gatling 1, Indians 2, Missed 12, Panic 4, Saloon 1, Wells Fargo 1).
- `CharacterDefinition { id; name; hp }`; `BASE_CHARACTERS` 16 entries (Bart Cassidy 4, Black Jack 4, Calamity Janet 4, El Gringo 3, Jesse Jones 4, Jourdonnais 4, Kit Carlson 4, Lucky Duke 4, Paul Regret 3, Pedro Ramirez 4, Rose Doolan 4, Sid Ketchum 4, Slab the Killer 4, Suzy Lafayette 4, Vulture Sam 4, Willy the Kid 4).
- `nextRng(state)`, `shuffleInPlace(state, arr)`, `pickRandom(state, arr)` using mulberry32 serialized in `state.rngState`.
- `createGame(options: { mode; players; seed?; characterPool?; deck?; preserveOrder? }): GameState`: shuffle seats, classic roles official distribution + random Sheriff, deal private draft options simultaneously, phase `draft`.
- `applyAction(state, userId, action): { state; events }` supports `draft_choose { characterIds }` for Task 1; when all chosen, compute maxHp (classic base+Sheriff, ffa base+1, ffa-turbo min+1), shuffle deck, deal initial hands = maxHp, set first turn (classic Sheriff, FFA seat 0), start draw phase (auto draw 2 for base char-less test or pending draw choice if modifier — finalize in Task 2).
- `GameError { code }` codes: `INVALID_ACTION`, `NOT_YOUR_TURN`, `NOT_YOUR_PENDING`, `INVALID_TARGET`, `OUT_OF_RANGE`, `CARD_NOT_IN_HAND`, `INVALID_DRAFT_PICK`, `DRAFT_ALREADY_CHOSEN`, `GAME_NOT_IN_DRAFT`, `INSUFFICIENT_CHARACTERS`, `INVALID_MODE`, `INVALID_PLAYER_COUNT`, `DUPLICATE_CARD_IN_PLAY`, `BANG_LIMIT`, `CARD_UNPLAYABLE`.

- [ ] Write failing tests for modes incl. ffa-turbo, deck 80 count/suits/ranks and character list, draft privacy/unchosen discard/insufficient pool/HP formulas/order shuffle/determinism with seed.
- [ ] Implement data/RNG/setup; run `corepack pnpm --filter @bang/game test` green.
- [ ] Commit.

### Task 2: Turn flow + base card play (Bang!, Missed!, Beer, draw cards, weapons/equipment, distance, hand limit)

**Files:**
- Create: `packages/game/src/core/distance.ts`, `core/engine.ts`, `core/view.ts`
- Tests: `core/turn.test.ts`, `core/cards.test.ts`, `core/distance.test.ts`, `core/view.test.ts`

**Interfaces:**
- `GameState`: phase `draft|playing|finished`; players in seat order with role/characterIds/maxHp/hp/hand/inPlay/alive/bangUsedThisTurn; deck/discard; currentSeat; turnStep; rngState; turnId; pending; stack; winner; version; optional `skipTurn`.
- Actions: `play_card { cardId, targetId?, targetCardId?, targetMode? }`, `end_turn`, `bang_respond { choice:'play_missed'|'use_barrel'|'pass', cardId? }`, `lethal_respond { choice:'play_beer'|'pass', cardId? }`, `discard_cards { cardIds }`.
- Distance: alive players in circle, min clockwise/counter; Mustang/Paul Regret +1 to others; Scope/Rose Doolan -1; min 1; weapon range Colt 1 / Volcanic 1 unlimited Bang / Schofield 2 / Remington 3 / Rev. Carabine 4 / Winchester 5.
- Turn tasks: pre-draw check order Dynamite then Jail; draw 2 / play / discard excess > hp; Beer heals up to max (no effect when 2 alive); lethal Beer save (multiple Beers allowed, negative HP); slots/duplicate in-play validation; Brown cards to discard, blue cards in play (new weapon discards old).
- `getGameView(state, userId)` filters hidden info; `applyAction` returns events with visibility filtered per viewer; pending view redacts options for non-actor.
- [ ] RED tests for Bang range/limit, Willy/Volcanic (can add after char task), Missed/Barrel (do lightweight in Task 4 if needed), Beer heal/lethal/two-player null, draw cards, equipment limits, hand limit discard, turn advance, distance modifiers, hidden view.
- [ ] Implement; GREEN+typecheck; commit.

### Task 3: Remaining action cards

**Files:** `packages/game/src/core/engine.ts` (+ helpers `effects.ts` if needed)
**Tests:** `core/complex-cards.test.ts`

- [ ] RED tests for Duel chain (Bang/Missed-as-Bang, no limit slot), Indians! (discard Bang or lose 1), Gatling (sequential Bang to all others, counts as Bang? official not limit; requires 1 Missed), General Store (N face-up, choose clockwise starting player), Panic! (distance 1 modified only by Mustang/Scope, hand random vs in-play chosen, steal to hand), Cat Balou (any distance, hand random vs in-play chosen, discard incl. own options), Saloon (heal all alive incl self), Jail (any target except Sheriff, duplicate check, turn-start heart escape vs skip, Sheriff immune), Dynamite (start-of-turn check, spade 2-9 explode lose 3 no killer, otherwise pass clockwise; order before Jail; panic/cat balou can move it to hand).
- [ ] Implement; GREEN; commit.

### Task 4: All 16 base character abilities

**Files:** `packages/game/src/core/characters.ts` (helpers) and `engine.ts`
**Tests:** `core/characters.test.ts`

- [ ] RED tests for Bart Cassidy, Black Jack, Calamity Janet, El Gringo, Jesse Jones, Jourdonnais (stacking Barrel), Kit Carlson, Lucky Duke (draw! choose preferred/2 cards discarded), Paul Regret, Pedro Ramirez, Rose Doolan, Sid Ketchum (play-phase + lethal save), Slab the Killer (2 Missed, Barrel counts 1), Suzy Lafayette (draw on empty incl. out-of-turn steal/discard), Vulture Sam (take victim hand+inPlay), Willy the Kid (unlimited Bang), plus Turbo pairs HP/abilities and Q31 exclusive draw-phase choice.
- [ ] Implement; GREEN; commit.

### Task 5: Elimination, rewards/penalties, victory, FFA rules, draft/game flow polish

**Files:** `packages/game/src/core/engine.ts`, `view.ts`, tests
**Tests:** `core/elimination.test.ts`, `core/ffa.test.ts`

- [ ] RED tests: elimination reveals role/discards, Vulture Sam before discard, classic Outlaw reward draw 3, Sheriff kills Deputy discards all hand+inPlay, end conditions Sheriff dead (Outlaws unless only Renegade survives) / all Outlaws+Renegade dead (Sheriff+Deputies); FFA killer draws 3 per victim; Dynamite no killer; game ends immediately no reward draws; FFA last survivor; eliminate on own turn advances next turn; rematch-ready finished state; finish after final elimination mid-Gatling/Indians queue stops remaining tasks.
- [ ] Implement; GREEN; commit.

### Task 6: Backend integration + protocol contract for frontend agent

**Files:**
- Modify: `packages/game/src/protocol.ts` (replace `MatchState` in RoomView with public `MatchSummary`; add `GameView`, `GameEvent`, `GameAction` types re-exports), `apps/server/src/rooms/manager.ts`, `realtime/socket.ts`, `app.ts`? no, server startup unaffected.
- Tests: extend `rooms/manager.test.ts`, `realtime/socket.test.ts`; new `realtime/game.test.ts`.
- Docs: create `docs/api/protocol.md` (REST auth/admin, socket room events, game actions/views/events/pending shapes, mode/draft flow, reconnect/rematch, frontend integration notes).

**Interfaces:**
- `RoomManager`: stores `GameState` privately per room; `startMatch` calls `createGame` (mode, room players, seed random); `getGameForUser(roomId, userId)` / `getGameState(roomId)`; `applyGameAction(userId, action)` returns updated `{ room, game }`; `rematch(hostId)` only when finished starts fresh game same players; `leaveRoom` allowed when game finished; `setConnected` unchanged.
- Socket: `game:action` payload `GameAction` ack `Ack<{}>`; server broadcasts `game:update { view: GameView; events: GameEvent[] }` individually per user (filtered events), plus `room:update` on state transitions/rematch; on connect/reconnect in playing room send `game:update` current filtered view `{events: []}`. Never include raw GameState or other hands/roles in RoomView (`match` summary only: `mode`, `phase`, `version`, optional `winner` public).
- [ ] RED tests: start game moves room playing + sends draft views/private options; draft choose all → playing; hidden hand not in other player's view; invalid action error ack/id not leak; reconnect gets view; rematch after finish; finished leave; public RoomView no secrets.
- [ ] Implement; run `corepack pnpm typecheck && test && build`; write protocol doc; commit.
