export type TurnSource = "chat" | "search";

export type SearchTurnRef = {
  userText: string;
  source: TurnSource;
};

export function visibleSearchTurn<T extends SearchTurnRef>(turns: readonly T[], query: string): T | null {
  const text = query.trim();
  if (!text) return null;
  for (let index = turns.length - 1; index >= 0; index -= 1) {
    const turn = turns[index];
    if (turn && turn.source === "search" && turn.userText === text) return turn;
  }
  return null;
}
