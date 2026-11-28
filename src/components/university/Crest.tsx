/** PNA University crest: a shield with the open book and the spine, laurel branches and the motto. Pure SVG, no script. */
export function Crest({ size = 120, className = "" }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size * 1.15} viewBox="0 0 200 230" role="img" aria-label="PNA University crest">
      <defs>
        <linearGradient id="uni-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6e7b0" />
          <stop offset="0.5" stopColor="#d4af37" />
          <stop offset="1" stopColor="#a8842a" />
        </linearGradient>
        <linearGradient id="uni-shield" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#123059" />
          <stop offset="1" stopColor="#081a33" />
        </linearGradient>
      </defs>
      {/* laurel */}
      <g fill="none" stroke="url(#uni-gold)" strokeWidth="3" strokeLinecap="round">
        <path d="M40 190 C 18 150, 20 95, 44 60" />
        <path d="M160 190 C 182 150, 180 95, 156 60" />
      </g>
      <g fill="url(#uni-gold)">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <g key={i}>
            <ellipse cx={30 - (i % 2) * 3} cy={170 - i * 21} rx="9" ry="4" transform={`rotate(${-50 + i * 6} ${30 - (i % 2) * 3} ${170 - i * 21})`} />
            <ellipse cx={170 + (i % 2) * 3} cy={170 - i * 21} rx="9" ry="4" transform={`rotate(${50 - i * 6} ${170 + (i % 2) * 3} ${170 - i * 21})`} />
          </g>
        ))}
      </g>
      {/* shield */}
      <path d="M100 22 L160 42 V112 C160 152 132 178 100 192 C68 178 40 152 40 112 V42 Z" fill="url(#uni-shield)" stroke="url(#uni-gold)" strokeWidth="4" />
      {/* open book */}
      <path d="M62 120 C76 112 90 113 100 120 C110 113 124 112 138 120 V148 C124 140 110 141 100 148 C90 141 76 140 62 148 Z" fill="none" stroke="#f6e7b0" strokeWidth="3" strokeLinejoin="round" />
      <path d="M100 120 V148" stroke="#f6e7b0" strokeWidth="2.5" />
      {/* spine of vertebrae rising from the book */}
      <g fill="#2ee6d6">
        {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={93 + (i % 2)} y={100 - i * 13} width={14 - i} height="9" rx="3" />)}
      </g>
      <circle cx="100" cy="36" r="5" fill="url(#uni-gold)" />
      {/* motto ribbon */}
      <path d="M30 200 Q100 222 170 200 L176 214 Q100 238 24 214 Z" fill="url(#uni-gold)" />
      <text x="100" y="218" textAnchor="middle" fontSize="11" fontWeight="800" letterSpacing="2.5" fill="#081a33" fontFamily="Georgia, 'Times New Roman', serif">LEARN · APPLY · TRANSFORM</text>
    </svg>
  );
}
