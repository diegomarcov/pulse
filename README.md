# Pulse

Practice a recording at your own pace. Pulse combines pitch-preserving slowdown, A/B loops and a metronome in a local browser player powered by [Blood](https://blood-lang.org/) and Web Audio.

## Getting started

With Python 3 and Make installed, run `make serve` and open http://127.0.0.1:8765. The generated WebAssembly module is included. Only the web directory is served. Audio stays on the device.

Press Play for the generated demo or Open file for a local recording. You can also drop a file on the player. New recordings start with the entire song selected. Adjust speed live between 50% and 100%. Tap Set A to mark the start while continuing to listen. Set B immediately repeats from A. Reset A/B restores the entire recording without seeking. For fine adjustments edit either time in seconds (minimum selection 0.1 s). Tapping the waveform outside A/B clears the loop and seeks there. The metronome uses the original BPM, treats A as beat one, and accents every fourth beat.

Drag across the waveform to scrub. Zoom around the playhead with **−** and **+**. Use **Space** to play or pause, **A** and **B** to mark boundaries, and the left and right arrows to skip five seconds.

## Saved studies

Choose **Loop** to recall a range with its speed, BPM and click settings. Choose **Section** to recall a range while keeping the current playback settings. Enter a name, then press **Save**. Pulse also remembers the current boundaries and playback settings when you reopen the same file in this browser.

Use **Export** for a portable `.pulse.json` containing named entries and the recording's SHA-256 digest. Open an identical copy of the recording on another device and choose **Import**. The filename can change. Re-encoding or editing the file changes its digest. Imports skip identical entries and reject conflicting IDs. The study file contains no audio.

## Offline practice

Open Pulse on localhost or HTTPS and wait for **Player available offline**. Use your browser's install or Add to Home Screen option where available. **Keep audio offline** stores one recording in IndexedDB. You can also pick files directly while offline. Removing the offline copy leaves the study intact. Browser storage can be cleared or evicted, so keep the original recordings and export important studies.

## Development

Rebuilding the engine requires Blood 0.0.28, Clang and wasm-ld. Install Node.js for the JavaScript tests. Run `make test` to rebuild, check, lint, run native tests and exercise the compiled Wasm from Node. The browser only needs static hosting on localhost or HTTPS with the application/wasm MIME type.

- engine/main.blood aligns stereo grains, blends their overlaps and synthesizes click sounds. The Wasm workspace has fixed size for each sample rate.
- web/dsp.mjs tracks position in hundredths of a source frame, applies speed changes at the next 20 ms grain, and schedules the click and music together. web/worklet.js runs it on the audio thread.
- web/player.js decodes the complete recording, draws peaks, and sends controls. The original decoded buffer can be released after copying it to the worklet. Very large recordings can still exhaust device memory during decoding or copying.

## Verification

The Node test checks pitch via zero crossings, stereo polarity, click positions and frame counts. The optional Chrome integration test needs Playwright and installed Chrome. With the server running, run `node browser-test.cjs`. It loads a synthetic WAV, exercises controls, verifies offline reopening and cross-profile imports, and renders 100 repetitions in an OfflineAudioContext at 48 kHz. This checks scheduling independently of the physical audio device.
