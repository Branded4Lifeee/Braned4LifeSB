# Android build: committed android/ folder (2026-12-15)

Goal (owner's ask, "make the build sturdier"): stop regenerating the Android
project on every build. Until now .github/workflows/build.yml ran
`flutter create`, moved MainActivity, copied android_kotlin/ and android_res/
in, and patched build.gradle.kts and AndroidManifest.xml with about 20 sed
steps. Now android/ is committed with all of that applied, the workflow builds
it as it is, and Gradle and Flutter are cached between runs.

Must not change for phones: application id `net.branded4life.studybible`,
label "Branded 4 Life", every permission, receiver, service, provider and
intent filter, the widgets, and signing (apksigner with alias b4l after the
build, from the ANDROID_KEYSTORE_* secrets), so the APK installs over earlier releases (last: v1.7.5, build 55).
The "Check the Android project" step in build.yml fails if any of these go.

## Where things are now
- Kotlin: android/app/src/main/kotlin/net/branded4life/studybible/ (was android_kotlin/).
- Resources: android/app/src/main/res/ (was android_res/; one folder, the generated styles and
  launch files included).
- Manifest: android/app/src/main/AndroidManifest.xml holds every line the old
  sed steps added and the four widget receivers. Edit it directly.
- Gradle: android/app/build.gradle.kts (passkey libraries, ARM-only
  packaging). Not committed, on purpose (android/.gitignore): local.properties,
  gradlew, gradle-wrapper.jar and GeneratedPluginRegistrant.java, which
  `flutter build` writes itself.
- Tools write to the new places: tool/make_widgets.py (now deletes only gw_*
  files, so it no longer wipes shortcuts.xml and automotive_app_desc.xml),
  make_icons.py, make_widget_art.py, render_widget_looks.py. Running
  make_widgets.py gives the committed files back unchanged.
- How it was made: Flutter 3.50.1 `flutter create --platforms=android
  --project-name b4l_study_bible --org io.github.ghostkrampus .`, then every
  old workflow step run once in order. The manifest is the same bytes the old
  workflow produced.

## Steps and status
1. done: generate android/ and apply every old workflow patch once.
2. done: move android_kotlin/ and android_res/ into android/app/src/main/ and
   point tools, tests, code comments and notes at the new places.
3. done: drop the regenerate and patch steps from build.yml, keep the checks
   (as one step), cache Gradle (setup-java) and Flutter (flutter-action).
4. done: Build is green on main (run 49670629482 on efe8fb4: check, analyze,
   test, APK with ARM-only libraries, signed with the b4l key).

## Three APKs
- Every build makes one universal APK (both kinds of ARM phone), then
  tool/split_apk.sh copies it twice, each time leaving out the other kind's
  native code: `-arm64-v8a` (most phones) and `-armeabi-v7a` (older 32-bit).
- All three have the same build number and key, so any installs over any other.
  Do not switch to Flutter's `--split-per-abi`: it adds 1000 or 2000 to the
  build number, and phones would then refuse the universal APK as older.
- The universal one must stay in every release under the name
  `branded-4-life.apk`: apps up to 1.14.0 only know that one.

## Keeping the APK small (2026-12-23, owner: "Do all 3 and i need more ways of making it smaller")
- 1.14.0 was 183 MB. Measured on 2026-12-23 (e704716): 59 MB for 64-bit
  phones, 52 MB for 32-bit, 76 MB universal.
- Native code is compressed in the APK (`useLegacyPackaging` in
  android/app/build.gradle.kts); Android unpacks it as it installs.
- tool/pack_assets.sh packs the databases again with xz just before the build.
  In the repository they stay gzip, for the website and the tests. Unpack.kt
  reads both.
- `--split-debug-info` keeps function names out of the APK. They are the
  `symbols` artifact of each Build; `flutter symbolize` needs them to read a
  crash report.
- Longer sounds and the translations other than the King James are not in the
  APK. tool/build_extras.py packs them for the `extras-2` release, which the
  `extras` job makes at the first publish, and lib/offline/extras.dart fetches
  each when it is first wanted. pubspec.yaml lists the sounds that stay in.
  assets/kjv.db.gz comes from `tool/build_extras.py --kjv`; run it again if
  translations.db.gz changes, and raise `kjvVersion` and the extras number.
- The same pack holds the parts of study in `StudyExtra`: Tyndale's notes and
  articles, the Jamieson-Fausset-Brown commentary with Smith's dictionary, the
  oldest English Bibles and the search by meaning (owner, 2026-12-23: "It needs
  to be small"). lib/offline/with_extras.dart fetches them as a page that needs
  them opens and says so when it cannot. In the app from the start: every book,
  the original languages word by word, Easton's dictionary, the shorter
  commentary, cross-references, maps and topics.
- Phones updating from 1.14.0 or earlier keep their unpacked bible-12.db (with
  the commentary and Smith), translations-2.db, tyndale-1.db and old-1.db, so
  they lose nothing but the search by meaning, which is fetched. Raising
  `contentVersion` drops that commentary from them; it is then fetched.

## Open questions
- None. No release is made here; v1.7.2 stays the owner's call.
