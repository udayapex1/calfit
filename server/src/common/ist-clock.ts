// Minutes since midnight in India.
export const istMinutes = (now: Date): number => Math.floor((now.getTime() / 60_000 + 330) % 1440);
