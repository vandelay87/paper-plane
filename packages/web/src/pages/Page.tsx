import { Typography } from '@akli-dev/ui'
import { useEffect, type FC, type ReactNode } from 'react'
import styles from './Page.module.css'
import { HEADING_ID } from './use-focus-heading'

type Props = {
  /** The page's heading, also the start of its document title. */
  heading: string
  /** The document title, when it is not "<heading> · Paper Plane". */
  title?: string
  /** Wide pages use the room beside the content on large screens. */
  wide?: boolean
  children: ReactNode
}

/**
 * One page of the game, named by its heading and in the document title.
 */
const Page: FC<Props> = ({ heading, title, wide, children }) => {
  useEffect(() => {
    document.title = title ?? `${heading} · Paper Plane`
  }, [heading, title])

  return (
    <div className={wide ? `${styles.page} ${styles.wide}` : styles.page}>
      <Typography
        variant="heading1"
        id={HEADING_ID}
        tabIndex={-1}
        className={styles.heading}
      >
        {heading}
      </Typography>
      {children}
    </div>
  )
}

export default Page
