import {
  CALM_CONDITIONS,
  SHOULDER_HEIGHT,
  type Flight,
  type FlightSample,
  type Silhouette,
} from "@akli-dev/paper-plane";

// Draws the hill-top, the ground and a plane flying a given flight. It holds
// no game logic: it is told where to aim and which flight to play, and plays
// it back in real time from the flight path, so playback looks the same at
// any display refresh rate.

/** Height of the hill-top above the ground, in metres. */
const LAUNCH_HEIGHT = CALM_CONDITIONS.launchHeight;
/**
 * Metres downrange where the hill-top ends in a cliff. The physics has no
 * hill, only a launch height, so the cliff falls away almost at once and even
 * a steep downward throw clears it.
 */
const CLIFF_EDGE = 0.3;
const CLIFF_FOOT = 0.7;
/** Metres between distance markers along the ground. */
const MARKER_SPACING = 5;
/** Length of the drawn plane in metres, exaggerated so it reads on screen. */
const PLANE_LENGTH = 0.9;
/** How far back, in metres, the arm draws the plane at a full wind-up. */
const MAX_PULL = 0.8;
/**
 * The thrower, in metres: where they stand behind the launch point, and the
 * heights above the hill-top of their hip and shoulder. The hand holds the
 * plane at the launch point, at the release height.
 */
const THROWER_X = -0.55;
const HIP = 0.85;
const SHOULDER = SHOULDER_HEIGHT / 100;
const HEAD_RADIUS = 0.13;
/** Width of a leg's paper strip, and of the arm's, in metres. */
const LEG_WIDTH = 0.06;
const ARM_WIDTH = 0.05;
/** The outline every paper piece of the thrower has, in pixels. */
const OUTLINE_WIDTH = 1.5;
/** Resolution cap: sharper than 2× costs battery without looking better. */
const MAX_PIXEL_RATIO = 2;
/** The least world, in metres, that fits on screen in each direction. */
const VIEW_HEIGHT = 14;
const VIEW_WIDTH = 10;
/** Where the ground sits, as a fraction of the canvas height from the top. */
const GROUND_LINE = 0.82;
/** Where the camera holds the plane, as a fraction of the canvas width. */
const FOLLOW_AT = 0.35;

type Palette = {
  sky: string;
  land: string;
  edge: string;
  shadow: string;
  marker: string;
  paper: string;
  crease: string;
  outline: string;
  trail: string;
  aim: string;
};

/** The plane in the hand, `releaseHeight` cm above the hill-top. */
const heldPose = (releaseHeight: number): FlightSample => ({
  t: 0,
  x: 0,
  y: LAUNCH_HEIGHT + releaseHeight / 100,
  pitch: 0,
});

/** A throw being wound up by a pointer gesture. */
type Winding = {
  /** How far the arm is drawn back, 0 to 1. */
  pull: number;
  /** Where the flick is heading, or null before it heads anywhere. */
  angle: number | null;
};

/** The points a paper strip runs through, on screen: at least its start. */
type Strip = [start: [number, number], ...rest: [number, number][]];

type Playback = {
  flight: Flight;
  startedAt: number;
  onEnd: () => void;
};

const readPalette = (): Palette => {
  const style = getComputedStyle(document.documentElement);
  const token = (name: string, fallback: string): string =>
    style.getPropertyValue(name).trim() || fallback;
  return {
    sky: token("--color-bg", "#fbfaf7"),
    land: token("--color-surface", "#f4f1ea"),
    edge: token("--color-border-strong", "#e0dace"),
    shadow: token("--color-border", "#ece6da"),
    marker: token("--color-text-muted", "#6f6961"),
    paper: token("--color-field", "#fff"),
    crease: token("--color-surface", "#f4f1ea"),
    outline: token("--color-text-strong", "#1c1a16"),
    trail: token("--color-text-faint", "#767066"),
    aim: token("--color-primary", "#1f66e0"),
  };
};

/**
 * The flight's pose `seconds` after the throw, between path samples. A path
 * always has at least the sample at the throw.
 */
const poseAt = (path: FlightSample[], seconds: number): FlightSample => {
  let low = 0;
  let high = path.length - 1;
  const last = path[high]!;
  if (seconds >= last.t) return last;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (path[mid]!.t <= seconds) low = mid;
    else high = mid;
  }
  const before = path[low]!;
  const after = path[high]!;
  const fraction = (seconds - before.t) / (after.t - before.t);
  const between = (from: number, to: number): number => from + (to - from) * fraction;
  return {
    t: seconds,
    x: between(before.x, after.x),
    y: between(before.y, after.y),
    pitch: between(before.pitch, after.pitch),
  };
};

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

