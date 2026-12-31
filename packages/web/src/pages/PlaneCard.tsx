import { deriveSilhouette, type Design } from "@akli-dev/paper-plane";
import { Link, Typography } from "@akli-dev/ui";
import type { FC } from "react";

import PlaneSilhouette from "./PlaneSilhouette";

import styles from "./PlaneCard.module.css";

type Props = { design: Design };

/**
 * The plane about to be thrown, drawn as its silhouette, with the way to
 * the Hangar to change it. A strip below the game on a phone, a card
 * beside it on wide screens.
 */
const PlaneCard: FC<Props> = ({ design }) => (
  <aside className={styles.card} aria-labelledby="plane-card-title">
    <PlaneSilhouette
      silhouette={deriveSilhouette(design)}
      label="Your plane, seen from above"
      className={styles.silhouette}
    />
    <Typography variant="label" id="plane-card-title" className={styles.title}>
      Your plane
    </Typography>
    <Link to="/hangar" variant="ghost" className={styles.edit}>
      Edit plane
    </Link>
  </aside>
);

export default PlaneCard;
