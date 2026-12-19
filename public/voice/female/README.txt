WomenRehab recorded voice (female)
==================================

These files are recordings of synthetic female voices reading the WomenRehab guide, the exercise cues and the women's health content
(intake step and learn cards): English with the voice "af_heart" and Roman Urdu with the Hindi/Urdu female voice "hf_alpha".
No real person's voice was recorded or cloned. Nothing is generated on the visitor's device: the browser only plays these small files.

  packs.json            the names of the recorded packs (tiny)
  clips.json            for every recorded sentence: which pack file, where it starts and how long it is
  <name>.<hash>.mp3     one pack (mono, 24 kHz, 32 kbit/s). Packs named ur-* are Roman Urdu.
  Packs: rehab-guide (the guide, from guide-female.ts), rehab-<region> (exercise cues), women-intake, women-learn.

Made offline with Kokoro-82M, a free open-source text-to-speech model (Apache License 2.0):
  Model            https://huggingface.co/hexgrad/Kokoro-82M   (copyright hexgrad and contributors, Apache License 2.0)
  ONNX version     https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX
  Browser runtime  kokoro-js and transformers.js (Hugging Face, Apache License 2.0) with ONNX Runtime Web (MIT)
  Licence text     https://www.apache.org/licenses/LICENSE-2.0
Roman Urdu is first written in Devanagari by a word list (scripts/voice/urdu-words.txt) and rules; the sounds come from eSpeak NG
(GNU GPL v3) for the Urdu words while the recordings are made; no eSpeak code or data ships with the website.

How they were made: scripts/voice/README.md (use voices af_heart and hf_alpha; collect-guide.mts and collect-women.mts list the
guide and women's sentences).
