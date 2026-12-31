import type { DesignProblem } from "@akli-dev/paper-plane";

const describeProblem = (problem: DesignProblem): string => {
  switch (problem.code) {
    case "self-intersecting":
      return "The wing outline crosses over itself.";
    case "detached-wing":
      return "The wing must join the body along the centre line.";
    case "over-budget":
      return "The wing and nose folds need more paper than the sheet holds.";
    case "out-of-range":
      return "Part of the design is outside what the sheet allows.";
  }
};

/** Plain-language reasons a design cannot fly, each given once. */
export const describeProblems = (problems: DesignProblem[]): string[] => [
  ...new Set(problems.map(describeProblem)),
];
