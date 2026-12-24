// One set, drawn on a 24 grid with one line weight.
const PATHS = {
  replay: 'M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5',
  skip: 'M6 5l9 7-9 7zM18.5 5v14',
  sound: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11',
  mute: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5',
  motion: 'M21 12a4.5 4.5 0 1 1-9 0a4.5 4.5 0 0 1 9 0M3 7.5h7M2.5 12h5M3 16.5h7',
  still: 'M21 12a4.5 4.5 0 1 1-9 0a4.5 4.5 0 0 1 9 0M4 4l16 16',
  sun: 'M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
  device: 'M4 5h16v11H4zM9 20h6M12 16v4',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  down: 'M7 10l5 5 5-5',
  next: 'M10 7l5 5-5 5',
  back: 'M14.5 6l-6 6 6 6',
  share: 'M12 15V4M8 8l4-4 4 4M6 12v7h12v-7',
  bat: 'M14.5 4.5l5 5-9.5 9.5a2 2 0 0 1-2.800 0l-2.200-2.200a2 2 0 0 1 0-2.800zM17 7l3.500-3.500',
  up: 'M12 19V5M6 11l6-6 6 6',
  mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  alert: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 0 0 0-17M12 8v5M12 16v.010',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6',
  leave: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
  control: 'M4 7h9M17 7h3M4 17h3M11 17h9M13 4.5v5M7 14.5v5',
};

export function Icon({ name, size = 20 }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

/** The shirt a team wears on the animated ground, so a name can be matched to the players. */
export function Kit({ color, size = 18 }) {
  return (
    <svg className="kit team" style={{ '--team': color }} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d="M8.5 3.5 3 6.5l2 4.5 2.5-1V20.5h9V10l2.5 1 2-4.5-5.5-3a3.6 3.6 0 0 1-7 0z" fill="var(--team-mark)" />
    </svg>
  );
}

export function Logo() {
  return (
    <svg className="logo" viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="18" fill="var(--accent)" />
      <path d="M13 4.5c5 9 5 22 0 31M27 4.5c-5 9-5 22 0 31" fill="none" stroke="var(--on-accent)" strokeWidth="2.6" strokeDasharray="3.5 2.6" />
    </svg>
  );
}
