// The site's mark: a four-point spark, the moment two fingertips almost meet.
export function Spark({ size = 12, className = '' }: { size?: number; className?: string }) {
  return (
    <svg className={`spark ${className}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 0c.6 6.4 5.6 11.4 12 12-6.4.6-11.4 5.6-12 12-.6-6.4-5.6-11.4-12-12C6.4 11.4 11.4 6.4 12 0Z" fill="currentColor" />
    </svg>
  )
}
