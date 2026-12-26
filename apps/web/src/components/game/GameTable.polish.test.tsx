import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../../lib/i18n';
import { GameTable } from './GameTable';
import { createAdminUiTestFixture } from '../../pages/adminUiTestFixture';

function renderTable(mode: 'table' | 'pending' = 'table', mutate?: (fixture: ReturnType<typeof createAdminUiTestFixture>) => void) {
  const fixture = createAdminUiTestFixture(mode);
  mutate?.(fixture);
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
    expect(html).toContain('seat-horizontal');
    expect(html).not.toContain('preview-panel');
    expect(html).not.toContain('preview-placeholder');
    expect(html).toContain('Lượt của bạn');
    expect(html).not.toContain('chọn bài để chơi');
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
    expect(html).toContain('><span>42</span><');
    expect(html).toContain('><span>6</span><');
    expect(html).not.toContain('>Bộ rút · 42<');
    expect(html).not.toContain('>Chồng hủy · 6<');
    expect(html).toContain('×6');
    expect(html).toContain('table-center');
  });
  it('shows a prominent role panel and keeps the log drawer closed by default', () => {
    const html = renderTable();
    expect(html).toContain('role-panel');
    expect(html).toContain('Vai trò của bạn');
    expect(html).toContain('Cảnh sát trưởng');
    expect(html).toContain('Tiêu diệt mọi tội phạm');
    expect(html).toContain('log-close');
  });
  it('renders the hand bar below and outside the felt table', () => {
    const html = renderTable();
    expect(html).toContain('class="self-area"');
    expect(html.indexOf('class="hand-dock"')).toBeGreaterThan(html.indexOf('</main>'));
  });
  it('keeps a fixed in-play frame and marks it empty for players with no cards in play', () => {
    const before = renderTable();
    const after = renderTable('table', (fixture) => { fixture.payload.view.players[1]!.inPlay = []; });
    expect((before.match(/seat-gear-panel/g) ?? []).length).toBe(3);
    expect(before).not.toContain('seat-gear-panel is-empty');
    expect((after.match(/seat-gear-panel/g) ?? []).length).toBe(3);
    expect((after.match(/seat-gear-panel is-empty/g) ?? []).length).toBe(1);
    expect(after).not.toContain('Chưa có trang bị');
  });

});
