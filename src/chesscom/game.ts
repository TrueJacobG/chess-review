export type Side = {
  username: string;
  rating: number;
  result: string;
};

export type Game = {
  uuid: string;
  url: string;
  playedAt: string;
  timeControl: string;
  timeClass: string;
  rated: boolean;
  white: Side;
  black: Side;
  accuracies: { white: number; black: number } | null;
  pgn: string;
  finalFen: string | null;
};
