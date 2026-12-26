import { useState } from 'react';
import type { GameAction } from '@bang/game';
import { GameTable } from '../components/game/GameTable';
import { useLanguage } from '../lib/i18n';
import {
  ADMIN_UI_TEST_PLAYER_COUNTS,
  createAdminUiTestFixture,
  type AdminUiTestFixtureMode,
  type AdminUiTestPlayerCount,
} from './adminUiTestFixture';

export async function adminUiTestGameAction(_action: GameAction): Promise<boolean> {
  return false;
}

export function AdminUiTestScreen({
  mode,
  onModeChange,
  playerCount = 3,
  onPlayerCountChange = () => undefined,
}: {
  mode: AdminUiTestFixtureMode;
  onModeChange(mode: AdminUiTestFixtureMode): void;
  playerCount?: AdminUiTestPlayerCount;
  onPlayerCountChange?: (count: AdminUiTestPlayerCount) => void;
}) {
  const { t } = useLanguage();
  const { room, payload, userId } = createAdminUiTestFixture(mode, playerCount);

  return <section className="admin-ui-test">
    <header className="page-head"><div><h1>{t('admin.uiTestTitle')}</h1></div></header>
    <div className="admin-ui-test-controls" role="group" aria-label={t('admin.uiTestModes')}>
      <button type="button" className={`btn ${mode === 'table' ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={mode === 'table'} onClick={() => onModeChange('table')}>{t('admin.uiTestTable')}</button>
      <button type="button" className={`btn ${mode === 'pending' ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={mode === 'pending'} onClick={() => onModeChange('pending')}>{t('admin.uiTestPending')}</button>
    </div>
    <div className="admin-ui-test-controls" role="group" aria-label={t('admin.uiTestPlayers')}>
      {ADMIN_UI_TEST_PLAYER_COUNTS.map((count) => <button key={count} type="button" className={`btn ${playerCount === count ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={playerCount === count} onClick={() => onPlayerCountChange(count)}>{t('admin.uiTestPlayerCount', { count })}</button>)}
    </div>
    <div className="admin-ui-test-table">
      <GameTable room={room} payload={payload} userId={userId} connected={false} error="" busy={false} onGameAction={adminUiTestGameAction} onLeave={() => undefined} />
    </div>
  </section>;
}

export function AdminUiTestPage() {
  const [mode, setMode] = useState<AdminUiTestFixtureMode>('table');
  const [playerCount, setPlayerCount] = useState<AdminUiTestPlayerCount>(7);
  return <AdminUiTestScreen mode={mode} onModeChange={setMode} playerCount={playerCount} onPlayerCountChange={setPlayerCount} />;
}
