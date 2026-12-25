export type Color = "w" | "b";

/** A game as a review takes it: a lost one from chess.com, or one you brought yourself, which can have any result. */
export type LostGame = {
  id: string;
  url: string;
  pgn: string;
  color: Color;
  /** A rating of 0 is one we don't know. */
  me: { name: string; rating: number };
  opponent: { name: string; rating: number };
  /** checkmated, resigned, timeout, abandoned… */
  how: string;
  /** Only on games you brought; the ones from chess.com are always lost. */
  result?: "won" | "lost" | "drawn" | "unknown";
  timeClass: string;
  timeControl: string;
  endedAt: number;
  opening: string;
};

export const KINDS = {
  allowed_mate: { label: "Let your opponent checkmate you", habit: "You don't see checkmate coming", what: "Your opponent could force checkmate, and your move let it happen.", tip: "Before you move, look at every check your opponent would have.", theme: "mate" },
  missed_mate: { label: "Missed a checkmate", habit: "You miss checkmates you could play", what: "You had a checkmate on the board and played something else.", tip: "When their king has few squares left, look at every check first.", theme: "mate" },
  hung: { label: "Left a piece unprotected", habit: "You leave pieces unprotected", what: "You moved, and your opponent could take a piece for nothing.", tip: "Before you let go of the piece, ask: what can they take now?", theme: "hanging" },
  bad_trade: { label: "Made a bad trade", habit: "You give away more than you take", what: "You took a piece, but what they took back was worth more.", tip: "Before you take a piece, ask: what do I win, and what can they take back?", theme: "material" },
  missed_threat: { label: "Didn't see their attack", habit: "You miss what their move attacks", what: "Your opponent set up an attack on your pieces, and your move didn't stop it.", tip: "After each of their moves, ask: what does it attack, and what could come next?", theme: "fork" },
  missed_tactic: { label: "Missed a chance to win a piece", habit: "You miss chances to win a piece", what: "You could have won a piece or pawns, and played something else.", tip: "On every turn, look at checks, captures and threats before anything else.", theme: "material" },
  opening: { label: "Fell behind in the first moves", habit: "You fall behind in the first moves", what: "Nothing was lost at once, but you came out of the opening worse.", tip: "Bring out your knights and bishops, castle early, and don't move the same piece twice.", theme: "all" },
  endgame: { label: "Slipped near the end of the game", habit: "You slip when few pieces are left", what: "With most pieces gone, one careless move changed the result.", tip: "Bring your king towards the middle, and push a pawn that no enemy pawn can stop.", theme: "endgame" },
  position: { label: "Played a move that helped your opponent", habit: "Some of your moves help your opponent", what: "Nothing was taken, but the move left your pieces or king worse placed.", tip: "When nothing is under attack, move the piece that is doing the least.", theme: "all" },
} as const;
export type Kind = keyof typeof KINDS;

export type Phase = "opening" | "middlegame" | "endgame";
export type Grade = "blunder" | "mistake" | "inaccuracy";

export type Mistake = {
  /** Index of the move in the game, from 0. */
  ply: number;
  fen: string;
  fenAfter: string;
  san: string;
  uci: string;
  bestSan: string;
  bestUci: string;
  /** What should have followed the best move, and what punishes the one played, from the move after it. */
  bestLine: string[];
  punishLine: string[];
  winBefore: number;
  winAfter: number;
  grade: Grade;
  kind: Kind;
  phase: Phase;
  /** Seconds left after the move and spent on it; null in daily games. */
  clock: number | null;
  spent: number | null;
  rushed: boolean;
  lowTime: boolean;
};

export type Review = {
  game: Omit<LostGame, "pgn">;
  moves: { san: string; uci: string; clock: number | null }[];
  startFen: string;
  /** Your chance of winning at each position, before the first move to after the last. */
  chances: number[];
  mistakes: Mistake[];
  /** The mistake that cost the game, by its place in `mistakes`; null when nothing did (a timeout, say). */
  turning: number | null;
  /** The best your chances were after the opening. */
  peak: number;
};

export const THEMES = {
  mate: "Checkmate",
  fork: "Attack two pieces at once",
  hanging: "Take a free piece",
  material: "Win pieces or pawns",
  discovered: "Hidden check",
  promotion: "Turn a pawn into a queen",
  defence: "Save a bad position",
  endgame: "Few pieces left",
} as const;
export type Theme = keyof typeof THEMES;

export type Puzzle = {
  id: string;
  fen: string;
  color: Color;
  /** Your move, their reply, your move… in UCI; always ends on yours. */
  solution: string[];
  /** How play would go on after it, so you see what it was for. */
  follow?: string[];
  themes: Theme[];
  mateIn: number | null;
  level: 1 | 2 | 3;
  /** mine: you missed it. theirs: your opponent had it. new: grown from one of your games. */
  source: "mine" | "theirs" | "new";
  from: { gameId: string; url: string; opponent: string; move: number; played?: string };
  createdAt: number;
  tries: number;
  solved: number;
  /** Solved in a row at the first try; sets when it comes back. */
  streak: number;
  due: number;
};
