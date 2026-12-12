// YouTube Timestamp Saver
// Keeps "&t=<seconds>s" in the address bar in sync with the video you're watching.
// Brave's "Continue where you left off" restores tabs with their last URL,
// so a restored tab opens at the saved timestamp.

(() => {
  const UPDATE_EVERY_MS = 5000; // how often to refresh the URL while playing
  const MIN_SECONDS = 5;        // below this, don't bother adding t=
  const END_MARGIN = 15;        // within this many seconds of the end, drop t= (video "finished")

  function urlVideoId(url) {
    if (url.pathname === '/watch') return url.searchParams.get('v');
    return null; // ignore Shorts, embeds, channel pages, etc.
  }

  function getPlayer() {
    return document.getElementById('movie_player');
  }

  function isAdPlaying(player) {
    return !!player && (player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting'));
  }

  function update() {
    const url = new URL(location.href);
    const vid = urlVideoId(url);
    if (!vid) return;

    const player = getPlayer();
    const video = document.querySelector('#movie_player video.html5-main-video') || document.querySelector('video');
    if (!player || !video || isAdPlaying(player)) return;

    // Make sure the player is actually showing the video in the URL
    // (during in-page navigation the old video can still be loaded).
    let isLive = false;
    if (typeof player.getVideoData === 'function') {
      const data = player.getVideoData() || {};
      if (data.video_id && data.video_id !== vid) return;
      isLive = !!data.isLive;
    }

    const duration = video.duration;
    if (isLive || !isFinite(duration) || duration <= 0) return;

    const sec = Math.floor(video.currentTime);
    if (sec >= MIN_SECONDS && sec < duration - END_MARGIN) {
      url.searchParams.set('t', sec + 's');
    } else {
      url.searchParams.delete('t');
    }

    if (url.href !== location.href) {
      // Keep YouTube's own history state so its router isn't confused.
      history.replaceState(history.state, '', url.href);
    }
  }

  setInterval(() => {
    const video = document.querySelector('video');
    if (video && !video.paused) update();
  }, UPDATE_EVERY_MS);

  // Media events don't bubble, so listen in the capture phase.
  document.addEventListener('pause', update, true);
  document.addEventListener('seeked', update, true);
  document.addEventListener('visibilitychange', update);
  window.addEventListener('pagehide', update);
})();
