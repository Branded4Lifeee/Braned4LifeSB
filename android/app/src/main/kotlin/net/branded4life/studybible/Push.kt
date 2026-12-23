package net.branded4life.studybible

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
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
                Push.showing?.let { Push.clear(context, it) }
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

/** Hears what the website sends this phone. The app hands over a new address when it next opens. */
class PushService : FirebaseMessagingService() {
    override fun onMessageReceived(message: RemoteMessage) = Push.show(applicationContext, message.data)
}
