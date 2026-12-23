package net.branded4life.studybible

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.BroadcastReceiver
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.webkit.CookieManager
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel

/**
 * Notifications from the website (web/worker/push.ts, notes/LIVE.md). Firebase
 * passes them on and is asked for an address only once the reader turns them
 * on. Its settings are in res/values/firebase.xml.
 */
class PushChannel(private val context: Context) : MethodChannel.MethodCallHandler {
    override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "address" -> ask(result) { FirebaseMessaging.getInstance().token }
            "forget" -> ask(result) { FirebaseMessaging.getInstance().deleteToken() }
            "showing" -> {
                Push.showing = call.arguments as? String
                Push.showing?.let {
                    Push.clear(context, it)
                    Push.clear(context, "call-$it")
                }
                result.success(null)
            }
            // Signs the live pages in as the app is: a cookie only the site's
            // own server is sent, which no script can read.
            "session" -> {
                val token = call.arguments as? String
                val rest = "Path=/StudyBible/api/; Secure; HttpOnly; SameSite=Lax"
                val cookie =
                    if (token.isNullOrEmpty()) "b4l_session=; Max-Age=0; $rest" else "b4l_session=$token; $rest"
                CookieManager.getInstance().setCookie("https://branded4life.net/StudyBible/api/", cookie) {
                    result.success(null)
                }
            }
            else -> result.notImplemented()
        }
    }

    /** Google's answer, or null where the phone has no Google services. */
    private fun <T> ask(result: MethodChannel.Result, task: () -> com.google.android.gms.tasks.Task<T>) {
        try {
            task().addOnCompleteListener {
                result.success(if (it.isSuccessful) it.result as? String else null)
            }
        } catch (error: Exception) {
            result.success(null)
        }
    }
}

object Push {
    private const val CHANNEL = "together"

    /** The conversation open on the screen, which needs no notification. */
    @Volatile
    var showing: String? = null

    fun clear(context: Context, tag: String) {
        (context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager)?.cancel(tag, 1)
    }

    fun show(context: Context, data: Map<String, String>) {
        val title = data["title"] ?: return
        val open = data["open"].orEmpty()
        val tag = data["tag"] ?: open
        if (tag == showing) return
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        if (tag.startsWith("call-")) return ring(context, manager, title, data["body"].orEmpty(), open, tag)
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            manager.createNotificationChannel(
                NotificationChannel(
                    CHANNEL,
                    context.getString(R.string.push_name),
                    NotificationManager.IMPORTANCE_HIGH,
                ),
            )
            Notification.Builder(context, CHANNEL)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(context).setPriority(Notification.PRIORITY_HIGH)
        }
        // Opened as a tapped branded4life.net link would be.
        val intent = Intent(context, MainActivity::class.java)
            .setAction(Intent.ACTION_VIEW)
            .setData(Uri.parse("https://branded4life.net/StudyBible/$open"))
            .setFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP,
            )
        val tap = PendingIntent.getActivity(
            context,
            40,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        builder
            .setSmallIcon(R.drawable.ic_reminder)
            .setColor(0xFFDDB366.toInt())
            .setContentTitle(title)
            .setContentText(data["body"])
            .setStyle(Notification.BigTextStyle().bigText(data["body"]))
            .setContentIntent(tap)
            .setAutoCancel(true)
        manager.notify(tag, 1, builder.build())
    }
}

/** Someone is calling: rings like a phone call, over the lock screen, for 45 seconds. */
private fun ring(context: Context, manager: NotificationManager, title: String, body: String, open: String, tag: String) {
    val sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        manager.createNotificationChannel(
            NotificationChannel("calls", context.getString(R.string.push_calls), NotificationManager.IMPORTANCE_HIGH).apply {
                setSound(
                    sound,
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build(),
                )
                enableVibration(true)
                vibrationPattern = longArrayOf(0, 900, 600, 900, 600)
                lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            },
        )
        Notification.Builder(context, "calls")
    } else {
        @Suppress("DEPRECATION")
        Notification.Builder(context).setPriority(Notification.PRIORITY_MAX).setSound(sound)
    }
    fun opening(code: Int) = PendingIntent.getActivity(
        context,
        code,
        Intent(context, MainActivity::class.java)
            .setAction(Intent.ACTION_VIEW)
            .setData(Uri.parse("https://branded4life.net/StudyBible/$open"))
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    val decline = PendingIntent.getBroadcast(
        context,
        42,
        Intent(context, DeclineCall::class.java).putExtra("tag", tag),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    builder
        .setSmallIcon(R.drawable.ic_reminder)
        .setColor(0xFFDDB366.toInt())
        .setContentTitle(title)
        .setContentText(body)
        .setCategory(Notification.CATEGORY_CALL)
        .setVisibility(Notification.VISIBILITY_PUBLIC)
        .setContentIntent(opening(41))
        .setFullScreenIntent(opening(43), true)
        .setOngoing(true)
        .setAutoCancel(true)
        .addAction(Notification.Action.Builder(null, context.getString(R.string.push_decline), decline).build())
        .addAction(Notification.Action.Builder(null, context.getString(R.string.push_answer), opening(44)).build())
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) builder.setTimeoutAfter(45_000)
    val note = builder.build()
    note.flags = note.flags or Notification.FLAG_INSISTENT
    manager.notify(tag, 1, note)
}

/** Decline on a ringing call: stops the ringing. */
class DeclineCall : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        intent.getStringExtra("tag")?.let { Push.clear(context, it) }
    }
}

/** Hears what the website sends this phone. The app hands over a new address when it next opens. */
class PushService : FirebaseMessagingService() {
    override fun onMessageReceived(message: RemoteMessage) = Push.show(applicationContext, message.data)
}
