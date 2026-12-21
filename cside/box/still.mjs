/*
 * A clip's still as a picture for a page (owner 12-21: C-Side is there to bring real pictures into a tiffin, "code as
 * video, with the feel of the real"). The watch page's player draws its own chrome over the picture: the progress bar,
 * the play and volume buttons, the time, the title and the paused overlays. A still with them on it is a screenshot of
 * YouTube, not a frame of the clip, so they are hidden before the player is shot.
 */
export const BARE_PLAYER = [
  '.ytp-chrome-bottom', '.ytp-chrome-top', '.ytp-gradient-bottom', '.ytp-gradient-top', '.ytp-pause-overlay',
  '.ytp-watermark', '.ytp-spinner', '.ytp-bezel', '.ytp-bezel-text-wrapper', '.ytp-ce-element', '.ytp-cards-teaser',
  '.ytp-paid-content-overlay', '.ytp-overlays-container', '.ytp-iv-player-content', '.ytp-tooltip',
  '.ytp-caption-window-container', '.ytp-player-content', '.ytp-autonav-endscreen-countdown-overlay', '.ytp-endscreen-content',
  '.ytp-contextmenu', '.ytp-impression-link', '.annotation', '.iv-branding', '.branding-img-container',
].join(',') + '{display:none!important;opacity:0!important}';
