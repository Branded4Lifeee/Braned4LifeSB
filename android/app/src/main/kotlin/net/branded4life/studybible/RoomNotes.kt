package net.branded4life.studybible

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import org.json.JSONObject

/**
 * Single notes at a time to come, for the rooms (lib/rooms/): a letter that
 * opens, an hour of a fast, a hard date. Each has a key, so that it can be
 * moved or called off.
 */
object RoomNotes {
    const val DUE = "net.branded4life.studybible.ROOM_NOTE"
    private const val STORE = "b4l_room_notes"
    private const val CHANNEL = "reading"

    /** Without a [title], or in the past, the note of that [key] is called off. */
    fun set(context: Context, key: String, at: Long, title: String, words: String) {
        val store = context.getSharedPreferences(STORE, Context.MODE_PRIVATE).edit()
        if (title.isBlank() || at <= System.currentTimeMillis()) {
            store.remove(key).apply()
            alarms(context)?.cancel(operation(context, key))
            return
        }
        store.putString(key, JSONObject().put("at", at).put("title", title).put("words", words).toString()).apply()
        schedule(context, key, at)
    }

    /** Sets them all again: restarts and clock changes drop them. */
    fun scheduleAll(context: Context) {
        for (key in context.getSharedPreferences(STORE, Context.MODE_PRIVATE).all.keys) {
            read(context, key)?.let { schedule(context, key, it.optLong("at")) }
        }
    }

    fun onDue(context: Context, intent: Intent) {
        val key = intent.data?.schemeSpecificPart ?: return
        val note = read(context, key) ?: return
        context.getSharedPreferences(STORE, Context.MODE_PRIVATE).edit().remove(key).apply()
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            manager.createNotificationChannel(
                NotificationChannel(
                    CHANNEL,
                    context.getString(R.string.reminder_name),
                    NotificationManager.IMPORTANCE_DEFAULT,
                ),
            )
            Notification.Builder(context, CHANNEL)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(context)
        }
        val words = note.optString("words")
        builder
            .setSmallIcon(R.drawable.ic_reminder)
            .setColor(0xFF2B4A9B.toInt())
            .setContentTitle(note.optString("title"))
            .setContentText(words)
            .setStyle(Notification.BigTextStyle().bigText(words))
            .setContentIntent(Widgets.appIntent(context, 11, "today", null))
            .setAutoCancel(true)
        manager.notify(key, 1, builder.build())
    }

    private fun read(context: Context, key: String): JSONObject? = runCatching {
        JSONObject(context.getSharedPreferences(STORE, Context.MODE_PRIVATE).getString(key, null)!!)
    }.getOrNull()

    private fun alarms(context: Context) = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager

    private fun operation(context: Context, key: String): PendingIntent = PendingIntent.getBroadcast(
        context,
        2,
        Intent(context, ReminderReceiver::class.java).setAction(DUE).setData(Uri.fromParts("note", key, null)),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

    private fun schedule(context: Context, key: String, at: Long) {
        val alarms = alarms(context) ?: return
        if (VerseAlarm.exact(context)) {
            alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, operation(context, key))
        } else {
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, operation(context, key))
        }
    }
}
