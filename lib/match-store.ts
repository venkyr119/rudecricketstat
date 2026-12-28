export type Delivery = {
  id: string;
  over: number;
  ball: number;
  runs: number;
  label: string;
};

export type MatchState = {
  id: string;
  status: "LIVE" | "COMPLETED";
  tournament: string;
  venue: string;
  battingTeam: string;
  battingShort: string;
  bowlingTeam: string;
  bowlingShort: string;
  runs: number;
  wickets: number;
  balls: number;
  target: number;
  striker: string;
  nonStriker: string;
  bowler: string;
  deliveries: Delivery[];
};

export const initialMatch: MatchState = {
  id: "1",
  status: "LIVE",
  tournament: "Rude Premier League",
  venue: "Namma Cricket Ground",
  battingTeam: "Chennai Strikers",
  battingShort: "CS",
  bowlingTeam: "Hyderabad Hawks",
  bowlingShort: "HH",
  runs: 142,
  wickets: 4,
  balls: 92,
  target: 179,
  striker: "Arjun Reddy",
  nonStriker: "Rahul Menon",
  bowler: "Vikram Singh",
  deliveries: [
    { id: "1", over: 14, ball: 6, runs: 4, label: "4" },
    { id: "2", over: 15, ball: 1, runs: 1, label: "1" },
    { id: "3", over: 15, ball: 2, runs: 6, label: "6" },
    { id: "4", over: 15, ball: 3, runs: 0, label: "•" },
    { id: "5", over: 15, ball: 4, runs: 1, label: "1" }
  ]
};

let match = structuredClone(initialMatch);

export function getMatch() {
  return structuredClone(match);
}

export function updateMatch(runs: number, label: string, wicket = false) {
  const nextBall = match.balls + 1;
  const over = Math.floor(nextBall / 6);
  const ball = (nextBall % 6) || 6;
  match = {
    ...match,
    runs: match.runs + runs,
    wickets: match.wickets + (wicket ? 1 : 0),
    balls: nextBall,
    deliveries: [
      ...match.deliveries.slice(-11),
      { id: crypto.randomUUID(), over, ball, runs, label }
    ]
  };
  return structuredClone(match);
}
