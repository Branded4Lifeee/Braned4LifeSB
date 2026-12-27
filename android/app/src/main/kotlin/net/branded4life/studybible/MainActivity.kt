package net.branded4life.studybible

import android.app.PendingIntent
import android.content.Intent
import android.content.pm.PackageInstaller
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.EventChannel
import io.flutter.plugin.common.MethodChannel
import java.io.ByteArrayOutputStream
import java.io.File
import kotlin.concurrent.thread

/**
 * Replaces the generated activity in builds (see .github/workflows/build.yml).
 * Adds four things: handing a downloaded update to Android's installer, which
 * asks the reader to confirm (Android refuses it unless it is signed with the
 * same key as this app); passing words and taps between the app and its home
 * screen widgets (Widgets.kt), its long-press shortcuts, the quick settings
 * tile (VerseTile.kt) and words shared from other apps; sharing, files and the daily reminder
 * (DeviceChannel.kt); playing recordings and radio (Playback.kt); the sounds under the reading
 * (Sounds.kt); and
 * passkeys for the optional account (Passkeys.kt); and notifications (Push.kt).
 */
class MainActivity : FlutterActivity() {
    private var widgets: MethodChannel? = null
    private val device = DeviceChannel(this)
    private var shake: Shake? = null

    /** Whether the Dart side is up and has asked how it was started. */
    private var listening = false

    override fun onCreate(savedInstanceState: Bundle?) {
        // A tap on a widget counts once, not again when Android rebuilds the app.
        val fromHistory = intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY
        if (savedInstanceState != null || fromHistory != 0) {
            intent.removeExtra(Widgets.EXTRA_OPEN)
            if (intent.action == Intent.ACTION_SEND || intent.action == Intent.ACTION_VIEW) intent.action = null
        }
        super.onCreate(savedInstanceState)
        forCall(intent)
    }

    /** A call answered from the lock screen opens over it, with the screen on. */
    private fun forCall(intent: Intent?) {
        if (intent?.dataString?.contains("?call=") != true) return
        Ringer.stop(this)
        if (intent.dataString?.contains("?call=verse") == true) Push.clear(this, "call-verse")
        overLock(true)
    }

