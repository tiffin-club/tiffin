/** Whether the page can be made the person's own (spec 12-11, Lounge Fork): a store tiffin's page, in the Lounge. */
export const forkable = (tab: string, id: string): boolean => tab === 'lounge' && /^t-[a-z0-9-]{1,48}(?:\.[1-9]\d?)?$/.test(id);
