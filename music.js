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

  function setLowQuality(p, low) {
    const q = low ? 'tiny' : 'auto';
    try {
      if (typeof p.setPlaybackQualityRange === 'function') p.setPlaybackQualityRange(q, q);
      if (typeof p.setPlaybackQuality === 'function') p.setPlaybackQuality(q);
    } catch (e) { /* player API changed; overlay still works */ }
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
    if (btn) {
      btn.classList.toggle('yts-on', !!on);
      btn.title = on ? 'Music mode on: click to show video' : 'Music mode off: click for audio-only';
    }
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
    controls.prepend(btn);
  }

  function evaluate() {
    const id = currentId();
    if (!id) { apply(false, null); return; }
    ensureButton();
    const on = overrides.has(id) ? overrides.get(id) : detectMusic(id);
    if (on === null) return; // wait until the player has this video
    apply(on, id);
  }

  setInterval(evaluate, CHECK_EVERY_MS);
  document.addEventListener('yt-navigate-finish', () => setTimeout(evaluate, 300));
  document.addEventListener('loadedmetadata', evaluate, true);
  evaluate();
})();
