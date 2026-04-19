// Custom Calendar Icon - 3D style with gradient (Apple-like)
export function CalendarIcon3D({ className = "w-8 h-8" }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="headerGradient" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" style={{ stopColor: '#4A9EFF', stopOpacity: 1 }} />
          <stop offset="100%" style={{ stopColor: '#2B7FE8', stopOpacity: 1 }} />
        </linearGradient>
        <linearGradient id="bodyGradient" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" style={{ stopColor: '#F5F5F7', stopOpacity: 1 }} />
          <stop offset="100%" style={{ stopColor: '#E8E8EA', stopOpacity: 1 }} />
        </linearGradient>
        <filter id="shadow">
          <feDropShadow dx="0" dy="2" stdDeviation="3" floodOpacity="0.2"/>
        </filter>
      </defs>
      
      {/* Shadow base */}
      <rect x="8" y="10" width="48" height="48" rx="8" fill="#C5C5D0" opacity="0.3" />
      
      {/* Main body */}
      <rect x="8" y="8" width="48" height="48" rx="8" fill="url(#bodyGradient)" filter="url(#shadow)" />
      
      {/* Header (blue part) */}
      <rect x="8" y="8" width="48" height="14" rx="8" fill="url(#headerGradient)" />
      <rect x="8" y="15" width="48" height="7" fill="url(#headerGradient)" />
      
      {/* Calendar grid - 3x3 */}
      <g fill="#B8B8BD" opacity="0.6">
        {/* Row 1 */}
        <rect x="14" y="28" width="6" height="6" rx="1" />
        <rect x="26" y="28" width="6" height="6" rx="1" />
        <rect x="38" y="28" width="6" height="6" rx="1" />
        
        {/* Row 2 */}
        <rect x="14" y="38" width="6" height="6" rx="1" />
        <rect x="26" y="38" width="6" height="6" rx="1" />
        <rect x="38" y="38" width="6" height="6" rx="1" />
        
        {/* Row 3 */}
        <rect x="14" y="48" width="6" height="6" rx="1" />
        <rect x="26" y="48" width="6" height="6" rx="1" />
        <rect x="38" y="48" width="6" height="6" rx="1" />
      </g>
      
      {/* Highlighted day (blue) */}
      <rect x="38" y="38" width="6" height="6" rx="1" fill="#3B8EF3" />
      
      {/* Bottom shadow edge (purple tint) */}
      <rect x="8" y="52" width="48" height="4" rx="4" fill="#B8B0D8" opacity="0.4" />
    </svg>
  );
}
