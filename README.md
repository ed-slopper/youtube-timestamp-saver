# YouTube Timestamp Saver

A tiny browser extension for Brave (or any Chromium browser) that keeps the current YouTube video's timestamp in the URL (`&t=754s`). When the browser restores your tabs, each video picks up where you left off.

## How it works

While a video plays, the extension updates the address bar with the current time every 5 seconds. It also updates when you pause, seek, switch tabs or close the page. It doesn't reload the page. Brave's session restore reopens tabs with their last URL, and YouTube starts the video at the `t=` time.

- Ads, live streams and Shorts are skipped.
- The timestamp is left off for the first 5 seconds and removed in the last 15 seconds, so a finished video starts over.
- Other URL parameters, like playlists, are kept.

## Install

1. Download or clone this repo.
2. Open `brave://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select this folder.
4. In `brave://settings/getStarted`, set **On startup** to **Continue where you left off**.

You can also reopen a closed tab with Ctrl+Shift+T and it will resume at the saved time.
