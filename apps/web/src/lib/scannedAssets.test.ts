import { describe, expect, it } from 'vitest';
import { createDeckForPacks } from '@bang/game';
import { CARD_ARTWORK_ASSETS, CARD_FACE_ASSETS, getCardArtworkAsset, getCardFaceAsset } from './assets';
import { card } from './testUtils';

const EXPECTED_ARTWORK_KEYS = [
  'bang', 'barrel', 'beer', 'cat_balou', 'duel', 'dynamite', 'gatling', 'general_store',
  'indians', 'jail', 'missed', 'mustang', 'panic', 'remington', 'rev_carabine', 'saloon',
  'schofield', 'scope', 'stagecoach', 'volcanic', 'wells_fargo', 'winchester',
  'bible', 'brawl', 'buffalo_rifle', 'can_can', 'canteen', 'conestoga', 'derringer',
  'dodge', 'hideout', 'howitzer', 'iron_plate', 'knife', 'pepperbox', 'pony_express',
  'punch', 'rag_time', 'silver', 'sombrero', 'springfield', 'ten_gallon_hat', 'tequila', 'whisky',
  'bandidos', 'chay_nguoc', 'fantasma', 'fuga', 'lemat', 'mira', 'poker', 'ran_duoi_chuong',
  'salvo', 'shotgun', 'sventagliata', 'taglia', 'tomahawk', 'tornado', 'ultimo_giro',
].sort();

describe('scanned card faces', () => {
  it('exposes the scanned Basic and Dodge City deck faces keyed by card id', () => {
    expect(Object.keys(CARD_FACE_ASSETS)).toHaveLength(131);
    for (const [id, url] of Object.entries(CARD_FACE_ASSETS)) {
      expect(id).toMatch(/^[a-z_]+-[A-Z0-9]+-(spades|hearts|diamonds|clubs)$/);
      expect(url).toMatch(/\.webp/);
    }
    expect(CARD_FACE_ASSETS['barrel-Q-spades']).toMatch(/\.webp/);
    expect(CARD_FACE_ASSETS['barrel-K-spades']).toMatch(/\.webp/);
    expect(CARD_FACE_ASSETS['beer-10-hearts']).toMatch(/\.webp/);
    expect(CARD_FACE_ASSETS['missed-10-clubs']).toMatch(/\.webp/);
    expect(CARD_FACE_ASSETS['saloon-5-hearts']).toMatch(/\.webp/);
    expect(CARD_FACE_ASSETS['appaloosa-A-spades']).toBeUndefined();
    expect(CARD_FACE_ASSETS['scope-A-spades']).toMatch(/\.webp/);
    expect(CARD_FACE_ASSETS['bible-10-hearts']).toMatch(/\.webp/);
    expect(CARD_FACE_ASSETS['silver-10-diamonds']).toMatch(/\.webp/);
    expect(CARD_FACE_ASSETS['iron_plate-A-diamonds']).toMatch(/\.webp/);
  });

  it('covers every card in the Basic + Dodge City + TVoS deck with a scan face', () => {
    const tvosDeck = createDeckForPacks(['basic', 'dodge-city', 'tvos']);
    expect(tvosDeck).toHaveLength(136);
    for (const item of tvosDeck) {
      expect(getCardFaceAsset(item), `${item.key} ${item.rank}${item.suit}`).toMatch(/\.webp/);
    }
  });

  it('covers every card in the Basic + Dodge City deck with a scan face', () => {
    const deck = createDeckForPacks(['basic', 'dodge-city']);
    expect(deck).toHaveLength(120);
    for (const item of deck) {
      expect(getCardFaceAsset(item), `${item.key} ${item.rank}${item.suit}`).toMatch(/\.webp/);
    }
  });

  it('selects the scanned face by key, rank and suit and falls back otherwise', () => {
    expect(getCardFaceAsset(card('bang', 'hearts', 'A'))).toMatch(/\.webp/);
    expect(getCardFaceAsset(card('duel', 'clubs', '8'))).toMatch(/\.webp/);
    expect(getCardFaceAsset(card('saloon', 'hearts', '5'))).toMatch(/\.webp/);
    expect(getCardFaceAsset(card('barrel', 'spades', 'K'))).toMatch(/\.webp/);
    expect(getCardFaceAsset(card('beer', 'hearts', '10'))).toMatch(/\.webp/);
    expect(getCardFaceAsset(card('missed', 'clubs', '10'))).toMatch(/\.webp/);
    expect(getCardFaceAsset(card('scope', 'spades', 'A'))).toMatch(/\.webp/);
    expect(getCardFaceAsset(card('bang', 'spades', 'K'))).toBeUndefined();
  });

  it('exposes reusable artwork for scanned card keys', () => {
    expect(Object.keys(CARD_ARTWORK_ASSETS).sort()).toEqual(EXPECTED_ARTWORK_KEYS);
    for (const key of EXPECTED_ARTWORK_KEYS) {
      expect(getCardArtworkAsset(key)).toMatch(/\.webp/);
    }
    expect(getCardArtworkAsset('appaloosa')).toBeUndefined();
  });
});
