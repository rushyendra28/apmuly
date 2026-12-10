<p align="center">
  <img src="docs/images/icon.png" width="128" alt="Apmuly icon">
</p>

<h1 align="center">Apmuly</h1>

<p align="center">
  <b>See the song you're playing in Apple Music or Spotify — on Mac and Windows.</b><br>
  Every word lands the moment it's sung, in seven themes built from the album art, with liquid-glass controls, a
  flowing gradient — and songs without lyrics become an audio visualizer.
</p>

<p align="center">
  <a href="https://github.com/rushyendra28/apmuly/releases/latest/download/Apmuly-1.5.1.dmg"><b>⬇ Download for Mac</b></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/rushyendra28/apmuly/releases/latest/download/Apmuly-Windows-1.5.1-x64.zip"><b>⬇ Download for Windows</b></a>
  <br>
  <sub>Version 1.5.1 · <a href="https://github.com/rushyendra28/apmuly/releases/latest/download/Apmuly-Windows-1.5.1-arm64.zip">Windows on ARM</a>
  · <a href="https://github.com/rushyendra28/apmuly/releases/latest">all downloads and release notes</a></sub>
</p>

<p align="center">
  <a href="#download">Which file?</a> ·
  <a href="#install-on-mac">Install on Mac</a> ·
  <a href="#install-on-windows">Install on Windows</a> ·
  <a href="#using-apmuly">Use</a> ·
  <a href="#build-from-source">Build from source</a> ·
  <a href="#privacy">Privacy</a>
</p>

