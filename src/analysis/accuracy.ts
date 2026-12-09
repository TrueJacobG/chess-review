const round2 = (value: number) => Math.round(value * 100) / 100;

export const moveAccuracy = (winDrop: number): number => {
  const raw = 103.1668 * Math.exp(-0.04354 * Math.max(winDrop, 0)) - 3.1669 + 1;
  return Math.min(100, Math.max(0, raw));
};

export const gameAccuracy = (accuracies: number[]): number | null => {
  if (accuracies.length === 0) return null;
  const mean = accuracies.reduce((sum, value) => sum + value, 0) / accuracies.length;
  const harmonic =
    accuracies.length /
    accuracies.reduce((sum, value) => sum + 1 / Math.max(value, 1), 0);
  return round2((mean + harmonic) / 2);
};
