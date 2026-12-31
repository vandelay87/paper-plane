import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { expectNoA11yViolations, mockSystemTheme, openAt, requestedUrl } from "../tests/setup";
import App from "./App";

type Answer = { status: number; body?: unknown } | "offline";

const PLAYER_ID = "11111111-2222-4333-8444-555555555555";

/** A public leaderboard entry, as the list and player endpoints return it. */
const entry = (rank: number, name = `Pilot ${rank}`) => ({
  entryId: `00000000-0000-4000-8000-${String(rank).padStart(12, "0")}`,
  rank,
  displayName: name,
  distance: 100 - rank / 2,
  silhouette: {
    wing: [
      { x: 0, y: 40 },
      { x: 50, y: 60 },
      { x: 100, y: 100 },
      { x: 100, y: 120 },
      { x: 50, y: 180 },
      { x: 0, y: 200 },
    ],
  },
});

const page = (from: number, count: number) =>
  Array.from({ length: count }, (_, i) => entry(from + i));

/**
 * Stands in for the leaderboard API at the fetch layer. A page of the list
 * is keyed by its cursor ('' for the top), and each key answers with the
 * replies queued for it, in order, repeating the last one.
 */
const mockApi = ({
  pages = {},
  player = { status: 404, body: { error: "no-entry" } },
}: {
  pages?: Record<string, (Answer | Promise<Answer>)[]>;
  player?: Answer;
}) => {
  const listCalls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: Parameters<typeof fetch>[0]) => {
      const url = requestedUrl(input);
      let reply: Answer | Promise<Answer> = {
        status: 404,
        body: { error: "not-found" },
      };
      if (url.pathname === "/paper-plane/entries") {
        const cursor = url.searchParams.get("cursor") ?? "";
        listCalls.push(cursor);
        const queue = pages[cursor] ?? [];
        reply = (queue.length > 1 ? queue.shift() : queue[0]) ?? reply;
      } else if (url.pathname.startsWith("/paper-plane/players/")) {
        reply = player;
      }
      const answer = await reply;
      if (answer === "offline") throw new TypeError("Failed to fetch");
      return new Response(JSON.stringify(answer.body ?? {}), {
        status: answer.status,
        headers: { "Content-Type": "application/json" },
      });
    }),
  );
  return { listCalls };
};

/** The loading placeholders on the page (akli-ui's Skeleton). */
const skeletons = (container: Element) => container.querySelectorAll('[class*="_skeleton_"]');

/** The leaderboard's entries, top first, without the header row. */
const rows = () =>
  within(screen.getByRole("table", { name: /leaderboard/i }))
    .getAllByRole("row")
    .slice(1);

