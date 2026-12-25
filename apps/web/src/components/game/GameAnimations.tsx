import type { CSSProperties } from 'react';
import type { CardInstance, GameEvent, GameView } from '@bang/game';
import { CHARACTER_PORTRAIT_ASSETS } from '../../lib/assets';
import { cardLabel, getCharacterDescription, getCharacterName } from '../../lib/cardPresentation';
import type { Language, TranslationKey } from '../../lib/i18n';
import { CardBack, CardTile } from './CardTile';

export type AnimationCheck = 'jail' | 'dynamite' | 'barrel' | 'black-jack' | 'colorado-bill' | 'teren-kill' | 'helena-zontero' | 'peyote' | 'vendetta' | 'rattlesnake' | 'law-of-the-west' | 'reveal';

export type GameAnimation =
  | {
      id: string;
      kind: 'check';
      check: AnimationCheck;
      playerName: string;
      cards: CardInstance[];
      outcomes: boolean[];
      title: string;
      hint: string;
      labels: string[];
      duration: number;
    }
  | {
      id: string;
      kind: 'ability';
      playerName: string;
      abilityName: string;
      description: string;
      portrait?: string;
      duration: number;
    }
  | { id: string; kind: 'stage'; type: string; text: string; duration: number };

const ABILITY_REASONS: Record<string, string> = {
  'black-jack': 'black-jack',
  'jesse-jones': 'jesse-jones',
  'kit-carlson': 'kit-carlson',
  'pedro-ramirez': 'pedro-ramirez',
  'bill-noface': 'bill-noface',
  'pixie-pete': 'pixie-pete',
  'pat-brennan': 'pat-brennan',
  'herb-hunter': 'herb-hunter',
  'chuck-wengam': 'chuck-wengam',
  'jose-delgado': 'jose-delgado',
  'bart-cassidy': 'bart-cassidy',
  'suzy-lafayette': 'suzy-lafayette',
  'molly-stark': 'molly-stark',
  'vulture-sam': 'vulture-sam',
  'flint-westwood': 'flint-westwood',
  'greygory-deck': 'greygory-deck',
  'vera-custer': 'vera-custer',
  'doc-holiday': 'doc-holiday',
  'tuco-franziskaner': 'tuco-franziskaner',
  'greg-digger': 'greg-digger',
  'sid_heal': 'sid-ketchum',
};

