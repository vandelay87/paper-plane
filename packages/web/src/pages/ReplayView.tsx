import { Button, Skeleton, Typography } from "@akli-dev/ui";
import { useCallback, useEffect, useRef, useState, type FC } from "react";

import { FlightRenderer } from "../game/FlightRenderer";
import { fetchReplay, type Entry, type Replay } from "../game/leaderboard-api";

import stageStyles from "../game/Stage.module.css";
import styles from "./ReplayView.module.css";

type Props = {
  /** The leaderboard entry whose flight to play. */
  entry: Entry;
  /** Puts the replay away and goes back to the leaderboard. */
  onClose: () => void;
};

type Stage = "loading" | "playing" | "landed" | "failed";

const HEADING_ID = "replay-heading";

/**
 * Plays one leaderboard entry's flight on the hill-top, fetched from the
 * replay endpoint and drawn as its silhouette. The design that flew it is
 * never fetched.
 */
const ReplayView: FC<Props> = ({ entry, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<FlightRenderer | null>(null);
  const [stage, setStage] = useState<Stage>("loading");
  // The fetched replay, kept to watch again.
  const [replay, setReplay] = useState<Replay | null>(null);
  // Bumped by each load, so an answer to an older one is dropped.
  const generation = useRef(0);

  useEffect(() => {
    const renderer = new FlightRenderer(canvasRef.current!);
    rendererRef.current = renderer;
    return () => {
      renderer.destroy();
      rendererRef.current = null;
    };
  }, []);

  useEffect(() => {
    document.getElementById(HEADING_ID)?.focus();
  }, []);

  /** Plays a fetched replay from the throw. */
  const play = useCallback((fetched: Replay) => {
    setStage("playing");
    rendererRef.current?.play(
      { distance: fetched.distance, path: fetched.flightPath },
      () => setStage("landed"),
      fetched.silhouette,
    );
  }, []);

  /** Fetches the replay and plays it once it arrives. */
  const load = useCallback(() => {
    const request = ++generation.current;
    void fetchReplay(entry.entryId).then((result) => {
      if (request !== generation.current) return;
      if (!result.ok) {
        setStage("failed");
        return;
      }
      setReplay(result.value);
      play(result.value);
    });
  }, [entry.entryId, play]);

  useEffect(load, [load]);

  /** Fetches the replay again after it could not be fetched. */
  const retry = () => {
    setStage("loading");
    load();
  };

  const name = entry.displayName;
  const status = {
    loading: "Loading the replay…",
    playing: `Replaying ${name}’s flight`,
    landed: `${name}’s flight landed at ${(replay?.distance ?? 0).toFixed(1)} m`,
    failed: "This replay can’t be loaded right now.",
  }[stage];

  return (
    <section className={styles.replay} aria-labelledby={HEADING_ID}>
      <Typography
        variant="heading2"
        as="h2"
        id={HEADING_ID}
        tabIndex={-1}
        className={styles.heading}
      >
        {`${name}’s flight`}
      </Typography>
      <div className={stageStyles.stage} hidden={stage === "failed"}>
        <canvas ref={canvasRef} className={stageStyles.canvas} aria-hidden="true" />
        {stage === "loading" && (
          <Skeleton height="100%" radius="0" className={styles.placeholder} />
        )}
      </div>
      {/* Always present, so changes to it are announced. */}
      <p role="status" className={styles.status}>
        {status}
      </p>
      <div className={styles.actions}>
        {stage === "failed" && (
          <Button variant="outline" onClick={retry}>
            Try again
          </Button>
        )}
        {stage === "landed" && replay !== null && (
          <Button variant="outline" onClick={() => play(replay)}>
            Watch again
          </Button>
        )}
        <Button variant="solid" onClick={onClose}>
          Back to leaderboard
        </Button>
      </div>
    </section>
  );
};

export default ReplayView;
