/*
 * Why a page was not made, as its card says it (#508: a Korean talk saw "That page didn't come together." with no cause).
 * In the talk's language: what failed (the search, the build, the check), and what can be done next, in one line.
 */
const KO: Readonly<Record<string, string>> = {
  PAGE_FAILED: '페이지가 화면 점검을 통과하지 못했어요. 다시 시도하거나 다르게 요청해 주세요.',
  CHECK_FAILED: '첫 페이지가 점검을 통과하지 못해 보류했어요. 잠시 뒤 다시 시도해 주세요.',
  MODEL_FAILED: '페이지를 쓰는 중에 모델 호출이 끊겼어요. 다시 시도해 주세요.',
  MODEL_BUSY: '모델이 지금 붐벼요. 잠시 뒤 다시 시도해 주세요.',
  MODEL_OFF: '페이지를 쓸 모델이 아직 연결되지 않았어요.',
  MODEL_REFUSED: '이 요청은 만들지 않을게요. 주제를 바꿔 주세요.',
  STOPPED: '만들기를 멈췄어요.',
  STALE: '만들다가 중간에 멈췄어요. 다시 시도해 주세요.',
  OFFLINE: '연결이 끊겼어요. 다시 연결되면 다시 시도해 주세요.',
  MAKING: '앞의 페이지를 아직 만들고 있어요.',
  NOT_PUBLISHED: '페이지를 저장하지 못했어요. 다시 시도해 주세요.',
  NO_SOURCES: '계속 챙길 출처를 찾지 못했어요. 다르게 요청해 주세요.',
  NO_PLACE: '그 장소를 지도에서 찾지 못했어요. 어느 도시인가요?',
  UPLOAD_LIMIT: '오늘은 직접 올릴 수 있는 페이지 20개를 다 올렸어요. 내일 다시 올려 주세요.',
  TIFFIN_LIMIT: '오늘은 새 티핀을 10개까지 만들 수 있어요. 지금 있는 티핀에 넣거나 내일 다시 만들어 주세요.',
  SCRIPT_HOST: '이 페이지는 허용되지 않은 곳에서 스크립트를 불러와 올리지 않았어요. 스크립트를 페이지 안에 직접 넣어 주세요.',
};
const EN: Readonly<Record<string, string>> = {
  PAGE_FAILED: 'The page did not pass its screen check. Try again, or ask for it another way.',
  CHECK_FAILED: 'The first page did not pass its check, so I kept it back. Try again a little later.',
  MODEL_FAILED: 'The model call broke off while writing the page. Try again.',
  MODEL_BUSY: 'The model is busy right now. Try again in a moment.',
  MODEL_OFF: 'No model is connected to write the page yet.',
  MODEL_REFUSED: 'I will leave that one alone. Try another subject.',
  STOPPED: 'Stopped.',
  STALE: 'That one stopped partway. Try again.',
  OFFLINE: 'You seem to be offline. Try again once you are back.',
  MAKING: 'I am still making the last one.',
  NOT_PUBLISHED: 'The page was not saved. Try again.',
  NO_SOURCES: 'I could not find sources I can keep that from. Ask for it another way?',
  NO_PLACE: 'I could not find that place on the map. Which city is it?',
  UPLOAD_LIMIT: 'That is all twenty of your own pages for today. Upload again tomorrow.',
  TIFFIN_LIMIT: 'Ten new tiffins a day is the most. Put it in one you have, or start it tomorrow.',
  SCRIPT_HOST: 'That page loads a script from a site pages cannot reach, so it was not kept. Put the script inline, or load it from cdnjs, jsdelivr, unpkg or esm.sh.',
};

/** A page's failure for its card; a code with no line of its own says the page failed. */
export function failedOf(code: string, ko: boolean): string {
  const words = ko ? KO : EN;
  return words[code] ?? words.PAGE_FAILED!;
}

/** The card's own words. */
export const cardWords = (ko: boolean): { again: string; fresh: string; stop: string } =>
  ko ? { again: '다시 시도', fresh: '새로', stop: '만들기 멈추기' } : { again: 'Try again', fresh: 'new', stop: 'Stop making this page' };