    fun overLock(on: Boolean) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(on)
            setTurnScreenOn(on)
        } else {
            @Suppress("DEPRECATION")
            val flags = android.view.WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                android.view.WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
            if (on) window.addFlags(flags) else window.clearFlags(flags)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        forCall(intent)
        if (listening) {
            takeTarget(intent)?.let { widgets?.invokeMethod("open", it) }
        } else {
            // Still starting: keep it until the app asks.
            setIntent(intent)
        }
    }

    /**
     * Where a widget, a shortcut or the quick tile asked to go, the words
     * another app shared, or a branded4life.net link that was tapped, read
     * only once.
     */
    private fun takeTarget(intent: Intent): Map<String, Any>? {
        if (intent.action == Intent.ACTION_SEND) {
            val text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString()
            @Suppress("DEPRECATION")
            val stream = intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM)
            val picture = intent.type?.startsWith("image/") == true
            intent.action = null
            intent.removeExtra(Intent.EXTRA_TEXT)
            intent.removeExtra(Intent.EXTRA_STREAM)
            // A screenshot of a teaching, to be checked.
            if (picture && stream != null) {
                sharedPicture(stream)?.let { return mapOf("open" to "picture", "picture" to it) }
            }
            if (text.isNullOrBlank()) return null
            // Long pastes are cut: a reference is near the start.
            return mapOf("open" to "shared", "text" to text.take(4000))
        }
        // A branded4life.net link tapped in a message or a browser (/s/…, a
        // group plan): the app opens it as if the link had been shared in.
        if (intent.action == Intent.ACTION_VIEW) {
            val link = intent.dataString
            intent.action = null
            intent.data = null
            // Back from signing in with Google and others (b4l://signin?code=…).
            if (link != null && link.startsWith("b4l://signin")) return mapOf("open" to "signin", "text" to link.take(400))
            if (link.isNullOrBlank() || !link.startsWith("https://")) return null
            return mapOf("open" to "shared", "text" to link.take(4000))
        }
        val open = intent.getStringExtra(Widgets.EXTRA_OPEN) ?: return null
        intent.removeExtra(Widgets.EXTRA_OPEN)
        return mapOf(
            "open" to open,
            "book" to intent.getIntExtra(Widgets.EXTRA_BOOK, 0),
            "chapter" to intent.getIntExtra(Widgets.EXTRA_CHAPTER, 0),
            "verse" to intent.getIntExtra(Widgets.EXTRA_VERSE, 0),
        )
    }

    /** A shared picture, made small enough to read and send. */
    private fun sharedPicture(uri: Uri): ByteArray? = runCatching {
        // Only what another app handed over, never a file of this one.
        if (uri.scheme != "content" || uri.authority?.startsWith(packageName) == true) return null
        val most = 1600
        val bitmap = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            ImageDecoder.decodeBitmap(ImageDecoder.createSource(contentResolver, uri)) { decoder, info, _ ->
                decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
                val long = maxOf(info.size.width, info.size.height)
                if (long > most) {
                    decoder.setTargetSize(
                        maxOf(1, info.size.width * most / long),
                        maxOf(1, info.size.height * most / long),
                    )
                }
            }
        } else {
            val size = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, size) }
            val options = BitmapFactory.Options()
            options.inSampleSize = maxOf(1, maxOf(size.outWidth, size.outHeight) / most)
            contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, options) }
        } ?: return null
        ByteArrayOutputStream().use { out ->
            bitmap.compress(Bitmap.CompressFormat.JPEG, 85, out)
            bitmap.recycle()
            out.toByteArray()
        }
    }.getOrNull()

    private fun connectWidgets(flutterEngine: FlutterEngine) {
        val channel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "b4l/widgets")
        widgets = channel
        channel.setMethodCallHandler { call, result ->
            // The words for the widgets, or which widget to add.
            val content = call.arguments as? String
            when {
                call.method == "update" && content != null -> {
                    Widgets.save(applicationContext, content)
                    result.success(null)
                }
                call.method == "ticks" -> result.success(Widgets.takeTicks(applicationContext))
                call.method == "pin" && content != null ->
                    result.success(Widgets.pin(applicationContext, content))
                call.method == "launch" -> {
                    listening = true
                    result.success(takeTarget(intent))
                }
                else -> result.notImplemented()
            }
        }
    }

    private fun connectAudio(flutterEngine: FlutterEngine) {
        val channel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "b4l/audio")
        channel.setMethodCallHandler(AudioChannel(applicationContext))
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "b4l/sound")
            .setMethodCallHandler(SoundsChannel(applicationContext))
        Playback.onCommand = { command ->
            // A station's controls and the reading's are heard separately.
            // What is chosen in the car goes to its own listener.
            val (to, what) = when {
                command.startsWith("car:") -> "car" to command.removePrefix("car:")
                Playback.live -> "radio" to command
                else -> "command" to command
            }
            runOnUiThread { channel.invokeMethod(to, what) }
        }
    }

    override fun onDestroy() {
        shake?.onCancel(null)
        // The app is closing for good, and its reading with it.
        if (isFinishing) {
            Playback.stop(applicationContext)
            Sounds.stop()
            Playback.onCommand = null
        }
        super.onDestroy()
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (!device.onActivityResult(requestCode, resultCode, data)) {
            super.onActivityResult(requestCode, resultCode, data)
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray,
    ) {
        if (!device.onPermission(requestCode, grantResults)) {
            super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        }
    }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        connectWidgets(flutterEngine)
        connectAudio(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "b4l/device")
            .setMethodCallHandler(device)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "b4l/passkeys")
            .setMethodCallHandler(Passkeys(this))
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "b4l/unpack")
            .setMethodCallHandler(Unpack(applicationContext))
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "b4l/push")
            .setMethodCallHandler(PushChannel(applicationContext))
        EventChannel(flutterEngine.dartExecutor.binaryMessenger, "b4l/shake")
            .setStreamHandler(Shake(applicationContext).also { shake = it })
        val channel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "b4l/update")
        InstallReceiver.onFailure = { status -> channel.invokeMethod("failed", status) }
        channel.setMethodCallHandler { call, result ->
            val path = call.argument<String>("path")
            if (call.method != "install" || path == null) {
                result.notImplemented()
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
                !packageManager.canRequestPackageInstalls()
            ) {
                startActivity(
                    Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:$packageName"),
                    ),
                )
                result.success("permission")
            } else {
                // Copying the file takes a moment; keep it off the main thread.
                thread {
                    try {
                        install(File(path))
                        runOnUiThread { result.success("started") }
                    } catch (error: Exception) {
                        runOnUiThread { result.error("install", error.message, null) }
                    }
                }
            }
        }
    }

    private fun install(apk: File) {
        val installer = packageManager.packageInstaller
        val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
        params.setAppPackageName(packageName)
        val id = installer.createSession(params)
        try {
            installer.openSession(id).use { session ->
                session.openWrite("branded-4-life.apk", 0, apk.length()).use { out ->
                    apk.inputStream().use { it.copyTo(out) }
                    session.fsync(out)
                }
                // The installer adds its answer to the intent, so it must be mutable.
                var flags = PendingIntent.FLAG_UPDATE_CURRENT
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    flags = flags or PendingIntent.FLAG_MUTABLE
                }
                val answer = Intent(this, InstallReceiver::class.java)
                session.commit(PendingIntent.getBroadcast(this, id, answer, flags).intentSender)
            }
        } catch (error: Exception) {
            runCatching { installer.abandonSession(id) }
            throw error
        }
    }
}
