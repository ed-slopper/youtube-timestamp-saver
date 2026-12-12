// YouTube Timestamp Saver - music mode
// When the video is music, covers the picture with the thumbnail and drops
// the video stream to the lowest quality, so it's effectively audio-only.
// The ♪ button in the player controls turns it on/off for the current video.

(() => {
  const OVERLAY_ID = 'yts-music-overlay';
  const BUTTON_ID = 'yts-music-button';
  const CHECK_EVERY_MS = 2000;

  const overrides = new Map(); // videoId -> true/false, set with the ♪ button
  let activeFor = null;        // videoId music mode is currently applied to
  let lowFor = null;           // videoId the low quality was applied to (outside an ad)

  const getPlayer = () => document.getElementById('movie_player');

  function currentId() {
    if (location.pathname !== '/watch') return null;
    const id = new URLSearchParams(location.search).get('v');
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  }

  // true = music, false = not music, null = player hasn't loaded this video yet
  function detectMusic(id) {
    const p = getPlayer();
    const pr = p && typeof p.getPlayerResponse === 'function' ? p.getPlayerResponse() : null;
    const vd = pr && pr.videoDetails;
    if (!vd || vd.videoId !== id) return null;

    const mf = (pr.microformat && pr.microformat.playerMicroformatRenderer) || {};
    if (mf.category === 'Music') return true;
    if (vd.musicVideoType) return true;                 // official music videos / art tracks
    if (/ - Topic$/.test(vd.author || '')) return true; // auto-generated "Artist - Topic" channels
    // Song/artist card in the description
    if (document.querySelector(`ytd-watch-flexy[video-id="${id}"] ytd-video-description-music-section-renderer`)) return true;
    return false;
  }

  // YouTube saves the last quality set as the default for every future video.
  // Music mode's 144p must not end up there, so the saved value is put back after each change.
  const QUALITY_KEY = 'yt-player-quality';
  const QUALITY_LABELS = { 144: 'tiny', 240: 'small', 360: 'medium', 480: 'large', 720: 'hd720', 1080: 'hd1080', 1440: 'hd1440', 2160: 'hd2160', 4320: 'highres' };

  function savedQualityLabel(raw) {
    try { return QUALITY_LABELS[JSON.parse(JSON.parse(raw).data).quality] || 'auto'; } catch (e) { return 'auto'; }
  }

  // One-time cleanup: version 1.2.0 and earlier left the saved default stuck at 144p
  if (!localStorage.getItem('yts-quality-cleanup')) {
    if (savedQualityLabel(localStorage.getItem(QUALITY_KEY)) === 'tiny') localStorage.removeItem(QUALITY_KEY);
    localStorage.setItem('yts-quality-cleanup', '1');
  }

  function setLowQuality(p, low) {
    const saved = localStorage.getItem(QUALITY_KEY);
    // Going back to normal uses your own saved quality, or auto if there isn't one
    const q = low ? 'tiny' : savedQualityLabel(saved);
    try {
      if (typeof p.setPlaybackQualityRange === 'function') p.setPlaybackQualityRange(q, q);
      if (typeof p.setPlaybackQuality === 'function') p.setPlaybackQuality(q);
    } catch (e) { /* player API changed; overlay still works */ }

    // YouTube may write the setting a moment later, so restore it a few times
    const restore = () => {
      if (saved === null) localStorage.removeItem(QUALITY_KEY);
      else if (localStorage.getItem(QUALITY_KEY) !== saved) localStorage.setItem(QUALITY_KEY, saved);
    };
    restore();
    setTimeout(restore, 500);
    setTimeout(restore, 2000);
  }

  function setThumbnail(el, id) {
    const max = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
    const hq = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
    const img = new Image();
    // maxres doesn't exist for every video; YouTube then serves a 120px placeholder
    img.onload = () => { el.style.backgroundImage = `url("${img.naturalWidth > 120 ? max : hq}")`; };
    img.onerror = () => { el.style.backgroundImage = `url("${hq}")`; };
    img.src = max;
  }

  function apply(on, id) {
    const p = getPlayer();
    let overlay = document.getElementById(OVERLAY_ID);

    if (on && p) {
      if (!overlay || overlay.parentElement !== p) {
        if (overlay) overlay.remove();
        overlay = document.createElement('div');
        overlay.id = OVERLAY_ID;
        p.appendChild(overlay);
      }
      if (overlay.dataset.vid !== id) {
        overlay.dataset.vid = id;
        setThumbnail(overlay, id);
      }
      // A quality change made during an ad applies to the ad, so wait until it's over.
      const adPlaying = p.classList.contains('ad-showing') || p.classList.contains('ad-interrupting');
      if (!adPlaying && lowFor !== id) {
        setLowQuality(p, true);
        lowFor = id;
      }
      activeFor = id;
    } else {
      if (overlay) overlay.remove();
      if (lowFor && p) setLowQuality(p, false);
      activeFor = null;
      lowFor = null;
    }

    document.documentElement.classList.toggle('yts-music-on', !!(on && p));
    const btn = document.getElementById(BUTTON_ID);
    if (btn) btn.classList.toggle('yts-on', !!on);
  }

  function ensureButton() {
    if (document.getElementById(BUTTON_ID)) return;
    const controls = document.querySelector('#movie_player .ytp-right-controls');
    if (!controls) return;
    const btn = document.createElement('button');
    btn.id = BUTTON_ID;
    btn.className = 'ytp-button';
    btn.textContent = '♪';
    btn.addEventListener('click', () => {
      const id = currentId();
      if (!id) return;
      overrides.set(id, activeFor !== id);
      evaluate();
    });
    // Right-click toggles auto-mix
    btn.addEventListener('contextmenu', e => {
      e.preventDefault();
      e.stopPropagation();
      localStorage.setItem(AUTO_MIX_KEY, autoMixOn() ? 'off' : 'on');
      updateTitle();
    });
    controls.prepend(btn);
    updateTitle();
  }

  function updateTitle() {
    const btn = document.getElementById(BUTTON_ID);
    if (!btn) return;
    const mode = activeFor ? 'Music mode on: click to show video' : 'Music mode off: click for audio-only';
    btn.title = `${mode}\nAuto-mix ${autoMixOn() ? 'on' : 'off'}: right-click to toggle`;
  }

  // ---- Auto-mix: turn a detected music video into its YouTube Mix (radio) ----

  const AUTO_MIX_KEY = 'yts-auto-mix';
  const MAX_MIX_TRIES = 2;
  const mixTries = new Map(); // videoId -> attempts; stops after success so leaving the mix sticks
  const mixedIds = new Set(); // videos whose mix succeeded, or that ran out of tries
  const autoMixOn = () => localStorage.getItem(AUTO_MIX_KEY) !== 'off';

  // Switching while YouTube is still loading the clicked video races its own navigation:
  // its late response wipes or doubles the mix queue. So wait until the page has settled.
  let navigating = false;
  document.addEventListener('yt-navigate-start', () => { navigating = true; });
  document.addEventListener('yt-page-data-updated', () => { navigating = false; setTimeout(evaluate, 300); });
  // Fallback in case page-data-updated never fires for some page type
  document.addEventListener('yt-navigate-finish', () => { setTimeout(() => { navigating = false; }, 3000); });

  function pageSettled(id, p) {
    if (navigating) return false;
    if (!document.querySelector(`ytd-watch-flexy[video-id="${id}"]`)) return false;
    const video = p.querySelector('video');
    return !!video && !video.paused && video.currentTime >= 1; // the song is actually playing
  }

  // Parses t=90, t=90s or t=1m30s from the URL into seconds
  function urlStartTime() {
    const raw = new URLSearchParams(location.search).get('t') || '';
    const m = raw.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
    return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0;
  }

  function startMix(id) {
    if (!autoMixOn() || mixedIds.has(id)) return;
    if (new URLSearchParams(location.search).has('list')) return; // already in a playlist or mix
    const p = getPlayer();
    if (!p || p.classList.contains('ad-showing') || p.classList.contains('ad-interrupting')) return;
    if (!pageSettled(id, p)) return;

    const tries = (mixTries.get(id) || 0) + 1;
    mixTries.set(id, tries);
    mixedIds.add(id);
    // Check it worked; if YouTube dropped the mix, allow another try
    setTimeout(() => {
      if (currentId() !== id) return;
      const pl = typeof p.getPlaylistId === 'function' ? p.getPlaylistId() : null;
      if (pl !== 'RD' + id && !new URLSearchParams(location.search).has('list') && tries < MAX_MIX_TRIES) {
        mixedIds.delete(id);
      }
    }, 6000);
    // Keep the position: the player may not have seeked to the URL's t= yet, so use whichever is later
    const video = p.querySelector('video');
    const t = Math.max(video ? Math.floor(video.currentTime) : 0, urlStartTime());
    const url = `/watch?v=${id}&list=RD${id}&start_radio=1` + (t > 1 ? `&t=${t}s` : '');

    // In-page navigation (no reload), same as clicking a link on YouTube
    const app = document.querySelector('ytd-app');
    if (app && typeof app.fire === 'function') {
      app.fire('yt-navigate', {
        endpoint: {
          commandMetadata: { webCommandMetadata: { url, webPageType: 'WEB_PAGE_TYPE_WATCH', rootVe: 3832 } },
          watchEndpoint: { videoId: id, playlistId: 'RD' + id, startTimeSeconds: t },
        },
      });
    } else {
      location.assign(url);
    }
  }

  function evaluate() {
    const id = currentId();
    if (!id) { apply(false, null); return; }
    ensureButton();
    const detected = detectMusic(id);
    const on = overrides.has(id) ? overrides.get(id) : detected;
    if (on === null) return; // wait until the player has this video
    apply(on, id);
    updateTitle();
    if (detected) startMix(id);
  }

  setInterval(evaluate, CHECK_EVERY_MS);
  document.addEventListener('yt-navigate-finish', () => setTimeout(evaluate, 300));
  document.addEventListener('loadedmetadata', evaluate, true);
  evaluate();
})();
