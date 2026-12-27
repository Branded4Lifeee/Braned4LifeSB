plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

android {
    namespace = "net.branded4life.studybible"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        // Never change: phones only update an install with the same id.
        applicationId = "net.branded4life.studybible"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        // Uses the version code from pubspec.yaml. When using split APKs, 1000 * ABI_VERSION
        // is added automatically by Flutter. (https://developer.android.com/studio/build/configure-apk-splits#configure-APK-versions)
        // You can force using the value of versionCode by specifying the `-P force-version-code-ignoring-abi=true`
        // flag during build.
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    // Phones are ARM. Leaving out the x86 copy makes the download much smaller.
    packaging {
        jniLibs {
            // Packed inside the APK, which makes the download about 30 MB
            // smaller; Android unpacks it as it installs.
            useLegacyPackaging = true
            excludes += "lib/x86_64/**"
            // Part of the engine of Siege's voice that the app never calls.
            excludes += "lib/*/libsherpa-onnx-cxx-api.so"
        }
    }

    buildTypes {
        release {
            // The build workflow signs the APK again with the owner's key
            // (alias b4l, notes/SIGNING.md) after it is built.
            signingConfig = signingConfigs.getByName("debug")
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}

// Passkeys for the optional account (Passkeys.kt), and notifications (Push.kt).
dependencies {
    implementation("androidx.credentials:credentials:1.5.0")
    implementation("androidx.credentials:credentials-play-services-auth:1.5.0")
    // Unpacks the databases (Unpack.kt).
    implementation("org.tukaani:xz:1.12")
    implementation("com.google.firebase:firebase-messaging:26.0.3")
}
