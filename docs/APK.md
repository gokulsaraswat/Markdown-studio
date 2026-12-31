# InkForge PWA + APK

PWA: install from the browser (standalone, offline shell SW). One login
everywhere: same Google/GitHub account across InkForge, GSpace, Studio,
Portfolio and G Mobilize.

APK (Android): wrap the live PWA as a Trusted Web Activity with
Bubblewrap/PWABuilder using the production URL
https://gokulsaraswat.github.io/Markdown-studio/ and this repo's
manifest. Signing keystore + Play listing are owner-only steps — never
commit keystores or passwords. After signing, publish
/.well-known/assetlinks.json on the domain with the app package name and
SHA-256 fingerprint so the APK opens full-screen without a URL bar.
