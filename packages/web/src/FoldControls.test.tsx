import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { expectNoA11yViolations, mockSystemTheme, openAt } from "../tests/setup";
import App from "./App";

const setup = () => {
  const user = userEvent.setup();
  openAt("/hangar");
  render(<App />);
  return { user };
};

const wingPoint = (n: number) =>
  screen.getByRole("button", { name: new RegExp(`^wing point ${n}\\b`, "i") });

const slider = (name: RegExp) => screen.getByRole("slider", { name });
const setSlider = (name: RegExp, value: number) =>
  fireEvent.change(slider(name), { target: { value: String(value) } });

// Takes the design to the Fly page and throws it. Throws play back in real
// time; see Throw.test.tsx for this fake clock.
const flyAtHalfPower = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole("button", { name: "Fly it" }));
  screen.getByRole("application", { name: /throw/i }).focus();
  await user.keyboard("[Space>]");
  act(() => vi.advanceTimersByTime(500));
  await user.keyboard("[/Space]");
  act(() => vi.advanceTimersByTime(15_000));
};

// The default plane has three nose folds, a 6° up elevator and flat tips.
describe("Fold controls", () => {
  beforeEach(() => {
    mockSystemTheme(false);
    vi.useFakeTimers({
      toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("offers 0 to 4 nose folds, each drawing 30 cm² from the sheet", () => {
    setup();
    const noseFolds = slider(/nose folds/i);

    expect(noseFolds).toHaveAttribute("min", "0");
    expect(noseFolds).toHaveAttribute("max", "4");
    expect(noseFolds).toHaveAttribute("step", "1");
    expect(noseFolds).toHaveValue("3");

    setSlider(/nose folds/i, 1);
    expect(slider(/nose folds/i)).toHaveValue("1");
    expect(screen.getByText(/paper left/i)).toHaveTextContent("Paper left: 394.2 of 623.7 cm²");
  });

  it("offers an elevator bend of −10° to +10° in 1° steps", () => {
    setup();
    const elevator = slider(/elevator/i);

    expect(elevator).toHaveAttribute("min", "-10");
    expect(elevator).toHaveAttribute("max", "10");
    expect(elevator).toHaveAttribute("step", "1");
    expect(elevator).toHaveValue("6");
    expect(elevator).toHaveAttribute("aria-valuetext", "6° up");

    setSlider(/elevator/i, -4);
    expect(slider(/elevator/i)).toHaveAttribute("aria-valuetext", "4° down");
    setSlider(/elevator/i, 0);
    expect(slider(/elevator/i)).toHaveAttribute("aria-valuetext", "Flat");
  });

  it("offers a wingtip fold of 0 to 20 mm in 1 mm steps", () => {
    setup();
    const wingtips = slider(/wingtip/i);

    expect(wingtips).toHaveAttribute("min", "0");
    expect(wingtips).toHaveAttribute("max", "20");
    expect(wingtips).toHaveAttribute("step", "1");
    expect(wingtips).toHaveValue("0");

    setSlider(/wingtip/i, 12);
    expect(slider(/wingtip/i)).toHaveAttribute("aria-valuetext", "12 mm");
  });

  it.each([
    [/nose folds/i, 1],
    [/elevator/i, -2],
    [/wingtip/i, 15],
  ])("throws the plane with the %s setting changed", async (name, value) => {
    const { user } = setup();

    setSlider(name, value);
    await flyAtHalfPower(user);

    // The default plane flies 33.5 m from this throw.
    expect(screen.getByRole("status")).toHaveTextContent(/last throw/i);
    expect(screen.getByRole("status")).not.toHaveTextContent("33.5 m");
  });

  // The top-down drawing is hidden from assistive technology, since the
  // sliders already say everything it shows, so test ids are its handle.
  describe("top-down preview", () => {
    it("draws a fold line across the nose for each nose fold", () => {
      setup();
      expect(screen.getAllByTestId("nose-fold")).toHaveLength(3);

      setSlider(/nose folds/i, 0);
      expect(screen.queryAllByTestId("nose-fold")).toHaveLength(0);
    });

    it("marks the trailing edge of both wings with the elevator bend", () => {
      setup();
      const elevators = () => screen.queryAllByTestId("elevator");
      expect(elevators()).toHaveLength(2);
      for (const edge of elevators()) {
        expect(edge).toHaveAttribute("data-bend", "up");
      }

      setSlider(/elevator/i, -3);
      for (const edge of elevators()) {
        expect(edge).toHaveAttribute("data-bend", "down");
      }

      // A bigger bend draws a heavier edge.
      setSlider(/elevator/i, -1);
      const slight = Number(elevators()[0]!.getAttribute("stroke-width"));
      setSlider(/elevator/i, -10);
      const full = Number(elevators()[0]!.getAttribute("stroke-width"));
      expect(full).toBeGreaterThan(slight);

      setSlider(/elevator/i, 0);
      expect(elevators()).toHaveLength(0);
    });

    it("shows the folded-up wingtips on both wings", () => {
      setup();
      expect(screen.queryAllByTestId("wingtip-fold")).toHaveLength(0);

      setSlider(/wingtip/i, 10);
      expect(screen.getAllByTestId("wingtip-fold")).toHaveLength(2);
    });
  });

  it("has no detectable accessibility violations", async () => {
    setup();
    setSlider(/wingtip/i, 10);

    await expectNoA11yViolations(document.body);
  });

  it("refuses a nose fold that would need more paper than the sheet holds", async () => {
    const { user } = setup();

    // Spread the wing to leave 19.2 cm²: less than one more fold needs.
    wingPoint(1).focus();
    await user.keyboard("{Shift>}{ArrowUp>4/}{/Shift}");
    wingPoint(4).focus();
    await user.keyboard("{Shift>}{ArrowDown>10/}{/Shift}");
    wingPoint(2).focus();
    await user.keyboard("{Shift>}{ArrowRight}{ArrowUp>11/}{/Shift}");
    wingPoint(3).focus();
    await user.keyboard("{Shift>}{ArrowRight}{ArrowDown>3/}{/Shift}");
    expect(screen.getByText(/paper left/i)).toHaveTextContent("Paper left: 19.2 of 623.7 cm²");

    setSlider(/nose folds/i, 4);

    expect(slider(/nose folds/i)).toHaveValue("3");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Not enough paper for that many nose folds.",
    );
    expect(screen.getByText(/paper left/i)).toHaveTextContent("Paper left: 19.2 of 623.7 cm²");

    // Taking a fold out frees its paper and clears the note.
    setSlider(/nose folds/i, 2);
    expect(screen.getByRole("alert")).toBeEmptyDOMElement();
    expect(screen.getByText(/paper left/i)).toHaveTextContent("Paper left: 49.2 of 623.7 cm²");
  });
});
