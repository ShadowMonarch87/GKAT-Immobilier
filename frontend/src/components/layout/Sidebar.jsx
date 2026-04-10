import { Icon, Av, Bdg, ThemeToggle } from '../ui';
import { ROLE_LBL } from '../../utils/helpers';

export default function Sidebar({ user, navItems, active, onNav, collapsed, onCollapse }) {
  const roleCls = { ADMIN: 'bdg-red', PROPRIETAIRE: 'bdg-gold', CLIENT_ACHETEUR: 'bdg-blue', CLIENT_LOCATAIRE: 'bdg-blue', AGENT_IMMOBILIER: 'bdg-neutral' };
  const name = `${user.first_name || user.first || ''} ${user.last_name || user.last || ''}`.trim();

  return (
    <aside className={`sidebar${collapsed ? ' col' : ''}`}>
      <div className="sb-head">
        {!collapsed && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div className="nav-logo-mark">
              <span style={{ fontFamily: 'Georgia,serif', fontSize: 14, fontWeight: 600, color: '#fff' }}>G</span>
            </div>
            <span style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1rem', color: 'var(--ink)' }}>GKAT Immobilier</span>
          </div>
        )}
        <button
          onClick={onCollapse}
          style={{ background: 'none', border: 'none', color: 'var(--ink3)', cursor: 'pointer', padding: 4, borderRadius: 6, transition: 'transform .25s', transform: collapsed ? 'rotate(180deg)' : 'none', marginLeft: collapsed ? 'auto' : 0, flexShrink: 0 }}
        >
          <Icon name="chevl" size={16} />
        </button>
      </div>

      {!collapsed && (
        <div className="sb-user">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Av name={name || user.username} size={38} />
            <div style={{ minWidth: 0 }}>
              <div style={{ color: 'var(--ink)', fontSize: '.8125rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {name || user.username}
              </div>
              <Bdg v={roleCls[user.role] || 'bdg-neutral'}>{ROLE_LBL[user.role] || user.role}</Bdg>
            </div>
          </div>
        </div>
      )}

      <nav className="sb-nav">
        {navItems.map(item => (
          <button
            key={item.id}
            className={`sb-item${active === item.id ? ' on' : ''}`}
            onClick={() => onNav(item.id)}
            title={collapsed ? item.label : undefined}
          >
            <Icon name={item.icon} size={17} color={active === item.id ? 'var(--gold)' : 'var(--ink3)'} />
            <span className="lbl">{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="sb-bot" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <ThemeToggle />
      </div>
    </aside>
  );
}
