import type { DesignProblem } from "@akli-dev/paper-plane";

const DESCRIPTIONS: Record<DesignProblem["code"], string> = {
  "self-intersecting": "The wing outline crosses over itself.",
  "detached-wing": "The wing must join the body along the centre line.",
  "over-budget": "The wing and nose folds need more paper than the sheet holds.",
  "out-of-range": "Part of the design is outside what the sheet allows.",
};

/** Plain-language reasons a design cannot fly, each given once. */
export const describeProblems = (problems: DesignProblem[]): string[] => [
  ...new Set(problems.map(({ code }) => DESCRIPTIONS[code])),
];
