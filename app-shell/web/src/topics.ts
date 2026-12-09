/** The one way on from the topics: nothing tapped tells nothing; taps go on as they are. One button, so a choice is never thrown away. */
export function wayOn(on: string[]): { label: string; topics: string[] } {
  return on.length ? { label: 'Continue', topics: on } : { label: 'Rather not say', topics: [] };
}
