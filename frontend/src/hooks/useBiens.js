import { useState, useEffect, useCallback } from 'react';
import { getBiens, getBien } from '../services/api';

export function useBiens(params = '') {
  const [biens,   setBiens]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);

  const fetch = useCallback(() => {
    setLoading(true);
    getBiens(params)
      .then(d => { setBiens(d.results || d); setError(null); })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [params]);

  useEffect(() => { fetch(); }, [fetch]);

  return { biens, loading, error, refetch: fetch };
}

export function useBien(id) {
  const [bien,    setBien]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    getBien(id)
      .then(d => { setBien(d); setError(null); })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  return { bien, loading, error };
}
