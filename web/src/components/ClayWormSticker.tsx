export function ClayWormSticker({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 110 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`sticker-drop ${className}`}
      aria-hidden="true"
    >
      {/* Thick white die-cut sticker outline */}
      <path
        d="M16 39C24 22 39 20 50 32C60 43 75 43 92 22"
        stroke="#FFFFFF"
        strokeWidth="24"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Shadow underside */}
      <path
        d="M16 40C24 23 39 21 50 33C60 44 75 44 92 23"
        stroke="#D46E8F"
        strokeWidth="15"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Plump pink clay body */}
      <path
        d="M16 38C24 21 39 19 50 31C60 42 75 42 92 21"
        stroke="#FF9BB8"
        strokeWidth="14"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Specular glossy highlight */}
      <path
        d="M18 33C26 20 38 19 46 27M66 36C74 36 82 30 89 21"
        stroke="#FFE0EA"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      {/* Cute tiny smile eyes on right head */}
      <circle cx="89" cy="18" r="2.1" fill="#2B0D17" />
      <circle cx="95" cy="21" r="2.1" fill="#2B0D17" />
      <path d="M90 25C92 26.8 94 26.4 95 24.8" stroke="#2B0D17" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