export class FlightRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D | null;
  private readonly resizeObserver: ResizeObserver;
  private readonly themeObserver: MutationObserver;
  private palette: Palette;
  private width = 0;
  private height = 0;
  private frame: number | null = null;
  private playback: Playback | null = null;
  private pose: FlightSample = heldPose(SHOULDER_HEIGHT);
  /** Whether the plane is in the hand, waiting to be thrown. */
  private held = true;
  private scale = 0;
  private trail: FlightSample[] = [];
  private aimAngle: number | null = null;
  private winding: Winding | null = null;
  /** The outline to draw the plane as, or null for the folded dart. */
  private silhouette: Silhouette | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    this.palette = readPalette();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.themeObserver = new MutationObserver(() => {
      this.palette = readPalette();
      this.requestDraw();
    });
    this.themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    this.resize();
  }

  /** CSS px on screen per metre of the world, 0 before the canvas has size. */
  get pixelsPerMetre(): number {
    return this.scale;
  }

  /**
   * Shows the plane in the thrower's hand, `releaseHeight` cm above the
   * hill-top, aimed at `angle` degrees and ready to throw. Ignored while a
   * flight is playing.
   */
  aim(angle: number, releaseHeight: number): void {
    this.aimAngle = angle;
    this.showHeld(null, releaseHeight);
  }

  /**
   * Shows a throw being wound up: the arm drawn back by `pull` (0 to 1), the
   * hand `releaseHeight` cm above the hill-top and, once the flick is heading
   * somewhere, the arrow pointing at `angle` degrees. Ignored while a flight
   * is playing, as `aim` is: a gesture that turns out not to be a throw
   * leaves the flight in the air alone.
   */
  windUp(pull: number, angle: number | null, releaseHeight: number): void {
    this.showHeld({ pull, angle }, releaseHeight);
  }

  /**
   * Plays a flight from the throw, calling `onEnd` once it touches down.
   * Given a silhouette, the plane is drawn as that outline seen from above,
   * as a replay shows it; otherwise as a folded dart seen side-on.
   */
  play(flight: Flight, onEnd: () => void, silhouette?: Silhouette): void {
    this.silhouette = silhouette ?? null;
    this.winding = null;
    this.held = false;
    this.playback = { flight, startedAt: performance.now(), onEnd };
    this.pose = flight.path[0]!;
    this.trail = [];
    this.requestDraw();
  }

  destroy(): void {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    this.playback = null;
    this.resizeObserver.disconnect();
    this.themeObserver.disconnect();
  }

  /** Puts the plane back in the thrower's hand, unless it is flying. */
  private showHeld(winding: Winding | null, releaseHeight: number): void {
    this.winding = winding;
    if (this.playback) return;
    this.held = true;
    this.pose = heldPose(releaseHeight);
    this.trail = [];
    this.requestDraw();
  }

  private resize(): void {
    const { width, height } = this.canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    this.width = width;
    this.height = height;
    this.scale = Math.min(height / VIEW_HEIGHT, width / VIEW_WIDTH);
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.context?.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.requestDraw();
  }

  private requestDraw(): void {
    if (this.frame === null) {
      this.frame = requestAnimationFrame(() => this.tick());
    }
  }

  private tick(): void {
    this.frame = null;
    const playback = this.playback;
    if (playback) {
      const { path } = playback.flight;
      const elapsed = (performance.now() - playback.startedAt) / 1000;
      this.pose = poseAt(path, elapsed);
      this.trail = path.filter((sample) => sample.t < elapsed);
      if (elapsed >= path[path.length - 1]!.t) {
        this.playback = null;
        playback.onEnd();
      } else {
        this.requestDraw();
      }
    }
    this.draw();
  }

  private draw(): void {
    const ctx = this.context;
    if (!ctx || this.width === 0 || this.height === 0) return;
    const colours = this.palette;
    const { scale } = this;
    const groundY = this.height * GROUND_LINE;
    const { pose } = this;

    // Follow the plane, keeping the hill in view at the start and the plane
    // below the top edge on a high climb.
    const cameraX = Math.max(-this.width * 0.25, pose.x * scale - this.width * FOLLOW_AT);
    const cameraY = Math.max(0, (pose.y + 2) * scale - groundY);
    const toScreen = (x: number, y: number): [number, number] => [
      x * scale - cameraX,
      groundY - y * scale + cameraY,
    ];
    const left = cameraX / scale;
    const right = (cameraX + this.width) / scale;

    ctx.fillStyle = colours.sky;
    ctx.fillRect(0, 0, this.width, this.height);

    // Flat ground, cut from card with a soft drop shadow.
    const [, groundTop] = toScreen(0, 0);
    ctx.fillStyle = colours.shadow;
    ctx.fillRect(0, groundTop - 3, this.width, this.height);
    ctx.fillStyle = colours.land;
    ctx.fillRect(0, groundTop, this.width, this.height);
    ctx.strokeStyle = colours.edge;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, groundTop);
    ctx.lineTo(this.width, groundTop);
    ctx.stroke();

    // The hill, if any of it is on screen: a flat top ending in a cliff.
    if (left < CLIFF_FOOT) {
      const back = toScreen(left - 1, 0);
      const top = toScreen(left - 1, LAUNCH_HEIGHT);
      const edge = toScreen(CLIFF_EDGE, LAUNCH_HEIGHT);
      const bend = toScreen(CLIFF_EDGE, LAUNCH_HEIGHT * 0.4);
      const foot = toScreen(CLIFF_FOOT, 0);
      ctx.beginPath();
      ctx.moveTo(...back);
      ctx.lineTo(...top);
      ctx.lineTo(...edge);
      ctx.quadraticCurveTo(...bend, ...foot);
      ctx.closePath();
      ctx.save();
      ctx.translate(-3, -3);
      ctx.fillStyle = colours.shadow;
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = colours.land;
      ctx.fill();
      ctx.stroke();
    }

    // Distance markers.
    ctx.fillStyle = colours.marker;
    ctx.strokeStyle = colours.marker;
    ctx.lineWidth = 1;
    ctx.font = "12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const first = Math.max(1, Math.ceil(left / MARKER_SPACING));
    for (let n = first; n * MARKER_SPACING <= right + 1; n++) {
      const metres = n * MARKER_SPACING;
      const [mx, my] = toScreen(metres, 0);
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(mx, my - 0.5 * scale);
      ctx.stroke();
      ctx.fillText(`${metres} m`, mx, my + 6);
    }

    // Where the plane has been (never where it will go).
    if (this.trail.length > 0) {
      ctx.strokeStyle = colours.trail;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      this.trail.forEach((sample, i) => {
        const [sx, sy] = toScreen(sample.x, sample.y);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      const [px, py] = toScreen(pose.x, pose.y);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // The thrower stands on the hill-top whenever it is in view.
    if (left < CLIFF_FOOT) this.drawThrower(ctx, toScreen, scale);

    // While waiting to throw, the plane is in the thrower's hand, drawn back
    // as the throw winds up, with an arrow for the aim.
    const waiting = !this.playback && this.held;
    const pull = this.winding?.pull ?? 0;
    const heldX = waiting ? pose.x - pull * MAX_PULL : pose.x;
    const [planeX, planeY] = toScreen(heldX, pose.y);
    // While winding up, the arrow follows only the flick, never the keys.
    const aimAngle = this.winding ? this.winding.angle : this.aimAngle;
    if (waiting) this.drawArm(ctx, toScreen, planeX, planeY, pull, scale);
    if (waiting && aimAngle !== null) {
      const radians = toRadians(aimAngle);
      const length = 1.6 * scale;
      const tipX = planeX + Math.cos(radians) * length;
      const tipY = planeY - Math.sin(radians) * length;
      ctx.strokeStyle = colours.aim;
      ctx.fillStyle = colours.aim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(planeX, planeY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      ctx.save();
      ctx.translate(tipX, tipY);
      ctx.rotate(-radians);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-9, -5);
      ctx.lineTo(-9, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    this.drawPlane(ctx, planeX, planeY, waiting ? toRadians(aimAngle ?? 0) : pose.pitch, scale);
  }

  /**
   * The thrower, cut from paper: legs, body and head standing on the
   * hill-top, facing downrange. The throwing arm is drawn separately, as it
   * follows the hand.
   */
  private drawThrower(
    ctx: CanvasRenderingContext2D,
    toScreen: (x: number, y: number) => [number, number],
    scale: number,
  ): void {
    const colours = this.palette;
    const at = (dx: number, height: number): [number, number] =>
      toScreen(THROWER_X + dx, LAUNCH_HEIGHT + height);
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = colours.outline;

    // Legs: one planted forward, one back, like a throwing stance.
    this.drawPaperStrips(
      ctx,
      [
        [at(0, HIP), at(0.2, 0)],
        [at(0, HIP), at(-0.22, 0)],
      ],
      LEG_WIDTH * scale,
    );

    // The body, a slightly tapered paper strip from hip to shoulder.
    ctx.lineWidth = OUTLINE_WIDTH;
    ctx.fillStyle = colours.paper;
    ctx.beginPath();
    ctx.moveTo(...at(-0.13, HIP));
    ctx.lineTo(...at(0.11, HIP));
    ctx.lineTo(...at(0.13, SHOULDER + 0.06));
    ctx.lineTo(...at(-0.15, SHOULDER + 0.06));
    ctx.closePath();
    ctx.save();
    ctx.translate(-2, -2);
    ctx.fillStyle = colours.shadow;
    ctx.fill();
    ctx.restore();
    ctx.fill();
    ctx.stroke();

    // The head, above the shoulders.
    const [headX, headY] = at(0.02, SHOULDER + 0.1 + HEAD_RADIUS);
    ctx.beginPath();
    ctx.arc(headX, headY, HEAD_RADIUS * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /** The thrower's arm, from the shoulder to the hand holding the plane. */
  private drawArm(
    ctx: CanvasRenderingContext2D,
    toScreen: (x: number, y: number) => [number, number],
    handX: number,
    handY: number,
    pull: number,
    scale: number,
  ): void {
    const [shoulderX, shoulderY] = toScreen(THROWER_X, LAUNCH_HEIGHT + SHOULDER);
    // The elbow drops below the line from shoulder to hand, bending more as
    // the arm draws back.
    const elbowX = (shoulderX + handX) / 2 - pull * 0.15 * scale;
    const elbowY = (shoulderY + handY) / 2 + (0.15 + pull * 0.3) * scale;
    this.drawPaperStrips(
      ctx,
      [
        [
          [shoulderX, shoulderY],
          [elbowX, elbowY],
          [handX, handY],
        ],
      ],
      ARM_WIDTH * scale,
    );
  }

  /**
   * Limbs cut from paper: each run of points is a strip `width` pixels wide,
   * outlined like the body and head. Every outline goes down before any
   * paper, so strips sharing a joint, like the legs at the hip, merge into
   * one piece instead of one outline cutting across the other.
   */
  private drawPaperStrips(ctx: CanvasRenderingContext2D, strips: Strip[], width: number): void {
    const paperWidth = Math.max(1.5, width);
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (const [start, ...rest] of strips) {
      ctx.moveTo(...start);
      for (const point of rest) ctx.lineTo(...point);
    }
    ctx.strokeStyle = this.palette.outline;
    ctx.lineWidth = paperWidth + OUTLINE_WIDTH * 2;
    ctx.stroke();
    ctx.strokeStyle = this.palette.paper;
    ctx.lineWidth = paperWidth;
    ctx.stroke();
    ctx.restore();
  }

  /** A folded dart seen side-on: the wing above, the keel below. */
  private drawPlane(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    pitch: number,
    scale: number,
  ): void {
    const colours = this.palette;
    const half = (PLANE_LENGTH * scale) / 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-pitch);
    ctx.lineJoin = "round";
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = colours.outline;

    if (this.silhouette && this.drawSilhouette(ctx, this.silhouette, half)) {
      ctx.restore();
      return;
    }

    ctx.fillStyle = colours.crease;
    ctx.beginPath();
    ctx.moveTo(half, 0);
    ctx.lineTo(-half, 0);
    ctx.lineTo(-half * 0.85, half * 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = colours.paper;
    ctx.beginPath();
    ctx.moveTo(half, 0);
    ctx.lineTo(-half, -half * 0.3);
    ctx.lineTo(-half, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /**
   * A plane's silhouette seen from above, both halves, nose forward and
   * `half` px from the middle to each end. Drawn in the plane's own frame,
   * already turned to its pitch, so the outline rides the flight like the
   * dart does. Returns false, drawing nothing, for an outline too thin to
   * draw, so the dart can stand in for it.
   */
  private drawSilhouette(
    ctx: CanvasRenderingContext2D,
    silhouette: Silhouette,
    half: number,
  ): boolean {
    const { wing } = silhouette;
    const ys = wing.map(({ y }) => y);
    const front = Math.min(...ys);
    const length = Math.max(...ys) - front;
    if (wing.length < 3 || length <= 0) return false;
    // Millimetres on the sheet to pixels, keeping the outline's proportions.
    const px = (2 * half) / length;
    ctx.fillStyle = this.palette.paper;
    for (const side of [1, -1]) {
      ctx.beginPath();
      wing.forEach(({ x, y }, i) => {
        const along = half - (y - front) * px;
        const across = side * x * px;
        if (i === 0) ctx.moveTo(along, across);
        else ctx.lineTo(along, across);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    return true;
  }
}
