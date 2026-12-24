const PATHS = {
  home: <><path d="M4 11.500 12 5l8 6.500V19a1 1 0 0 1-1 1h-4v-5H9v5H5a1 1 0 0 1-1-1z" /></>,
  path: <><circle cx="6" cy="19" r="2" /><circle cx="18" cy="5" r="2" /><path d="M8 19h7a3.500 3.500 0 0 0 0-7H9a3.500 3.500 0 0 1 0-7h7" /></>,
  person: <><circle cx="12" cy="8" r="3.500" /><path d="M5 20c.6-3.800 3.400-6 7-6s6.400 2.200 7 6" /></>,
  sliders: <><path d="M4 8h9M17 8h3M4 16h3M11 16h9" /><circle cx="15" cy="8" r="2" /><circle cx="9" cy="16" r="2" /></>,
  shield: <path d="M12 4l7 2.500V12c0 4-2.800 6.800-7 8.500C7.800 18.800 5 16 5 12V6.500z" />,
  out: <path d="M14 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h8M10 12h10M17 9l3 3-3 3" />,
  sun: <><circle cx="12" cy="12" r="3.500" /><path d="M12 3.500v2M12 18.500v2M3.500 12h2M18.500 12h2M6 6l1.400 1.400M16.600 16.600 18 18M18 6l-1.400 1.400M7.400 16.600 6 18" /></>,
  moon: <path d="M19 14.500A7.500 7.500 0 0 1 9.500 5 7.500 7.500 0 1 0 19 14.500z" />,
  flame: <path d="M12 3.500c.5 3.500 5.500 5 5.500 10a5.500 5.500 0 0 1-11 0c0-2 1-3.500 2-4.500.3 1.500 1 2.300 2 2.500C10 8.500 10.500 6 12 3.500z" />,
  target: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3.500" /></>,
  check: <path d="M5 12.500l4.500 4.500L19 7.500" />,
  lock: <><rect x="6" y="11" width="12" height="9" rx="2" /><path d="M8.500 11V8a3.500 3.500 0 0 1 7 0v3" /></>,
  star: <path d="M12 4l2.400 5 5.600.7-4.100 3.800 1.100 5.500-5-2.700L7 19l1.100-5.500L4 9.700 9.600 9z" />,
  back: <path d="M19 12H5M11 6l-6 6 6 6" />,
  left: <path d="M14.500 6l-6 6 6 6" />,
  right: <path d="M9.500 6l6 6-6 6" />,
};

export type IconName = keyof typeof PATHS;

/** Line icons drawn on one 24px grid. Always decorative: the control beside them carries the label. */
export default function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" style={{ flexShrink: 0 }}>
      {PATHS[name]}
    </svg>
  );
}
