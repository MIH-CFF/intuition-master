import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

const COLORS = ['#ff4500', '#f97316', '#eab308', '#22c55e', '#38bdf8', '#6366f1', '#ec4899'];

export function Confetti({ count = 42 }: { count?: number }) {
  const bits = useMemo(
    () =>
      Array.from({ length: count }, () => ({
        left: Math.random() * 100,
        x: (Math.random() - 0.5) * 180,
        d: 1.6 + Math.random() * 1.6,
        delay: Math.random() * 0.5,
        size: 6 + Math.random() * 6,
        round: Math.random() > 0.5,
        color: COLORS[Math.floor(Math.random() * COLORS.length)]!,
      })),
    [count]
  );
  return (
    <div className="confetti" aria-hidden>
      {bits.map((b, i) => (
        <i
          key={i}
          style={
            {
              left: `${b.left}%`,
              width: b.size,
              height: b.round ? b.size : b.size * 1.6,
              background: b.color,
              borderRadius: b.round ? '50%' : '2px',
              '--x': `${b.x}px`,
              '--d': `${b.d}s`,
              '--delay': `${b.delay}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

export function CountUp({ to, ms = 900 }: { to: number; ms?: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, ms]);
  return <>{n}</>;
}

export function AnimatedNumber({ value, ms = 500 }: { value: number; ms?: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      const v = Math.round(start + (value - start) * (1 - Math.pow(1 - p, 3)));
      setShown(v);
      from.current = v;
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return <>{shown}</>;
}