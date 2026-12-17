import { useId } from 'react';
import { Link } from 'react-router';

// [points, overlay colour, overlay opacity] for each facet of the AllyticLabs mark.
const FACETS = [
  ['133,48 176,48 37,271', '#1F262C', 0.38],
  ['176,48 87,271 37,271', '#1F262C', 0.1],
  ['87,271 272,97 120,193', '#fff', 0.14],
  ['120,193 272,97 272,50', '#1F262C', 0.3],
  ['133,48 176,48 270,271', '#fff', 0.18],
  ['133,48 270,271 220,271', '#1F262C', 0.34],
  ['272,48 320,48 306,114', '#1F262C', 0.4],
  ['272,48 306,114 288,205 272,271', '#fff', 0.1],
  ['320,48 320,271 288,205 306,114', '#1F262C', 0.28],
  ['272,271 288,205 320,271', '#fff', 0.2],
];

const foldStroke = { stroke: 'var(--fold,#FFF6F0)' };

/** The faceted brand mark. Colours come from --m1..--m4 / --fold CSS variables on an ancestor. */
export function LogoMark(props) {
  // useId may contain characters that are invalid inside url(#...), so keep it alphanumeric.
  const gid = `lg${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg viewBox="30 42 297 236" aria-hidden="true" {...props}>
      <defs>
        <linearGradient id={gid} gradientUnits="userSpaceOnUse" x1="40" y1="48" x2="320" y2="271">
          <stop offset="0" style={{ stopColor: 'var(--m1,#E0765A)' }} />
          <stop offset=".45" style={{ stopColor: 'var(--m2,#F0A588)' }} />
          <stop offset=".78" style={{ stopColor: 'var(--m3,#6F8394)' }} />
          <stop offset="1" style={{ stopColor: 'var(--m4,#34404A)' }} />
        </linearGradient>
      </defs>
      {FACETS.map(([points, shade, opacity]) => (
        <g key={points}>
          <polygon points={points} fill={`url(#${gid})`} />
          <polygon points={points} fill={shade} fillOpacity={opacity} />
          <polygon points={points} fill="none" style={foldStroke} strokeOpacity=".6" strokeWidth="1.2" strokeLinejoin="round" />
        </g>
      ))}
    </svg>
  );
}

export function Logo() {
  return (
    <Link to="/" className="logo" aria-label="AllyticLabs home">
      <LogoMark />
      <span>ALLYTICLABS</span>
    </Link>
  );
}
