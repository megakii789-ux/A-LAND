// Pre-registers prebaked Neural TTS manifest in Vitest environments so
// synchronous unit tests remain zero-latency without forcing production
// index.html to statically preload the 4.6MB tts-manifest chunk.
import '../data/ttsManifest';
