import type { CardInstance, RoleId } from '@bang/game';

import cardBackUrl from '../../../../assets/web/backs/card-back.webp';
import bulletBackUrl from '../../../../assets/web/backs/bullet-back.webp';
import outlawRoleUrl from '../../../../assets/web/roles/outlaw.webp';
import deputyRoleUrl from '../../../../assets/web/roles/deputy.webp';
import renegadeRoleUrl from '../../../../assets/web/roles/renegade.webp';
import sheriffRoleUrl from '../../../../assets/web/roles/sheriff.webp';
import bartCassidy from '../../../../assets/web/characters/bart-cassidy.webp';
import blackJack from '../../../../assets/web/characters/black-jack.webp';
import calamityJanet from '../../../../assets/web/characters/calamity-janet.webp';
import elGringo from '../../../../assets/web/characters/el-gringo.webp';
import jesseJones from '../../../../assets/web/characters/jesse-jones.webp';
import jourdonnais from '../../../../assets/web/characters/jourdonnais.webp';
import kitCarlson from '../../../../assets/web/characters/kit-carlson.webp';
import luckyDuke from '../../../../assets/web/characters/lucky-duke.webp';
import paulRegret from '../../../../assets/web/characters/paul-regret.webp';
import pedroRamirez from '../../../../assets/web/characters/pedro-ramirez.webp';
import roseDoolan from '../../../../assets/web/characters/rose-doolan.webp';
import sidKetchum from '../../../../assets/web/characters/sid-ketchum.webp';
import slabTheKiller from '../../../../assets/web/characters/slab-the-killer.webp';
import suzyLafayette from '../../../../assets/web/characters/suzy-lafayette.webp';
import vultureSam from '../../../../assets/web/characters/vulture-sam.webp';
import willyTheKid from '../../../../assets/web/characters/willy-the-kid.webp';
import bangFace from '../../../../assets/web/cards/bang-A-hearts.webp';
import beer7Face from '../../../../assets/web/cards/beer-7-hearts.webp';
import beer8Face from '../../../../assets/web/cards/beer-8-hearts.webp';
import duel8Face from '../../../../assets/web/cards/duel-8-clubs.webp';
import duelJFace from '../../../../assets/web/cards/duel-J-spades.webp';
import indiansFace from '../../../../assets/web/cards/indians-K-diamonds.webp';
import missedFace from '../../../../assets/web/cards/missed-Q-clubs.webp';
import stagecoachFace from '../../../../assets/web/cards/stagecoach-9-spades.webp';
import wellsFargoFace from '../../../../assets/web/cards/wells_fargo-3-hearts.webp';
import bangArtwork from '../../../../assets/web/artwork/bang.webp';
import beerArtwork from '../../../../assets/web/artwork/beer.webp';
import duelArtwork from '../../../../assets/web/artwork/duel.webp';
import indiansArtwork from '../../../../assets/web/artwork/indians.webp';
import missedArtwork from '../../../../assets/web/artwork/missed.webp';
import stagecoachArtwork from '../../../../assets/web/artwork/stagecoach.webp';
import wellsFargoArtwork from '../../../../assets/web/artwork/wells_fargo.webp';

export const CHARACTER_ASSETS: Record<string, string> = {
  'bart-cassidy': bartCassidy,
  'black-jack': blackJack,
  'calamity-janet': calamityJanet,
  'el-gringo': elGringo,
  'jesse-jones': jesseJones,
  jourdonnais,
  'kit-carlson': kitCarlson,
  'lucky-duke': luckyDuke,
  'paul-regret': paulRegret,
  'pedro-ramirez': pedroRamirez,
  'rose-doolan': roseDoolan,
  'sid-ketchum': sidKetchum,
  'slab-the-killer': slabTheKiller,
  'suzy-lafayette': suzyLafayette,
  'vulture-sam': vultureSam,
  'willy-the-kid': willyTheKid,
};

export const CARD_BACK = cardBackUrl;
export const BULLET_BACK = bulletBackUrl;
export const CARD_FACE_ASSETS: Record<string, string> = {
  'bang-A-hearts': bangFace,
  'beer-7-hearts': beer7Face,
  'beer-8-hearts': beer8Face,
  'duel-8-clubs': duel8Face,
  'duel-J-spades': duelJFace,
  'indians-K-diamonds': indiansFace,
  'missed-Q-clubs': missedFace,
  'stagecoach-9-spades': stagecoachFace,
  'wells_fargo-3-hearts': wellsFargoFace,
};

export function getCardFaceAsset(card: Pick<CardInstance, 'key' | 'rank' | 'suit'>): string | undefined {
  return CARD_FACE_ASSETS[`${card.key}-${card.rank}-${card.suit}`];
}

export const CARD_ARTWORK_ASSETS: Record<string, string> = {
  bang: bangArtwork,
  beer: beerArtwork,
  duel: duelArtwork,
  indians: indiansArtwork,
  missed: missedArtwork,
  stagecoach: stagecoachArtwork,
  wells_fargo: wellsFargoArtwork,
};

export function getCardArtworkAsset(key: string): string | undefined {
  return CARD_ARTWORK_ASSETS[key];
}
export const ROLE_ASSETS: Record<RoleId, string> = {
  sheriff: sheriffRoleUrl,
  deputy: deputyRoleUrl,
  outlaw: outlawRoleUrl,
  renegade: renegadeRoleUrl,
};
