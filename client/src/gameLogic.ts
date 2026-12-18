export const COLORS=[
    "red",
    "blue",
    "green",
    "yellow",
    "orange",
    "purple"
] as const;
export type Color = typeof COLORS[number];
export function generateStack(size: number = 20): Color[] {
  const stack: Color[] = [];

  for (let i = 0; i < size; i++) {
    const randomIndex = Math.floor(Math.random() * COLORS.length);
    stack.push(COLORS[randomIndex]);
  }

  return stack;
}

  export function makeGuess(
  stack: Color[],
  guessedColor: Color
): Color[] {
  const index = stack.indexOf(guessedColor);

  if (index === -1) {
    return stack;
  }

  return stack.slice(index + 1);
}
export function isWinner(opponentStack: Color[]): boolean {
  return opponentStack.length === 0;
}
