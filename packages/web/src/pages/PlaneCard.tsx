import { Link, Typography } from '@akli-dev/ui'
import type { FC } from 'react'
import { deriveSilhouette, type Design } from '@akli-dev/paper-plane'
import { HALF_WIDTH_MM, LENGTH_MM, SIDES, toSvgPoints } from '../game/sheet'
import styles from './PlaneCard.module.css'

type Props = { design: Design }

/**
 * The plane about to be thrown, drawn as its silhouette, with the way to
 * the Hangar to change it. A strip below the game on a phone, a card
 * beside it on wide screens.
 */
const PlaneCard: FC<Props> = ({ design }) => {
  const { wing } = deriveSilhouette(design)
  return (
    <aside className={styles.card} aria-labelledby="plane-card-title">
      <svg
        className={styles.silhouette}
        viewBox={`${-HALF_WIDTH_MM} 0 ${2 * HALF_WIDTH_MM} ${LENGTH_MM}`}
        role="img"
        aria-label="Your plane, seen from above"
      >
        {SIDES.map((side) => (
          <polygon
            key={side}
            data-testid="silhouette"
            className={styles.wing}
            points={toSvgPoints(wing, side)}
          />
        ))}
      </svg>
      <Typography
        variant="label"
        id="plane-card-title"
        className={styles.title}
      >
        Your plane
      </Typography>
      <Link to="/hangar" variant="ghost" className={styles.edit}>
        Edit plane
      </Link>
    </aside>
  )
}

export default PlaneCard
