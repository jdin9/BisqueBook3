/** Problems found when unloading a kiln, in the order they're offered. */
export const KILN_PROBLEMS = {
  ran: "Glaze ran",
  spat: "Glaze spat or sprayed",
  splattered: "Got glaze from another piece",
  stuck_shelf: "Stuck to the kiln shelf",
  stuck_cookie: "Stuck to its cookie",
  cracked: "Cracked",
  exploded: "Blew up",
} as const;
export type KilnProblem = keyof typeof KILN_PROBLEMS;

export function problemList(problems: string[]) {
  return problems.map((p) => KILN_PROBLEMS[p as KilnProblem] ?? p);
}
