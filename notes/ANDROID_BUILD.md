# Android build: committed android/ folder (started 2026-12-15)

Goal (owner's ask, "make the build sturdier"): stop regenerating the Android
project on every build. Until now .github/workflows/build.yml ran
`flutter create`, moved MainActivity, copied android_kotlin/ and android_res/
in, and patched build.gradle.kts and AndroidManifest.xml with about 20 sed
steps. The plan is to commit one complete android/ folder with all of that
already applied, drop those steps from the workflow, and cache Gradle.

Must not change for phones: application id `net.branded4life.studybible`,
label "Branded 4 Life", every permission, receiver, service, provider and
intent filter, the widgets, and signing (apksigner with alias b4l after the
build, from the ANDROID_KEYSTORE_* secrets), so the APK installs over v1.7.1.

## Steps and status
1. doing: generate android/ with Flutter 3.50.1 (same command as the old
   workflow) and apply every old workflow patch once.
2. todo: move android_kotlin/*.kt and android_res/ into android/app/src/main/
   (one copy only) and point tools, tests and notes at the new places.
3. todo: remove the regenerate and patch steps from build.yml, keep the
   checks (four widget providers, ARM-only libraries, signing), add Gradle
   caching.
4. todo: push and confirm Build (analyze, test, APK) is green on main.

## Open questions
- None yet. No release is made here; v1.7.2 stays the owner's call.
