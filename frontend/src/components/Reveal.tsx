import { motion, type HTMLMotionProps } from 'motion/react'

/** Fades and lifts its children in when they scroll into view. */
export function Reveal({ delay = 0, y = 18, ...props }: HTMLMotionProps<'div'> & { delay?: number; y?: number }) {
  return (
    <motion.div initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: .7, delay, ease: [0.16, 1, 0.3, 1] }} {...props} />
  )
}
