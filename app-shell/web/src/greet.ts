/** The concierge's greeting for the hour (0-23) on the person's own clock, by name when it has one. */
export const greet = (hour: number, name: string): string => {
  const part = hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 18 ? 'afternoon' : 'evening';
  return `Good ${part}${name ? `, ${name}` : ''}.`;
};
