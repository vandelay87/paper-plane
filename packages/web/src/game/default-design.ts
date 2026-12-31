import type { Design } from "@akli-dev/paper-plane";

/**
 * The built-in plane thrown until the player can design their own: a plain
 * swept wing with some nose weight and a little up-elevator.
 */
export const DEFAULT_DESIGN: Design = {
  wing: [
    { x: 0, y: 40 },
    { x: 95, y: 110 },
    { x: 95, y: 170 },
    { x: 0, y: 190 },
  ],
  noseFolds: 3,
  elevatorBend: 6,
  wingtipFold: 0,
};
