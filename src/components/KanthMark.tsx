interface KanthMarkProps {
  size?: number;
  className?: string;
}

/**
 * Geometric KANTH emblem: violet anchor spine uniting the red question
 * stroke (#FF6574) and the blue answer stroke (#77A9FF).
 */
export function KanthMark({ size = 28, className = '' }: KanthMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx="8"
        fill="#161E30"
        stroke="#2B3854"
        strokeWidth="1.25"
      />
      <path
        d="M10.25 8.5V23.5"
        stroke="#A18AFF"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M21.25 8.75L12.75 16.25"
        stroke="#FF6574"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M13.5 16L21.5 23.25"
        stroke="#77A9FF"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
