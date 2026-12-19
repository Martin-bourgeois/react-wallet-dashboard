export type View = 'wallets' | 'controls' | 'pilotage';

interface Props {
  view: View;
  onChange: (view: View) => void;
  demo: boolean;
  onSignOut?: () => void;
}

const ITEMS: { view: View; label: string }[] = [
  { view: 'wallets', label: 'Portefeuilles' },
  { view: 'controls', label: 'Journal des contrôles' },
  { view: 'pilotage', label: 'Pilotage' },
];

export function Sidebar({ view, onChange, demo, onSignOut }: Props) {
  return (
    <nav className="sidebar" aria-label="Navigation principale">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">C</span>
        <span>Coop Caisse</span>
      </div>

      <ul className="nav-list">
        {ITEMS.map((item) => (
          <li key={item.view}>
            <button
              type="button"
              className={item.view === view ? 'nav-item active' : 'nav-item'}
              aria-current={item.view === view ? 'page' : undefined}
              onClick={() => onChange(item.view)}
            >
              {item.label}
            </button>
          </li>
        ))}
      </ul>

      <div className="sidebar-footer">
        <p className="muted small">{demo ? 'Données simulées' : 'Connectée à l’API'}</p>
        {onSignOut && (
          <button type="button" className="ghost" onClick={onSignOut}>
            Se déconnecter
          </button>
        )}
      </div>
    </nav>
  );
}
