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
import apacheKid from '../../../../assets/web/characters/apache-kid.webp';
import belleStar from '../../../../assets/web/characters/belle-star.webp';
import billNoface from '../../../../assets/web/characters/bill-noface.webp';
import chuckWengam from '../../../../assets/web/characters/chuck-wengam.webp';
import docHoliday from '../../../../assets/web/characters/doc-holiday.webp';
import elenaFuente from '../../../../assets/web/characters/elena-fuente.webp';
import gregDigger from '../../../../assets/web/characters/greg-digger.webp';
import herbHunter from '../../../../assets/web/characters/herb-hunter.webp';
import joseDelgado from '../../../../assets/web/characters/jose-delgado.webp';
import mollyStark from '../../../../assets/web/characters/molly-stark.webp';
import patBrennan from '../../../../assets/web/characters/pat-brennan.webp';
import pixiePete from '../../../../assets/web/characters/pixie-pete.webp';
import seanMallory from '../../../../assets/web/characters/sean-mallory.webp';
import tequilaJoe from '../../../../assets/web/characters/tequila-joe.webp';
import veraCuster from '../../../../assets/web/characters/vera-custer.webp';
import tucoFranziskaner from '../../../../assets/web/characters/tuco-franziskaner.webp';
import greygoryDeck from '../../../../assets/web/characters/greygory-deck.webp';
import flintWestwood from '../../../../assets/web/characters/flint-westwood.webp';
import blackFlower from '../../../../assets/web/characters/black-flower.webp';
import coloradoBill from '../../../../assets/web/characters/colorado-bill.webp';
import derSpotBurstRinger from '../../../../assets/web/characters/der-spot-burst-ringer.webp';
import evelynShebang from '../../../../assets/web/characters/evelyn-shebang.webp';
import henryBlock from '../../../../assets/web/characters/henry-block.webp';
import lemonadeJim from '../../../../assets/web/characters/lemonade-jim.webp';
import mickDefender from '../../../../assets/web/characters/mick-defender.webp';
import bigSpencer from '../../../../assets/web/characters/big-spencer.webp';
import garyLooter from '../../../../assets/web/characters/gary-looter.webp';
import johnPain from '../../../../assets/web/characters/john-pain.webp';
import leeVanKliff from '../../../../assets/web/characters/lee-van-kliff.webp';
import terenKill from '../../../../assets/web/characters/teren-kill.webp';
import youlGrinner from '../../../../assets/web/characters/youl-grinner.webp';

import apacheKidPortrait from '../../../../assets/web/portraits/apache-kid.webp';
import bartCassidyPortrait from '../../../../assets/web/portraits/bart-cassidy.webp';
import belleStarPortrait from '../../../../assets/web/portraits/belle-star.webp';
import billNofacePortrait from '../../../../assets/web/portraits/bill-noface.webp';
import blackJackPortrait from '../../../../assets/web/portraits/black-jack.webp';
import calamityJanetPortrait from '../../../../assets/web/portraits/calamity-janet.webp';
import chuckWengamPortrait from '../../../../assets/web/portraits/chuck-wengam.webp';
import docHolidayPortrait from '../../../../assets/web/portraits/doc-holiday.webp';
import elGringoPortrait from '../../../../assets/web/portraits/el-gringo.webp';
import elenaFuentePortrait from '../../../../assets/web/portraits/elena-fuente.webp';
import gregDiggerPortrait from '../../../../assets/web/portraits/greg-digger.webp';
import herbHunterPortrait from '../../../../assets/web/portraits/herb-hunter.webp';
import jesseJonesPortrait from '../../../../assets/web/portraits/jesse-jones.webp';
import joseDelgadoPortrait from '../../../../assets/web/portraits/jose-delgado.webp';
import jourdonnaisPortrait from '../../../../assets/web/portraits/jourdonnais.webp';
import kitCarlsonPortrait from '../../../../assets/web/portraits/kit-carlson.webp';
import luckyDukePortrait from '../../../../assets/web/portraits/lucky-duke.webp';
import mollyStarkPortrait from '../../../../assets/web/portraits/molly-stark.webp';
import patBrennanPortrait from '../../../../assets/web/portraits/pat-brennan.webp';
import paulRegretPortrait from '../../../../assets/web/portraits/paul-regret.webp';
import pedroRamirezPortrait from '../../../../assets/web/portraits/pedro-ramirez.webp';
import pixiePetePortrait from '../../../../assets/web/portraits/pixie-pete.webp';
import roseDoolanPortrait from '../../../../assets/web/portraits/rose-doolan.webp';
import seanMalloryPortrait from '../../../../assets/web/portraits/sean-mallory.webp';
import sidKetchumPortrait from '../../../../assets/web/portraits/sid-ketchum.webp';
import slabTheKillerPortrait from '../../../../assets/web/portraits/slab-the-killer.webp';
import suzyLafayettePortrait from '../../../../assets/web/portraits/suzy-lafayette.webp';
import tequilaJoePortrait from '../../../../assets/web/portraits/tequila-joe.webp';
import veraCusterPortrait from '../../../../assets/web/portraits/vera-custer.webp';
import vultureSamPortrait from '../../../../assets/web/portraits/vulture-sam.webp';
import willyTheKidPortrait from '../../../../assets/web/portraits/willy-the-kid.webp';
import tucoFranziskanerPortrait from '../../../../assets/web/portraits/tuco-franziskaner.webp';
import greygoryDeckPortrait from '../../../../assets/web/portraits/greygory-deck.webp';
import flintWestwoodPortrait from '../../../../assets/web/portraits/flint-westwood.webp';
import blackFlowerPortrait from '../../../../assets/web/portraits/black-flower.webp';
import coloradoBillPortrait from '../../../../assets/web/portraits/colorado-bill.webp';
import derSpotBurstRingerPortrait from '../../../../assets/web/portraits/der-spot-burst-ringer.webp';
import evelynShebangPortrait from '../../../../assets/web/portraits/evelyn-shebang.webp';
import henryBlockPortrait from '../../../../assets/web/portraits/henry-block.webp';
import lemonadeJimPortrait from '../../../../assets/web/portraits/lemonade-jim.webp';
import mickDefenderPortrait from '../../../../assets/web/portraits/mick-defender.webp';
import bigSpencerPortrait from '../../../../assets/web/portraits/big-spencer.webp';
import garyLooterPortrait from '../../../../assets/web/portraits/gary-looter.webp';
import johnPainPortrait from '../../../../assets/web/portraits/john-pain.webp';
import leeVanKliffPortrait from '../../../../assets/web/portraits/lee-van-kliff.webp';
import terenKillPortrait from '../../../../assets/web/portraits/teren-kill.webp';
import youlGrinnerPortrait from '../../../../assets/web/portraits/youl-grinner.webp';

