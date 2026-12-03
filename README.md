# নুহার ABC — phonics writing app for iPad

A web app for Nuha (age 4). She writes letters with a finger or Apple Pencil and
hears the **English letter sounds** (phonics), with **Bangla instructions**, animations
and cheerful music.

- **লিখি আর শুনি** (free play): she writes any letter (capital or small) → "নুহা, এটার উচ্চারণ হবে /a/ … A for apple!"
- **শুনে লিখি** (sound game): a short warm-up ("নুহা, এই অক্ষরগুলো লিখো তো!"), then she hears a sound and writes the letter.
- **শব্দ লিখি** (word game): opens once she knows 15 sounds. She hears c-a-t, writes the 3 letters, and the word is blended.
- **আমার স্টিকার**: a sticker for every 5 right answers.
- **Parent screen**: press and hold ⚙️ on the home screen for 1.5 seconds. It shows progress, lets you record your own voice for any line, teaches the app her handwriting, and has settings.

## How it reads her writing
`js/recognizer.js` uses the $P point-cloud recognizer, which ignores stroke order, direction and size.
Each of the 26 letters has several capital and small shapes (`js/templates.js`), plus "messy" copies.
"A" and "a" mean the same letter. When two letters look alike (I and l), free play asks her which one she meant.
Every time she answers correctly, her own writing is saved as another example, so the app adapts to her handwriting.

## Changing words and voices
- Every phrase is in `data/content.js`.
- Audio files: `audio/bn/<id>.mp3` and `audio/en/sound_<letter>.mp3`, `word_<letter>.mp3`, `cvc_<word>.mp3`.
  Missing files fall back to the iPad's voice. Parent recordings override both.

## Develop
    npm test                 # recognizer + lesson logic tests
    npm run serve            # http://localhost:8080
    node tests/e2e.cjs       # emulated-iPad test (needs the server running)
    node tools/build-precache.js   # after adding/changing files (offline list)

Hosting needs HTTPS (for offline use and the microphone), e.g. GitHub Pages.
Bump `VERSION` in `sw.js` when you publish an update.
