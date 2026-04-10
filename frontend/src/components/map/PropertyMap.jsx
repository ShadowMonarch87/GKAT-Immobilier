import { useEffect, useRef } from 'react';
import L from 'leaflet';

// Fix icône par défaut cassée avec Vite
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

export default function PropertyMap({ biens = [], height = '400px', activeId, onMarkerClick, center }) {
  const mapRef     = useRef(null);
  const leafletRef = useRef(null);
  const markersRef = useRef({});

  useEffect(() => {
    if (!mapRef.current || leafletRef.current) return;

    // Use first bien with valid coords, fallback to Lomé
    const firstWithCoords = biens.find(b => (b.latitude || b.lat) && (b.longitude || b.lng));
    const defaultCenter = center
      || (firstWithCoords
          ? [parseFloat(firstWithCoords.latitude || firstWithCoords.lat),
             parseFloat(firstWithCoords.longitude || firstWithCoords.lng)]
          : [6.1375, 1.2123]);

    const map = L.map(mapRef.current, {
      center: defaultCenter,
      zoom: biens.length > 1 ? 7 : 13,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap',
    }).addTo(map);

    leafletRef.current = map;

    biens.forEach(b => {
      const lat = parseFloat(b.lat || b.latitude  || 0);
      const lng = parseFloat(b.lng || b.longitude || 0);
      if (!lat || !lng) return; // skip biens without valid coords

      const tx = b.type_transaction || b.type_tx || 'VENTE';
      const prixStr = new Intl.NumberFormat('fr-FR', {
        notation: 'compact', maximumFractionDigits: 0,
      }).format(b.prix) + ' FCFA';

      const bgColor  = tx === 'VENTE' ? '#A8834A' : '#3A5FA0';
      const bdColor  = tx === 'VENTE' ? '#D4B078' : '#8AAAD8';

      const icon = L.divIcon({
        html: `<div style="background:#fff;color:${bgColor};border:1.5px solid ${bdColor};padding:4px 10px;border-radius:20px;font-family:Jost,sans-serif;font-size:11px;font-weight:600;white-space:nowrap;box-shadow:0 2px 12px rgba(0,0,0,.15);cursor:pointer">${prixStr}</div>`,
        className: '',
        iconAnchor: [28, 16],
      });

      // Handle both relative (/media/...) and absolute URLs
      const rawPhoto = b.photo_principale || b.photo || '';
      const photo = rawPhoto;
      const pieces = b.nombre_pieces || b.nb_pieces || '';

      const marker = L.marker([lat, lng], { icon }).addTo(map);

      marker.bindPopup(`
        <div style="min-width:200px;font-family:Jost,sans-serif;padding:4px">
          ${photo ? `<img src="${photo}" style="width:100%;height:110px;object-fit:cover;border-radius:8px;margin-bottom:10px" onerror="this.style.display='none'"/>` : ''}
          <div style="font-family:Cormorant Garamond,serif;font-size:15px;color:#1A1714;margin-bottom:4px;font-weight:500">${b.titre}</div>
          <div style="font-family:Cormorant Garamond,serif;font-size:17px;color:${bgColor};font-weight:500">${prixStr}</div>
          <div style="font-size:12px;color:#6B6358;margin-top:5px">
            ${pieces ? pieces + ' pièce' + (pieces > 1 ? 's' : '') + ' · ' : ''}${b.surface} m² · ${[b.ville, b.quartier].filter(Boolean).join(', ')}
          </div>
        </div>
      `, { maxWidth: 260 });

      if (onMarkerClick) marker.on('click', () => onMarkerClick(b.id));
      markersRef.current[b.id] = marker;
    });

    return () => {
      map.remove();
      leafletRef.current = null;
      markersRef.current = {};
    };
  }, []);

  // Center on active marker
  useEffect(() => {
    if (!leafletRef.current || !activeId) return;
    const mk = markersRef.current[activeId];
    if (mk) {
      leafletRef.current.setView(mk.getLatLng(), 13, { animate: true });
      mk.openPopup();
    }
  }, [activeId]);

  return <div ref={mapRef} style={{ width: '100%', height, borderRadius: 'inherit' }} />;
}
