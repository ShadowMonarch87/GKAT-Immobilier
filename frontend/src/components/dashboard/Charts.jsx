/**
 * Dashboards ECharts — GKAT Immobilier
 * Utilise Apache ECharts via CDN (chargé dynamiquement)
 */
import { useState, useEffect, useRef } from 'react';
import { getAnalyticsAdmin, getAnalyticsProp, getAnalyticsClient } from '../../services/api';
import { Icon } from '../ui';

// ── Load ECharts dynamically ─────────────────────────────────────────────────
let echartsPromise = null;
function loadECharts() {
  if (!echartsPromise) {
    echartsPromise = new Promise((resolve, reject) => {
      if (window.echarts) { resolve(window.echarts); return; }
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/echarts@5.4.3/dist/echarts.min.js';
      s.onload  = () => resolve(window.echarts);
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  return echartsPromise;
}

// ── Generic EChart wrapper ────────────────────────────────────────────────────
function EChart({ option, height = 280, style = {} }) {
  const ref     = useRef(null);
  const chartRef= useRef(null);

  useEffect(() => {
    let chart;
    loadECharts().then(echarts => {
      if (!ref.current) return;
      chart = echarts.init(ref.current, null, { renderer: 'canvas' });
      chartRef.current = chart;
      chart.setOption(option);
    }).catch(() => {});
    const onResize = () => chartRef.current?.resize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      chart?.dispose();
    };
  }, []);

  useEffect(() => {
    if (chartRef.current && option) chartRef.current.setOption(option, true);
  }, [option]);

  return <div ref={ref} style={{ width: '100%', height, ...style }} />;
}

// ── Colours ───────────────────────────────────────────────────────────────────
const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark';
const C = {
  gold:  '#A8834A',
  goldL: '#C9A96E',
  green: '#3A7D5C',
  blue:  '#3A5FA0',
  red:   '#B84040',
  text:  () => isDark() ? '#D4CFC8' : '#1A1714',
  muted: () => isDark() ? '#6B6358' : '#9A9189',
  bg:    () => isDark() ? '#1F1D1A' : '#FFFFFF',
  line:  () => isDark() ? '#2E2B27' : '#D8D2C8',
};

// ── Stat card ─────────────────────────────────────────────────────────────────
function StatCard({ icon, label, value, sub, color = 'si-g' }) {
  return (
    <div className="stat-card">
      <div className={`si ${color}`}>
        <Icon name={icon} size={20} color="currentColor" />
      </div>
      <div>
        <div className="stat-lbl">{label}</div>
        <div className="stat-val">{value ?? '—'}</div>
        {sub && <div className="stat-sub">{sub}</div>}
      </div>
    </div>
  );
}

function fmtFcfa(n) {
  if (!n) return '0 FCFA';
  if (n >= 1e9) return (n/1e9).toFixed(1) + 'Md FCFA';
  if (n >= 1e6) return (n/1e6).toFixed(1) + 'M FCFA';
  if (n >= 1e3) return (n/1e3).toFixed(0) + 'K FCFA';
  return n.toLocaleString('fr-FR') + ' FCFA';
}

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN DASHBOARD
// ─────────────────────────────────────────────────────────────────────────────
export function AdminDashboard() {
  const [data, setData]     = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAnalyticsAdmin()
      .then(d => { if (d && typeof d === 'object') setData(d); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loader />;
  if (!data) return <NoData />;

  const commMois = data.commissions_mois || [];
  const usersMois = data.users_mois || [];
  const statuts = data.statuts_biens || {};

  const commissionsOption = {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', formatter: p => `${p[0].name}<br/>Commissions : ${fmtFcfa(p[0].value)}` },
    xAxis: { type: 'category', data: commMois.map(c => c.mois.slice(5)), axisLine: { lineStyle: { color: C.line() } }, axisLabel: { color: C.muted(), fontSize: 11 } },
    yAxis: { type: 'value', axisLabel: { color: C.muted(), fontSize: 10, formatter: v => fmtFcfa(v) }, splitLine: { lineStyle: { color: C.line(), type: 'dashed' } } },
    series: [{ type: 'bar', data: commMois.map(c => c.montant), itemStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: C.gold }, { offset: 1, color: C.goldL }] }, borderRadius: [4, 4, 0, 0] }, name: 'Commissions' }],
    grid: { left: 16, right: 16, bottom: 24, top: 16, containLabel: true },
  };

  const usersOption = {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: usersMois.map(u => u.mois.slice(5)), axisLine: { lineStyle: { color: C.line() } }, axisLabel: { color: C.muted(), fontSize: 11 } },
    yAxis: { type: 'value', axisLabel: { color: C.muted(), fontSize: 10 }, splitLine: { lineStyle: { color: C.line(), type: 'dashed' } } },
    series: [{ type: 'line', data: usersMois.map(u => u.nb), smooth: true, itemStyle: { color: C.blue }, areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: C.blue + '55' }, { offset: 1, color: C.blue + '00' }] } }, name: 'Nouveaux utilisateurs' }],
    grid: { left: 16, right: 16, bottom: 24, top: 16, containLabel: true },
  };

  const statutsBiensOption = {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
    legend: { bottom: 0, textStyle: { color: C.text(), fontSize: 11 } },
    series: [{
      type: 'pie', radius: ['45%', '70%'], center: ['50%', '42%'],
      data: [
        { value: statuts.disponible, name: 'Disponible', itemStyle: { color: C.green } },
        { value: statuts.vendu,      name: 'Vendu',      itemStyle: { color: C.blue } },
        { value: statuts.loue,       name: 'Loué',       itemStyle: { color: '#7B5EA7' } },
      ].filter(d => d.value > 0),
      label: { show: false },
      emphasis: { itemStyle: { shadowBlur: 10, shadowOffsetX: 0, shadowColor: 'rgba(0,0,0,0.2)' } },
    }],
  };

  const rolesOption = {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'item' },
    series: [{
      type: 'pie', radius: '60%',
      data: (data.users_par_role || []).map(r => ({
        value: r.nb,
        name: r.role === 'ADMIN' ? 'Admin' : r.role === 'PROPRIETAIRE' ? 'Propriétaire' : 'Client',
        itemStyle: { color: r.role === 'ADMIN' ? C.red : r.role === 'PROPRIETAIRE' ? C.gold : C.blue },
      })),
      label: { color: C.text(), fontSize: 11 },
    }],
  };

  return (
    <div>
      <SectionTitle>Vue d'ensemble — Administration</SectionTitle>

      <div className="stat-grid">
        <StatCard icon="coin"    label="Commissions totales" value={fmtFcfa(data.total_commissions)} color="si-g" />
        <StatCard icon="home"    label="Biens actifs"        value={data.biens_actifs}               color="si-b" />
        <StatCard icon="users"   label="Utilisateurs"        value={data.total_utilisateurs}         color="si-gr" />
        <StatCard icon="credit"  label="Transactions"        value={data.total_transactions}         color="si-g" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
        <ChartCard title="Commissions mensuelles (FCFA)">
          <EChart option={commissionsOption} height={220} />
        </ChartCard>
        <ChartCard title="Nouveaux utilisateurs / mois">
          <EChart option={usersOption} height={220} />
        </ChartCard>
        <ChartCard title="Statut des biens">
          <EChart option={statutsBiensOption} height={220} />
        </ChartCard>
        <ChartCard title="Répartition des rôles">
          <EChart option={rolesOption} height={220} />
        </ChartCard>
      </div>

      {/* Top propriétaires */}
      {(data.top_proprietaires || []).length > 0 && (
        <ChartCard title="Top propriétaires générateurs de commissions">
          <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: 'Jost,sans-serif', fontSize: '.8125rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--line)' }}>
                {['Rang', 'Propriétaire', 'Volume brut', 'Commission'].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '8px 12px', color: 'var(--ink4)', fontWeight: 600, textTransform: 'uppercase', fontSize: '.65rem', letterSpacing: '.08em' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.top_proprietaires.map((p, i) => (
                <tr key={p.id} style={{ borderBottom: '1px solid var(--line)' }}>
                  <td style={{ padding: '10px 12px', fontWeight: 700, color: i === 0 ? '#F59E0B' : 'var(--ink3)' }}>#{i+1}</td>
                  <td style={{ padding: '10px 12px', color: 'var(--ink)', fontWeight: 500 }}>{p.nom}</td>
                  <td style={{ padding: '10px 12px', color: 'var(--gold)' }}>{fmtFcfa(p.brut)}</td>
                  <td style={{ padding: '10px 12px', color: 'var(--red)' }}>{fmtFcfa(p.commission)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ChartCard>
      )}

      {/* Dernières transactions */}
      {(data.derniers_paiements || []).length > 0 && (
        <ChartCard title="Dernières transactions">
          <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: 'Jost,sans-serif', fontSize: '.8125rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--line)' }}>
                {['Client', 'Bien', 'Montant', 'Commission', 'Net', 'Date'].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '8px 10px', color: 'var(--ink4)', fontWeight: 600, fontSize: '.65rem', letterSpacing: '.08em', textTransform: 'uppercase' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.derniers_paiements.map(p => (
                <tr key={p.id} style={{ borderBottom: '1px solid var(--line)' }}>
                  <td style={{ padding: '8px 10px', color: 'var(--ink)', fontWeight: 500 }}>{p.client}</td>
                  <td style={{ padding: '8px 10px', color: 'var(--ink3)', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.bien}</td>
                  <td style={{ padding: '8px 10px', color: 'var(--gold)', fontWeight: 600 }}>{fmtFcfa(p.montant)}</td>
                  <td style={{ padding: '8px 10px', color: 'var(--red)' }}>{fmtFcfa(p.commission)}</td>
                  <td style={{ padding: '8px 10px', color: 'var(--green)' }}>{fmtFcfa(p.net)}</td>
                  <td style={{ padding: '8px 10px', color: 'var(--ink4)', fontSize: '.75rem' }}>{p.date ? new Date(p.date).toLocaleDateString('fr-FR') : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ChartCard>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// PROPRIÉTAIRE DASHBOARD
// ─────────────────────────────────────────────────────────────────────────────
export function ProprietaireDashboard({ user }) {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAnalyticsProp()
      .then(d => { if (d && typeof d === 'object') setData(d); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loader />;
  if (!data) return <NoData />;

  const mois = data.revenus_mois || [];
  const statuts2 = data.statuts_biens || {};

  const revenusOption = {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', formatter: params => {
      const m = params[0]?.name || '';
      return `${m}<br/>` + params.map(p => `${p.seriesName} : ${fmtFcfa(p.value)}`).join('<br/>');
    }},
    legend: { data: ['Brut', 'Net'], bottom: 0, textStyle: { color: C.text(), fontSize: 11 } },
    xAxis: { type: 'category', data: mois.map(m => m.mois.slice(5)), axisLabel: { color: C.muted(), fontSize: 11 }, axisLine: { lineStyle: { color: C.line() } } },
    yAxis: { type: 'value', axisLabel: { color: C.muted(), fontSize: 10, formatter: v => fmtFcfa(v) }, splitLine: { lineStyle: { color: C.line(), type: 'dashed' } } },
    series: [
      { name: 'Brut', type: 'bar', data: mois.map(m => m.brut), itemStyle: { color: C.gold, borderRadius: [4,4,0,0] }, barGap: '5%' },
      { name: 'Net',  type: 'bar', data: mois.map(m => m.net),  itemStyle: { color: C.green, borderRadius: [4,4,0,0] } },
    ],
    grid: { left: 16, right: 16, bottom: 40, top: 16, containLabel: true },
  };

  const statutsOption = {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'item', formatter: '{b}: {c}' },
    series: [{
      type: 'pie', radius: ['40%', '65%'], center: ['50%', '50%'],
      data: [
        { value: statuts2.disponible, name: 'Disponible', itemStyle: { color: C.green } },
        { value: statuts2.vendu,      name: 'Vendu',      itemStyle: { color: C.blue } },
        { value: statuts2.loue,       name: 'Loué',       itemStyle: { color: '#7B5EA7' } },
      ].filter(d => d.value > 0),
      label: { color: C.text(), fontSize: 11 },
    }],
  };

  return (
    <div>
      <SectionTitle>Tableau de bord — {user.first_name}</SectionTitle>

      <div className="stat-grid">
        <StatCard icon="coin"     label="Revenus bruts"    value={fmtFcfa(data.total_brut)}       sub="Avant commission" color="si-g" />
        <StatCard icon="chart"    label="Commission (10%)" value={fmtFcfa(data.total_commission)}  color="si-r" />
        <StatCard icon="check"    label="Revenus nets"     value={fmtFcfa(data.total_net)}         sub="Ce que vous percevez" color="si-gr" />
        <StatCard icon="home"     label="Mes biens"        value={data.nb_biens}                   color="si-b" />
        <StatCard icon="calendar" label="Visites reçues"   value={data.visites?.total}             color="si-g" />
        <StatCard icon="shield"   label="Visites effectuées" value={data.visites?.effectuees}      color="si-gr" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: '1rem', marginBottom: '1rem' }}>
        <ChartCard title="Revenus bruts vs nets (FCFA)">
          <EChart option={revenusOption} height={220} />
        </ChartCard>
        <ChartCard title="Statut de mes biens">
          <EChart option={statutsOption} height={220} />
        </ChartCard>
      </div>

      {/* Dernières transactions */}
      {(data.transactions_recentes || []).length > 0 && (
        <ChartCard title="Dernières transactions">
          <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: 'Jost,sans-serif', fontSize: '.8125rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--line)' }}>
                {['Bien', 'Date', 'Brut', 'Commission', 'Net perçu', 'Statut'].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '8px 10px', color: 'var(--ink4)', fontWeight: 600, fontSize: '.65rem', letterSpacing: '.08em', textTransform: 'uppercase' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.transactions_recentes.map(t => (
                <tr key={t.id} style={{ borderBottom: '1px solid var(--line)' }}>
                  <td style={{ padding: '8px 10px', color: 'var(--ink)', fontWeight: 500 }}>{t.bien}</td>
                  <td style={{ padding: '8px 10px', color: 'var(--ink4)', fontSize: '.75rem' }}>{t.date ? new Date(t.date).toLocaleDateString('fr-FR') : '—'}</td>
                  <td style={{ padding: '8px 10px', color: 'var(--gold)' }}>{fmtFcfa(t.brut)}</td>
                  <td style={{ padding: '8px 10px', color: 'var(--red)' }}>-{fmtFcfa(t.commission)}</td>
                  <td style={{ padding: '8px 10px', color: 'var(--green)', fontWeight: 600 }}>{fmtFcfa(t.net)}</td>
                  <td style={{ padding: '8px 10px' }}>
                    <span style={{ fontSize: '.65rem', fontWeight: 700, background: 'var(--green-bg)', color: 'var(--green)', border: '1px solid var(--green-bd)', borderRadius: 999, padding: '2px 8px', textTransform: 'uppercase', letterSpacing: '.06em' }}>
                      {t.statut}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ChartCard>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// CLIENT DASHBOARD
// ─────────────────────────────────────────────────────────────────────────────
export function ClientDashboard({ user }) {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAnalyticsClient()
      .then(d => { if (d && typeof d === 'object') setData(d); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loader />;

  return (
    <div>
      <SectionTitle>Bonjour, {user.first_name}</SectionTitle>

      <div className="stat-grid">
        <StatCard icon="heart"    label="Favoris"        value={data?.nb_favoris}      color="si-r" />
        <StatCard icon="calendar" label="Visites"         value={data?.nb_visites}      color="si-b" />
        <StatCard icon="home"     label="Réservations"    value={data?.nb_reservations} color="si-g" />
        <StatCard icon="file"     label="Demandes actives" value="—"                    color="si-gr" />
      </div>

      {/* Prochaines visites */}
      {(data?.prochaines_visites || []).length > 0 && (
        <ChartCard title="Prochaines visites">
          {data.prochaines_visites.map(v => (
            <div key={v.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--line)' }}>
              <div>
                <div style={{ fontWeight: 600, color: 'var(--ink)', fontSize: '.875rem', fontFamily: 'Jost,sans-serif' }}>{v.bien}</div>
                <div style={{ color: 'var(--ink4)', fontSize: '.75rem', marginTop: 2 }}>{new Date(v.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
              </div>
              <span style={{ fontSize: '.65rem', fontWeight: 700, background: 'var(--blue-bg)', color: 'var(--blue)', border: '1px solid var(--blue-bd)', borderRadius: 999, padding: '3px 10px', textTransform: 'uppercase', letterSpacing: '.06em' }}>
                {v.statut}
              </span>
            </div>
          ))}
        </ChartCard>
      )}

      {/* Réservations */}
      {(data?.reservations || []).length > 0 && (
        <ChartCard title="Mes réservations">
          {data.reservations.map(r => (
            <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--line)' }}>
              <div>
                <div style={{ fontWeight: 600, color: 'var(--ink)', fontSize: '.875rem', fontFamily: 'Jost,sans-serif' }}>{r.bien}</div>
                <div style={{ color: 'var(--ink4)', fontSize: '.75rem', marginTop: 2 }}>
                  {new Date(r.date_debut).toLocaleDateString('fr-FR')} → {new Date(r.date_fin).toLocaleDateString('fr-FR')}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ color: 'var(--gold)', fontWeight: 700, fontSize: '.9375rem', fontFamily: 'Cormorant Garamond,serif' }}>{Number(r.montant).toLocaleString('fr-FR')} FCFA</div>
                <span style={{ fontSize: '.65rem', fontWeight: 700, background: r.statut === 'CONFIRMEE' ? 'var(--green-bg)' : 'var(--gold-bg)', color: r.statut === 'CONFIRMEE' ? 'var(--green)' : 'var(--gold)', border: `1px solid ${r.statut === 'CONFIRMEE' ? 'var(--green-bd)' : 'var(--gold-bd)'}`, borderRadius: 999, padding: '2px 8px', textTransform: 'uppercase', letterSpacing: '.06em' }}>
                  {r.statut}
                </span>
              </div>
            </div>
          ))}
        </ChartCard>
      )}

      {(!data?.nb_visites && !data?.nb_favoris) && (
        <div style={{ textAlign: 'center', padding: '3rem', background: 'var(--bg2)', borderRadius: '1rem', border: '1px solid var(--line)' }}>
          <Icon name="home" size={40} color="var(--gold)" />
          <p style={{ color: 'var(--ink)', fontFamily: 'Cormorant Garamond,serif', fontSize: '1.25rem', marginBottom: '.5rem', marginTop: '1rem' }}>
            Découvrez nos propriétés
          </p>
          <p style={{ color: 'var(--ink4)', fontFamily: 'Jost,sans-serif', fontSize: '.875rem' }}>
            Commencez par explorer les biens disponibles et ajoutez vos favoris.
          </p>
        </div>
      )}
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function Loader() {
  return <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem', color: 'var(--ink4)', fontFamily: 'Jost,sans-serif', alignItems: 'center', gap: 12 }}>
    <div style={{ width: 20, height: 20, border: '2px solid var(--line2)', borderTop: '2px solid var(--gold)', borderRadius: '50%', animation: 'kspin .7s linear infinite' }} />
    Chargement des données…
  </div>;
}
function NoData() {
  return <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--ink4)', fontFamily: 'Jost,sans-serif' }}>Données non disponibles.</div>;
}
function SectionTitle({ children }) {
  return <h2 style={{ fontSize: '1.5rem', color: 'var(--ink)', letterSpacing: '-.02em', marginBottom: '1.5rem', fontFamily: 'Cormorant Garamond,serif' }}>{children}</h2>;
}
function ChartCard({ title, children }) {
  return (
    <div className="card" style={{ padding: '1.25rem', marginBottom: '1rem' }}>
      <h3 style={{ fontFamily: 'Jost,sans-serif', fontSize: '.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.1em', color: 'var(--ink4)', marginBottom: '1rem' }}>
        {title}
      </h3>
      {children}
    </div>
  );
}
