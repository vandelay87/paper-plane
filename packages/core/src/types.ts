/**
 * A control point of the half-wing outline, in integer millimetres on the
 * A4 sheet seen from above. `x` is the spanwise distance out from the body
 * (the centre line of the sheet, so 0 to 105), and `y` is the distance back
 * from the front edge of the sheet (0 to 297).
 */
export type WingPoint = {
  x: number;
  y: number;
};

/**
 * Everything the player builds. All values are small integers, so a design
 * is exact to store and replay.
 */
export type Design = {
  /** The half-wing outline, in order; the other half mirrors it. */
  wing: WingPoint[];
  /** How many times the nose is folded over, 0 to 4. */
  noseFolds: number;
  /** Trailing-edge bend in whole degrees, -10 to +10; positive bends up. */
  elevatorBend: number;
  /** How far the wingtips fold up, in whole millimetres, 0 to 20. */
  wingtipFold: number;
};

/** How the plane leaves the hand. */
export type Throw = {
  /** Degrees above horizontal, in 0.5° steps, -30 to +60. */
  angle: number;
  /** Percent of the maximum throw speed, in 1% steps, 0 to 100. */
  power: number;
  /**
   * How far above the hill-top the hand lets go, in whole centimetres, 50 to
   * 220. Throws are fastest from the shoulder, at 140.
   */
  releaseHeight: number;
};

/** The environment a flight happens in. */
export type Conditions = {
  /** Horizontal wind in metres per second; positive blows downrange. */
  wind: number;
  /** Height of the hill-top launch point above the ground, in metres. */
  launchHeight: number;
};

/** One sample of a flight path. */
export type FlightSample = {
  /** Seconds since the throw. */
  t: number;
  /** Metres downrange of the launch point. */
  x: number;
  /** Metres above the ground. */
  y: number;
  /** Radians the nose points above horizontal. */
  pitch: number;
};

/** The result of simulating a design, a throw and conditions. */
export type Flight = {
  /** Metres from the launch point to touchdown: the score. */
  distance: number;
  /** Position and pitch sampled at 30 Hz, ending at touchdown. */
  path: FlightSample[];
};
