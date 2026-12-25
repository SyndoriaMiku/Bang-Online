import { useState } from 'react';
import type { GameAction } from '@bang/game';
import { GameTable } from '../components/game/GameTable';
import { useLanguage } from '../lib/i18n';
import { createAdminUiTestFixture, type AdminUiTestFixtureMode } from './adminUiTestFixture';

export async function adminUiTestGameAction(_action: GameAction): Promise<boolean> {
  return false;
}

export function AdminUiTestScreen({ mode, onModeChange }: { mode: AdminUiTestFixtureMode; onModeChange(mode: AdminUiTestFixtureMode): void }) {
  const { t } = useLanguage();
  const { room, payload, userId } = createAdminUiTestFixture(mode);

  return <section className="admin-ui-test">
    <header className="page-head"><div><h1>{t('admin.uiTestTitle')}</h1><p className="hint">{t('admin.uiTestDescription')}</p></div></header>
    <div className="admin-ui-test-controls" role="group" aria-label={t('admin.uiTestModes')}>
      <button type="button" className={`btn ${mode === 'table' ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={mode === 'table'} onClick={() => onModeChange('table')}>{t('admin.uiTestTable')}</button>
      <button type="button" className={`btn ${mode === 'pending' ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={mode === 'pending'} onClick={() => onModeChange('pending')}>{t('admin.uiTestPending')}</button>
    </div>
    <div className="admin-ui-test-table">
      <GameTable room={room} payload={payload} userId={userId} connected={false} error="" busy={false} onGameAction={adminUiTestGameAction} onLeave={() => undefined} />
    </div>
  </section>;
}

export function AdminUiTestPage() {
  const [mode, setMode] = useState<AdminUiTestFixtureMode>('table');
  return <AdminUiTestScreen mode={mode} onModeChange={setMode} />;
}
