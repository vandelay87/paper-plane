import { CALM_CONDITIONS, simulateFlight } from "@akli-dev/paper-plane";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mockSystemTheme } from "../tests/setup";
import App from "./App";
import { DEFAULT_DESIGN } from "./game/default-design";

// Flights play back in real time, so these tests drive a fake clock: holding
// Space for a number of milliseconds sets the power, and advancing the clock
// plays the flight through to touchdown. Only the clocks the game reads are
// faked; Testing Library still needs a real setTimeout to settle.
const setup = () => {
  const user = userEvent.setup();
  render(<App />);
  const game = screen.getByRole("application", { name: /throw/i });
  return { user, game };
};

const holdSpace = async (user: ReturnType<typeof userEvent.setup>, ms: number) => {
  await user.keyboard("[Space>]");
  act(() => vi.advanceTimersByTime(ms));
  await user.keyboard("[/Space]");
};

const watchUntilLanded = () => {
  act(() => vi.advanceTimersByTime(15_000));
};

/** What the status says after a half-power throw at the default 10° aim. */
const halfPowerFrom = (releaseHeight: number): string => {
  const { distance } = simulateFlight(
    DEFAULT_DESIGN,
    { angle: 10, power: 50, releaseHeight },
    CALM_CONDITIONS,
  );
  return `Last throw: ${distance.toFixed(1)} m`;
};

describe("Keyboard throw", () => {
  beforeEach(() => {
    mockSystemTheme(false);
    vi.useFakeTimers({
      toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("throws the default plane and shows the distance once it lands", async () => {
    const { user, game } = setup();
    game.focus();

    // Half a second of wind-up is half power, at the default 10° aim.
    await holdSpace(user, 500);

    expect(screen.queryByText(/last throw/i)).not.toBeInTheDocument();

    watchUntilLanded();

    expect(screen.getByRole("status")).toHaveTextContent("Last throw: 40.0 m");
  });

  it("aims lower with the arrow keys", async () => {
    const { user, game } = setup();
    game.focus();

    // Five presses down from 10° is a 5° throw.
    await user.keyboard("{ArrowDown>5/}");
    await holdSpace(user, 500);
    watchUntilLanded();

    expect(screen.getByRole("status")).toHaveTextContent("Last throw: 40.6 m");
  });

  it("aims higher with the arrow keys", async () => {
    const { user, game } = setup();
    game.focus();

    // Five presses up from 10° is a 15° throw.
    await user.keyboard("{ArrowUp>5/}");
    await holdSpace(user, 500);
    watchUntilLanded();

    expect(screen.getByRole("status")).toHaveTextContent("Last throw: 39.1 m");
  });

  it("throws from the shoulder until the hand is moved", async () => {
    const { user, game } = setup();
    game.focus();

    await holdSpace(user, 500);
    watchUntilLanded();

    expect(screen.getByRole("status")).toHaveTextContent(halfPowerFrom(140));
  });

  it("raises the hand with W", async () => {
    const { user, game } = setup();
    game.focus();

    // Four presses up from the shoulder is 40 cm higher.
    await user.keyboard("wwww");
    await holdSpace(user, 500);
    watchUntilLanded();

    expect(screen.getByRole("status")).toHaveTextContent(halfPowerFrom(180));
  });

  it("lowers the hand with S", async () => {
    const { user, game } = setup();
    game.focus();

    await user.keyboard("sss");
    await holdSpace(user, 500);
    watchUntilLanded();

    expect(screen.getByRole("status")).toHaveTextContent(halfPowerFrom(110));
  });

  it("keeps the hand within its reach", async () => {
    const { user, game } = setup();
    game.focus();

    await user.keyboard("{w>20/}");
    await holdSpace(user, 500);
    watchUntilLanded();
    expect(screen.getByRole("status")).toHaveTextContent(halfPowerFrom(220));

    await user.keyboard("{s>30/}");
    await holdSpace(user, 500);
    watchUntilLanded();
    expect(screen.getByRole("status")).toHaveTextContent(halfPowerFrom(50));
  });

  it("winds the power meter up and back down while Space is held", async () => {
    const { user, game } = setup();
    game.focus();

    // A quarter second is a quarter power.
    await holdSpace(user, 250);
    watchUntilLanded();
    expect(screen.getByRole("status")).toHaveTextContent("Last throw: 28.1 m");

    // Past full power the meter falls again: 1.5 s is back to half power.
    await holdSpace(user, 1500);
    watchUntilLanded();
    expect(screen.getByRole("status")).toHaveTextContent("Last throw: 40.0 m");
  });

  it("lets the player throw again before the last plane lands", async () => {
    const { user, game } = setup();
    game.focus();

    await holdSpace(user, 250);
    act(() => vi.advanceTimersByTime(1000));
    await holdSpace(user, 500);
    watchUntilLanded();

    expect(screen.getByRole("status")).toHaveTextContent("Last throw: 40.0 m");
  });

  it("never shows the exact angle, power or height", async () => {
    const { user, game } = setup();
    game.focus();

    await user.keyboard("{ArrowUp>3/}ww[Space>]");
    act(() => vi.advanceTimersByTime(400));

    expect(document.body).not.toHaveTextContent(/°|%|degrees|power:|cm\b/i);
    expect(document.querySelector("[aria-valuenow]")).toBeNull();

    await user.keyboard("[/Space]");
  });
});
