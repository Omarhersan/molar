export function MolarLogo({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="10" fill="var(--primary)" />
      <path
        d="M10 28V16.5C10 14.5 11.5 12 14 12C16.5 12 17.5 14 18 15.5L20 20L22 15.5C22.5 14 23.5 12 26 12C28.5 12 30 14.5 30 16.5V28"
        stroke="white"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx="14" cy="24" r="1.5" fill="white" />
      <circle cx="26" cy="24" r="1.5" fill="white" />
    </svg>
  );
}
