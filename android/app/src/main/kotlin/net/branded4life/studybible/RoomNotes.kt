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
import java.util.Calendar

/**
 * Single notes at a time to come, for the rooms (lib/rooms/): a letter that
 * opens, an hour of a fast, a hard date. Each has a key, so that it can be
 * moved or called off.
 */
object RoomNotes {
    const val DUE = "net.branded4life.studybible.ROOM_NOTE"
    const val ANSWER = "net.branded4life.studybible.DEED_ANSWER"

    /** The evening's question of Do one thing, which can be answered in place. */
    private const val DEED = "deed"
    private const val STORE = "b4l_room_notes"
    private const val ANSWERS = "b4l_deed_answer"
    private const val CHANNEL = "reading"

    /** Between the texts of a note that says something else each time it comes. */
    private const val NEXT = '\u001e'

    /** Without a [title], or in the past, the note of that [key] is called off. It comes again [every] so many days. */
    fun set(context: Context, key: String, at: Long, title: String, words: String, every: Int = 0) {
        val store = context.getSharedPreferences(STORE, Context.MODE_PRIVATE).edit()
        if (title.isBlank() || at <= System.currentTimeMillis()) {
            store.remove(key).apply()
            alarms(context)?.cancel(operation(context, key))
            return
        }
        store.putString(key, JSONObject().put("at", at).put("title", title).put("words", words).put("every", every).toString()).apply()
        schedule(context, key, at)
    }

    /** Sets them all again: restarts and clock changes drop them. */
    fun scheduleAll(context: Context) {
        for (key in context.getSharedPreferences(STORE, Context.MODE_PRIVATE).all.keys) {
            read(context, key)?.let { schedule(context, key, it.optLong("at")) }
        }
    }

    /** The first text goes to the end of the line. */
    private fun turned(words: String) =
        if (NEXT in words) words.substringAfter(NEXT) + NEXT + words.substringBefore(NEXT) else words

    fun onDue(context: Context, intent: Intent) {
        val key = intent.data?.schemeSpecificPart ?: return
        val note = read(context, key) ?: return
        context.getSharedPreferences(STORE, Context.MODE_PRIVATE).edit().remove(key).apply()
        val every = note.optInt("every")
        if (every > 0) {
            // By the calendar, so that it keeps its hour when the clocks change.
            val next = Calendar.getInstance().apply { timeInMillis = note.optLong("at") }
            do next.add(Calendar.DAY_OF_YEAR, every) while (next.timeInMillis <= System.currentTimeMillis())
            set(context, key, next.timeInMillis, note.optString("title"), turned(note.optString("words")), every)
        }
        // The call: it rings as a real one does, and opens on its page.
        if (key.startsWith("ring.")) {
            return Push.show(
                context,
                mapOf(
                    "title" to note.optString("title"),
                    "body" to note.optString("words"),
                    "tag" to "call-verse",
                    "open" to "world/thecall?call=verse#ring",
                ),
            )
        }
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
        val words = note.optString("words").substringBefore(NEXT)
        builder
            .setSmallIcon(R.drawable.ic_reminder)
            .setColor(0xFF2B4A9B.toInt())
            .setContentTitle(note.optString("title"))
            .setContentText(words)
            .setStyle(Notification.BigTextStyle().bigText(words))
            .setContentIntent(Widgets.appIntent(context, 11, "today", null))
            .setAutoCancel(true)
        // What a paired watch shows (daily/onwatch): with the rider's button, which rings on the phone.
        if (key.startsWith("watch.")) {
            val down = Intent(context, MainActivity::class.java)
                .setAction(Intent.ACTION_VIEW)
                .setData(Uri.parse("https://branded4life.net/StudyBible/riders/riderdown?call=down#down"))
                .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            val tapped = PendingIntent.getActivity(
                context,
                24,
                down,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
            @Suppress("DEPRECATION")
            builder.addAction(Notification.Action.Builder(0, context.getString(R.string.rider_down), tapped).build())
        }
        if (key == DEED) {
            answer(context, builder, "done", R.string.deed_done, 21, note)
            answer(context, builder, "tomorrow", R.string.deed_tomorrow, 22, note)
            answer(context, builder, "drop", R.string.deed_drop, 23, note)
        }
        manager.notify(key, 1, builder.build())
    }

    private fun answer(
        context: Context,
        builder: Notification.Builder,
        what: String,
        label: Int,
        code: Int,
        note: JSONObject,
    ) {
        val tapped = PendingIntent.getBroadcast(
            context,
            code,
            Intent(context, ReminderReceiver::class.java).setAction(ANSWER)
                .putExtra("answer", what)
                .putExtra("title", note.optString("title"))
                .putExtra("words", note.optString("words")),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        @Suppress("DEPRECATION")
        builder.addAction(Notification.Action.Builder(0, context.getString(label), tapped).build())
    }

    /** Keeps the answer until the app is next open; Tomorrow asks again then. */
    fun onAnswer(context: Context, intent: Intent) {
        val answer = intent.getStringExtra("answer") ?: return
        val now = System.currentTimeMillis()
        context.getSharedPreferences(ANSWERS, Context.MODE_PRIVATE).edit()
            .putString("answer", answer).putLong("at", now).apply()
        (context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager)?.cancel(DEED, 1)
        if (answer == "tomorrow") {
            val at = Calendar.getInstance().apply { add(Calendar.DAY_OF_YEAR, 1) }.timeInMillis
            set(context, DEED, at, intent.getStringExtra("title") ?: "", intent.getStringExtra("words") ?: "")
        }
    }

    /** What was answered, and when; only once. */
    fun takeAnswer(context: Context): Map<String, Any>? {
        val store = context.getSharedPreferences(ANSWERS, Context.MODE_PRIVATE)
        val answer = store.getString("answer", null) ?: return null
        val at = store.getLong("at", 0)
        store.edit().clear().apply()
        return mapOf("answer" to answer, "at" to at)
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