describe("Leaderboard page", () => {
  beforeEach(() => {
    mockSystemTheme(false);
    localStorage.setItem("paper-plane:player-id", PLAYER_ID);
    openAt("/leaderboard");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows the top 10 with rank, name, distance and silhouette", async () => {
    mockApi({
      pages: { "": [{ status: 200, body: { entries: page(1, 10) } }] },
    });
    const { container } = render(<App />);

    expect(await screen.findByText("Pilot 1")).toBeInTheDocument();
    expect(rows()).toHaveLength(10);
    const first = within(rows()[0]!);
    expect(first.getByRole("rowheader", { name: "1" })).toBeInTheDocument();
    expect(first.getByText("Pilot 1")).toBeInTheDocument();
    expect(first.getByText("99.5 m")).toBeInTheDocument();
    expect(first.getByRole("img", { name: /plane/i })).toBeInTheDocument();
    expect(within(rows()[9]!).getByText("Pilot 10")).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('shows the next 10 below on "Show more", until there are no more', async () => {
    const api = mockApi({
      pages: {
        "": [{ status: 200, body: { entries: page(1, 10), nextCursor: "p2" } }],
        p2: [{ status: 200, body: { entries: page(11, 4) } }],
      },
    });
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole("button", { name: /show more/i }));

    expect(await screen.findByText("Pilot 14")).toBeInTheDocument();
    expect(rows()).toHaveLength(14);
    expect(within(rows()[10]!).getByText("Pilot 11")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/14 entries/i);
    expect(screen.queryByRole("button", { name: /show more/i })).not.toBeInTheDocument();
    expect(api.listCalls).toEqual(["", "p2"]);
  });

  it("pins the player’s own entry below the board while it is out of sight", async () => {
    mockApi({
      pages: {
        "": [{ status: 200, body: { entries: page(1, 10), nextCursor: "p2" } }],
        p2: [
          {
            status: 200,
            body: {
              entries: [...page(11, 6), entry(17, "Ace Pilot"), ...page(18, 3)],
            },
          },
        ],
      },
      player: { status: 200, body: entry(17, "Ace Pilot") },
    });
    const user = userEvent.setup();
    const { container } = render(<App />);

    const pinned = await screen.findByRole("table", { name: /your entry/i });
    expect(within(pinned).getByRole("rowheader", { name: "17" })).toBeVisible();
    expect(within(pinned).getByText(/ace pilot/i)).toBeInTheDocument();
    await expectNoA11yViolations(container);

    // Once the leaderboard reaches it, the entry is marked where it stands instead.
    await user.click(screen.getByRole("button", { name: /show more/i }));
    await screen.findByText("Pilot 20");
    expect(screen.queryByRole("table", { name: /your entry/i })).not.toBeInTheDocument();
    const own = rows()[16]!;
    expect(own).toHaveAttribute("aria-current", "true");
    expect(within(own).getByText(/\(you\)/i)).toBeInTheDocument();
    expect(rows().filter((row) => row.hasAttribute("aria-current"))).toHaveLength(1);
  });

  it("marks the player’s own entry when it is in the top 10", async () => {
    mockApi({
      pages: {
        "": [{ status: 200, body: { entries: [entry(1), entry(2, "Ace Pilot")] } }],
      },
      player: { status: 200, body: entry(2, "Ace Pilot") },
    });
    render(<App />);

    await screen.findByText(/\(you\)/i);
    expect(rows()[1]).toHaveAttribute("aria-current", "true");
    expect(rows()[0]).not.toHaveAttribute("aria-current");
    expect(screen.queryByRole("table", { name: /your entry/i })).not.toBeInTheDocument();
  });

  it("says it is loading until the leaderboard arrives", async () => {
    let answer: (reply: Answer) => void = () => {};
    mockApi({
      pages: { "": [new Promise<Answer>((resolve) => (answer = resolve))] },
    });
    render(<App />);

    expect(screen.getByRole("status")).toHaveTextContent(/loading/i);
    answer({ status: 200, body: { entries: page(1, 3) } });

    expect(await screen.findByText("Pilot 3")).toBeInTheDocument();
    expect(screen.getByRole("status")).not.toHaveTextContent(/loading/i);
  });

  it("holds a page of placeholder rows, hidden from assistive tech, while loading", async () => {
    let answer: (reply: Answer) => void = () => {};
    mockApi({
      pages: { "": [new Promise<Answer>((resolve) => (answer = resolve))] },
    });
    const { container } = render(<App />);

    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(screen.getByRole("status")).toHaveTextContent("Loading the leaderboard…");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    const placeholder = screen.getByRole("table", { hidden: true });
    // The header row, then a page's worth of rows.
    expect(within(placeholder).getAllByRole("row", { hidden: true })).toHaveLength(11);
    expect(skeletons(container).length).toBeGreaterThan(0);
    await expectNoA11yViolations(container);

    answer({ status: 200, body: { entries: page(1, 3) } });
    expect(await screen.findByText("Pilot 3")).toBeInTheDocument();
    expect(skeletons(container)).toHaveLength(0);
    expect(rows()).toHaveLength(3);
  });

  it("says when nobody is on the leaderboard yet", async () => {
    mockApi({ pages: { "": [{ status: 200, body: { entries: [] } }] } });
    const { container } = render(<App />);

    expect(await screen.findByText(/no flights yet/i)).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: /leaderboard/i })).not.toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it("offers to try again when the leaderboard can’t be reached, leaving Fly playable", async () => {
    const api = mockApi({
      pages: {
        "": ["offline", { status: 200, body: { entries: page(1, 2) } }],
      },
    });
    const user = userEvent.setup();
    const { container } = render(<App />);

    expect(await screen.findByText(/can’t be reached/i)).toBeInTheDocument();
    expect(skeletons(container)).toHaveLength(0);
    await expectNoA11yViolations(container);
    await user.click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findByText("Pilot 2")).toBeInTheDocument();
    expect(screen.queryByText(/can’t be reached/i)).not.toBeInTheDocument();
    expect(api.listCalls).toEqual(["", ""]);

    await user.click(screen.getByRole("link", { name: /^fly$/i }));
    expect(screen.getByRole("application", { name: /throw/i })).toBeInTheDocument();
    expect(screen.queryByText(/can’t be reached/i)).not.toBeInTheDocument();
  });

  it('keeps the entries shown when "Show more" fails, and tries again', async () => {
    mockApi({
      pages: {
        "": [{ status: 200, body: { entries: page(1, 10), nextCursor: "p2" } }],
        p2: ["offline", { status: 200, body: { entries: page(11, 1) } }],
      },
    });
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole("button", { name: /show more/i }));
    expect(await screen.findByText(/can’t be reached/i)).toBeInTheDocument();
    expect(rows()).toHaveLength(10);

    await user.click(screen.getByRole("button", { name: /show more/i }));
    expect(await screen.findByText("Pilot 11")).toBeInTheDocument();
    expect(screen.queryByText(/can’t be reached/i)).not.toBeInTheDocument();
  });

  it("starts again from the top when the next page has gone", async () => {
    const api = mockApi({
      pages: {
        "": [
          { status: 200, body: { entries: page(1, 10), nextCursor: "gone" } },
          { status: 200, body: { entries: page(1, 10), nextCursor: "p2" } },
        ],
        gone: [{ status: 400, body: { error: "invalid-cursor" } }],
        p2: [{ status: 200, body: { entries: page(11, 1) } }],
      },
    });
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole("button", { name: /show more/i }));
    await waitFor(() => expect(api.listCalls).toEqual(["", "gone", ""]));
    expect(rows()).toHaveLength(10);

    await user.click(screen.getByRole("button", { name: /show more/i }));
    expect(await screen.findByText("Pilot 11")).toBeInTheDocument();
  });
});
