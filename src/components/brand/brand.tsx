import Link from "next/link";

export function Brand() {
  return (
    <Link href="/" className="kantou-brand" aria-label="Kantou - Início">
      <svg
        viewBox="0 0 64 64"
        width="48"
        height="48"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="1"
          y="1"
          width="62"
          height="62"
          rx="17"
          fill="#1D1924"
          stroke="#C6A46B"
          strokeOpacity=".65"
        />

        <g
          transform="rotate(25 32 32)"
          stroke="#C6A46B"
          strokeWidth="2.6"
          strokeLinecap="round"
        >
          <rect x="24" y="10" width="16" height="28" rx="8"/>
          <path d="M19 28V32A13 13 0 0 0 45 32V28"/>
          <path d="M32 45V54M24 54H40"/>
          <path d="M28 17H36M28 22H36M28 27H36" strokeWidth="1.3"/>
        </g>

        <path
          d="M51 7V19M45 13H57"
          stroke="#C6A46B"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>

      <div className="kantou-wordmark">
        <strong>KANTOU<span>.</span></strong>
        <small>KANTOU, BRILHOU!</small>
      </div>
    </Link>
  );
}