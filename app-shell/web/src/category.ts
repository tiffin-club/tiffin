/** A category's name as its card shows it (src/page/tags.ts CATEGORIES, the server's list): one word, no more. */
export const CATEGORY: Record<string, string> = {
  news: 'News', sports: 'Sports', style: 'Style', travel: 'Travel', food: 'Food', science: 'Science',
  tech: 'Tech', money: 'Money', culture: 'Culture', games: 'Games', learning: 'Learning', life: 'Life',
};
export const categoryName = (id?: string): string | null => (id ? CATEGORY[id] ?? null : null);
