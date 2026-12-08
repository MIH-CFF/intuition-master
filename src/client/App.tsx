import { useEffect, useState } from 'react';
import { api } from './api';
import type { InitResponse } from '../shared/game';
import { IntuitionMaster } from './IntuitionMaster';

export function App() {
  const [data, setData] = useState<InitResponse | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.init().then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="screen"><p className="err">{error}</p></div>;
  if (!data) return <div className="screen center"><p className="muted">Loading…</p></div>;

  return <IntuitionMaster init={data} />;
}