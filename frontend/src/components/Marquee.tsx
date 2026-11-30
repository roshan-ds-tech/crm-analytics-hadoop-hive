import type { ReactNode } from 'react'

/** Infinite horizontal ticker; pauses on hover. */
export function Marquee({ items }: { items: ReactNode[] }) {
  const row = <div className="flex shrink-0 items-center gap-10 pr-10">{items}</div>
  return (
    <div className="group relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_10%,#000_90%,transparent)]">
      <div className="flex w-max animate-[marquee_38s_linear_infinite] group-hover:[animation-play-state:paused]">{row}{row}</div>
      <style>{`@keyframes marquee { to { transform: translateX(-50%) } } @media (prefers-reduced-motion: reduce) { .animate-\\[marquee_38s_linear_infinite\\] { animation: none } }`}</style>
    </div>
  )
}
