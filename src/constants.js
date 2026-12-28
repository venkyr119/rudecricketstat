const ROLE_LABELS = {
  BATSMAN: "Batsman",
  BOWLER: "Bowler",
  ALL_ROUNDER: "All-Rounder",
  WICKET_KEEPER: "Wicket Keeper"
};
const DISMISSAL_OPTIONS = [
  { value: "BOWLED", label: "Bowled", needsFielder: false },
  { value: "CAUGHT", label: "Caught", needsFielder: true },
  { value: "RUN_OUT", label: "Run Out", needsFielder: true },
  { value: "STUMPED", label: "Stumped", needsFielder: true },
  { value: "HIT_WICKET", label: "Hit Wicket", needsFielder: false },
  { value: "RETIRED", label: "Retired", needsFielder: false },
  { value: "OVER_THE_WALL", label: "Over the Wall", needsFielder: false }
];
export {
  DISMISSAL_OPTIONS,
  ROLE_LABELS
};