export function buildGameAnimations(args: {
  events: GameEvent[];
  view: GameView;
  language: Language;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  version: number;
  checkCards: Map<string, CardInstance[]>;
}): GameAnimation[] {
  const { events, view, language, t, version, checkCards } = args;
  const items: GameAnimation[] = [];
  const seenAbilities = new Set<string>();
  const nameOf = (id: unknown) =>
    view.players.find((player) => player.userId === id)?.username ?? t('game.gunslinger');
  let seq = 0;
  const nextId = (kind: string) => `${version}-${seq++}-${kind}`;

  function addAbility(ability: string, playerId: unknown) {
    if (!ability || !playerId) return;
    const key = `${String(playerId)}:${ability}`;
    if (seenAbilities.has(key)) return;
    seenAbilities.add(key);
    const description = getCharacterDescription(ability, language);
    items.push({
      id: nextId('ability'),
      kind: 'ability',
      playerName: nameOf(playerId),
      abilityName: getCharacterName(ability, language),
      description,
      portrait: CHARACTER_PORTRAIT_ASSETS[ability],
      duration: 1300,
    });
  }

  function addCheck(check: AnimationCheck, playerId: unknown, cards: CardInstance[], outcomes: boolean[]) {
    if (cards.length === 0) return;
    let title = '';
    let hint = '';
    let labels: string[] = [];
    if (check === 'jail') {
      title = t('anim.jailTitle');
      hint = t('anim.jailHint');
      labels = outcomes.map((outcome) => t(outcome ? 'anim.jailPass' : 'anim.jailFail'));
    } else if (check === 'dynamite') {
      title = t('anim.dynamiteTitle');
      hint = t('anim.dynamiteHint');
      labels = outcomes.map((outcome) => t(outcome ? 'anim.dynamiteBoom' : 'anim.dynamiteSafe'));
    } else if (check === 'barrel') {
      title = t('anim.barrelTitle');
      hint = t('anim.barrelHint');
      labels = outcomes.map((outcome) => t(outcome ? 'anim.barrelPass' : 'anim.barrelFail'));
    } else if (check === 'black-jack') {
      title = t('anim.blackJackTitle');
      hint = t('anim.blackJackHint');
      labels = outcomes.map((outcome) => t(outcome ? 'anim.blackJackRed' : 'anim.blackJackBlack'));
    } else if (check === 'colorado-bill') {
      title = t('anim.coloradoBillTitle');
      hint = t('anim.coloradoBillHint');
      labels = outcomes.map((outcome) => t(outcome ? 'anim.coloradoBillSpade' : 'anim.coloradoBillNormal'));
    } else if (check === 'helena-zontero') {
      title = t('anim.helenaTitle');
      hint = t('anim.helenaHint');
      labels = outcomes.map((outcome) => t(outcome ? 'anim.helenaRed' : 'anim.helenaBlack'));
    } else if (check === 'peyote') {
      title = t('anim.peyoteTitle');
      hint = t('anim.peyoteHint');
      labels = outcomes.map((outcome) => t(outcome ? 'anim.peyoteRed' : 'anim.peyoteBlack'));
    } else if (check === 'vendetta') {
      title = t('anim.vendettaTitle');
      hint = t('anim.vendettaHint');
      labels = outcomes.map((outcome) => t(outcome ? 'anim.vendettaHearts' : 'anim.vendettaOther'));
    } else if (check === 'rattlesnake') {
      title = t('anim.rattlesnakeTitle');
      hint = t('anim.rattlesnakeHint');
      labels = outcomes.map((outcome) => t(outcome ? 'anim.rattlesnakeSafe' : 'anim.rattlesnakeHit'));
    } else if (check === 'law-of-the-west') {
      title = t('anim.lawTitle');
      hint = t('anim.lawHint');
      labels = outcomes.map(() => t('anim.lawMustPlay'));
    } else if (check === 'reveal') {
      title = t('anim.revealTitle');
      hint = t('anim.revealHint');
      labels = outcomes.map(() => t('anim.revealLabel'));
    } else {
      title = t('anim.terenKillTitle');
      hint = t('anim.terenKillHint');
      labels = outcomes.map((outcome) => t(outcome ? 'anim.terenKillSafe' : 'anim.terenKillDead'));
    }
    items.push({
      id: nextId('check'),
      kind: 'check',
      check,
      playerName: nameOf(playerId),
      cards,
      outcomes,
      title,
      hint,
      labels,
      duration: cards.length > 1 ? 3000 : 2300,
    });
  }

  for (let index = 0; index < events.length; index += 1) {
    const event = events[index]!;
    const isPrivateReveal = event.type === 'card_revealed' && event.reason === 'colorado-bill';
    if (event.visibility !== 'public' && !isPrivateReveal) continue;
    const type = event.type;

    if (type === 'draw_check') {
      const check = event.check as AnimationCheck;
      if (check !== 'jail' && check !== 'dynamite' && check !== 'barrel') continue;
      const cards = Array.isArray(event.cards) ? (event.cards as CardInstance[]) : [];
      const outcomes = Array.isArray(event.outcomes) ? (event.outcomes as boolean[]) : [];
      checkCards.set(`${String(event.playerId)}:${check}`, cards);
      addCheck(check, event.playerId, cards, outcomes);
      continue;
    }
    if (type === 'barrel_used_chosen') {
      const cards = checkCards.get(`${String(event.playerId)}:barrel`) ?? [];
      const chosen = cards.find((card) => card.id === event.cardId);
      if (chosen) addCheck('barrel', event.playerId, [chosen], [Boolean(event.success)]);
      continue;
    }
    if (type === 'lucky_duke_choice') {
      const check = event.check as AnimationCheck;
      if (check !== 'jail' && check !== 'dynamite' && check !== 'barrel') continue;
      const cards = checkCards.get(`${String(event.playerId)}:${check}`) ?? [];
      const chosen = cards.find((card) => card.id === event.cardId);
      if (chosen) {
        checkCards.delete(`${String(event.playerId)}:${check}`);
        addCheck(check, event.playerId, [chosen], [Boolean(event.outcome)]);
      }
      continue;
    }
    if (type === 'card_revealed') {
      const card = event.card as CardInstance | undefined;
      const reason = String(event.reason ?? '');
      const red = card ? card.suit === 'hearts' || card.suit === 'diamonds' : false;
      if (!card || reason === 'draw_check') continue;
      if (reason === 'black-jack') addCheck('black-jack', event.playerId, [card], [red]);
      else if (reason === 'colorado-bill') addCheck('colorado-bill', event.playerId, [card], [card.suit === 'spades']);
      else if (reason === 'teren-kill') addCheck('teren-kill', event.playerId, [card], [card.suit !== 'spades']);
      else if (reason === 'helena-zontero') addCheck('helena-zontero', event.playerId, [card], [red]);
      else if (reason === 'peyote') addCheck('peyote', event.playerId, [card], [red]);
      else if (reason === 'vendetta') addCheck('vendetta', event.playerId, [card], [card.suit === 'hearts']);
      else if (reason === 'rattlesnake') addCheck('rattlesnake', event.playerId, [card], [card.suit !== 'spades']);
      else if (reason === 'law-of-the-west') addCheck('law-of-the-west', event.playerId, [card], [true]);
      else addCheck('reveal', event.playerId, [card], [true]);
      continue;
    }
    if (type === 'barrel_used') continue;
    if (type === 'dynamite_exploded' || type === 'dynamite_passed' || type === 'jail_escape' || type === 'jail_skip') {
      continue;
    }
    if (type === 'ability_used' || type === 'ability_triggered') {
      addAbility(String(event.ability ?? ''), event.playerId);
      continue;
    }
    if (type === 'vulture_sam') {
      addAbility('vulture-sam', event.playerId);
      continue;
    }
    if (type === 'cards_drawn') {
      const mapped = ABILITY_REASONS[String(event.reason ?? '')];
      if (mapped) addAbility(mapped, event.playerId);
      continue;
    }
    if (type === 'card_stolen') {
      const mapped = ABILITY_REASONS[String(event.reason ?? '')];
      if (mapped) addAbility(mapped, event.playerId ?? event.toPlayerId);
      continue;
    }
    if (type === 'life_lost') {
      const mapped = ABILITY_REASONS[String(event.reason ?? '')];
      if (mapped) addAbility(mapped, event.playerId);
      continue;
    }
    if (type === 'heal') {
      const mapped = ABILITY_REASONS[String(event.reason ?? '')];
      if (mapped) {
        addAbility(mapped, event.playerId);
        continue;
      }
      items.push({
        id: nextId('stage'),
        kind: 'stage',
        type: 'heal',
        text: t('stage.heal', { name: nameOf(event.playerId), count: Number(event.amount ?? 1) }),
        duration: 1100,
      });
      continue;
    }
    if (type === 'damage') {
      if (event.reason === 'dynamite') continue;
      items.push({
        id: nextId('stage'),
        kind: 'stage',
        type: 'damage',
        text: t('stage.damage', { name: nameOf(event.targetId), count: Number(event.amount ?? 1) }),
        duration: 1300,
      });
      continue;
    }
    if (type === 'card_played') {
      const card = event.card as CardInstance | undefined;
      if (card) {
        items.push({
          id: nextId('stage'),
          kind: 'stage',
          type: 'played',
          text: t('stage.played', { name: nameOf(event.playerId), card: cardLabel(card.key, language) }),
          duration: 900,
        });
      }
      continue;
    }
    if (type === 'player_eliminated') {
      items.push({
        id: nextId('stage'),
        kind: 'stage',
        type: 'eliminated',
        text: t('stage.eliminated', { name: nameOf(event.playerId) }),
        duration: 1600,
      });
      continue;
    }
    if (type === 'game_finished') {
      items.push({
        id: nextId('stage'),
        kind: 'stage',
        type: 'finished',
        text: t('stage.finished'),
        duration: 2000,
      });
    }
  }
  return items;
}

