import { useState, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { initials } from '../../utils/helpers';

/* ── Icon ── */
const PATHS = {
  home:"M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H4a1 1 0 01-1-1V9.5z|M9 21V12h6v9",
  building:"M3 3h18v18H3z|M9 3v18|M15 3v18|M3 9h18|M3 15h18",
  map:"M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z|M12 11.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z",
  bed:"M2 20V9a2 2 0 012-2h16a2 2 0 012 2v11|M2 14h20|M7 14V9",
  bath:"M9 6a1 1 0 012 0v6H9V6z|M2 14a2 2 0 012-2h16a2 2 0 012 2v2H2v-2z",
  max:"M15 3h6v6|M9 21H3v-6|M21 3l-7 7|M3 21l7-7",
  car:"M5 17H3v-5l2-5h14l2 5v5h-2|M5 17h14|M7 17a2 2 0 100 4 2 2 0 000-4z|M17 17a2 2 0 100 4 2 2 0 000-4z",
  tree:"M12 22v-7|M8 12l4-8 4 8|M6 16l6-11 6 11",
  star:"M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z",
  heart:"M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z",
  users:"M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2|M9 11a4 4 0 100-8 4 4 0 000 8z|M23 21v-2a4 4 0 00-3-3.87|M16 3.13a4 4 0 010 7.75",
  credit:"M1 4h22v16H1z|M1 10h22",
  file:"M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z|M14 2v6h6",
  calendar:"M3 4h18v18H3z|M16 2v4|M8 2v4|M3 10h18",
  chart:"M22 12l-4 0-3 9-6-18-3 9-4 0",
  settings:"M12 15a3 3 0 100-6 3 3 0 000 6z",
  logout:"M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4|M16 17l5-5-5-5|M21 12H9",
  search:"M11 4a7 7 0 100 14A7 7 0 0011 4z|M21 21l-4.35-4.35",
  chevl:"M15 18l-6-6 6-6",
  chevr:"M9 18l6-6-6-6",
  plus:"M12 5v14|M5 12h14",
  eye:"M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z|M12 9a3 3 0 100 6 3 3 0 000-6z",
  shield:"M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z",
  bell:"M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9|M13.73 21a2 2 0 01-3.46 0",
  wallet:"M20 12V8H6a2 2 0 01-2-2c0-1.1.9-2 2-2h12v4|M4 6v12a2 2 0 002 2h14v-4",
  alert:"M12 2a10 10 0 100 20A10 10 0 0012 2z|M12 8v4|M12 16h.01",
  warning:"M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z|M12 9v4|M12 17h.01",
  trending:"M23 6l-9.5 9.5-5-5L1 18|M17 6h6v6",
  check:"M20 6L9 17l-5-5",
  grid:"M3 3h7v7H3z|M14 3h7v7h-7z|M14 14h7v7h-7z|M3 14h7v7H3z",
  layout:"M3 3h18v18H3z|M3 9h18|M9 21V9",
  vr:"M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z",
  // Nouvelles icônes
  lock:"M19 11H5a2 2 0 00-2 2v7a2 2 0 002 2h14a2 2 0 002-2v-7a2 2 0 00-2-2z|M7 11V7a5 5 0 0110 0v4",
  unlock:"M19 11H5a2 2 0 00-2 2v7a2 2 0 002 2h14a2 2 0 002-2v-7a2 2 0 00-2-2z|M7 11V7a5 5 0 019.9-1",
  key:"M21 2l-2 2m-7.61 7.61a5.5 5.5 0 11-7.778 7.778 5.5 5.5 0 017.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4",
  info:"M12 22a10 10 0 100-20 10 10 0 000 20z|M12 8h.01|M12 12v4",
  refresh:"M23 4v6h-6|M1 20v-6h6|M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15",
  edit:"M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7|M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z",
  trash:"M3 6h18|M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6|M8 6V4a1 1 0 011-1h6a1 1 0 011 1v2",
  save:"M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z|M17 21v-8H7v8|M7 3v5h8",
  user:"M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2|M12 11a4 4 0 100-8 4 4 0 000 8z",
  phone:"M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.81a19.79 19.79 0 01-3.07-8.67A2 2 0 012 .84h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.09 8.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z",
  mail:"M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z|M22 6l-10 7L2 6",
  globe:"M12 2a10 10 0 100 20A10 10 0 0012 2z|M2 12h20|M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z",
  pin:"M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z|M12 11.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z",
  bank:"M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z|M9 22V12h6v10",
  coin:"M12 2a10 10 0 100 20A10 10 0 0012 2z|M12 6v2|M12 16v2|M8 12h8",
  arrowup:"M12 19V5|M5 12l7-7 7 7",
  arrowdown:"M12 5v14|M19 12l-7 7-7-7",
  tag:"M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z|M7 7h.01",
  link:"M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71|M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71",
  camera:"M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z|M12 17a4 4 0 100-8 4 4 0 000 8z",
  sofa:"M20 9V6a2 2 0 00-2-2H6a2 2 0 00-2 2v3|M2 11a2 2 0 012 2v2h16v-2a2 2 0 012-2 2 2 0 01-2-2H4a2 2 0 01-2 2z|M4 15v4|M20 15v4",
  leaf:"M17 8C8 10 5.9 16.17 3.82 22|M9.1 9.1C11 5.93 14.24 4 18 4c.34 4.76-3.32 9.26-8.9 9.1z",
  exterior:"M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z|M9 22V12h6v10|M12 2v4",
  x:"M18 6L6 18|M6 6l12 12",
  arrowleft:"M19 12H5|M12 19l-7-7 7-7",
  arrowright:"M5 12h14|M12 5l7 7-7 7",
  send:"M22 2L11 13|M22 2L15 22l-4-9-9-4 20-7z",
  copy:"M20 9h-9a2 2 0 00-2 2v9a2 2 0 002 2h9a2 2 0 002-2v-9a2 2 0 00-2-2z|M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1",
  qr:"M3 3h6v6H3z|M15 3h6v6h-6z|M3 15h6v6H3z|M15 15h2v2h-2z|M19 15v2|M15 19h2|M19 19v2|M21 17h-2",
};

export function Icon({ name, size = 16, color = 'currentColor' }) {
  const paths = (PATHS[name] || 'M0 0').split('|');
  return (
    <svg width={size} height={size} fill="none" viewBox="0 0 24 24"
      stroke={color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"
      style={{ flexShrink: 0 }}>
      {paths.map((p, i) => <path key={i} d={p} />)}
    </svg>
  );
}

/* ── Badge ── */
export function Bdg({ v = 'bdg-neutral', children }) {
  return <span className={`badge ${v}`}>{children}</span>;
}

/* ── Stars ── */
export function Stars({ note }) {
  return (
    <div className="stars">
      {[1,2,3,4,5].map(i => (
        <span key={i} className={`star ${i <= Math.round(note) ? 'on' : 'off'}`}>★</span>
      ))}
    </div>
  );
}

/* ── Avatar ── */
export function Av({ name, size = 34 }) {
  return (
    <div className="avatar" style={{ width: size, height: size, fontSize: size * .28 }}>
      {initials(name)}
    </div>
  );
}

/* ── Modal ── */
export function Modal({ open, onClose, title, children, maxW = '600px' }) {
  if (!open) return null;
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" style={{ maxWidth: maxW }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">{title}</span>
          <button type="button" className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

/* ── Toast system ── */
let _setToasts = null;
export const toast = {
  s: m => _setToasts && _setToasts(t => [...t, { id: Date.now(), k: 's', m }]),
  e: m => _setToasts && _setToasts(t => [...t, { id: Date.now(), k: 'e', m }]),
  i: m => _setToasts && _setToasts(t => [...t, { id: Date.now(), k: 'i', m }]),
};
export function Toaster() {
  const [ts, set] = useState([]);
  _setToasts = set;
  useEffect(() => {
    if (!ts.length) return;
    const t = setTimeout(() => set(x => x.slice(1)), 3200);
    return () => clearTimeout(t);
  }, [ts]);
  return (
    <div className="toast-wrap">
      {ts.map(t => (
        <div key={t.id} className={`toast ${t.k}`}>
          <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0}}>
            {t.k === 's' ? <path d="M20 6L9 17l-5-5"/> : t.k === 'e' ? <><path d="M18 6L6 18"/><path d="M6 6l12 12"/></> : <><path d="M12 22a10 10 0 100-20 10 10 0 000 20z"/><path d="M12 8h.01"/><path d="M12 12v4"/></>}
          </svg>
          {t.m}
        </div>
      ))}
    </div>
  );
}

/* ── Theme toggle button ── */
export function ThemeToggle() {
  const { toggle } = useTheme();
  return (
    <button type="button" className="theme-toggle" onClick={toggle} aria-label="Basculer thème">
      <span className="t-icon t-sun">
        <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>
        </svg>
      </span>
      <span className="t-icon t-moon">
        <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/>
        </svg>
      </span>
    </button>
  );
}
