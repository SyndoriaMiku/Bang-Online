import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../../lib/i18n';
import { GameTable } from './GameTable';
import { createAdminUiTestFixture } from '../../pages/adminUiTestFixture';

function renderTable(mode: 'table' | 'pending' = 'table') {
  const fixture = createAdminUiTestFixture(mode);
  return renderToStaticMarkup(
    <LanguageProvider>
      <MemoryRouter>
        <GameTable room={fixture.room} payload={fixture.payload} userId={fixture.userId} connected={false} error="" busy={false} onGameAction={async () => false} onLeave={() => undefined} />
      </MemoryRouter>
    </LanguageProvider>,
  );
}

describe('polished game table presentation', () => {
  it('keeps a fixed preview rail and single hand back with count for every player', () => {
    const html = renderTable();
    expect(html).toContain('table-preview-rail');
    expect(html).toContain('Chọn một lá hoặc người chơi');
    expect(html).not.toContain('table-preview-layer');
    expect(html).toContain('×4');
    expect(html).toContain('×3');
    expect((html.match(/seat-hand-fan-cards/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(html).not.toContain('seat-hand-fan>small');
  });

  it('renders larger draw and discard piles and a hand count label', () => {
    const html = renderTable();
    expect(html).toContain('aria-label="Bộ rút · 42');
    expect(html).toContain('discard-card pile-button');
    expect(html).toContain('×6');
    expect(html).toContain('table-center');
  });
  it('shows a prominent role panel and keeps the log drawer closed by default', () => {
    const html = renderTable();
    expect(html).toContain('role-panel');
    expect(html).toContain('Vai trò của bạn');
    expect(html).toContain('Cảnh sát trưởng');
    expect(html).toContain('Tiêu diệt mọi tội phạm');
    expect(html).toContain('preview-panel');
    expect(html).toContain('preview-placeholder');
    expect(html).toContain('log-close');
  });

});
