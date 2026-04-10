/**
 * ReservationCalendar.jsx — Calendrier style Airbnb
 * Affiche les dates réservées/bloquées, permet de sélectionner une plage.
 */
import { useState, useEffect } from 'react';
import { GET } from '../../services/api';

const DAYS   = ['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'];
const MONTHS = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];

const sameDay = (a,b) => a && b && a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate();
const toStr   = d => d ? d.toISOString().split('T')[0] : '';

export default function ReservationCalendar({ bienId, prixNuit=0, onSelect, onConfirm, disabled=false }) {
  const today = new Date(); today.setHours(0,0,0,0);
  const [yr, setYr]   = useState(today.getFullYear());
  const [mo, setMo]   = useState(today.getMonth());
  const [s, setS]     = useState(null);  // startDate
  const [e, setE]     = useState(null);  // endDate
  const [hov, setHov] = useState(null);
  const [blocked, setBlocked] = useState([]);

  useEffect(() => {
    if (!bienId) return;
    Promise.all([
      GET(`/api/reservations/biens/${bienId}/disponibilite/`).catch(()=>({})),
    ]).then(([dispo]) => {
      const toRange = arr => (arr || []).map(r => ({
        s: new Date(r.date_debut+'T00:00:00'),
        e: new Date((r.date_fin||r.date_debut)+'T00:00:00'),
      }));
      setBlocked([
        ...toRange(dispo.reservations),
        ...toRange(dispo.indisponibilites),
      ]);
    });
  }, [bienId]);

  const isBlocked = d => blocked.some(r => d >= r.s && d <= r.e);
  const isPast    = d => d < today;

  const days = () => {
    const first = new Date(yr, mo, 1);
    const last  = new Date(yr, mo+1, 0);
    const dow = (first.getDay()+6)%7;
    const arr = Array(dow).fill(null);
    for (let i=1; i<=last.getDate(); i++) arr.push(new Date(yr, mo, i));
    return arr;
  };

  const click = d => {
    if (!d || isPast(d) || isBlocked(d) || disabled) return;
    if (!s || (s && e)) { setS(d); setE(null); return; }
    if (d < s) { setS(d); setE(null); return; }
    // check no blocked between s and d
    let cur = new Date(s); let ok = true;
    while (cur <= d) { if (isBlocked(cur)) { ok=false; break; } cur.setDate(cur.getDate()+1); }
    if (!ok) { setS(d); setE(null); return; }
    setE(d);
    const nights = Math.round((d-s)/86400000);
    onSelect?.({ dateDebut:toStr(s), dateFin:toStr(d), nbNuits:nights });
  };

  const style = d => {
    if (!d) return {};
    const isS = s && sameDay(d,s), isE = e && sameDay(d,e);
    const inR = s && e && d>s && d<e;
    const inH = s && !e && hov && d>s && d<=hov;
    const isT = sameDay(d,today);
    if (isS||isE) return { background:'var(--gold)', color:'#fff', borderRadius:'50%', fontWeight:700 };
    if (isBlocked(d)) return { color:'var(--red)', textDecoration:'line-through', cursor:'not-allowed', background:'var(--red-bg)', borderRadius:'50%' };
    if (isPast(d)) return { color:'var(--line2)', cursor:'not-allowed' };
    if (inR||inH) return { background:'var(--gold-bg)', color:'var(--gold)' };
    if (isT) return { fontWeight:700, color:'var(--gold)', boxShadow:'inset 0 0 0 1.5px var(--gold)', borderRadius:'50%' };
    return { cursor:'pointer', color:'var(--ink)' };
  };

  const nav = (dir) => {
    if (dir<0) { if (mo===0){setMo(11);setYr(y=>y-1);}else setMo(m=>m-1); }
    else { if (mo===11){setMo(0);setYr(y=>y+1);}else setMo(m=>m+1); }
  };

  const nights = s && e ? Math.round((e-s)/86400000) : 0;

  return (
    <div style={{background:'var(--surface)',border:'1px solid var(--line)',borderRadius:'1rem',overflow:'hidden',fontFamily:'Jost,sans-serif'}}>
      {/* Month nav */}
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'12px 16px',borderBottom:'1px solid var(--line)',background:'var(--bg2)'}}>
        <button type="button" onClick={()=>nav(-1)} style={{background:'none',border:'none',cursor:'pointer',color:'var(--ink3)',fontSize:'1.375rem',lineHeight:1,padding:'2px 8px',borderRadius:6}}>‹</button>
        <span style={{fontFamily:'Cormorant Garamond,serif',fontSize:'1.0625rem',color:'var(--ink)',fontWeight:500}}>{MONTHS[mo]} {yr}</span>
        <button type="button" onClick={()=>nav(1)} style={{background:'none',border:'none',cursor:'pointer',color:'var(--ink3)',fontSize:'1.375rem',lineHeight:1,padding:'2px 8px',borderRadius:6}}>›</button>
      </div>
      <div style={{padding:'12px'}}>
        {/* Day labels */}
        <div style={{display:'grid',gridTemplateColumns:'repeat(7,1fr)',marginBottom:6}}>
          {DAYS.map(d=><div key={d} style={{textAlign:'center',fontSize:'.65rem',fontWeight:600,color:'var(--ink4)',textTransform:'uppercase',letterSpacing:'.06em',padding:'4px 0'}}>{d}</div>)}
        </div>
        {/* Days */}
        <div style={{display:'grid',gridTemplateColumns:'repeat(7,1fr)',gap:2}}>
          {days().map((d,i)=>(
            <div key={i} onClick={()=>click(d)}
              onMouseEnter={()=>d&&!isPast(d)&&!isBlocked(d)&&setHov(d)}
              onMouseLeave={()=>setHov(null)}
              style={{height:34,display:'flex',alignItems:'center',justifyContent:'center',fontSize:'.8125rem',userSelect:'none',transition:'all .1s',borderRadius:4,...(d?style(d):{})}}
            >{d?d.getDate():''}</div>
          ))}
        </div>
        {/* Legend */}
        <div style={{display:'flex',gap:14,marginTop:12,fontSize:'.7rem',color:'var(--ink4)',flexWrap:'wrap'}}>
          {[['var(--gold)','#fff','Sélectionné'],['var(--red-bg)','','Réservé'],['var(--gold-bg)','','Plage sélect.']].map(([bg,c,l])=>(
            <div key={l} style={{display:'flex',alignItems:'center',gap:5}}>
              <span style={{width:11,height:11,borderRadius:'50%',background:bg,border:bg==='var(--red-bg)'?'1px solid var(--red)':'none',display:'inline-block'}}/>
              {l}
            </div>
          ))}
        </div>
        {/* Summary */}
        {s && (
          <div style={{marginTop:12,padding:'10px 14px',background:'var(--gold-bg)',border:'1px solid var(--gold-bd)',borderRadius:'.75rem',fontSize:'.8125rem',color:'var(--ink)',lineHeight:1.6}}>
            <div><strong>Arrivée :</strong> {s.toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short'})}</div>
            {e ? (
              <>
                <div><strong>Départ :</strong> {e.toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short'})}</div>
                <div style={{color:'var(--gold)',fontWeight:700,marginTop:4}}>{nights} nuit{nights>1?'s':''}</div>
                {prixNuit > 0 && (
                  <div style={{marginTop:4,color:'var(--ink3)'}}>
                    {prixNuit.toLocaleString('fr-FR')} FCFA × {nights} = <strong style={{color:'var(--ink)'}}>{(prixNuit*nights).toLocaleString('fr-FR')} FCFA</strong>
                  </div>
                )}
                {onConfirm && (
                  <button
                    type="button"
                    onClick={() => onConfirm({ dateDebut:toStr(s), dateFin:toStr(e), nbNuits:nights, prixNuit, montantTotal: prixNuit*nights })}
                    style={{marginTop:10,width:'100%',padding:'8px 0',background:'var(--gold)',color:'#fff',border:'none',borderRadius:'.5rem',fontWeight:700,cursor:'pointer',fontFamily:'Jost,sans-serif',fontSize:'.875rem'}}
                  >
                    Réserver ces dates
                  </button>
                )}
              </>
            ) : (
              <div style={{color:'var(--ink4)'}}>Cliquez pour choisir la date de départ</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
