import { describe, expect, it } from "vitest";

// A glob, not an import, so a missing file fails this test, not the whole file.
// Vite needs the pattern as a literal, so take the match by position rather
// than repeating the path as a key.
const [robotsTxt] = Object.values(
  import.meta.glob<string>("../public/robots.txt", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
);

// Without a real file, CloudFront serves index.html at /robots.txt, which
// crawlers (and Lighthouse's SEO audit) read as an invalid robots file.
describe("robots.txt", () => {
  it("lets every crawler index the whole site", () => {
    expect(robotsTxt).toBe("User-agent: *\nAllow: /\n");
  });
});
