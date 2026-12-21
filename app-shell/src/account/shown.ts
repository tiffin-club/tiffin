/*
 * How a person is shown to others (red-team review 12-21): the name they chose in Profile, or else only the first word of
 * the name Google gave, and the photo they chose, none where they removed it, or else Google's. Every query that puts a
 * person beside a public page, a comment or a store tiffin reads them through these, so a pen name or a removed photo
 * holds everywhere and the full Google name never leaves the server. As SQL over a `people` row aliased `a`.
 */
export const shownName = (a: string): string =>
  `COALESCE(NULLIF(TRIM(${a}.shown_name), ''), CASE WHEN INSTR(TRIM(${a}.name), ' ') > 0 THEN SUBSTR(TRIM(${a}.name), 1, INSTR(TRIM(${a}.name), ' ') - 1) ELSE TRIM(${a}.name) END)`;
export const shownPicture = (a: string): string =>
  `CASE WHEN ${a}.photo = 'none' THEN '' WHEN ${a}.photo IS NOT NULL AND ${a}.photo <> '' THEN '/photo/' || ${a}.photo ELSE ${a}.picture END`;
