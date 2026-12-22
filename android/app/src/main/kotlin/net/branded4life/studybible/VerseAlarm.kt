package net.branded4life.studybible

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import android.speech.tts.TextToSpeech
import io.flutter.FlutterInjector
import org.json.JSONObject
import java.io.File
import java.util.Calendar
import java.util.Locale

/**
 * The verse alarm (lib/sound/alarm_page.dart): birdsong that slowly grows, then
 * a morning verse read over it. Dart hands over what to say, with where each
 * verse is in a recording already on the phone; one with no recording is said
 * by the phone's own voice, so the alarm needs neither the app nor a connection.
 */
object VerseAlarm {
    private const val STORE = "b4l_alarm"
    private const val KEY = "plan"
    const val DUE = "net.branded4life.studybible.ALARM_DUE"
    private const val SNOOZE_MINUTES = 9

    /** {minutes, days: [1 to 7, Monday first], entries, title, stop, snooze}, or null to turn it off. */
    fun set(context: Context, plan: String?) {
        val edit = context.getSharedPreferences(STORE, Context.MODE_PRIVATE).edit()
        if (plan == null) edit.remove(KEY) else edit.putString(KEY, plan)
        edit.apply()
        schedule(context)
    }

    fun plan(context: Context): JSONObject? =
        context.getSharedPreferences(STORE, Context.MODE_PRIVATE).getString(KEY, null)
            ?.let { runCatching { JSONObject(it) }.getOrNull() }

    /** Whether the phone lets this app ring exactly on time. */
    fun exact(context: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
        return (context.getSystemService(Context.ALARM_SERVICE) as AlarmManager).canScheduleExactAlarms()
    }

    /** Sets, moves or cancels the alarm to match what is saved. */
    fun schedule(context: Context) {
        val alarms = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
        val at = plan(context)?.let { next(it) }
        if (at == null) alarms.cancel(due(context, 1)) else ring(context, alarms, at, 1)
    }

    fun snooze(context: Context) {
        val alarms = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
        // Beside the daily one, so that it does not put that off.
        ring(context, alarms, System.currentTimeMillis() + SNOOZE_MINUTES * 60_000L, 2)
    }

    private fun ring(context: Context, alarms: AlarmManager, at: Long, code: Int) {
        val show = Widgets.appIntent(context, 11, "today", null)
        if (exact(context)) {
            alarms.setAlarmClock(AlarmManager.AlarmClockInfo(at, show), due(context, code))
        } else {
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, due(context, code))
        }
    }

    private fun due(context: Context, code: Int) = PendingIntent.getBroadcast(
        context,
        code,
        Intent(context, ReminderReceiver::class.java).setAction(DUE),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

    private fun next(plan: JSONObject): Long? {
        val minutes = plan.optInt("minutes", -1)
        val days = plan.optJSONArray("days") ?: return null
        val chosen = (0 until days.length()).map { days.optInt(it) }.toSet()
        if (minutes < 0 || chosen.isEmpty()) return null
        val time = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, minutes / 60)
            set(Calendar.MINUTE, minutes % 60)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        repeat(8) {
            // Calendar counts from Sunday, 1; the plan from Monday, 1.
            val day = (time.get(Calendar.DAY_OF_WEEK) + 5) % 7 + 1
            if (day in chosen && time.timeInMillis > System.currentTimeMillis()) return time.timeInMillis
            time.add(Calendar.DAY_OF_YEAR, 1)
        }
        return null
    }

    fun onDue(context: Context) {
        if (plan(context) != null) start(context)
        schedule(context)
    }

    fun start(context: Context) {
        val service = Intent(context, AlarmService::class.java)
        runCatching {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(service)
            } else {
                context.startService(service)
            }
        }.onFailure { android.util.Log.w("VerseAlarm", "The alarm could not ring", it) }
    }

    /** The phone's page that allows exact alarms. */
    fun openSettings(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return
        val page = Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:${context.packageName}"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        runCatching { context.startActivity(page) }
    }
}

/** Rings: the birds, the verse, and the notification that stops them. */
class AlarmService : Service() {
    private val main = Handler(Looper.getMainLooper())
    private var birds: MediaPlayer? = null
    private var voice: MediaPlayer? = null
    private var speech: TextToSpeech? = null
    private var awake: PowerManager.WakeLock? = null
    private var level = 0f
    private var entry: JSONObject? = null

