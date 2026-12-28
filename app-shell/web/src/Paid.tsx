import type { JSX } from 'react';

/** That a work was paid for, and by whom (src/page/terms.ts): beside its maker's name wherever that stands, and it stays when the name goes. */
export const Paid = ({ by }: { by?: string }): JSX.Element | null => (by ? <span className="paid">Sponsored by {by}</span> : null);
