export function TropicalJuiceLogo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="tropical-juice-sky" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#69d9ef" />
          <stop offset=".58" stopColor="#b9f1e4" />
          <stop offset=".6" stopColor="#f8d88a" />
          <stop offset="1" stopColor="#e8a64d" />
        </linearGradient>
        <linearGradient id="tropical-juice-drink" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#b7ee5a" />
          <stop offset="1" stopColor="#49b945" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill="url(#tropical-juice-sky)" />
      <path d="M9 12h46l-5 8H14l-5-8Z" fill="#d8892f" />
      <path d="m12 12 3-7m8 7 2-7m14 7-2-7m15 7-3-7" stroke="#8e531e" strokeWidth="3" />
      <path
        d="M20 24h25l-4 26H24l-4-26Z"
        fill="#dffaff"
        fillOpacity=".8"
        stroke="#34899d"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M23 33h20l-3 15H25l-2-15Z" fill="url(#tropical-juice-drink)" />
      <path d="m30 22 9 21" stroke="#267aa2" strokeWidth="3" strokeLinecap="round" />
      <circle cx="43" cy="27" r="7" fill="#ffd546" stroke="#e58b23" strokeWidth="2" />
      <path d="m43 27 4-4m-4 4v-6" stroke="#fff2a0" strokeWidth="1.5" />
      <path d="M24 55h17" stroke="#805021" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}
