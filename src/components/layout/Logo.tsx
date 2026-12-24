/** The Civic Valley mark: a location pin with a valley roofline and doorway. */
export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" fill="none" aria-hidden="true" className="shrink-0">
      <rect x="1.5" y="1.5" width="31" height="31" rx="7" fill="#F8F5EF" stroke="#E2D5C5" strokeWidth="1.5" />
      <path d="M17 5.5C12.3056 5.5 8.5 9.30558 8.5 14C8.5 19.6 17 28.5 17 28.5C17 28.5 25.5 19.6 25.5 14C25.5 9.30558 21.6944 5.5 17 5.5Z" fill="#FFFFFF" stroke="#99452F" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M12.5 14L17 10.25L21.5 14" stroke="#302824" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14 14V18H20V14" stroke="#302824" strokeWidth="1.35" strokeLinejoin="round" />
      <path d="M16 18V15.75C16 15.1977 16.4477 14.75 17 14.75C17.5523 14.75 18 15.1977 18 15.75V18" stroke="#3C4B38" strokeWidth="1.35" />
    </svg>
  )
}
