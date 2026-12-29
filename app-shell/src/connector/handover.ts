import { WHERE } from '../page/byitself.js';

/*
 * A work that already exists, handed to tiffin from a chat (owner 2026-12-22: 46 Explore works went through claude.ai
 * chats one by one, and most stopped on the way). Nothing here named an artifact, so each chat found its own way: some
 * read a file into the talk and could not send it on, some moved its files and rewrote its paths, some left out what they
 * could not read, and some stopped unsure whether it might go up at all. This is the way that took it whole, told where
 * an upload starts. It lives on the server, so a chat that is connected reads it as it stands today.
 */
export const HANDOVER = 'A work that already exists (a claude.ai artifact, or an app made here) is handed over as it is, never made again or retyped: '
  + '1. Take the person\'s own copy. An artifact of someone else\'s often cannot be read file by file: ask the person to open it and press Copy (Remix), and take that copy by its link. '
  + '2. List its files, then read every one of them to your sandbox\'s disk, not into the talk: Claude\'s artifact tools list with list_files, and read_file with paths (up to 32 files, 4 MB a call) gives them as files, to copy each to its own path. Check their number and sizes against the list; a list can end in "more". '
  + '3. Keep every path as it is: no moving, renaming or rewriting. Zip the folder with index.html at its top: cd work && zip -qr ../work.zip . '
  + '4. Call start_page_upload with kind bundle and then: publish_page with subject and title. Send the zip to the put_url. '
  + 'If a file cannot be read, say which and stop: never leave it out or make it up. Over 30 MB, make the files smaller without changing how it looks or plays, and tell the person which. '
  + 'If the page is sent back, change only what the refusal names, in your copy and not in the original, zip it again and send it to the same put_url, which makes the same call again with nothing more to approve; tell the person what you changed. '
  + WHERE.handover[0] + ' '
  + 'What it asked of claude.ai itself (window.claude: its database, who is looking, asking Claude) is not there on tiffin: say which parts of it will not work.';

/**
 * How a page or a file past what one call carries goes up, in this order wherever it is told (tiffin-club/tiffin#1650): by the
 * connector's own calls, and only what those cannot carry by the put_url. A shell command with an address and a key in it is
 * what an AI app is made to stop, and its person was asked about each one.
 */
export const PIECES = 'Html, and a file of up to about 200 KB, go in pieces with append_page_chunk, 40 to 50 KB each: calls of this connector alone, with nothing to run in a shell.';
export const WHOLE = 'The put_url takes a file whole: for a zip of a built app, for what is larger than that, and where append_page_chunk cannot be called.';

/** Said with every put_url: the check plays the page before curl is answered, and an answer lost is not a page lost. */
export const SLOW = 'The answer comes once the page has been played, which can take two or three minutes: give curl --max-time 300, and where one command may not run that long, run it in the background with its answer written to a file. If it is cut off, the page may be up all the same: look with tiffin_pages (or list_page_versions for a change) before you send it again.';
