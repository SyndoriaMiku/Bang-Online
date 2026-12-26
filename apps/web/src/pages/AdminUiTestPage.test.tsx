import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AdminRoute } from '../components/ProtectedRoute';
import { LanguageProvider } from '../lib/i18n';
import { AdminPage } from './AdminPage';
import { AdminUiTestScreen, adminUiTestGameAction } from './AdminUiTestPage';
import { createAdminUiTestFixture } from './adminUiTestFixture';

vi.mock('../lib/api', () => ({ api: vi.fn().mockResolvedValue({ invites: [], users: [] }), ApiError: class extends Error { code = 'INTERNAL'; } }));

const auth = { user: null as { role: string } | null, loading: false };
vi.mock('../lib/auth', () => ({ useAuth: () => auth }));

function wrap(ui: React.ReactNode, entries = ['/']) {
  return renderToStaticMarkup(<LanguageProvider><MemoryRouter initialEntries={entries}>{ui}</MemoryRouter></LanguageProvider>);
}

function seatCount(html: string) {
  return (html.match(/class="seat-card/g) ?? []).length;
}

describe('admin UI test page', () => {
  it('links to the UI test route from the admin page', () => {
    const html = wrap(<AdminPage />);
    expect(html).toContain('href="/admin/ui-test"');
  });

  it('renders three named seats in table mode through the page', () => {
    const html = wrap(<AdminUiTestScreen mode="table" onModeChange={() => undefined} />);
    expect(seatCount(html)).toBe(3);
    expect(html).toContain('Admin');
    expect(html).toContain('Player 2');
    expect(html).toContain('Player 3');
    expect(html).not.toContain('pending-overlay');
  });

  it('renders the pending overlay while retaining three seats', () => {
    const html = wrap(<AdminUiTestScreen mode="pending" onModeChange={() => undefined} />);
    expect(html).toContain('pending-overlay');
    expect(seatCount(html)).toBe(3);
    expect(html).toContain('Player 2');
    expect(html).toContain('Player 3');
  });

  it('renders seven and eight seats through the fixture count control', () => {
    const seven = wrap(<AdminUiTestScreen mode="table" onModeChange={() => undefined} playerCount={7} />);
    const eight = wrap(<AdminUiTestScreen mode="table" onModeChange={() => undefined} playerCount={8} />);
    expect(seatCount(seven)).toBe(7);
    expect(seatCount(eight)).toBe(8);
    expect(eight).toContain('Player 8');
  });

  it('settles local demo actions as no-ops without altering fixture data', async () => {
    const fixture = createAdminUiTestFixture('table');
    const before = JSON.stringify(fixture);
    await expect(adminUiTestGameAction({ type: 'end_turn' })).resolves.toBe(false);
    expect(JSON.stringify(fixture)).toBe(before);
  });

  it('keeps /admin/ui-test nested under AdminRoute', () => {
    const route = <Routes><Route element={<AdminRoute />}><Route path="/admin/ui-test" element={<div>ui-test-screen</div>} /></Route><Route path="/lobby" element={<div>lobby</div>} /><Route path="/login" element={<div>login</div>} /></Routes>;
    auth.user = { role: 'admin' };
    expect(wrap(route, ['/admin/ui-test'])).toContain('ui-test-screen');
    auth.user = { role: 'user' };
    expect(wrap(route, ['/admin/ui-test'])).not.toContain('ui-test-screen');
    auth.user = null;
    expect(wrap(route, ['/admin/ui-test'])).not.toContain('ui-test-screen');
    expect(wrap(route, ['/admin/ui-test'])).not.toContain('Table');
  });
});