    private val sound = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ALARM)
        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
        .build()

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val plan = VerseAlarm.plan(this)
        val entries = plan?.optJSONArray("entries")
        if (entries != null && entries.length() > 0) {
            val calendar = Calendar.getInstance()
            entry = entries.optJSONObject(calendar.get(Calendar.DAY_OF_YEAR) % entries.length())
        }
        // Android requires this promptly after every start.
        val notification = notification(plan)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
        } else {
            startForeground(ID, notification)
        }
        when (intent?.action) {
            SNOOZE -> {
                VerseAlarm.snooze(this)
                end()
            }
            STOP -> end()
            else -> if (birds == null) ring()
        }
        return START_NOT_STICKY
    }

    private fun ring() {
        val lock = (getSystemService(Context.POWER_SERVICE) as PowerManager)
            .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "b4l:alarm")
        lock.acquire(LONGEST + 60_000L)
        awake = lock
        try {
            val key = FlutterInjector.instance().flutterLoader().getLookupKeyForAsset("assets/sounds/birds.mp3")
            val file = File(cacheDir, "alarm.mp3")
            assets.open(key).use { from -> file.outputStream().use { from.copyTo(it) } }
            birds = MediaPlayer().apply {
                setAudioAttributes(sound)
                setDataSource(file.path)
                isLooping = true
                setVolume(0f, 0f)
                prepare()
                start()
            }
        } catch (error: Exception) {
            android.util.Log.w("VerseAlarm", "No birds", error)
        }
        main.post(grow)
        main.postDelayed(say, 12_000)
        main.postDelayed({ end() }, LONGEST)
    }

    /** From nothing to full over half a minute. */
    private val grow = object : Runnable {
        override fun run() {
            level = (level + 0.01f).coerceAtMost(1f)
            val quiet = if (voice != null) 0.35f else 1f
            runCatching { birds?.setVolume(level * quiet, level * quiet) }
            main.postDelayed(this, 300)
        }
    }

    private val say = object : Runnable {
        override fun run() {
            val now = entry
            if (now != null && !recorded(now)) speak(now.optString("text"))
            main.postDelayed(this, 45_000)
        }
    }

    /** Plays the verse out of its chapter's recording; false if that is gone. */
    private fun recorded(now: JSONObject): Boolean {
        val path = now.optString("path")
        if (path.isEmpty() || !File(path).exists()) return false
        return runCatching {
            val player = MediaPlayer()
            player.setAudioAttributes(sound)
            player.setDataSource(path)
            player.prepare()
            player.seekTo(now.getInt("start"))
            player.start()
            voice = player
            main.postDelayed({
                if (voice === player) voice = null
                player.release()
            }, (now.getInt("end") - now.getInt("start") + 300).toLong())
        }.isSuccess
    }

    private fun speak(text: String) {
        if (text.isEmpty()) return
        val ready = speech
        if (ready != null) {
            ready.speak(text, TextToSpeech.QUEUE_FLUSH, Bundle(), "verse")
            return
        }
        speech = TextToSpeech(applicationContext) { status ->
            val made = speech
            if (status == TextToSpeech.SUCCESS && made != null) {
                made.setAudioAttributes(sound)
                made.language = Locale.US
                made.setSpeechRate(0.85f)
                made.speak(text, TextToSpeech.QUEUE_FLUSH, Bundle(), "verse")
            }
        }
    }

    private fun end() {
        @Suppress("DEPRECATION")
        stopForeground(true)
        stopSelf()
    }

    override fun onDestroy() {
        main.removeCallbacksAndMessages(null)
        birds?.release()
        birds = null
        voice?.release()
        voice = null
        speech?.shutdown()
        speech = null
        awake?.let { if (it.isHeld) it.release() }
        super.onDestroy()
    }

    private fun notification(plan: JSONObject?): Notification {
        val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val title = plan?.optString("title").orEmpty()
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            manager.createNotificationChannel(
                NotificationChannel(CHANNEL, title.ifEmpty { "Verse alarm" }, NotificationManager.IMPORTANCE_HIGH).apply {
                    // The service makes the sound itself.
                    setSound(null, null)
                },
            )
            Notification.Builder(this, CHANNEL)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this).setPriority(Notification.PRIORITY_HIGH)
        }
        val text = entry?.optString("text").orEmpty()
        builder
            .setSmallIcon(R.drawable.ic_reminder)
            .setColor(0xFF2B4A9B.toInt())
            .setCategory(Notification.CATEGORY_ALARM)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setContentTitle(entry?.optString("ref")?.ifEmpty { title } ?: title)
            .setContentText(text)
            .setStyle(Notification.BigTextStyle().bigText(text))
            .setContentIntent(Widgets.appIntent(this, 11, "today", null))
            .setOngoing(true)
        for ((action, label) in listOf(STOP to plan?.optString("stop"), SNOOZE to plan?.optString("snooze"))) {
            builder.addAction(
                Notification.Action.Builder(
                    null,
                    label.orEmpty().ifEmpty { action.substringAfterLast('.') },
                    PendingIntent.getService(
                        this,
                        action.hashCode(),
                        Intent(this, AlarmService::class.java).setAction(action),
                        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
                    ),
                ).build(),
            )
        }
        return builder.build()
    }

    companion object {
        private const val ID = 7
        private const val CHANNEL = "alarm"
        private const val LONGEST = 10 * 60_000L
        private const val STOP = "net.branded4life.studybible.STOP"
        private const val SNOOZE = "net.branded4life.studybible.SNOOZE"
    }
}
