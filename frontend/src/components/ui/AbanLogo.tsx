import type { SVGProps } from "react";

export function AbanLogo({ className = "h-9 w-9", ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-label="آبان"
      {...props}
    >
      <defs>
        <linearGradient id="aban-logo-navy" x1="16" y1="12" x2="34" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0B2239" />
          <stop offset="100%" stopColor="#123C69" />
        </linearGradient>
        <linearGradient id="aban-logo-teal" x1="22" y1="46" x2="48" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0E7490" />
          <stop offset="50%" stopColor="#06B6D4" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="#FFFFFF" />
      <path
        d="M24.5 16.5C26.5 13.5 29.5 14 32 14.5C34.5 15 36.5 14.5 38 12.5C38.2 14.8 36.8 17 34.2 17.2C31.5 17.4 28.5 16.5 26 17.8L24.5 16.5Z"
        fill="url(#aban-logo-navy)"
      />
      <path
        d="M17.5 47L28.5 21H34.5L23.5 47H17.5Z"
        fill="url(#aban-logo-navy)"
      />
      <path
        d="M32.5 27.5L40.5 47H46.5L36.5 23L32.5 27.5Z"
        fill="url(#aban-logo-teal)"
      />
      <path
        d="M21.5 47C27.5 41.5 35.5 34.5 43.5 22.5L40 20.5L48.5 16.5L47.5 26L44.5 24C37.5 36 29.5 42.5 23.5 47H21.5Z"
        fill="url(#aban-logo-teal)"
      />
    </svg>
  );
}
