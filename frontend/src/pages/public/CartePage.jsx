import { useState, useEffect } from 'react';
import PropertyMap from '../../components/map/PropertyMap';
import BienDetail from '../../components/bien/BienDetail';
import { getBiens } from '../../services/api';

export default function CartePage() {
  const [biens, setBiens]   = useState([]);
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    getBiens('?statut=DISPONIBLE')
      .then(d => setBiens(d.results || d))
      .catch(() => {});
  }, []);

  return (
    <div style={{ paddingTop: 68, height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div style={{ flex: 1 }}>
        <PropertyMap
          biens={biens}
          height="calc(100vh - 68px)"
          onMarkerClick={id => setDetail(biens.find(b => b.id === id))}
        />
      </div>
      {detail && <BienDetail bien={detail} onClose={() => setDetail(null)} />}
    </div>
  );
}
