# The iPhone and iPad app

- `ios/` is the same app as on Android, named net.branded4life.studybible. The workflow "iPhone" (by hand) builds it without a signature, opens it on a simulated iPhone and iPad, and keeps pictures of both.
- What only Android can do is behind `Platform.isAndroid` in lib/main.dart: home screen widgets, notes at an hour, the verse alarm, the car, passkeys, the update out of the app, sound that goes on with the screen off. Each needs its Swift side before the store: start with sound (`lib/voice/audio.dart`), sharing and files (`lib/device/device.dart`), then notes.
- The app must not update itself on iPhone; Apple's store does that.
- What the owner has to do: join Apple's developer program (99 dollars a year) and make the app in App Store Connect. Then the workflow signs with a key from there, put in the repository's secrets, and sends it to TestFlight.
- Until then iPhone readers put the website on their home screen; the site shows how.