import bang10DiamondsFace from '../../../../assets/web/cards/bang-10-diamonds.webp';
import bang2ClubsFace from '../../../../assets/web/cards/bang-2-clubs.webp';
import bang2DiamondsFace from '../../../../assets/web/cards/bang-2-diamonds.webp';
import bang3ClubsFace from '../../../../assets/web/cards/bang-3-clubs.webp';
import bang3DiamondsFace from '../../../../assets/web/cards/bang-3-diamonds.webp';
import bang4ClubsFace from '../../../../assets/web/cards/bang-4-clubs.webp';
import bang4DiamondsFace from '../../../../assets/web/cards/bang-4-diamonds.webp';
import bang5ClubsFace from '../../../../assets/web/cards/bang-5-clubs.webp';
import bang5DiamondsFace from '../../../../assets/web/cards/bang-5-diamonds.webp';
import bang6ClubsFace from '../../../../assets/web/cards/bang-6-clubs.webp';
import bang6DiamondsFace from '../../../../assets/web/cards/bang-6-diamonds.webp';
import bang7ClubsFace from '../../../../assets/web/cards/bang-7-clubs.webp';
import bang7DiamondsFace from '../../../../assets/web/cards/bang-7-diamonds.webp';
import bang8ClubsFace from '../../../../assets/web/cards/bang-8-clubs.webp';
import bang8DiamondsFace from '../../../../assets/web/cards/bang-8-diamonds.webp';
import bang9ClubsFace from '../../../../assets/web/cards/bang-9-clubs.webp';
import bang9DiamondsFace from '../../../../assets/web/cards/bang-9-diamonds.webp';
import bangADiamondsFace from '../../../../assets/web/cards/bang-A-diamonds.webp';
import bangAHeartsFace from '../../../../assets/web/cards/bang-A-hearts.webp';
import bangASpadesFace from '../../../../assets/web/cards/bang-A-spades.webp';
import bangJDiamondsFace from '../../../../assets/web/cards/bang-J-diamonds.webp';
import bangKDiamondsFace from '../../../../assets/web/cards/bang-K-diamonds.webp';
import bangKHeartsFace from '../../../../assets/web/cards/bang-K-hearts.webp';
import bangQDiamondsFace from '../../../../assets/web/cards/bang-Q-diamonds.webp';
import bangQHeartsFace from '../../../../assets/web/cards/bang-Q-hearts.webp';
import barrelQSpadesFace from '../../../../assets/web/cards/barrel-Q-spades.webp';
import barrelKSpadesFace from '../../../../assets/web/cards/barrel-K-spades.webp';
import beer10HeartsFace from '../../../../assets/web/cards/beer-10-hearts.webp';
import beer6HeartsFace from '../../../../assets/web/cards/beer-6-hearts.webp';
import beer7HeartsFace from '../../../../assets/web/cards/beer-7-hearts.webp';
import beer8HeartsFace from '../../../../assets/web/cards/beer-8-hearts.webp';
import beer9HeartsFace from '../../../../assets/web/cards/beer-9-hearts.webp';
import beerJHeartsFace from '../../../../assets/web/cards/beer-J-hearts.webp';
import catBalou10DiamondsFace from '../../../../assets/web/cards/cat_balou-10-diamonds.webp';
import catBalou9DiamondsFace from '../../../../assets/web/cards/cat_balou-9-diamonds.webp';
import catBalouJDiamondsFace from '../../../../assets/web/cards/cat_balou-J-diamonds.webp';
import catBalouKHeartsFace from '../../../../assets/web/cards/cat_balou-K-hearts.webp';
import duel8ClubsFace from '../../../../assets/web/cards/duel-8-clubs.webp';
import duelJSpadesFace from '../../../../assets/web/cards/duel-J-spades.webp';
import duelQDiamondsFace from '../../../../assets/web/cards/duel-Q-diamonds.webp';
import dynamite2HeartsFace from '../../../../assets/web/cards/dynamite-2-hearts.webp';
import gatling10HeartsFace from '../../../../assets/web/cards/gatling-10-hearts.webp';
import generalStore9ClubsFace from '../../../../assets/web/cards/general_store-9-clubs.webp';
import generalStoreQSpadesFace from '../../../../assets/web/cards/general_store-Q-spades.webp';
import indiansADiamondsFace from '../../../../assets/web/cards/indians-A-diamonds.webp';
import indiansKDiamondsFace from '../../../../assets/web/cards/indians-K-diamonds.webp';
import jail10SpadesFace from '../../../../assets/web/cards/jail-10-spades.webp';
import jail4HeartsFace from '../../../../assets/web/cards/jail-4-hearts.webp';
import jailJSpadesFace from '../../../../assets/web/cards/jail-J-spades.webp';
import missed2SpadesFace from '../../../../assets/web/cards/missed-2-spades.webp';
import missed3SpadesFace from '../../../../assets/web/cards/missed-3-spades.webp';
import missed4SpadesFace from '../../../../assets/web/cards/missed-4-spades.webp';
import missed5SpadesFace from '../../../../assets/web/cards/missed-5-spades.webp';
import missed6SpadesFace from '../../../../assets/web/cards/missed-6-spades.webp';
import missed7SpadesFace from '../../../../assets/web/cards/missed-7-spades.webp';
import missed8SpadesFace from '../../../../assets/web/cards/missed-8-spades.webp';
import missed10ClubsFace from '../../../../assets/web/cards/missed-10-clubs.webp';
import missedAClubsFace from '../../../../assets/web/cards/missed-A-clubs.webp';
import missedJClubsFace from '../../../../assets/web/cards/missed-J-clubs.webp';
import missedKClubsFace from '../../../../assets/web/cards/missed-K-clubs.webp';
import missedQClubsFace from '../../../../assets/web/cards/missed-Q-clubs.webp';
import mustang8HeartsFace from '../../../../assets/web/cards/mustang-8-hearts.webp';
import mustang9HeartsFace from '../../../../assets/web/cards/mustang-9-hearts.webp';
import panic8DiamondsFace from '../../../../assets/web/cards/panic-8-diamonds.webp';
import panicAHeartsFace from '../../../../assets/web/cards/panic-A-hearts.webp';
import panicJHeartsFace from '../../../../assets/web/cards/panic-J-hearts.webp';
import panicQHeartsFace from '../../../../assets/web/cards/panic-Q-hearts.webp';
import remingtonKClubsFace from '../../../../assets/web/cards/remington-K-clubs.webp';
import revCarabineAClubsFace from '../../../../assets/web/cards/rev_carabine-A-clubs.webp';
import saloon5HeartsFace from '../../../../assets/web/cards/saloon-5-hearts.webp';
import schofieldJClubsFace from '../../../../assets/web/cards/schofield-J-clubs.webp';
import schofieldKSpadesFace from '../../../../assets/web/cards/schofield-K-spades.webp';
import schofieldQClubsFace from '../../../../assets/web/cards/schofield-Q-clubs.webp';
import scopeASpadesFace from '../../../../assets/web/cards/scope-A-spades.webp';
import stagecoach9SpadesFace from '../../../../assets/web/cards/stagecoach-9-spades.webp';
import volcanic10ClubsFace from '../../../../assets/web/cards/volcanic-10-clubs.webp';
import volcanic10SpadesFace from '../../../../assets/web/cards/volcanic-10-spades.webp';
import wellsFargo3HeartsFace from '../../../../assets/web/cards/wells_fargo-3-hearts.webp';
import winchester8SpadesFace from '../../../../assets/web/cards/winchester-8-spades.webp';
import bang8SpadesFace from '../../../../assets/web/cards/bang-8-spades.webp';
import bangKClubsFace from '../../../../assets/web/cards/bang-K-clubs.webp';
import barrelAClubsFace from '../../../../assets/web/cards/barrel-A-clubs.webp';
import beer6SpadesFace from '../../../../assets/web/cards/beer-6-spades.webp';
import bible10HeartsFace from '../../../../assets/web/cards/bible-10-hearts.webp';
import brawlJSpadesFace from '../../../../assets/web/cards/brawl-J-spades.webp';
import buffaloRifleQClubsFace from '../../../../assets/web/cards/buffalo_rifle-Q-clubs.webp';
import canCanJClubsFace from '../../../../assets/web/cards/can_can-J-clubs.webp';
import canteen7HeartsFace from '../../../../assets/web/cards/canteen-7-hearts.webp';
import catBalou8ClubsFace from '../../../../assets/web/cards/cat_balou-8-clubs.webp';
import conestoga9DiamondsFace from '../../../../assets/web/cards/conestoga-9-diamonds.webp';
import derringer7SpadesFace from '../../../../assets/web/cards/derringer-7-spades.webp';
import dodge7DiamondsFace from '../../../../assets/web/cards/dodge-7-diamonds.webp';
import dodgeKHeartsFace from '../../../../assets/web/cards/dodge-K-hearts.webp';
import dynamite10ClubsFace from '../../../../assets/web/cards/dynamite-10-clubs.webp';
import generalStoreASpadesFace from '../../../../assets/web/cards/general_store-A-spades.webp';
import hideoutKDiamondsFace from '../../../../assets/web/cards/hideout-K-diamonds.webp';
import howitzer9SpadesFace from '../../../../assets/web/cards/howitzer-9-spades.webp';
import indians5DiamondsFace from '../../../../assets/web/cards/indians-5-diamonds.webp';
import ironPlateADiamondsFace from '../../../../assets/web/cards/iron_plate-A-diamonds.webp';
import ironPlateQSpadesFace from '../../../../assets/web/cards/iron_plate-Q-spades.webp';
import knife8HeartsFace from '../../../../assets/web/cards/knife-8-hearts.webp';
import missed8DiamondsFace from '../../../../assets/web/cards/missed-8-diamonds.webp';
import mustang5HeartsFace from '../../../../assets/web/cards/mustang-5-hearts.webp';
import pepperboxAHeartsFace from '../../../../assets/web/cards/pepperbox-A-hearts.webp';
import ponyExpressQDiamondsFace from '../../../../assets/web/cards/pony_express-Q-diamonds.webp';
import punch10SpadesFace from '../../../../assets/web/cards/punch-10-spades.webp';
import ragTime9HeartsFace from '../../../../assets/web/cards/rag_time-9-hearts.webp';
import remington6DiamondsFace from '../../../../assets/web/cards/remington-6-diamonds.webp';
import revCarabine5SpadesFace from '../../../../assets/web/cards/rev_carabine-5-spades.webp';
import silver10DiamondsFace from '../../../../assets/web/cards/silver-10-diamonds.webp';
import sombrero7ClubsFace from '../../../../assets/web/cards/sombrero-7-clubs.webp';
import springfieldKSpadesFace from '../../../../assets/web/cards/springfield-K-spades.webp';
import tenGallonHatJDiamondsFace from '../../../../assets/web/cards/ten_gallon_hat-J-diamonds.webp';
import tequila9ClubsFace from '../../../../assets/web/cards/tequila-9-clubs.webp';
import whiskyQHeartsFace from '../../../../assets/web/cards/whisky-Q-hearts.webp';
import bandidos9DiamondsFace from '../../../../assets/web/cards/bandidos-9-diamonds.webp';
import chayNguoc9ClubsFace from '../../../../assets/web/cards/chay_nguoc-9-clubs.webp';
import fantasma10SpadesFace from '../../../../assets/web/cards/fantasma-10-spades.webp';
import fantasma9SpadesFace from '../../../../assets/web/cards/fantasma-9-spades.webp';
import fuga3HeartsFace from '../../../../assets/web/cards/fuga-3-hearts.webp';
import lemat4DiamondsFace from '../../../../assets/web/cards/lemat-4-diamonds.webp';
import mira6ClubsFace from '../../../../assets/web/cards/mira-6-clubs.webp';
import pokerJHeartsFace from '../../../../assets/web/cards/poker-J-hearts.webp';
import ranDuoiChuong7HeartsFace from '../../../../assets/web/cards/ran_duoi_chuong-7-hearts.webp';
import salvo5HeartsFace from '../../../../assets/web/cards/salvo-5-hearts.webp';
import shotgunKSpadesFace from '../../../../assets/web/cards/shotgun-K-spades.webp';
import sventagliata2SpadesFace from '../../../../assets/web/cards/sventagliata-2-spades.webp';
import taglia9ClubsFace from '../../../../assets/web/cards/taglia-9-clubs.webp';
import tomahawkADiamondsFace from '../../../../assets/web/cards/tomahawk-A-diamonds.webp';
import tornadoAClubsFace from '../../../../assets/web/cards/tornado-A-clubs.webp';
import ultimoGiro8DiamondsFace from '../../../../assets/web/cards/ultimo_giro-8-diamonds.webp';
import bangArtwork from '../../../../assets/web/artwork/bang.webp';
import barrelArtwork from '../../../../assets/web/artwork/barrel.webp';
import beerArtwork from '../../../../assets/web/artwork/beer.webp';
import catBalouArtwork from '../../../../assets/web/artwork/cat_balou.webp';
import duelArtwork from '../../../../assets/web/artwork/duel.webp';
import dynamiteArtwork from '../../../../assets/web/artwork/dynamite.webp';
import gatlingArtwork from '../../../../assets/web/artwork/gatling.webp';
import generalStoreArtwork from '../../../../assets/web/artwork/general_store.webp';
import indiansArtwork from '../../../../assets/web/artwork/indians.webp';
import jailArtwork from '../../../../assets/web/artwork/jail.webp';
import missedArtwork from '../../../../assets/web/artwork/missed.webp';
import mustangArtwork from '../../../../assets/web/artwork/mustang.webp';
import panicArtwork from '../../../../assets/web/artwork/panic.webp';
import remingtonArtwork from '../../../../assets/web/artwork/remington.webp';
import revCarabineArtwork from '../../../../assets/web/artwork/rev_carabine.webp';
import saloonArtwork from '../../../../assets/web/artwork/saloon.webp';
import schofieldArtwork from '../../../../assets/web/artwork/schofield.webp';
import scopeArtwork from '../../../../assets/web/artwork/scope.webp';
import stagecoachArtwork from '../../../../assets/web/artwork/stagecoach.webp';
import volcanicArtwork from '../../../../assets/web/artwork/volcanic.webp';
import wellsFargoArtwork from '../../../../assets/web/artwork/wells_fargo.webp';
import winchesterArtwork from '../../../../assets/web/artwork/winchester.webp';
import bibleArtwork from '../../../../assets/web/artwork/bible.webp';
import brawlArtwork from '../../../../assets/web/artwork/brawl.webp';
import buffaloRifleArtwork from '../../../../assets/web/artwork/buffalo_rifle.webp';
import canCanArtwork from '../../../../assets/web/artwork/can_can.webp';
import canteenArtwork from '../../../../assets/web/artwork/canteen.webp';
import conestogaArtwork from '../../../../assets/web/artwork/conestoga.webp';
import derringerArtwork from '../../../../assets/web/artwork/derringer.webp';
import dodgeArtwork from '../../../../assets/web/artwork/dodge.webp';
import hideoutArtwork from '../../../../assets/web/artwork/hideout.webp';
import howitzerArtwork from '../../../../assets/web/artwork/howitzer.webp';
import ironPlateArtwork from '../../../../assets/web/artwork/iron_plate.webp';
import knifeArtwork from '../../../../assets/web/artwork/knife.webp';
import pepperboxArtwork from '../../../../assets/web/artwork/pepperbox.webp';
import ponyExpressArtwork from '../../../../assets/web/artwork/pony_express.webp';
import punchArtwork from '../../../../assets/web/artwork/punch.webp';
import ragTimeArtwork from '../../../../assets/web/artwork/rag_time.webp';
import silverArtwork from '../../../../assets/web/artwork/silver.webp';
import sombreroArtwork from '../../../../assets/web/artwork/sombrero.webp';
import springfieldArtwork from '../../../../assets/web/artwork/springfield.webp';
import tenGallonHatArtwork from '../../../../assets/web/artwork/ten_gallon_hat.webp';
import tequilaArtwork from '../../../../assets/web/artwork/tequila.webp';
import whiskyArtwork from '../../../../assets/web/artwork/whisky.webp';
import bandidosArtwork from '../../../../assets/web/artwork/bandidos.webp';
import chayNguocArtwork from '../../../../assets/web/artwork/chay_nguoc.webp';
import fantasmaArtwork from '../../../../assets/web/artwork/fantasma.webp';
import fugaArtwork from '../../../../assets/web/artwork/fuga.webp';
import lematArtwork from '../../../../assets/web/artwork/lemat.webp';
import miraArtwork from '../../../../assets/web/artwork/mira.webp';
import pokerArtwork from '../../../../assets/web/artwork/poker.webp';
import ranDuoiChuongArtwork from '../../../../assets/web/artwork/ran_duoi_chuong.webp';
import salvoArtwork from '../../../../assets/web/artwork/salvo.webp';
import shotgunArtwork from '../../../../assets/web/artwork/shotgun.webp';
import sventagliataArtwork from '../../../../assets/web/artwork/sventagliata.webp';
import tagliaArtwork from '../../../../assets/web/artwork/taglia.webp';
import tomahawkArtwork from '../../../../assets/web/artwork/tomahawk.webp';
import tornadoArtwork from '../../../../assets/web/artwork/tornado.webp';
import ultimoGiroArtwork from '../../../../assets/web/artwork/ultimo_giro.webp';