export function GameAnimationOverlay({ item, skipLabel, onSkip }: {
  item: GameAnimation; skipLabel: string; onSkip: () => void;
}) {
  if (item.kind === 'check') {
    return <div className="animation-layer is-check" onClick={onSkip}>
      <div className="animation-check" role="status" aria-live="assertive">
        <span className="eyebrow">{item.playerName}</span>
        <h3>{item.title}</h3>
        <p className="animation-hint">{item.hint}</p>
        <div className="animation-cards">
          {item.cards.map((card, index) => <div className="animation-card" key={card.id} style={{ '--anim-delay': `${index * 0.35}s` } as CSSProperties}>
            <div className="animation-flip">
              <div className="animation-flip-face animation-flip-back"><CardBack /></div>
              <div className="animation-flip-face animation-flip-front"><CardTile card={card} /></div>
            </div>
            <span className={`animation-result ${item.outcomes[index] ? 'is-success' : 'is-fail'}`}>{item.labels[index]}</span>
          </div>)}
        </div>
        <button type="button" className="animation-skip btn btn-quiet btn-small" onClick={(event) => { event.stopPropagation(); onSkip(); }}>{skipLabel}</button>
      </div>
    </div>;
  }
  if (item.kind === 'ability') {
    return <div className="animation-layer is-ability" onClick={onSkip}>
      <div className="animation-ability" role="status" aria-live="polite">
        <div className="animation-ability-portrait">{item.portrait ? <img src={item.portrait} alt="" /> : <span>♠</span>}</div>
        <div className="animation-ability-copy">
          <span className="eyebrow">{item.playerName}</span>
          <strong>{item.abilityName}</strong>
          {item.description && <p>{item.description}</p>}
        </div>
      </div>
      <button type="button" className="animation-skip btn btn-quiet btn-small" onClick={(event) => { event.stopPropagation(); onSkip(); }}>{skipLabel}</button>
    </div>;
  }
  return <div className="animation-layer is-stage" onClick={onSkip}>
    <div className={`stage-event stage-${item.type}`} role="status" aria-live="polite">
      <span className="stage-event-mark">{item.type === 'damage' ? '✦' : item.type === 'heal' ? '♥' : item.type === 'finished' ? '★' : '♠'}</span>
      <strong>{item.text}</strong>
    </div>
    <button type="button" className="animation-skip btn btn-quiet btn-small" onClick={(event) => { event.stopPropagation(); onSkip(); }}>{skipLabel}</button>
  </div>;
}
