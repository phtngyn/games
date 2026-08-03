export function TriviaLogo({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 96 96" aria-hidden="true">
      <rect width="96" height="96" rx="20" className="fill-foreground" />
      <path
        d="M31 35.5C31 25.28 38.61 19 49.16 19 59.44 19 67 25.06 67 34.24c0 7.06-3.61 11.25-10.22 15.22-5.39 3.2-6.72 5.4-6.72 10.54H39.89c0-9.18 2.83-13.81 10.22-18.11 4.28-2.48 6.17-4.41 6.17-7.71 0-3.64-2.89-6.17-7.28-6.17-4.83 0-7.83 2.92-7.83 7.49H31ZM38.5 73.5a6.5 6.5 0 1 1 13 0 6.5 6.5 0 0 1-13 0Z"
        className="fill-background"
      />
    </svg>
  )
}
