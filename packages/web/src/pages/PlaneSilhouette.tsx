import type { Silhouette } from "@akli-dev/paper-plane";
import type { FC } from "react";

import { HALF_WIDTH_MM, LENGTH_MM, SIDES, toSvgPoints } from "../game/sheet";

import styles from "./PlaneSilhouette.module.css";

type Props = {
  silhouette: Silhouette;
  /** What the picture shows, for screen readers. */
  label: string;
  className?: string;
};

/** A plane's silhouette seen from above, on the sheet it was cut from. */
const PlaneSilhouette: FC<Props> = ({ silhouette, label, className }) => (
  <svg
    className={className}
    viewBox={`${-HALF_WIDTH_MM} 0 ${2 * HALF_WIDTH_MM} ${LENGTH_MM}`}
    role="img"
    aria-label={label}
  >
    {SIDES.map((side) => (
      <polygon
        key={side}
        data-testid="silhouette"
        className={styles.wing}
        points={toSvgPoints(silhouette.wing, side)}
      />
    ))}
  </svg>
);

export default PlaneSilhouette;