| Kinetic Depth | Grunge |
|---|---|
| ![3D lyrics in the album's colours flying through warp streaks, with a printed frame](docs/images/kinetic-depth.jpg) | ![Black poster type spraying onto creased paper over grainy album-coloured paint](docs/images/grunge.jpg) |
| **Paper Brush** | **Visualizer** (songs without lyrics) |
| ![Bold words on painted colour with a hand-drawn brush underline](docs/images/paper-brush.jpg) | ![A spectrum ring of rounded bars around an iridescent pearl](docs/images/visualizer.jpg) |

| **Press** — risograph and dithering | **Signal** — CRT and infrared |
|---|---|
| ![The cover printed as two-ink halftone dots, with the sung line set as a riso poster beside it](docs/images/press.jpg) | ![The cover on a curved infrared CRT with detector boxes and a terminal transcript strip](docs/images/signal.jpg) |
| **Relief** — wireframe and topographic lines | **Glyph** — interactive ASCII |
| ![The cover as a swaying terrain plate with contour lines and a survey strip for the lyrics](docs/images/relief.jpg) | ![The cover drawn as ASCII characters with the sung line as an ASCII banner](docs/images/glyph.jpg) |
| **Glyph · Rain** | **Glyph · light look** |
| ![Falling characters revealing the cover, with the lyric banner below](docs/images/glyph-rain.jpg) | ![The ASCII cover and banner on a light paper background](docs/images/glyph-light.jpg) |
| **Glyph · No lyrics** (cover and caption) | |
| ![The ASCII cover with a glass "now playing" caption card](docs/images/glyph-no-lyrics.jpg) | |

<sub>Screenshots use the built-in demo with placeholder words.</sub>

## What's new in 1.5

- **Three new cover themes — Press, Signal and Relief** — each with its own way to show the cover and the sung line
  (riso poster, infrared CRT transcript, topographic survey strip), several styles each (**V**), and a No-lyrics caption.
- **Glyph, an interactive ASCII theme** — the cover is drawn as characters in its own colours, sampled per cell with
  edges sharpened so the picture stays readable. The sung line is an **ASCII banner** built from a 5×7 pixel font, one
  font pixel per character cell: sung letters are dense and bright, upcoming ones dim, and the word being sung takes an
  accent colour from the cover. Other alphabets fall back to a normal font on the same grid. Move the mouse to push
  characters aside; click to send a ring through them. Styles: Portrait, Rain and Field.
- **Effects on every theme** — a flowing shader gradient in the cover's colours and liquid-glass controls
  (**F** to switch). The gradient fades out softly around the cover and lyrics, and is left off Signal (the CRT look)
  and Glyph (which is already a flowing field).
- **Soft, rounded cover edges** — Press, Signal, Relief and Glyph no longer end in a hard square outline.
- **Song-change transition** — the next song's scene resolves from a mosaic of blocks in its own colours; Relief
  breaks its plate into rising voxel blocks.
- **Screen saver (Mac)** — shows your last theme and look with the song that was playing, and can cover a locked Mac.
- **Covers that always show** — if Apple Music or Spotify doesn't hand over the artwork straight away, Apmuly retries
  while the song plays and, if the player has none, looks the cover up online (Apple's public iTunes Search), so the
  stage doesn't fall back to a plain colour block.
- **Mac mouse and keyboard fixes** — the stage now receives clicks and the **V / D / F** keys.
- Emoji reactions were removed.

---

## Features

- **Works with Apple Music and Spotify** — open Apmuly and play anything in the Apple Music or Spotify desktop app. It
  follows whichever app is playing, or press **S** (or use the **Source** menu) to pin one.
- **Lyrics in sync** — time-synced lyrics from [LRCLIB](https://lrclib.net), tracked to the millisecond, through
  pauses, seeks, skips and **AutoMix / crossfade** transitions.
- **Every word on the singer's beat** — most lyric files only time whole lines, so Apmuly paces the words itself:
  - **Live vocal onsets** — it watches the voice range of the music and starts each word the moment the singer
    does, nudging the rest of the line if they're early or late. It calibrates itself to your speakers' delay and
    stays hands-off when the mix is too busy to tell the voice apart (press **P** to compare with it off).
  - **Learned timing** (macOS 14.2+) — on-device speech recognition pins words to when they were heard, carries
    that to repeated choruses, and remembers it for the next play.
  - **A good first guess** — before either kicks in, words are spaced the way they're usually sung: filler words
    quick, the last word of a line held, a breath at commas.
- **Seven themes** (press **1**–**7**, or **T** to cycle):
  - **Kinetic Depth** — satin 3D words fly out of warp-speed streaks and land as they're sung, laid out like a
    poster; the sung word glows in the song's colour; finished lines rocket past the camera. Everything moves to the beat.
  - **Grunge** — distressed poster typography: black grotesk words spray onto creased paper out of a grainy blur as
    they're sung, over soft spray paint in the album's colour; every line gets a new layout.
  - **Paper Brush** — hand-made kinetic type: bold words pop onto notebook paper, painted colour or a starry night as
    they're sung, while brush doodles draw themselves around them (circles, underlines, arrows, sparkles).
  - **Press** — risograph and dithering. The cover is printed in two spot inks picked from its own colours (plus a
    black or white plate), as halftone dots, ordered-dither pixels or both, with the plates drifting out of register on
    the beat. The lyrics never cover the print: they're set as a riso poster beside it, words alternating the two inks as they're sung.
  - **Signal** — CRT and infrared. The cover on a curved screen in infrared false colour (or true colour), with
    computer-vision detector boxes found in the real picture and the sung line typed out on a terminal transcript strip beneath the screen.
  - **Relief** — wireframe and topographic lines. The cover's brightness becomes terrain: contour lines, a wire mesh or
    both over a swaying 3D plate, with the contours continuing across the window. The sung line sits on a survey cross-section strip, each word a labelled spot height on the cover's ridge profile.
    When the next song starts, Relief's plate breaks into voxel blocks that rise in a wave from the centre and swap to the new cover.
  - **Glyph** — an interactive ASCII field. The cover is drawn as characters in its own colours (Portrait), as falling
    rain that reveals it (Rain) or as a flowing field (Field). Move the mouse to push the characters aside and click to
    send a ring through them. The sung line is built from big letters filled with glyphs, with the field parting around
    them and the word being sung in an accent colour taken from the cover.
  - The cover is always the exact picture (up to 1024 px, never cropped or recoloured), and Press, Signal and Relief
    each have several styles and their own No-lyrics caption beneath the cover: press **V** or click the style name (top right) to switch.
- **Effects on every theme** — a flowing shader gradient in the cover's colours (not on the CRT-style Signal theme), and liquid-glass controls (frosted panes with a bright edge and a soft sheen; on Windows they
  also refract what's behind them). They keep off the exact cover and the lyric strips. Press **F** (or the Effects menu
  on the Mac) to switch between all, glass only and off.
- **Song-change transition** — when the next song starts, the scene appears as a mosaic of blocks in the new song's colour that resolves into the picture in a wave from the centre (Relief uses its own voxel version). Relief's lyrics and No-lyrics caption take their colours from the cover.
- **Screen saver (and lock screen)** — Apmuly includes a screen saver that shows the theme, look and style you last left the app on, with the song that was playing (cover, colours, lyrics, carrying on from where it was). It has no controls: change the theme in the app. Install it from the **Screen Saver** menu → *Install Apmuly Screen Saver…*, pick it in System Settings → Screen Saver, and set *Require password* so it also covers a locked Mac. macOS doesn't let apps draw on the login screen itself, so a screen saver is the supported way. The app hands the saver its state through `/Users/Shared/Apmuly/Saver` (song, cover and lyrics on screen); keep the app running.
- **A printed frame** — every theme shows the song and artist, a running timer and print marks around the edges.
- **Album-art colours** — every theme takes its colours from the song's artwork and cross-fades between songs.
- **Any window size** — words and the visualizer re-fit to wide, tall, small or full-screen windows.
- **Visualizer** — songs without lyrics (and instrumental breaks) become a spectrum ring driven by the music, with
  the song title; Grunge and Paper Brush show it their own way.
- **Dark and light looks for every theme** — click the ☾ / ☀ button (top right) or press **D**. Kinetic Depth, Signal and
  Relief start dark, Grunge, Paper Brush and Press start light; flip any of them and the choice is remembered.
- **Song-name button** — the top of the window shows only the song's name; click it (or press **L**) to switch between
  the lyric visualizer, the scrolling lyrics and **No lyrics** (the album cover, large, with the song and artist).
- **Lyrics mode** — press **L** for the whole song as a scrolling sheet, filling word by word on the singer's timing.
- **Auto-sync** — Apmuly listens to the singer (on-device speech recognition) to correct lyric files that are
  early or late, and compensates for Bluetooth headphone delay.

## Download

Every [release](https://github.com/rushyendra28/apmuly/releases/latest) has the Mac and the Windows app side by side —
pick the file for your computer under **Assets**:

| Your computer | Download | Then |
|---|---|---|
| **Mac** (Apple silicon or Intel) | `Apmuly-x.y.z.dmg` | [Install on Mac](#install-on-mac) |
| **Windows PC** (most PCs: Intel / AMD) | `Apmuly-Windows-x.y.z-x64.zip` | [Install on Windows](#install-on-windows) |
| **Windows on ARM** (e.g. Snapdragon laptops) | `Apmuly-Windows-x.y.z-arm64.zip` | [Install on Windows](#install-on-windows) |

<sub>Not sure which Windows file? Open **Settings → System → About**: "x64-based processor" → `x64`, "ARM-based
processor" → `arm64`. Checksums: `Apmuly-x.y.z.dmg.sha256` (Mac) and `SHA256SUMS-windows.txt` (Windows).</sub>

## Requirements

| | Mac | Windows |
|---|---|---|
| **System** | macOS 12 (Monterey) or later — Apple silicon or Intel | Windows 10 (version 1809) or later, or Windows 11 — x64 or ARM64 |
| **Music** | The Music app (Apple Music or your library) or the Spotify desktop app | [Apple Music for Windows](https://apps.microsoft.com/detail/9pfhdd62mxs1) or the Spotify desktop app |
| **Internet** | To look up lyrics | To look up lyrics |
| **Also needed** | — | Microsoft Edge WebView2 Runtime (built into Windows 11 and up-to-date Windows 10) |

On the Mac everything works on macOS 12. A few extras need newer versions:

| Feature | macOS |
|---|---|
| Synced lyrics, all seven themes, album-art colours, Lyrics mode | 12+ |
| Visuals that move to the music's beat, spectrum visualizer, live vocal-onset pacing | 14.2+ (needs audio capture; earlier versions pulse with the words instead) |
| Auto-sync and learned singer timing | 14.2+ (needs audio capture and on-device speech recognition) |

## Install on Mac

1. Download **`Apmuly-x.y.z.dmg`** from the [latest release](https://github.com/rushyendra28/apmuly/releases/latest).
2. Open it and drag **Apmuly** into **Applications**.
3. **First launch only:** Apmuly is free and open source, but isn't notarized by Apple (that needs a paid
   developer account), so macOS asks you to approve it once:
   1. Open Apmuly from Applications. macOS says it can't verify the app — click **Done**.
   2. Open **System Settings → Privacy & Security**, scroll down to **Security**, and click **Open Anyway**
      next to the message about Apmuly. Confirm with your password or Touch ID.
   3. Apmuly opens. From now on it launches normally.

   <details>
   <summary>Prefer Terminal?</summary>

   ```sh
   xattr -dr com.apple.quarantine /Applications/Apmuly.app
   ```
   This removes the "downloaded from the internet" flag so the app opens directly. Only do this for apps you trust.
   </details>

   You can check the download against the `.sha256` file in the release: `shasum -a 256 Apmuly-x.y.z.dmg`.

### Permissions

The first time you play a song, macOS asks for these:

| Prompt | Why | Required? |
|---|---|---|
| **"Apmuly" wants access to control "Music"** / **"Spotify"** | To read which song is playing and where you are in it (asked for each app the first time you use it) | **Yes** — click **OK** |
| **Capture audio from other apps** (macOS 14.2+) | So the visuals move to the beat, words start when the singer does, the visualizer has a spectrum, and auto-sync can hear the singer. Nothing is recorded or saved. | Recommended |
| **Speech recognition** (if asked) | Auto-sync and singer-paced words, on-device only | Optional |

You can change these later in **System Settings → Privacy & Security** (Automation, Screen & System Audio
Recording, Speech Recognition).

## Install on Windows

The Windows app has the same seven themes, Lyrics mode and live singer pacing. It follows **Apple Music for Windows**
(or any player that shows up in Windows' media controls) and hears the music through audio loopback.

1. Download **`Apmuly-Windows-x.y.z-x64.zip`** (or **`-arm64.zip`**, see [Download](#download)) from the
   [latest release](https://github.com/rushyendra28/apmuly/releases/latest).
2. Right-click the zip → **Extract All…**, and choose a folder you'll keep (for example `Documents\Apmuly`).
   Run it from the extracted folder, not from inside the zip.
3. Open **`Apmuly.exe`**. The first time, Windows SmartScreen may say it "protected your PC" because the app isn't
   code-signed — click **More info → Run anyway**.
4. Play a song in Apple Music. Click the Apmuly window once so it receives your key presses.

No installer, nothing written outside the folder except settings and cached lyrics in `%LOCALAPPDATA%\Apmuly`. To
uninstall, delete the folder (and that one, if you like). See [`windows/README.md`](windows/README.md) for details,
building from source and what differs from the Mac version.

## Using Apmuly

1. Open **Music** and play a song.
2. Open **Apmuly** — lyrics appear when the song has synced lyrics; otherwise you get the visualizer.

| Key | Action |
|---|---|
| **L** or **⌘L**, or click the song name | Cycle **Visualizer** (3D) → **Lyrics** (scrolling sheet) → **No lyrics** (cover art) |
| **1** – **7** (or **⌘1**–**⌘7**) | **Kinetic Depth** / **Grunge** / **Paper Brush** / **Press** / **Signal** / **Relief** / **Glyph** theme (remembered) |
| **V** | Next style of Press / Signal / Relief / Glyph |
| **F** | Effects: gradient + glass → glass only → off (remembered) |
| **D** | Dark or light look |
| **T** or **⌘T** | Next theme |
| **P** | Turn live singer pacing off / on (to compare; remembered) |
| **S** | Source: Automatic (whichever app is playing) → Apple Music → Spotify (remembered) |
| **]** / **[** | Show lyrics later / earlier by 0.05 s (remembered per song) |
| **0** | Reset that adjustment |
| **R** | Retry if lyrics failed to load |

Make the window full screen with the green button (or **⌃⌘F**) for the best show.

The bar at the bottom shows how timing is being handled, e.g. `auto-synced −0.27s · output +0.18s`:
*auto-synced* is the correction measured from the singer, *output* is your headphones' delay, and *nudge*
is your own adjustment.

## Privacy

- **Lyrics lookup:** Apmuly sends the song's title, artist, album and length to [lrclib.net](https://lrclib.net).
- **Cover lookup (only when the player has no artwork):** the title, artist and album go to Apple's public iTunes Search
  to find the cover. Nothing else leaves your Mac.
- **Everything else stays on your Mac:** speech
  recognition for auto-sync, and the audio analysis. Audio is never recorded, saved or sent anywhere, and lyric text
  isn't logged.
- **Stored data:** found lyrics and learned word timings (word positions and times only) are kept in
  `~/Library/Application Support/apmuly/` (delete the folder to clear them); settings live in the app's preferences.

## Troubleshooting

| Problem | Fix |
|---|---|
| "Apmuly can't be opened" / "is damaged" (Mac) | See [Install on Mac → First launch](#install-on-mac). |
| "Windows protected your PC" | Click **More info → Run anyway** (the app isn't code-signed). |
| Windows: no song detected | Make sure Apple Music for Windows is playing and shows in the volume flyout's media controls. |
| Windows: the window is blank | Install the [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). |
| Nothing happens / "needs permission" message | Allow Apmuly under **Privacy & Security → Automation → Apmuly → Music**. To start over: `tccutil reset AppleEvents io.github.rushyendra28.apmuly` |
| Visuals don't move with the music; no spectrum | Allow Apmuly under **Privacy & Security → Screen & System Audio Recording**. |
| "No lyrics found" / visualizer instead of lyrics | LRCLIB has no synced lyrics for that track (common for remixes, sped-up edits, classical). |
| Lyrics a little early or late | Press **]** or **[**. Auto-sync also corrects this after a few lines when it can hear the vocals clearly. |
| Words run ahead of or behind the singer | Live pacing follows the singer's vocal onsets; press **P** to compare with it off. On the Mac (14.2+) Apmuly also learns the singer's timing, so choruses and later plays get it right from the start. |
| Spotify not detected | Use the Spotify **desktop app** (the web player and playing on another device via Connect aren't visible). Press **S** to check the source isn't pinned to Apple Music. |
| Lyrics briefly wrong after skipping | They catch up within a second; Apmuly checks Music twice a second. |

## Build from source

You need **Xcode 26+** (building requires a Mac on macOS 26+; the app itself runs on macOS 12+),
[Homebrew](https://brew.sh), and **Node 22+** (only for the renderer tests).

```sh
git clone https://github.com/rushyendra28/apmuly.git
cd apmuly
make setup    # installs XcodeGen
make run      # generates Apmuly.xcodeproj, builds and launches the app
```

Prefer Xcode? `make project && open Apmuly.xcodeproj`, choose the **Apmuly** scheme and press Run.

Other tasks: `make test` (all tests), `make previews` (render the stage with placeholder words in headless Chrome),
`make help` (everything).

**Signing:** builds are ad-hoc signed, so no Apple account is needed. macOS remembers permissions per signature, so
each rebuild asks again. To stop that, create a stable local identity once:

```sh
scripts/create-signing-identity.sh
cp Config/Local.xcconfig.example Config/Local.xcconfig   # then uncomment CODE_SIGN_IDENTITY
make project
```

### Making a release

Mac and Windows ship in the same GitHub release:

1. Set the version in [`Config/Base.xcconfig`](Config/Base.xcconfig) (`MARKETING_VERSION`) and
   [`windows/Directory.Build.props`](windows/Directory.Build.props) (`Version`).
2. Update the version in the README's download links at the top.
3. `make release` builds a universal Mac app and creates `dist/Apmuly-<version>.dmg` plus a `.sha256` checksum.
4. Push a tag `v<version>` and create the release for it with the DMG and checksum attached. The
   [Windows workflow](.github/workflows/windows.yml) builds, tests and attaches `Apmuly-Windows-<version>-x64.zip`,
   `-arm64.zip` and `SHA256SUMS-windows.txt` to that same release.

With an Apple Developer ID you can sign and notarize, so users don't need the first-launch step:

```sh
xcrun notarytool store-credentials apmuly-notary       # once
SIGN_IDENTITY="Developer ID Application: Your Name (TEAMID)" TEAM_ID=TEAMID \
NOTARY_PROFILE=apmuly-notary make release
```

## How it works

```
Music.app ──Apple Events──▶ Music bridge ──▶ Playback tracker (AutoMix-aware clock)
                                                     │
LRCLIB ──▶ Lyrics service (cache) ──▶ Lyric timeline ┤   (re-timed to the singer's pace)
                                                     │
Music audio ──process tap──▶ beat · spectrum ────────┤
              └──▶ speech recognition ──▶ auto-sync ─┤
Artwork ──▶ palette ─────────────────────────────────┴──▶ Stage (three.js in WKWebView)
                                                            ├─ vocal onsets ──▶ live word pacing
                                                            ├─ Kinetic Depth · Grunge · Paper Brush
                                                            └─ Lyrics mode sheet
```

The Windows app hosts the same stage in WebView2 and feeds it from Windows' media controls and audio loopback.

| Path | What |
|---|---|
| [`Packages/ApmulyCore`](Packages/ApmulyCore) | Pure Swift, fully tested: LRC parsing, LRCLIB client and cache, playback tracking, lyric↔singer matching and calibration, album-art palettes |
| [`App/Sources`](App/Sources) | The app: Music bridge, Core Audio tap, speech analysis, SwiftUI views, renderer bridge |
| [`App/Resources/Renderer`](App/Resources/Renderer) | The stage, shared by both apps: seven themes (three.js), live singer pacing, the Lyrics-mode sheet |
| [`windows/`](windows) | The Windows app (C# / .NET 10, WPF + WebView2) and its tested core library |
| [`project.yml`](project.yml), [`Config/`](Config) | XcodeGen project spec and build settings |
| [`scripts/`](scripts) | Release, icon, signing-identity and preview tools |

## Contributing

Issues and pull requests are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). Please never include real lyrics in
issues, tests or screenshots.

## Credits & license

Apmuly is released under the [MIT License](LICENSE). It uses [three.js](https://threejs.org) and the
[Inter](https://rsms.me/inter/) typeface (SIL OFL), and gets lyrics from [LRCLIB](https://lrclib.net) — see
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Apmuly is an independent project and is not affiliated with, endorsed by, or sponsored by Apple Inc. Apple Music
and Music are trademarks of Apple Inc. Lyrics are fetched at runtime for personal display and belong to their
respective rights holders; none are distributed with this project.
