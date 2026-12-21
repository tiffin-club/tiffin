export const PHONE: { width: number; height: number; deviceScaleFactor: number; isMobile: boolean; hasTouch: boolean };
export const WIDE: { width: number; height: number; deviceScaleFactor: number; isMobile: boolean; hasTouch: boolean };
export const STUB: string;
export const MEASURE: string;
export const withStub: (html: string) => string;
export const SCRIPT_HOSTS: string[];
export const FONT_HOSTS: string[];
export const allowedHost: (host: string) => boolean;
export const OWN: string;
export interface OwnFile { type: string; body: Uint8Array }
export const ownFile: (url: string, files: Map<string, OwnFile>) => { status: number; contentType: string; headers: Record<string, string>; body: Uint8Array | string } | null;
export const filesOf: (sent: unknown) => Map<string, OwnFile>;
