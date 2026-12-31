import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { expectNoA11yViolations, mockSystemTheme } from "../tests/setup";
import App from "./App";

describe("App shell", () => {
  beforeEach(() => {
    mockSystemTheme(false);
  });

  it("opens on the Fly page, under the game name", () => {
    render(<App />);

    expect(screen.getByRole("link", { name: "Paper Plane" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Fly" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();
  });

  it("switches between light and dark themes", async () => {
    const user = userEvent.setup();
    render(<App />);
    const html = document.documentElement;

    expect(html).toHaveAttribute("data-theme", "light");

    await user.click(screen.getByRole("button", { name: /dark/i }));
    expect(html).toHaveAttribute("data-theme", "dark");

    await user.click(screen.getByRole("button", { name: /light/i }));
    expect(html).toHaveAttribute("data-theme", "light");
  });

  it("follows the system dark theme when no theme is saved", () => {
    mockSystemTheme(true);
    render(<App />);

    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  });

  it("has no detectable accessibility violations", async () => {
    const { container } = render(<App />);

    await expectNoA11yViolations(container);
  });
});