export const CHARACTER_ASSETS: Record<string, string> = {
  'bart-cassidy': bartCassidy,
  'black-jack': blackJack,
  'calamity-janet': calamityJanet,
  'el-gringo': elGringo,
  'jesse-jones': jesseJones,
  'jourdonnais': jourdonnais,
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
  'apache-kid': apacheKid,
  'belle-star': belleStar,
  'bill-noface': billNoface,
  'chuck-wengam': chuckWengam,
  'doc-holiday': docHoliday,
  'elena-fuente': elenaFuente,
  'greg-digger': gregDigger,
  'herb-hunter': herbHunter,
  'jose-delgado': joseDelgado,
  'molly-stark': mollyStark,
  'pat-brennan': patBrennan,
  'pixie-pete': pixiePete,
  'sean-mallory': seanMallory,
  'tequila-joe': tequilaJoe,
  'vera-custer': veraCuster,
  'tuco-franziskaner': tucoFranziskaner,
  'greygory-deck': greygoryDeck,
  'flint-westwood': flintWestwood,
  'black-flower': blackFlower,
  'colorado-bill': coloradoBill,
  'der-spot-burst-ringer': derSpotBurstRinger,
  'evelyn-shebang': evelynShebang,
  'henry-block': henryBlock,
  'lemonade-jim': lemonadeJim,
  'mick-defender': mickDefender,
  'big-spencer': bigSpencer,
  'gary-looter': garyLooter,
  'john-pain': johnPain,
  'lee-van-kliff': leeVanKliff,
  'teren-kill': terenKill,
  'youl-grinner': youlGrinner,
};

