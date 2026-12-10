export const PHONE: { width: number; height: number; deviceScaleFactor: number; isMobile: boolean; hasTouch: boolean };
export const WIDE: { width: number; height: number; deviceScaleFactor: number; isMobile: boolean; hasTouch: boolean };
export const STUB: string;
export const MEASURE: string;
export const withStub: (html: string) => string;
export const SCRIPT_HOSTS: string[];
export const FONT_HOSTS: string[];
export const allowedHost: (host: string) => boolean;
