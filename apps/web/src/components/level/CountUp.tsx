import { useEffect, useState } from 'react';

const DURATION_MS = 600;

/** A number that counts up once. Shows the final number at once for people who turned motion off. */
export default function CountUp({ to }: { to: number }) {
  const [value, setValue] = useState(to);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const started = performance.now();
    let frame = 0;
    const tick = () => {
      const part = Math.min(1, (performance.now() - started) / DURATION_MS);
      setValue(Math.round(to * (1 - (1 - part) ** 3)));
      if (part < 1) frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return <><span aria-hidden="true">{value}</span><span className="sr-only">{to}</span></>;
}
