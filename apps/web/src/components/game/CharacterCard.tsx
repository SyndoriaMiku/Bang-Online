import { ALL_CHARACTERS } from '@bang/game';
import { CHARACTER_PORTRAIT_ASSETS } from '../../lib/assets';
import { getCharacterDescription, getCharacterName } from '../../lib/cardPresentation';
import { useLanguage } from '../../lib/i18n';

export function CharacterCard({ characterId, hp, maxHp }: {
  characterId: string; hp?: number; maxHp?: number;
}) {
  const { language } = useLanguage();
  const name = getCharacterName(characterId, language);
  const description = getCharacterDescription(characterId, language);
  const portrait = CHARACTER_PORTRAIT_ASSETS[characterId];
  const baseHp = ALL_CHARACTERS.find((character) => character.id === characterId)?.hp ?? 0;
  const max = maxHp ?? baseHp;
  const current = hp ?? max;
  return <div className="character-card">
    <div className="character-card-frame">
      <div className="character-card-title">{name}</div>
      <div className="character-card-portrait">
        {portrait ? <img src={portrait} alt={name} draggable={false} /> : <span className="portrait-fallback">♠</span>}
      </div>
      {description && <p className="character-card-ability">{description}</p>}
      <div className="character-card-hp" aria-label={`${current}/${max}`}>
        <span className="hp-bullets">{Array.from({ length: Math.max(max, 0) }, (_, index) => <span key={index} className={`hp-bullet ${index < current ? 'filled' : ''}`} />)}</span>
        <b>{current}/{max}</b>
      </div>
    </div>
  </div>;
}
