import { Fragment, type JSX } from 'react';

/** A name whose words are kept whole, told where a hyphen lets it break: Safari's engine takes none by itself there. */
export const Named = ({ t }: { t: string }): JSX.Element => <>{t.split(/(\p{L}-)(?=\p{L})/u).map((w, i) => <Fragment key={i}>{w}{i % 2 === 1 && <wbr />}</Fragment>)}</>;
