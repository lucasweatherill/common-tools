# Speech to text

**Status:** one product has a working self-hosted pipeline for long recordings (tested on synthetic audio only); another is designing short-utterance dictation (not yet built). Review date: set when adopted.

## Preferred option
**On-device or self-run Whisper-class transcription. Do not use the browser's built-in speech recognition for real client or confidential data**: in Chrome it streams audio to the vendor's cloud, and text redaction cannot protect audio.

Two shapes, same principle (audio stays on infrastructure you control):

| Use | Option |
|---|---|
| Long recordings (meetings, calls) | A separate **worker** running **faster-whisper** (model `large-v3`; compare `large-v3-turbo` on your own audio), optional **pyannote** for speaker labels. Plain-library HTTP server, bearer key, private network, no outbound network. |
| Short voice entry in a web form | Record with `getUserMedia` + `MediaRecorder`, send the clip to the same kind of worker (or a local Whisper), and show the text for editing. Typed text is always the fallback. Browser `SpeechRecognition` only for non-sensitive input and only with plain disclosure. |

## How to integrate
- **Worker contract:** `POST /v1/transcribe`, audio as body, options as headers (language, diarize, vocabulary as base64 JSON, extension). Reply: engine, version, language, duration, segments with start/end/speaker/text/confidence. One recording at a time (503 when busy). Worker deletes the audio before answering and logs no content.
- **Caller:** store audio encrypted, hash on upload and re-check before transcribing, retry with growing pauses (5 attempts) then wait for a person. Record engine, model and version with every transcript.
- **Vocabulary hint:** pass names and terms as Whisper's initial prompt; helps proper nouns.
- **Confidence:** use the mean word probability per segment, not Whisper's per-window score; highlight low lines for review.
- **Browser recording:** HTTPS or localhost only; explicit consent box before recording; mono ~32 kbps; keep screen awake (Wake Lock); warn on leaving; nothing is saved until stop and upload. Chrome/Android give webm/opus, iPhone mp4/aac, Firefox ogg/opus; accept all.
- **Model files:** download at build time, then set `HF_HUB_OFFLINE=1`. Hash-lock Python dependencies and run `pip-audit`. Run as non-root, read-only filesystem, no egress; a hostile media file is the main risk.
- Treat the transcript as untrusted text (a speaker can say "ignore your instructions") before any model sees it.

## Gaps and cautions
- No measured accuracy for accented English or code-switching (for example Cantonese inside English); run a pilot on real, consented recordings before choosing the model.
- CPU speed of small Whisper models on a typical dev box is unmeasured; benchmark before promising turnaround.
- Speaker labels are "SPEAKER_00"; a person renames them. Weakest on overlapping or distant speech.
- Browser recorder untested on real phones; phones that lock may stop recording.

## ISO 27001 notes
Consent recorded per recording and audio retention date enforced (A.5.34, A.8.10). Audio encrypted at rest and in transit (A.8.24). Worker isolated (A.8.20-8.22). Any hosted STT must be assessed and listed as a sub-processor first.
