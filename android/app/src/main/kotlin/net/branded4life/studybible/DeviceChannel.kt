package net.branded4life.studybible

import android.Manifest
import android.app.Activity
import android.app.NotificationManager
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.telephony.TelephonyManager
import android.view.WindowManager
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.util.Locale
import java.util.TimeZone
import kotlin.concurrent.thread

/** Sharing, files, the daily reminder and the note lock, for lib/device/device.dart. */
class DeviceChannel(private val activity: Activity) : MethodChannel.MethodCallHandler {
    // The one request waiting on another screen, and the text it is to save.
    private var waiting: MethodChannel.Result? = null
    private var toWrite: String? = null
    private val lock = NoteLock(activity)
    private val senses = RoomSenses(activity)
    private val tags = TagWriter(activity)

    override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "share" -> {
                val send = Intent(Intent.ACTION_SEND)
                    .setType("text/plain")
                    .putExtra(Intent.EXTRA_TEXT, call.argument<String>("text"))
                activity.startActivity(Intent.createChooser(send, null))
                result.success(null)
            }
            "region" -> result.success(region())
            // While Siege listens: a phone that sleeps stops hearing.
            "stayOn" -> {
                val on = WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
                if (call.arguments == true) activity.window.addFlags(on)
                else activity.window.clearFlags(on)
                result.success(null)
            }
            "sharePicture" -> sharePicture(call.argument<String>("name"), call.argument<String>("text"), result)
            "shareFile" -> shareFile(
                call.argument<String>("name"),
                call.argument<String>("type"),
                result,
            )
            "copyApp" -> copyApp(result)
            "openPack" -> {
                val open = Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("*/*")
                ask(open, PACK, result)
            }
            "clip" -> makeClip(call.arguments(), result)
            "watch" -> watch(call.argument<String>("name"), result)
            "save" -> {
                val create = Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/json")
                    .putExtra(Intent.EXTRA_TITLE, call.argument<String>("name"))
                if (ask(create, SAVE, result)) toWrite = call.argument<String>("text")
            }
            "open" -> {
                // Apps disagree about what kind of file a backup is, so offer all.
                val pick = Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("*/*")
                ask(pick, OPEN, result)
            }
            "openPhoto" -> {
                // A photo for the verse art studio, as its bytes.
                val pick = Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("image/*")
                ask(pick, PHOTO, result)
            }
            "openSound" -> {
                // A recording made elsewhere, handed on by its address: it can
                // be an hour long, so it is not read here.
                val pick = Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(if (call.arguments == "any") "*/*" else "audio/*")
                ask(pick, SOUND, result)
            }
            "tag" -> tags.write(call.arguments as? String, result)
            "tagStop" -> {
                tags.stop()
                result.success(null)
            }
            "canLock" -> result.success(lock.possible())
            "unlock" -> lock.ask(
                call.argument<String>("title") ?: "",
                call.argument<String>("subtitle") ?: "",
                result,
            )
            "allowNotifications" -> allowNotifications(result)
            "allowCall" -> allowCall(call.arguments == true, result)
            "overLock" -> {
                (activity as? MainActivity)?.overLock(call.arguments == true)
                result.success(null)
            }
            // Android 14 and later ask once whether calls may fill the lock screen.
            "fullScreenCalls" -> {
                val manager = activity.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                if (Build.VERSION.SDK_INT >= 34 && !manager.canUseFullScreenIntent()) {
                    if (call.arguments == true) {
                        try {
                            activity.startActivity(
                                Intent(android.provider.Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT)
                                    .setData(android.net.Uri.parse("package:${activity.packageName}")),
                            )
                        } catch (error: Exception) {
                            // No such page on this phone.
                        }
                    }
                    result.success(false)
                } else {
                    result.success(true)
                }
            }
            "notificationSettings" -> {
                openNotificationSettings()
                result.success(null)
            }
            "reminder" -> {
                val minutes: Int? = call.argument<Int>("minutes")
                Reminder.set(activity.applicationContext, minutes)
                result.success(null)
            }
            "alarm" -> {
                VerseAlarm.set(activity.applicationContext, call.argument<String>("plan"))
                result.success(VerseAlarm.exact(activity))
            }
            "alarmNow" -> {
                VerseAlarm.start(activity.applicationContext)
                result.success(null)
            }
            "alarmExact" -> result.success(VerseAlarm.exact(activity))
            "alarmSettings" -> {
                VerseAlarm.openSettings(activity)
                result.success(null)
            }
            "steps" -> senses.steps(result)
            "battery" -> {
                val power = activity.getSystemService(android.os.BatteryManager::class.java)
                val level = power.getIntProperty(android.os.BatteryManager.BATTERY_PROPERTY_CAPACITY)
                result.success(level.takeIf { !power.isCharging && it in 0..100 })
            }
            "here" -> senses.here(result)
            "apps" -> senses.apps(result)
            "launchApp" -> result.success(senses.launch(call.arguments as? String))
            "deedAnswer" -> result.success(RoomNotes.takeAnswer(activity.applicationContext))
            "note" -> {
                RoomNotes.set(
                    activity.applicationContext,
                    call.argument<String>("key") ?: "",
                    call.argument<Number>("at")?.toLong() ?: 0L,
                    call.argument<String>("title") ?: "",
                    call.argument<String>("words") ?: "",
                    call.argument<Number>("every")?.toInt() ?: 0,
                )
                result.success(null)
            }
            "callButton" -> {
                PersonWidget.set(
                    activity.applicationContext,
                    call.argument<String>("name") ?: "",
                    call.argument<String>("phone") ?: "",
                )
                result.success(call.argument<Boolean>("add") == true && Widgets.pin(activity, "person"))
            }
            "porch" -> {
                PorchWidget.set(
                    activity.applicationContext,
                    call.argument<Boolean>("on") == true,
                    call.argument<String>("name") ?: "",
                )
                result.success(call.argument<Boolean>("add") == true && Widgets.pin(activity, "porch"))
            }
            "nearby" -> {
                val plan = call.arguments as? String ?: "{}"
                val app = activity.applicationContext
                if (org.json.JSONObject(plan).optJSONArray("places")?.length() ?: 0 == 0) {
                    result.success(StayAway.set(app, plan))
                } else {
                    senses.always { yes -> result.success(yes && StayAway.set(app, plan)) }
                }
            }
            "allowCamera" -> allowCall(true, result, false)
            else -> result.notImplemented()
        }
    }

    // Where the phone seems to be, for lib/data/region.dart. None of these
    // needs a permission, and nothing leaves the phone.
    private fun region(): Map<String, String> {
        val phone = activity.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager
        // Some tablets without a mobile radio refuse these.
        val network = runCatching { phone?.networkCountryIso }.getOrNull()
        val sim = runCatching { phone?.simCountryIso }.getOrNull()
        return mapOf(
            "network" to network.orEmpty(),
            "sim" to sim.orEmpty(),
            "zone" to TimeZone.getDefault().id,
            "locale" to Locale.getDefault().country,
        )
    }

    private fun sharePicture(name: String?, text: String?, result: MethodChannel.Result) {
        if (name == null || !java.io.File(ShareProvider.folder(activity), name).isFile) {
            result.error("file", "No picture to send", null)
            return
        }
        val uri = ShareProvider.address(activity, name)
        val send = Intent(Intent.ACTION_SEND)
            .setType("image/png")
            .putExtra(Intent.EXTRA_STREAM, uri)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        if (text != null) send.putExtra(Intent.EXTRA_TEXT, text)
        // Carries the permission through the list of apps.
        send.clipData = ClipData.newUri(activity.contentResolver, "Verse", uri)
        val chooser = Intent.createChooser(send, null)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        activity.startActivity(chooser)
        result.success(null)
    }

    // Films a verse into the share folder, for lib/sound/clip.dart.
    private fun makeClip(plan: Map<String, Any?>?, result: MethodChannel.Result) {
        val app = activity.applicationContext
        thread(name = "clip") {
            val made = runCatching {
                val folder = ShareProvider.folder(app).apply { mkdirs() }
                Clips.make(app, plan!!, java.io.File(folder, plan["name"] as String))
            }
            activity.runOnUiThread {
                made.onSuccess { result.success(null) }.onFailure {
                    android.util.Log.w("Clips", "No video", it)
                    result.error("clip", it.message, null)
                }
            }
        }
    }

    // Plays a clip in the phone's own video player.
    private fun watch(name: String?, result: MethodChannel.Result) {
        if (name == null || !java.io.File(ShareProvider.folder(activity), name).isFile) {
            result.error("file", "No video to show", null)
            return
        }
        val view = Intent(Intent.ACTION_VIEW)
            .setDataAndType(ShareProvider.address(activity, name), "video/mp4")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        try {
            activity.startActivity(view)
            result.success(null)
        } catch (error: ActivityNotFoundException) {
            result.error("app", "No app shows videos", null)
        }
    }

    // The app's own installer, left in the share folder to be given to someone.
    // Answers the kinds of phone it runs on.
    private fun copyApp(result: MethodChannel.Result) {
        thread {
            val made = runCatching {
                val from = java.io.File(activity.applicationInfo.sourceDir)
                val folder = ShareProvider.folder(activity).apply { mkdirs() }
                val to = java.io.File(folder, "branded-4-life.apk")
                if (to.length() != from.length() || to.lastModified() < from.lastModified()) {
                    val part = java.io.File(folder, "branded-4-life.part")
                    from.copyTo(part, true)
                    part.renameTo(to)
                }
                java.util.zip.ZipFile(from).use { zip ->
                    zip.entries().asSequence().map { it.name }
                        .filter { it.startsWith("lib/") }
                        .map { it.split('/')[1] }.distinct().toList()
                }
            }
            activity.runOnUiThread {
                made.onSuccess { result.success(it) }
                    .onFailure { result.error("file", it.message, null) }
            }
        }
    }

    // A pack given by another phone, copied to where the app can read all of it.
    private fun takeIn(uri: Uri): String {
        val folder = ShareProvider.folder(activity).apply { mkdirs() }
        val to = java.io.File(folder, "given.b4lpack")
        val stream = activity.contentResolver.openInputStream(uri)
            ?: throw IOException("Could not open the file")
        stream.use { from -> to.outputStream().use { from.copyTo(it, 256 * 1024) } }
        return to.path
    }

    // A study file or a PDF left in the same folder as the verse pictures.
    private fun shareFile(name: String?, type: String?, result: MethodChannel.Result) {
        if (name == null || type == null ||
            !java.io.File(ShareProvider.folder(activity), name).isFile
        ) {
            result.error("file", "No file to send", null)
            return
        }
        val uri = ShareProvider.address(activity, name)
        val send = Intent(Intent.ACTION_SEND)
            .setType(type)
            .putExtra(Intent.EXTRA_STREAM, uri)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        send.clipData = ClipData.newUri(activity.contentResolver, name, uri)
        val chooser = Intent.createChooser(send, null)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        activity.startActivity(chooser)
        result.success(null)
    }

    private fun ask(intent: Intent, code: Int, result: MethodChannel.Result): Boolean {
        if (waiting != null) {
            result.error("busy", "Another request is open", null)
            return false
        }
        waiting = result
        return try {
            activity.startActivityForResult(intent, code)
            true
        } catch (error: ActivityNotFoundException) {
            waiting = null
            result.error("none", "No app on this phone can do that", null)
            false
        }
    }

    /** Returns false if the result is someone else's. */
    fun onActivityResult(code: Int, resultCode: Int, data: Intent?): Boolean {
        if (lock.onActivityResult(code, resultCode)) return true
        if (code != SAVE && code != OPEN && code != PHOTO && code != SOUND && code != PACK) return false
        val result = waiting ?: return true
        val text = toWrite
        waiting = null
        toWrite = null
        val uri = if (resultCode == Activity.RESULT_OK) data?.data else null
        if (uri == null) {
            result.success(if (code == SAVE) false else null)
            return true
        }
        if (code == SOUND) {
            result.success(uri.toString())
            return true
        }
        // A file kept online can be slow; stay off the main thread.
        thread {
            try {
                val answer: Any = when (code) {
                    SAVE -> write(uri, text ?: "")
                    PHOTO -> bytesOf(uri)
                    PACK -> takeIn(uri)
                    else -> read(uri)
                }
                activity.runOnUiThread { result.success(answer) }
            } catch (error: Exception) {
                activity.runOnUiThread { result.error("file", error.message, null) }
            }
        }
        return true
    }

    private fun write(uri: Uri, text: String): Boolean {
        val stream = activity.contentResolver.openOutputStream(uri, "wt")
            ?: throw IOException("Could not open the file")
        stream.use { it.write(text.toByteArray(Charsets.UTF_8)) }
        return true
    }

    private fun bytesOf(uri: Uri): ByteArray {
        val stream = activity.contentResolver.openInputStream(uri)
            ?: throw IOException("Could not open the photo")
        val bytes = ByteArrayOutputStream()
        stream.use {
            val chunk = ByteArray(64 * 1024)
            while (true) {
                val count = it.read(chunk)
                if (count < 0) break
                bytes.write(chunk, 0, count)
                if (bytes.size() > LARGEST_PHOTO) throw IOException("Too large a photo")
            }
        }
        return bytes.toByteArray()
    }

    private fun read(uri: Uri): String {
        val stream = activity.contentResolver.openInputStream(uri)
            ?: throw IOException("Could not open the file")
        val bytes = ByteArrayOutputStream()
        stream.use {
            val chunk = ByteArray(64 * 1024)
            while (true) {
                val count = it.read(chunk)
                if (count < 0) break
                bytes.write(chunk, 0, count)
                if (bytes.size() > LARGEST) throw IOException("Too large to be a backup")
            }
        }
        return bytes.toString("UTF-8")
    }

    private fun allowNotifications(result: MethodChannel.Result) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) !=
            PackageManager.PERMISSION_GRANTED
        ) {
            if (waiting != null) {
                result.error("busy", "Another request is open", null)
                return
            }
            waiting = result
            activity.requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), NOTIFY)
        } else {
            val manager = activity.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            result.success(manager.areNotificationsEnabled())
        }
    }

    /**
     * Asks for what a call needs: the microphone, the camera for video, and on
     * Android 12 and later the Bluetooth headset (calls crash without it when
     * one is paired). True when the microphone may be used. Without [sound] it
     * is the camera alone, and true when that may be used.
     */
    private fun allowCall(video: Boolean, result: MethodChannel.Result, sound: Boolean = true) {
        val want = mutableListOf<String>()
        if (sound) want += Manifest.permission.RECORD_AUDIO
        if (video) want += Manifest.permission.CAMERA
        if (sound && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) want += Manifest.permission.BLUETOOTH_CONNECT
        val missing = want.filter { activity.checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED }
        if (missing.isEmpty()) {
            result.success(true)
            return
        }
        if (waiting != null || callWaiting != null) {
            result.error("busy", "Another request is open", null)
            return
        }
        callWaiting = result
        callNeeds = if (sound) Manifest.permission.RECORD_AUDIO else Manifest.permission.CAMERA
        activity.requestPermissions(missing.toTypedArray(), CALL)
    }

    private var callWaiting: MethodChannel.Result? = null
    private var callNeeds = Manifest.permission.RECORD_AUDIO

    /** Returns false if the answer is someone else's. */
    fun onPermission(code: Int, grants: IntArray): Boolean {
        if (senses.onPermission(code, grants)) return true
        if (code == CALL) {
            val result = callWaiting ?: return true
            callWaiting = null
            result.success(activity.checkSelfPermission(callNeeds) == PackageManager.PERMISSION_GRANTED)
            return true
        }
        if (code != NOTIFY) return false
        val result = waiting ?: return true
        waiting = null
        result.success(grants.isNotEmpty() && grants[0] == PackageManager.PERMISSION_GRANTED)
        return true
    }

    private fun openNotificationSettings() {
        val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, activity.packageName)
        } else {
            Intent(
                Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:${activity.packageName}"),
            )
        }
        activity.startActivity(intent)
    }

    private companion object {
        const val SAVE = 4101
        const val OPEN = 4102
        const val PHOTO = 4103
        const val LARGEST_PHOTO = 30 * 1024 * 1024
        const val NOTIFY = 4103
        const val CALL = 4104
        const val SOUND = 4106
        const val PACK = 4107
        const val LARGEST = 5 * 1024 * 1024
    }
}
