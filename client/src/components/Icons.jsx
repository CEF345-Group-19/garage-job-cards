/**
 * Consistent single-stroke inline SVG icon set for GARCARD (no emojis, zero external assets).
 * All icons share viewBox 0 0 24 24, strokeWidth 2, round joins.
 */
export function LogoMark({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect x="2" y="2" width="36" height="36" rx="6" fill="#C9410E" />
      <path d="M9 8h22v8a3 3 0 0 0 0 6v10H9V22a3 3 0 0 0 0-6V8Z" fill="#171A1E" />
      <path d="M20 13.5 25.5 16.7v6.4L20 26.3l-5.5-3.2v-6.4L20 13.5Z" stroke="#FFFFFF" strokeWidth="2.1" strokeLinejoin="round" />
      <circle cx="20" cy="19.9" r="2.2" fill="#C9410E" />
    </svg>
  );
}

const P = { stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' };

export function Icon({ name, className = '' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {name === 'dashboard' && <><rect x="3" y="3" width="7" height="9" rx="1" {...P} /><rect x="14" y="3" width="7" height="5" rx="1" {...P} /><rect x="14" y="12" width="7" height="9" rx="1" {...P} /><rect x="3" y="16" width="7" height="5" rx="1" {...P} /></>}
      {name === 'ticket' && <><path d="M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4V7Z" {...P} /><path d="M10 9h4M10 15h4" {...P} /></>}
      {name === 'plus' && <><path d="M12 5v14M5 12h14" {...P} /></>}
      {name === 'users' && <><circle cx="9" cy="8" r="3.5" {...P} /><path d="M3 19c0-3 2.7-5 6-5s6 2 6 5" {...P} /><path d="M16.5 6.5a3 3 0 0 1 0 5.5M18 14.5c2 .5 3 2 3 4.5" {...P} /></>}
      {name === 'car' && <><path d="M4 13l2-6h12l2 6v5h-2v-1.5H6V18H4v-5Z" {...P} /><circle cx="7.5" cy="14" r="1" fill="currentColor" /><circle cx="16.5" cy="14" r="1" fill="currentColor" /></>}
      {name === 'chart' && <><path d="M4 20h16M7 16v-4M12 16V7M17 16v-7" {...P} /></>}
      {name === 'settings' && <><circle cx="12" cy="12" r="3" {...P} /><path d="M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" {...P} /></>}
      {name === 'building' && <><rect x="5" y="3" width="14" height="18" rx="1" {...P} /><path d="M9 7h2M13 7h2M9 11h2M13 11h2M10 21v-4h4v4" {...P} /></>}
      {name === 'receipt' && <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" {...P} /><path d="M9 8h6M9 12h6M9 16h3" {...P} /></>}
      {name === 'search' && <><circle cx="11" cy="11" r="7" {...P} /><path d="m20 20-3.5-3.5" {...P} /></>}
      {name === 'back' && <><path d="m15 18-6-6 6-6" {...P} /></>}
      {name === 'arrowRight' && <><path d="M5 12h14M13 6l6 6-6 6" {...P} /></>}
      {name === 'arrowLeft' && <><path d="M19 12H5M11 6l-6 6 6 6" {...P} /></>}
      {name === 'alert' && <><path d="m10.3 3.9-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3.1l-8-14a2 2 0 0 0-3.4 0Z" {...P} /><path d="M12 9v4M12 17h.01" {...P} /></>}
      {name === 'check' && <><path d="m5 12 5 5L20 7" {...P} /></>}
      {name === 'clock' && <><circle cx="12" cy="12" r="8.5" {...P} /><path d="M12 7.5v4.5l3 2" {...P} /></>}
      {name === 'wrench' && <><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.5-3.5a5.5 5.5 0 0 1-7.4 7.4l-6.6 6.6a2 2 0 0 1-2.8-2.8l6.6-6.6a5.5 5.5 0 0 1 7.4-7.4l-3.7 3.3Z" {...P} /></>}
      {name === 'pause' && <><rect x="6" y="5" width="4" height="14" rx="1" {...P} /><rect x="14" y="5" width="4" height="14" rx="1" {...P} /></>}
      {name === 'shield' && <><path d="M12 3 4.5 6.5v5.5c0 4.5 3.2 8 7.5 9 4.3-1 7.5-4.5 7.5-9V6.5L12 3Z" {...P} /><path d="m9 12 2 2 4-4" {...P} /></>}
      {name === 'x' && <><path d="M18 6 6 18M6 6l12 12" {...P} /></>}
      {name === 'printer' && <><path d="M6 9V3h12v6" {...P} /><rect x="4" y="9" width="16" height="8" rx="1.5" {...P} /><path d="M6 14h12v7H6z" {...P} /></>}
      {name === 'logout' && <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" {...P} /></>}
      {name === 'lock' && <><rect x="4" y="11" width="16" height="10" rx="2" {...P} /><path d="M8 11V7a4 4 0 0 1 8 0v4" {...P} /></>}
      {name === 'board' && <><rect x="3" y="4" width="5" height="16" rx="1" {...P} /><rect x="9.5" y="4" width="5" height="11" rx="1" {...P} /><rect x="16" y="4" width="5" height="14" rx="1" {...P} /></>}
      {name === 'list' && <><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" {...P} /></>}
      {name === 'box' && <><path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z" {...P} /><path d="M4 7.5 12 12l8-4.5M12 12v9" {...P} /></>}
      {name === 'flag' && <><path d="M5 21V4h11l-2 4 2 4H5" {...P} /></>}
      {name === 'key' && <><circle cx="8" cy="15" r="4" {...P} /><path d="m11 12 9-9M16 7l3 3" {...P} /></>}
    </svg>
  );
}

const STATUS_ICON_MAP = {
  received: 'flag',
  diagnosing: 'search',
  waiting_for_approval: 'clock',
  in_progress: 'wrench',
  waiting_for_parts: 'box',
  completed: 'check',
  quality_check: 'shield',
  ready_for_collection: 'key',
  collected: 'check',
  cancelled: 'x',
};

export function statusIcon(status) {
  return STATUS_ICON_MAP[status] || 'ticket';
}
