# Pulse · Song practice app

Draft for discussion. The first release should let me learn a phrase by ear, play it in time, and come back tomorrow exactly where I left off.

## A session worth building for

Open a recording. Tap A and B during playback, zoom in and nudge either edge. Name the section “Chorus pickup”. Hear it at 70% in the original key. Tap the tempo and mark beat one. Count in and play along. Save a bass-only loop for the tricky two beats, then mute the bass and play the line against the rest of the band. Open the same recording on my phone and import the study notes.

## Design choices

- One installable, offline-capable HTML/CSS app, served over HTTPS. Thin TypeScript for browser APIs, touch and keyboard controls, storage, and drawing. Bundle dependencies locally. Use Amazing Slow Downer (ASD) as the interface reference. Prioritize direct transport, speed and A/B controls. Keep JEFA intact for technical reference only.
- Blood compiled to WebAssembly owns the musical timeline. Start with loop boundaries, beat positions and conversion between song time and playback time. Run the same test cases natively and in the browser. Pin a working compiler because [Blood](https://github.com/anomalyco/blood) is early pre-alpha. Keep a small interface so compiler changes stay contained.
- A single Web Audio clock drives playback, loop wraps and click scheduling. UI frames only display progress. Test an existing pitch-preserving time stretcher in an [AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet). Measure its latency and compensate the click. Mix aligned stems before stretching to keep them together. If live processing struggles on iPhone, try rendering a selected loop ahead of time at the chosen speed.
- Optional desktop preparation tool on Mac or Linux runs the local [Demucs fork](https://github.com/adefossez/demucs) in an isolated Python environment. Cache by recording, model and settings. Write aligned stems and a manifest for transfer via Files or AirDrop. No running server required during practice. Keep original audio and generated files outside source control.

## Milestones and acceptance tests

| Step | Work | Ready when |
| --- | --- | --- |
| 0. Prove playback | Install Blood and wasm-ld on Linux, pin versions, compile a timeline function, run native and browser tests. Build a minimal HTTPS test page with one local song, A/B, click and speed. | On desktop and a real iPhone, a 120 BPM test track at 75% stays in key and the 90 BPM click stays aligned over 100 four-beat loops. Check a sustained note for pitch and a drum fill for gaps, clicks and smeared attacks. Compare by ear with ASD. |
| 1. Daily player | Import files from Files or drag and drop. Add zoom, scrubbing, A/B capture, fine adjustment, whole-song and per-loop speed, named sections, autosave, reopen, JSON import/export and offline launch. | Save two loops with different speeds, reload offline, then transfer just the study file to another device with the same audio. Confirm positions and speeds. |
| 2. Practice click | Standalone mode, tap tempo, meter, accents, subdivisions, count-in, volume and first-downbeat placement. Follow song speed and restore the correct beat phase on every wrap. | A loop starting on the “and” of beat four leads naturally into beat one. A 120 BPM song at 70% yields 84 BPM. For live recordings add manual beat anchors when a fixed tempo drifts. |
| 3. Stems | First import pre-separated files to test the mixer. Then automate desktop separation with htdemucs. Add solo, mute, gain, saved mixes and stem-specific loops. | Switch from bass alone to everything except bass without moving the playhead. Reopen the bass loop on iPhone. Check alignment, memory and interruptions with a full-length song. Use bounded decoding if needed. |
| 4. Secure peer-to-peer transfer | Send a complete song bundle between Mac, Linux, iPhone and both iPads. Include original audio, study metadata and optional stems. | Pair two devices, receive the song and immediately play the saved loop with the same speed, click and mixer settings. Repeat in reverse without duplicating files or losing edits. |

## Portable study file

Use a versioned JSON document per recording. Store timestamps in integer microseconds from the start of the original recording, independent of playback speed and device sample rate. A section is a named range. A loop references a section or a narrower range and can recall its own speed and mix. Scope controls where the loop appears, independently of which instruments are audible.

- Recording identity includes a stable ID, original file SHA-256, duration, display title and optional source links. Stems inherit the parent recording ID and use stable roles such as bass.
- Save meter, tempo, downbeat, optional tempo anchors, notes, sections, loops and mix settings. Exclude audio, local paths and credentials.
- Match identical files automatically. For a different encode or master, preview the alignment and allow an offset before applying. Warn on duration differences. Keep missing-stem loops intact until those stems are available.
- Validate versions and ranges before import. Merge by stable IDs and offer to keep both on conflict. Test round trips and duplicate imports. Store locally in IndexedDB with explicit backups to Files. [WebKit can evict local data](https://webkit.org/blog/14403/updates-to-storage-policy/). Offline audio is opt-in and separate from metadata backups.

## Transfer design for Phase 4

Start with portable bundles that can also travel via Files or AirDrop. Keep metadata-only export available. Use a versioned manifest, file sizes and hashes. Verify the complete bundle before importing. Offer conflict resolution for independently edited loops.

Prototype direct local-network transfers using established encrypted transport and authenticated pairing with QR or short-code verification. Require explicit acceptance, support revocation and interrupted transfers, and test foreground transfers on iOS. Avoid permanent server storage. Evaluate remote connections and relay requirements separately. Test rejection of unknown peers, corrupted payloads and insufficient storage.

Spotify and YouTube sourcing are out of scope. Users supply local recordings.

## Phase 0 status

Blood 0.0.28, Clang 18 and wasm-ld 18 installed on Linux. Blood renders stereo time stretching and click samples inside an AudioWorklet. Whole-song playback, live speed and A/B changes share one audio clock. See README.md for verification and remaining listening and device tests.

## Decisions for the first iteration

1. Which recordings are already available in Files, a music folder or personal cloud storage?
2. Which real song and passage should serve as the listening test? Choose one with an exposed instrument and a clear beat.
3. Is foreground iPhone practice enough, or must playback continue reliably through screen lock? Test lock, interruptions and Bluetooth early if essential.
4. Is desktop preparation plus transfer acceptable, or should the phone be able to request separation from a paired computer?

Later candidates include a speed ladder, transposition, automatic beat detection, audio clip export and library sync. Prioritize after using the player in rehearsals.