export const CHARACTER_PORTRAIT_ASSETS: Record<string, string> = {
  'apache-kid': apacheKidPortrait,
  'bart-cassidy': bartCassidyPortrait,
  'belle-star': belleStarPortrait,
  'bill-noface': billNofacePortrait,
  'black-jack': blackJackPortrait,
  'calamity-janet': calamityJanetPortrait,
  'chuck-wengam': chuckWengamPortrait,
  'doc-holiday': docHolidayPortrait,
  'el-gringo': elGringoPortrait,
  'elena-fuente': elenaFuentePortrait,
  'greg-digger': gregDiggerPortrait,
  'herb-hunter': herbHunterPortrait,
  'jesse-jones': jesseJonesPortrait,
  'jose-delgado': joseDelgadoPortrait,
  'jourdonnais': jourdonnaisPortrait,
  'kit-carlson': kitCarlsonPortrait,
  'lucky-duke': luckyDukePortrait,
  'molly-stark': mollyStarkPortrait,
  'pat-brennan': patBrennanPortrait,
  'paul-regret': paulRegretPortrait,
  'pedro-ramirez': pedroRamirezPortrait,
  'pixie-pete': pixiePetePortrait,
  'rose-doolan': roseDoolanPortrait,
  'sean-mallory': seanMalloryPortrait,
  'sid-ketchum': sidKetchumPortrait,
  'slab-the-killer': slabTheKillerPortrait,
  'suzy-lafayette': suzyLafayettePortrait,
  'tequila-joe': tequilaJoePortrait,
  'vera-custer': veraCusterPortrait,
  'vulture-sam': vultureSamPortrait,
  'willy-the-kid': willyTheKidPortrait,
  'tuco-franziskaner': tucoFranziskanerPortrait,
  'greygory-deck': greygoryDeckPortrait,
  'flint-westwood': flintWestwoodPortrait,
  'black-flower': blackFlowerPortrait,
  'colorado-bill': coloradoBillPortrait,
  'der-spot-burst-ringer': derSpotBurstRingerPortrait,
  'evelyn-shebang': evelynShebangPortrait,
  'henry-block': henryBlockPortrait,
  'lemonade-jim': lemonadeJimPortrait,
  'mick-defender': mickDefenderPortrait,
  'big-spencer': bigSpencerPortrait,
  'gary-looter': garyLooterPortrait,
  'john-pain': johnPainPortrait,
  'lee-van-kliff': leeVanKliffPortrait,
  'teren-kill': terenKillPortrait,
  'youl-grinner': youlGrinnerPortrait,
};

