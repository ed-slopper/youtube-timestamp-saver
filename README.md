# YouTube Timestamp Saver

A tiny browser extension for Brave (or any Chromium browser) that keeps the current YouTube video's timestamp in the URL (`&t=754s`). When the browser restores your tabs, each video picks up where you left off.

## How it works

While a video plays, the extension updates the address bar with the current time every 5 seconds. It also updates when you pause, seek, switch tabs or close the page. It doesn't reload the page. Brave's session restore reopens tabs with their last URL, and YouTube starts the video at the `t=` time.

- Ads, live streams and Shorts are skipped.
- The timestamp is left off for the first 5 seconds and removed in the last 15 seconds, so a finished video starts over.
- Other URL parameters, like playlists, are kept.

## Music mode

When a video is music, the extension covers the picture with the video's thumbnail and drops the video stream to 144p, so you're basically just using the audio. A video counts as music when YouTube lists its category as Music, it's an official music video or art track, it comes from an auto-generated "Artist - Topic" channel, or its description has a song card.

Click the ♪ button in the player controls to switch it on or off for the current video. Turning it off brings the picture and normal quality back. Ads aren't covered.

### Auto-mix

When a music video is detected, the extension switches it into that song's YouTube Mix (the "radio" playlist of similar songs). It does this without reloading the page and keeps your current position. It won't do it if you're already in a playlist or Mix, and it only does it once per video, so leaving the Mix stays left.

Right-click the ♪ button to turn auto-mix on or off. The setting is remembered.

YouTube still sends a tiny video stream alongside the audio, because it has no audio-only option in the regular player.

## Install

1. Download or clone this repo.
2. Open `brave://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select this folder.
4. In `brave://settings/getStarted`, set **On startup** to **Continue where you left off**.

You can also reopen a closed tab with Ctrl+Shift+T and it will resume at the saved time.
