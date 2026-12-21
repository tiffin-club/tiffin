/*
 * P1-13 (usability audit 12-21): a Hermes machine showed as its container's hash, "e0a4ed90819d". A name that is only such a hash
 * reads as a computer with its first four letters to tell two apart; any other name is kept as the machine gave it. DOM-free.
 */
export const seatName = (name: string): string => (/^[0-9a-f]{10,64}$/i.test(name) ? `Computer ${name.slice(0, 4)}` : name);