export const CARD_BACK = cardBackUrl;
export const BULLET_BACK = bulletBackUrl;
export const CARD_FACE_ASSETS: Record<string, string> = {
  'bang-10-diamonds': bang10DiamondsFace,
  'bang-2-clubs': bang2ClubsFace,
  'bang-2-diamonds': bang2DiamondsFace,
  'bang-3-clubs': bang3ClubsFace,
  'bang-3-diamonds': bang3DiamondsFace,
  'bang-4-clubs': bang4ClubsFace,
  'bang-4-diamonds': bang4DiamondsFace,
  'bang-5-clubs': bang5ClubsFace,
  'bang-5-diamonds': bang5DiamondsFace,
  'bang-6-clubs': bang6ClubsFace,
  'bang-6-diamonds': bang6DiamondsFace,
  'bang-7-clubs': bang7ClubsFace,
  'bang-7-diamonds': bang7DiamondsFace,
  'bang-8-clubs': bang8ClubsFace,
  'bang-8-diamonds': bang8DiamondsFace,
  'bang-9-clubs': bang9ClubsFace,
  'bang-9-diamonds': bang9DiamondsFace,
  'bang-A-diamonds': bangADiamondsFace,
  'bang-A-hearts': bangAHeartsFace,
  'bang-A-spades': bangASpadesFace,
  'bang-J-diamonds': bangJDiamondsFace,
  'bang-K-diamonds': bangKDiamondsFace,
  'bang-K-hearts': bangKHeartsFace,
  'bang-Q-diamonds': bangQDiamondsFace,
  'bang-Q-hearts': bangQHeartsFace,
  'barrel-Q-spades': barrelQSpadesFace,
  'barrel-K-spades': barrelKSpadesFace,
  'beer-10-hearts': beer10HeartsFace,
  'beer-6-hearts': beer6HeartsFace,
  'beer-7-hearts': beer7HeartsFace,
  'beer-8-hearts': beer8HeartsFace,
  'beer-9-hearts': beer9HeartsFace,
  'beer-J-hearts': beerJHeartsFace,
  'cat_balou-10-diamonds': catBalou10DiamondsFace,
  'cat_balou-9-diamonds': catBalou9DiamondsFace,
  'cat_balou-J-diamonds': catBalouJDiamondsFace,
  'cat_balou-K-hearts': catBalouKHeartsFace,
  'duel-8-clubs': duel8ClubsFace,
  'duel-J-spades': duelJSpadesFace,
  'duel-Q-diamonds': duelQDiamondsFace,
  'dynamite-2-hearts': dynamite2HeartsFace,
  'gatling-10-hearts': gatling10HeartsFace,
  'general_store-9-clubs': generalStore9ClubsFace,
  'general_store-Q-spades': generalStoreQSpadesFace,
  'indians-A-diamonds': indiansADiamondsFace,
  'indians-K-diamonds': indiansKDiamondsFace,
  'jail-10-spades': jail10SpadesFace,
  'jail-4-hearts': jail4HeartsFace,
  'jail-J-spades': jailJSpadesFace,
  'missed-2-spades': missed2SpadesFace,
  'missed-3-spades': missed3SpadesFace,
  'missed-4-spades': missed4SpadesFace,
  'missed-5-spades': missed5SpadesFace,
  'missed-6-spades': missed6SpadesFace,
  'missed-7-spades': missed7SpadesFace,
  'missed-8-spades': missed8SpadesFace,
  'missed-10-clubs': missed10ClubsFace,
  'missed-A-clubs': missedAClubsFace,
  'missed-J-clubs': missedJClubsFace,
  'missed-K-clubs': missedKClubsFace,
  'missed-Q-clubs': missedQClubsFace,
  'mustang-8-hearts': mustang8HeartsFace,
  'mustang-9-hearts': mustang9HeartsFace,
  'panic-8-diamonds': panic8DiamondsFace,
  'panic-A-hearts': panicAHeartsFace,
  'panic-J-hearts': panicJHeartsFace,
  'panic-Q-hearts': panicQHeartsFace,
  'remington-K-clubs': remingtonKClubsFace,
  'rev_carabine-A-clubs': revCarabineAClubsFace,
  'saloon-5-hearts': saloon5HeartsFace,
  'schofield-J-clubs': schofieldJClubsFace,
  'schofield-K-spades': schofieldKSpadesFace,
  'schofield-Q-clubs': schofieldQClubsFace,
  'scope-A-spades': scopeASpadesFace,
  'stagecoach-9-spades': stagecoach9SpadesFace,
  'volcanic-10-clubs': volcanic10ClubsFace,
  'volcanic-10-spades': volcanic10SpadesFace,
  'wells_fargo-3-hearts': wellsFargo3HeartsFace,
  'winchester-8-spades': winchester8SpadesFace,
  'bang-8-spades': bang8SpadesFace,
  'bang-K-clubs': bangKClubsFace,
  'barrel-A-clubs': barrelAClubsFace,
  'beer-6-spades': beer6SpadesFace,
  'bible-10-hearts': bible10HeartsFace,
  'brawl-J-spades': brawlJSpadesFace,
  'buffalo_rifle-Q-clubs': buffaloRifleQClubsFace,
  'can_can-J-clubs': canCanJClubsFace,
  'canteen-7-hearts': canteen7HeartsFace,
  'cat_balou-8-clubs': catBalou8ClubsFace,
  'conestoga-9-diamonds': conestoga9DiamondsFace,
  'derringer-7-spades': derringer7SpadesFace,
  'dodge-7-diamonds': dodge7DiamondsFace,
  'dodge-K-hearts': dodgeKHeartsFace,
  'dynamite-10-clubs': dynamite10ClubsFace,
  'general_store-A-spades': generalStoreASpadesFace,
  'hideout-K-diamonds': hideoutKDiamondsFace,
  'howitzer-9-spades': howitzer9SpadesFace,
  'indians-5-diamonds': indians5DiamondsFace,
  'iron_plate-A-diamonds': ironPlateADiamondsFace,
  'iron_plate-Q-spades': ironPlateQSpadesFace,
  'knife-8-hearts': knife8HeartsFace,
  'missed-8-diamonds': missed8DiamondsFace,
  'mustang-5-hearts': mustang5HeartsFace,
  'pepperbox-A-hearts': pepperboxAHeartsFace,
  'pony_express-Q-diamonds': ponyExpressQDiamondsFace,
  'punch-10-spades': punch10SpadesFace,
  'rag_time-9-hearts': ragTime9HeartsFace,
  'remington-6-diamonds': remington6DiamondsFace,
  'rev_carabine-5-spades': revCarabine5SpadesFace,
  'silver-10-diamonds': silver10DiamondsFace,
  'sombrero-7-clubs': sombrero7ClubsFace,
  'springfield-K-spades': springfieldKSpadesFace,
  'ten_gallon_hat-J-diamonds': tenGallonHatJDiamondsFace,
  'tequila-9-clubs': tequila9ClubsFace,
  'whisky-Q-hearts': whiskyQHeartsFace,
  'bandidos-9-diamonds': bandidos9DiamondsFace,
  'chay_nguoc-9-clubs': chayNguoc9ClubsFace,
  'fantasma-10-spades': fantasma10SpadesFace,
  'fantasma-9-spades': fantasma9SpadesFace,
  'fuga-3-hearts': fuga3HeartsFace,
  'lemat-4-diamonds': lemat4DiamondsFace,
  'mira-6-clubs': mira6ClubsFace,
  'poker-J-hearts': pokerJHeartsFace,
  'ran_duoi_chuong-7-hearts': ranDuoiChuong7HeartsFace,
  'salvo-5-hearts': salvo5HeartsFace,
  'shotgun-K-spades': shotgunKSpadesFace,
  'sventagliata-2-spades': sventagliata2SpadesFace,
  'taglia-9-clubs': taglia9ClubsFace,
  'tomahawk-A-diamonds': tomahawkADiamondsFace,
  'tornado-A-clubs': tornadoAClubsFace,
  'ultimo_giro-8-diamonds': ultimoGiro8DiamondsFace,
};

