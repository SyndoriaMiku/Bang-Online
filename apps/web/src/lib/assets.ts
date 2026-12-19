import type { RoleId } from '@bang/game';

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
export const ROLE_ASSETS: Record<RoleId, string> = {
  sheriff: sheriffRoleUrl,
  deputy: deputyRoleUrl,
  outlaw: outlawRoleUrl,
  renegade: renegadeRoleUrl,
};
