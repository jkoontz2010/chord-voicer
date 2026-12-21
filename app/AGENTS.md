# Chord Voicer, the iPad app

A native rebuild of the website in `../index.html` (React Native, Expo SDK 58, development build, no web view).
The website stays as the reference: do not change it from here.

- `src/engine/engine.js` is generated from the website's `<script id="engine">` by `npm run sync-engine`. Never edit it by hand. After the website's engine changes, run the script and commit the result; `npm test` fails while the copy is stale.
- `src/core/controller.ts` mirrors the website's second script function by function. It writes a view model (`V`) instead of the DOM; screens in `src/ui/` render it. When the website's UI changes, make the matching change here.
- `src/core/svg.ts` holds the website's SVG builders (keyboards, staves, score); they return SVG strings drawn with react-native-svg.
- `src/core/audio.ts` is the website's Web Audio code on `react-native-audio-api`.
- `modules/coremidi` is a local Expo module (Swift, CoreMIDI) for USB and Bluetooth MIDI input.
- Sheet music: `src/core/sheet.ts` mirrors the website's `sm*` and `smL*` functions and `src/ui/Sheet.tsx` draws them. The website reads PDFs with pdf.js, which needs a browser, so the app has its own reader, `src/core/pdfread.js`, which must hand `sheetRead` the same drawing data (`tests/pdfread.test.js` holds it to that). `modules/pdfpage` (Swift, PDFKit) draws each page to a picture; the web build draws with pdf.js instead. The Practice tools panel goes through `smTool` in `sheet.ts`.
- Explore: `src/core/explore.ts` mirrors the website's `x*` functions (sound loading, voices, fingerboard, bow, MIDI controllers) and `src/ui/Explore.tsx` draws the screen; every control goes through `xSet`.
- There is no `ios/` folder in git: `expo prebuild` generates it. Configure native things in `app.json`.
- No Expo Router: `App.tsx` switches between the screens on `V.view`.

Checks: `npm run typecheck`, `npm test`. To look at screens without a device, `npx expo export --platform web` and open the result in a browser; the web build is for testing only.
