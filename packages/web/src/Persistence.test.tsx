import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mockSystemTheme, openAt } from "../tests/setup";
import App from "./App";

const wingPoint = (n: number) =>
  screen.getByRole("button", { name: new RegExp(`^wing point ${n}\\b`, "i") });

const slider = (name: RegExp) => screen.getByRole("slider", { name });

const goTo = (user: ReturnType<typeof userEvent.setup>, page: "Fly" | "Hangar") =>
  user.click(screen.getByRole("link", { name: page }));

// A page reload is an unmount followed by a fresh render: only what the game
// left in localStorage survives it.
const reload = () => {
  cleanup();
  render(<App />);
};

describe("Player ID", () => {
  beforeEach(() => {
    mockSystemTheme(false);
  });

  // The ID is never shown; it is the player's identity on the leaderboard,
  // so it lives in localStorage and must survive reloads unchanged.
  it("is generated on first load and kept across reloads", () => {
    render(<App />);
    const id = localStorage.getItem("paper-plane:player-id");
    expect(id).toMatch(/^[0-9a-f-]{36}$/);

    reload();

    expect(localStorage.getItem("paper-plane:player-id")).toBe(id);
  });

  it("is replaced when the stored one is not a valid ID", () => {
    localStorage.setItem("paper-plane:player-id", "not-an-id");

    render(<App />);

    expect(localStorage.getItem("paper-plane:player-id")).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("differs between players", () => {
    render(<App />);
    const first = localStorage.getItem("paper-plane:player-id");
    cleanup();
    localStorage.clear();

    render(<App />);

    expect(localStorage.getItem("paper-plane:player-id")).not.toBe(first);
  });
});

describe("Saved design", () => {
  beforeEach(() => {
    mockSystemTheme(false);
    openAt("/hangar");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("plays on with the default plane when storage is unavailable", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    const user = userEvent.setup();
    render(<App />);

    wingPoint(2).focus();
    await user.keyboard("{ArrowLeft}");

    expect(wingPoint(2)).toHaveAccessibleName("Wing point 2: 94 mm out, 110 mm back");

    // Kept for the whole visit, even with nowhere to save it.
    await goTo(user, "Fly");
    await goTo(user, "Hangar");
    expect(wingPoint(2)).toHaveAccessibleName("Wing point 2: 94 mm out, 110 mm back");
  });

  it("restores the design the player was editing after a reload", async () => {
    const user = userEvent.setup();
    render(<App />);
    wingPoint(2).focus();
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    fireEvent.change(slider(/nose folds/i), { target: { value: "1" } });

    reload();

    expect(wingPoint(2)).toHaveAccessibleName("Wing point 2: 93 mm out, 110 mm back");
    expect(slider(/nose folds/i)).toHaveValue("1");
  });

  it.each([
    ["not JSON", "{not json"],
    ["the wrong shape", JSON.stringify({ wing: "flat", noseFolds: 2 })],
    [
      "out of range",
      JSON.stringify({
        wing: [
          { x: 0, y: 40 },
          { x: 95, y: 110 },
          { x: 95, y: 170 },
          { x: 0, y: 190 },
        ],
        noseFolds: 99,
        elevatorBend: 6,
        wingtipFold: 0,
      }),
    ],
  ])("starts from the default plane when the saved design is %s", (_, raw) => {
    localStorage.setItem("paper-plane:design", raw);

    render(<App />);

    expect(wingPoint(2)).toHaveAccessibleName("Wing point 2: 95 mm out, 110 mm back");
    expect(slider(/nose folds/i)).toHaveValue("3");
  });
});

// Throws play back in real time; see Throw.test.tsx for this fake clock. At
// the default aim, a quarter second of wind-up flies the default plane
// 28.1 m and half a second flies it 40.0 m.
const throwFor = async (user: ReturnType<typeof userEvent.setup>, ms: number) => {
  screen.getByRole("application", { name: /throw/i }).focus();
  await user.keyboard("[Space>]");
  act(() => vi.advanceTimersByTime(ms));
  await user.keyboard("[/Space]");
  act(() => vi.advanceTimersByTime(15_000));
};

const personalBest = () => screen.getByText(/personal best/i);

describe("Personal best", () => {
  beforeEach(() => {
    mockSystemTheme(false);
    vi.useFakeTimers({
      toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("is shown before the first throw", () => {
    render(<App />);

    expect(personalBest()).toHaveTextContent("Throw to set a personal best");
  });

  it("updates only when a throw beats it", async () => {
    const user = userEvent.setup();
    render(<App />);

    await throwFor(user, 250);
    expect(personalBest()).toHaveTextContent("Personal best 28.1 m");

    await throwFor(user, 500);
    expect(personalBest()).toHaveTextContent("Personal best 40.0 m");

    await throwFor(user, 250);
    expect(personalBest()).toHaveTextContent("Personal best 40.0 m");
  });

  it("counts a flight cut short by throwing again", async () => {
    const user = userEvent.setup();
    render(<App />);
    const game = screen.getByRole("application", { name: /throw/i });
    game.focus();

    // A 40.0 m throw, then a 28.1 m one released a second into its flight.
    await user.keyboard("[Space>]");
    act(() => vi.advanceTimersByTime(500));
    await user.keyboard("[/Space]");
    act(() => vi.advanceTimersByTime(1000));
    await throwFor(user, 250);

    expect(screen.getByRole("status")).toHaveTextContent("Last throw: 28.1 m");
    expect(personalBest()).toHaveTextContent("Personal best 40.0 m");
  });

  it("is kept across reloads", async () => {
    const user = userEvent.setup();
    render(<App />);
    await throwFor(user, 500);

    reload();

    expect(personalBest()).toHaveTextContent("Personal best 40.0 m");
  });

  it("cannot be loaded before there is one", () => {
    openAt("/hangar");
    render(<App />);

    expect(screen.getByRole("button", { name: /load best design/i })).toBeDisabled();
  });

  it("loads the design behind it back into the editor", async () => {
    const user = userEvent.setup();
    render(<App />);
    await throwFor(user, 500);
    await goTo(user, "Hangar");
    wingPoint(2).focus();
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    fireEvent.change(slider(/nose folds/i), { target: { value: "1" } });

    await user.click(screen.getByRole("button", { name: /load best design/i }));

    expect(wingPoint(2)).toHaveAccessibleName("Wing point 2: 95 mm out, 110 mm back");
    expect(slider(/nose folds/i)).toHaveValue("3");
  });

  it("keeps its design when the player edits and throws a worse one", async () => {
    const user = userEvent.setup();
    render(<App />);
    await throwFor(user, 500);
    await goTo(user, "Hangar");
    fireEvent.change(slider(/nose folds/i), { target: { value: "1" } });
    await user.click(screen.getByRole("button", { name: "Fly it" }));
    await throwFor(user, 250);

    openAt("/hangar");
    reload();
    await user.click(screen.getByRole("button", { name: /load best design/i }));

    expect(slider(/nose folds/i)).toHaveValue("3");
  });

  it("is ignored when the stored one is corrupt", () => {
    localStorage.setItem("paper-plane:best", JSON.stringify({ distance: "far", design: null }));

    render(<App />);

    expect(personalBest()).toHaveTextContent("Throw to set a personal best");
  });
});
