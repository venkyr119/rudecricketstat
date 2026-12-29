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

const ILLEGAL_RULE_LABELS = {
  EVERY: "+1 run per WD/NB",
  AFTER_THIRD: "Run after 3rd WD/NB in over",
  NO_RUN: "No run for Wides (re-bowl only)"
};

const FIELDING_EVENT_OPTIONS = [
  { value: "CATCH_DROP", label: "Catch Drop" },
  { value: "MISFIELD", label: "Misfield" }
];

export {
  DISMISSAL_OPTIONS,
  FIELDING_EVENT_OPTIONS,
  ILLEGAL_RULE_LABELS,
  ROLE_LABELS
};
