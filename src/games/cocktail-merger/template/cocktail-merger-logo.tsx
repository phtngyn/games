export function CocktailMergerLogo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="cocktail-sky" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#91d8df" />
          <stop offset="1" stopColor="#f5c778" />
        </linearGradient>
        <linearGradient id="cocktail-drink" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#ff7bad" />
          <stop offset="1" stopColor="#a92c83" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill="url(#cocktail-sky)" />
      <path
        d="M16 14h32L42 47H22L16 14Z"
        fill="#fff"
        fillOpacity=".45"
        stroke="#2f8190"
        strokeWidth="2.5"
      />
      <path d="M20 27h24l-4 17H24l-4-17Z" fill="url(#cocktail-drink)" />
      <path d="M27 12 38 42" stroke="#fff4ae" strokeWidth="3" strokeLinecap="round" />
      <circle cx="42" cy="17" r="8" fill="#f6cb35" stroke="#e68b1b" strokeWidth="2" />
      <path d="m42 17 5-5M42 17v-7" stroke="#fff6ad" strokeWidth="1.5" />
      <path d="M32 47v7M24 55h16" stroke="#2f8190" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}
