import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { expectNoA11yViolations, mockSystemTheme, openAt } from "../tests/setup";
import App from "./App";

const nav = () => screen.getByRole("navigation", { name: /main/i });
const navLink = (name: string) => screen.getByRole("link", { name: new RegExp(`^${name}$`, "i") });

describe("Page navigation", () => {
  beforeEach(() => {
    mockSystemTheme(false);
  });

  it.each([
    ["/", "Fly", "Paper Plane"],
    ["/hangar", "Hangar", "Hangar · Paper Plane"],
    ["/leaderboard", "Leaderboard", "Leaderboard · Paper Plane"],
  ])("opens %s directly as the %s page", (path, page, title) => {
    openAt(path);
    render(<App />);

    expect(screen.getByRole("heading", { level: 1, name: page })).toBeInTheDocument();
    expect(document.title).toBe(title);
    expect(navLink(page)).toHaveAttribute("aria-current", "page");
  });

  it("links every page from the header and marks the current one", async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(nav()).toContainElement(navLink("Fly"));

    await user.click(navLink("Hangar"));
    expect(screen.getByRole("heading", { level: 1, name: "Hangar" })).toHaveFocus();
    expect(navLink("Hangar")).toHaveAttribute("aria-current", "page");
    expect(navLink("Fly")).not.toHaveAttribute("aria-current");

    await user.click(navLink("Leaderboard"));
    expect(screen.getByRole("heading", { level: 1, name: "Leaderboard" })).toHaveFocus();
    expect(document.title).toBe("Leaderboard · Paper Plane");

    await user.click(navLink("Fly"));
    expect(screen.getByRole("heading", { level: 1, name: "Fly" })).toHaveFocus();
    expect(document.title).toBe("Paper Plane");
  });

  it("moves focus to the heading on going back and forward", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(navLink("Hangar"));
    navLink("Hangar").focus();

    // History moves finish after act returns, and the heading shows just before
    // it takes focus, so wait for the focus and not only the heading.
    act(() => window.history.back());
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1, name: "Fly" })).toHaveFocus(),
    );

    act(() => window.history.forward());
    await waitFor(() =>
      expect(screen.getByRole("heading", { level: 1, name: "Hangar" })).toHaveFocus(),
    );
  });

  it("leaves focus alone when the game first loads", () => {
    render(<App />);

    expect(screen.getByRole("heading", { level: 1, name: "Fly" })).not.toHaveFocus();
  });

  it("keeps the design editor off the Fly page", () => {
    render(<App />);

    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /wing point/i })).not.toBeInTheDocument();
    expect(screen.getByRole("application", { name: /throw/i })).toBeInTheDocument();
  });

  it("keeps the throw off the Hangar page", () => {
    openAt("/hangar");
    render(<App />);

    expect(screen.queryByRole("application", { name: /throw/i })).not.toBeInTheDocument();
    expect(screen.getByText(/paper left/i)).toBeInTheDocument();
  });

  it.each(["/", "/hangar", "/leaderboard"])(
    "has no detectable accessibility violations on %s",
    async (path) => {
      openAt(path);
      const { container } = render(<App />);

      await expectNoA11yViolations(container);
    },
  );
});
