/** The one way on from the topics: nothing tapped tells nothing; taps go on as they are. One button, so a choice is never thrown away. */
export function wayOn(on: string[]): { label: string; topics: string[] } {
  return on.length ? { label: typeof navigator !== 'undefined' && /^ko/i.test(navigator.language) ? '계속' : 'Continue', topics: on } : { label: typeof navigator !== 'undefined' && /^ko/i.test(navigator.language) ? '말하지 않을래요' : 'Rather not say', topics: [] };
}

/** What a person may like more of, in the order the tiles stand: three across, four down. */
export const TOPICS = [
  ['sports', 'Sports'], ['music', 'Music'], ['film', 'Film & TV'], ['games', 'Games'], ['tech', 'Tech'], ['science', 'Science'],
  ['food', 'Food'], ['travel', 'Travel'], ['style', 'Style'], ['art', 'Art'], ['money', 'Money'], ['news', 'News'],
] as const;
export type Topic = (typeof TOPICS)[number][0];

/** One mark per topic (24 box, drawn in icons.tsx's stroke), so a tile is known by its shape before its word is read. */
export const TOPIC_MARKS: Record<Topic, string> = {
  sports: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5v17M6.2 5.8c2.4 3.4 2.4 9 0 12.4M17.8 5.8c-2.4 3.4-2.4 9 0 12.4"/>',
  music: '<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  film: '<rect x="3" y="4.5" width="18" height="12.5" rx="2.5"/><path d="M8 21h8M10.5 8.5v4.5l3.8-2.25z"/>',
  games: '<path d="M7 7h10a4 4 0 0 1 4 4v3.5a2.5 2.5 0 0 1-4.3 1.7L15 14.5H9l-1.7 1.7A2.5 2.5 0 0 1 3 14.5V11a4 4 0 0 1 4-4z"/><path d="M8 9.5v3M6.5 11h3M15.5 10h.01M17 12h.01"/>',
  tech: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M10 10h4v4h-4zM9.5 3v3M14.5 3v3M9.5 18v3M14.5 18v3M3 9.5h3M3 14.5h3M18 9.5h3M18 14.5h3"/>',
  science: '<path d="M9 3h6M10 3v6.2L4.8 18a2 2 0 0 0 1.7 3h11a2 2 0 0 0 1.7-3L14 9.2V3M7.4 14.5h9.2"/>',
  food: '<path d="M3 11.5h18a9 9 0 0 1-18 0zM8.5 8c0-1.6 1.2-1.6 1.2-3.5M12.5 8c0-1.6 1.2-1.6 1.2-3.5"/>',
  travel: '<rect x="3.5" y="7" width="17" height="12.5" rx="2.5"/><path d="M9 7V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2M8 7v12.5M16 7v12.5"/>',
  style: '<path d="M10 5.5a2 2 0 1 1 2 2V9l8.4 6.3a1.5 1.5 0 0 1-.9 2.7h-15a1.5 1.5 0 0 1-.9-2.7L12 9"/>',
  art: '<path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.4 0 2-.8 2-1.8 0-1.4-1.2-1.6-1.2-2.9 0-1 .8-1.8 1.8-1.8h2.2a4.2 4.2 0 0 0 3.7-4.5C20.5 6.6 16.7 3.5 12 3.5z"/><circle cx="7.8" cy="11" r="1"/><circle cx="10.5" cy="7.5" r="1"/><circle cx="15" cy="7.8" r="1"/>',
  money: '<circle cx="12" cy="12" r="8.5"/><path d="M14.5 9.2c-.5-.8-1.4-1.2-2.5-1.2-1.5 0-2.5.8-2.5 2s1 1.6 2.5 2 2.5.9 2.5 2-1 2-2.5 2c-1.1 0-2-.4-2.5-1.2M12 6.5V8M12 16v1.5"/>',
  news: '<path d="M5 4.5h11.5v13a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2v-12a1 1 0 0 1 1-1zM16.5 9H20v8.5a2 2 0 0 1-2 2M7.5 8.5H13M7.5 12H13M7.5 15.5H11"/>',
};
