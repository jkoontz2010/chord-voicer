# Chord Voicer for iPad

The Chord Voicer website rebuilt as a native iPad app. Same engine, same screens: melody in, voicings out, score, song MIDI files, teaching mode, drills, flash cards, metronome. It reads a MIDI piano directly through CoreMIDI, over USB or Bluetooth, with no browser involved.

The website (`../index.html`) is unchanged and stays the reference.

## Put it on your iPad

You need a Mac with Xcode (free from the App Store) and Node 20 or newer. A free Apple ID is enough.

1. Plug the iPad into the Mac with a cable, unlock it and tap Trust. On the iPad turn on Settings > Privacy & Security > Developer Mode (it appears once the iPad has been connected to Xcode) and restart when asked.
2. In Terminal:

   ```bash
   git clone https://github.com/jkoontz2010/chord-voicer.git
   cd chord-voicer/app
   npm install
   npx expo prebuild --platform ios
   open ios/ChordVoicer.xcworkspace
   ```

3. In Xcode: click ChordVoicer in the left sidebar, then the ChordVoicer target, then Signing & Capabilities. Tick "Automatically manage signing" and pick your Apple ID as the Team (Xcode > Settings > Accounts to add it). If Xcode says the bundle identifier is taken, change `ios.bundleIdentifier` in `app.json` to something of your own and run the prebuild line again.
4. Back in Terminal, build a standalone copy onto the iPad:

   ```bash
   npm run ios:release
   ```

   Pick the iPad when asked. The first build takes 10 to 20 minutes.
5. The first time, the iPad refuses to open the app until you trust yourself: Settings > General > VPN & Device Management > your Apple ID > Trust.

With a free Apple ID the app stops opening after 7 days; run step 4 again to renew it. A paid Apple Developer account ($99 a year) makes that a year, and lets you skip the Mac entirely by building in the cloud: `npx eas-cli build --profile preview --platform ios`, then install from the link it gives you.

To update the app later: `git pull`, `npm install`, then step 4 again.

## MIDI

- USB: plug the piano into the iPad (USB-C to USB-B cable, or a camera adapter on a Lightning iPad). The app finds it on launch; the status line under the header shows its name.
- Bluetooth: tap "Bluetooth MIDI" and pick the piano in the list.

## What differs from the website

- The "Ask Claude" panels are left out. On the website they only appear when the page runs inside Claude.
- No computer-keyboard shortcuts (A to L as piano keys).
- MIDI connects by itself on launch; there is no browser permission prompt.
- Sampled pianos are downloaded the first time you pick them and kept on the iPad, so they work offline afterwards.
- Progress (drill mastery, flash card stats, saved songs, settings) is stored in the app. It does not sync with the website.

## Working on it

```bash
npm start          # dev server for a development build (npm run ios:device installs one)
npm run typecheck
npm test           # checks the bundled engine gives the same answers as the website's
npm run sync-engine  # after the website's engine changes
```

See `AGENTS.md` for how the code is laid out.
