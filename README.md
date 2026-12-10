# Dragonfly Day

A gentle daily rhythm: morning, afternoon and night, each with its own nature-sound alarm, habits to tick and a note; work and personal reminders; progress of your habits; sync between your own devices over Wi-Fi (QR codes, no internet).

* **iPhone and any browser:** the web app (`index.html`, served by GitHub Pages). On iPhone: Safari › Share › Add to Home Screen. Alarms ring while the app is open.
* **Android:** `dragonfly-day.apk` under *Releases*. Alarms ring as notifications even when the app is closed.
* **Mac, Windows, Linux:** under *Releases*. The app waits next to the clock and shows each alarm in a small window above your other programs.

Every push to `main` rebuilds the apps (GitHub Actions). The Android signing key comes from the repository secrets `WG_KEYSTORE_B64` and `WG_KEYSTORE_PASSWORD`.