export function getCardFaceAsset(card: Pick<CardInstance, 'key' | 'rank' | 'suit'>): string | undefined {
  return CARD_FACE_ASSETS[`${card.key}-${card.rank}-${card.suit}`];
}

export const CARD_ARTWORK_ASSETS: Record<string, string> = {
  bang: bangArtwork,
  barrel: barrelArtwork,
  beer: beerArtwork,
  cat_balou: catBalouArtwork,
  duel: duelArtwork,
  dynamite: dynamiteArtwork,
  gatling: gatlingArtwork,
  general_store: generalStoreArtwork,
  indians: indiansArtwork,
  jail: jailArtwork,
  missed: missedArtwork,
  mustang: mustangArtwork,
  panic: panicArtwork,
  remington: remingtonArtwork,
  rev_carabine: revCarabineArtwork,
  saloon: saloonArtwork,
  schofield: schofieldArtwork,
  scope: scopeArtwork,
  stagecoach: stagecoachArtwork,
  volcanic: volcanicArtwork,
  wells_fargo: wellsFargoArtwork,
  winchester: winchesterArtwork,
  bible: bibleArtwork,
  brawl: brawlArtwork,
  buffalo_rifle: buffaloRifleArtwork,
  can_can: canCanArtwork,
  canteen: canteenArtwork,
  conestoga: conestogaArtwork,
  derringer: derringerArtwork,
  dodge: dodgeArtwork,
  hideout: hideoutArtwork,
  howitzer: howitzerArtwork,
  iron_plate: ironPlateArtwork,
  knife: knifeArtwork,
  pepperbox: pepperboxArtwork,
  pony_express: ponyExpressArtwork,
  punch: punchArtwork,
  rag_time: ragTimeArtwork,
  silver: silverArtwork,
  sombrero: sombreroArtwork,
  springfield: springfieldArtwork,
  ten_gallon_hat: tenGallonHatArtwork,
  tequila: tequilaArtwork,
  whisky: whiskyArtwork,
  bandidos: bandidosArtwork,
  chay_nguoc: chayNguocArtwork,
  fantasma: fantasmaArtwork,
  fuga: fugaArtwork,
  lemat: lematArtwork,
  mira: miraArtwork,
  poker: pokerArtwork,
  ran_duoi_chuong: ranDuoiChuongArtwork,
  salvo: salvoArtwork,
  shotgun: shotgunArtwork,
  sventagliata: sventagliataArtwork,
  taglia: tagliaArtwork,
  tomahawk: tomahawkArtwork,
  tornado: tornadoArtwork,
  ultimo_giro: ultimoGiroArtwork,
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
