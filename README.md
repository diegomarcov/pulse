# Pulse · Phase 0

Run `make serve` and open http://127.0.0.1:8765. The generated WebAssembly module is included. Only the web directory is served. Files are decoded locally and settings are temporary.

Press Play for the generated demo or Open file for a local recording. Playback starts with the entire song selected. Adjust speed live between 50% and 100%. Tap Set A to mark the start while continuing to listen. Set B immediately repeats from A. Reset A/B restores the entire recording without seeking. For fine adjustments edit either time in seconds (minimum selection 0.1 s). Tapping the waveform outside A/B clears the loop and seeks there. The metronome uses the original BPM, treats A as beat one, and accents every fourth beat.

## Development

On this Linux installation the user PATH includes Blood 0.0.28, Clang 18 and wasm-ld 18. Run `make test` to rebuild, check, lint, run native tests and exercise the compiled Wasm from Node. The browser only needs static hosting on localhost or HTTPS with the application/wasm MIME type.

- engine/main.blood aligns stereo grains, blends their overlaps and synthesizes click sounds. The Wasm workspace has fixed size for each sample rate.
- web/dsp.mjs tracks position in hundredths of a source frame, applies speed changes at the next 20 ms grain, and schedules the click and music together. web/worklet.js runs it on the audio thread.
- web/player.js decodes the complete recording, draws peaks, and sends controls. The original decoded buffer can be released after copying it to the worklet. Very large recordings can still exhaust device memory during decoding or copying.

## Verification

The Node test checks pitch via zero crossings, stereo polarity, click positions and frame counts. The optional Chrome integration test needs Playwright and installed Chrome. With the server running, run `node browser-test.cjs`. It loads a synthetic WAV, exercises controls, and renders 100 repetitions in an OfflineAudioContext at 48 kHz. This checks scheduling independently of the physical audio device.

Still needed: compare bass, drum transients, vocals and chords against ASD by ear. Listen for softened attacks, flutter, and dips from the boundary fade. Check Safari on Mac, iPhone and both iPads over HTTPS, especially longer files, Bluetooth, interruptions and screen lock. Loop persistence and installable offline support are planned for Phase 1.
