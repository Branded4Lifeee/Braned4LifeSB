package net.branded4life.studybible

import android.Manifest
import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.location.LocationManager
import android.net.Uri
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject

/**
 * "Places to stay away from": the phone itself says when one of them is near
 * (web/src/rooms/pages/Places.svelte). The places never leave the phone, and
 * where it is is never written down. The standing stones (Stones.svelte) are a
 * second list, kept apart from the first.
 */
object StayAway {
    const val NEAR = "net.branded4life.studybible.STAY_AWAY"
    private const val STORE = "b4l_stay_away"
    private const val CHANNEL = "stayaway"
    private const val STONES = "stones"
    private val KINDS = listOf("near", STONES)

    fun allowed(context: Context): Boolean {
        fun has(what: String) = context.checkSelfPermission(what) == PackageManager.PERMISSION_GRANTED
        return has(Manifest.permission.ACCESS_FINE_LOCATION) &&
            (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || has(Manifest.permission.ACCESS_BACKGROUND_LOCATION))
    }

    /** Takes the place of what was watched for before; [plan] holds "places" and what to say. */
    fun set(context: Context, plan: String): Boolean {
        val kind = if (JSONObject(plan).optString("kind") == STONES) STONES else "near"
        drop(context, kind)
        val places = JSONObject(plan).optJSONArray("places") ?: JSONArray()
        context.getSharedPreferences(STORE, Context.MODE_PRIVATE).edit().putString(slot(kind), plan).apply()
        if (places.length() == 0) return true
        return allowed(context) && watch(context)
    }

    /** Again after a restart or an update of the app, which drop it. */
    @SuppressLint("MissingPermission")
    fun watch(context: Context): Boolean {
        if (!allowed(context)) return false
        val manager = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager ?: return false
        for (kind in KINDS) {
            each(context, kind) { i, place ->
                runCatching {
                    manager.addProximityAlert(
                        place.optDouble("lat"),
                        place.optDouble("lon"),
                        place.optDouble("far", 300.0).toFloat(),
                        -1,
                        operation(context, kind, i),
                    )
                }
            }
        }
        return true
    }

    private fun slot(kind: String) = if (kind == STONES) "plan-stones" else "plan"

    private fun drop(context: Context, kind: String) {
        val manager = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager ?: return
        each(context, kind) { i, _ -> runCatching { manager.removeProximityAlert(operation(context, kind, i)) } }
    }

    private fun plan(context: Context, kind: String) = runCatching {
        JSONObject(context.getSharedPreferences(STORE, Context.MODE_PRIVATE).getString(slot(kind), null)!!)
    }.getOrNull()

    private fun each(context: Context, kind: String, act: (Int, JSONObject) -> Unit) {
        val places = plan(context, kind)?.optJSONArray("places") ?: return
        for (i in 0 until places.length()) places.optJSONObject(i)?.let { act(i, it) }
    }

    // The phone adds to it whether the place is near or left behind, so it may be changed.
    private fun operation(context: Context, kind: String, i: Int): PendingIntent = PendingIntent.getBroadcast(
        context,
        if (kind == STONES) 10_000 + i else i,
        Intent(context, ReminderReceiver::class.java).setAction(NEAR).setData(Uri.fromParts(kind, "$i", null)),
        PendingIntent.FLAG_UPDATE_CURRENT or
            (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0),
    )

    fun onNear(context: Context, intent: Intent) {
        if (!intent.getBooleanExtra(LocationManager.KEY_PROXIMITY_ENTERING, false)) return
        val kind = if (intent.data?.scheme == STONES) STONES else "near"
        val plan = plan(context, kind) ?: return
        val stone = kind == STONES
        val place = intent.data?.schemeSpecificPart?.toIntOrNull()?.let { plan.optJSONArray("places")?.optJSONObject(it) }
        // Once an hour is enough, also for someone who walks along its edge.
        val store = context.getSharedPreferences(STORE, Context.MODE_PRIVATE)
        val now = System.currentTimeMillis()
        val said = if (stone) "said-${place?.optString("id")}" else "said"
        if (now - store.getLong(said, 0) < (if (stone) 12 else 1) * 3_600_000L) return
        store.edit().putLong(said, now).apply()
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            manager.createNotificationChannel(
                NotificationChannel(CHANNEL, context.getString(R.string.stay_away_name), NotificationManager.IMPORTANCE_HIGH),
            )
            Notification.Builder(context, CHANNEL)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(context).setPriority(Notification.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_ALL)
        }
        val words = plan.optString("words")
        builder.setSmallIcon(R.drawable.ic_reminder)
            .setColor(0xFFC93A20.toInt())
            .setContentTitle(if (stone) place?.optString("name") else plan.optString("title"))
            .setContentText(words)
            .setStyle(Notification.BigTextStyle().bigText(words))
            .setContentIntent(if (stone) Widgets.appIntent(context, 55, "room:stones", null) else Widgets.appIntent(context, 52, "room:calls", null))
            .setAutoCancel(true)
        val phone = plan.optString("phone")
        if (phone.isNotBlank()) {
            @Suppress("DEPRECATION")
            builder.addAction(
                Notification.Action.Builder(0, plan.optString("call"), PersonWidget.dial(context, 53, phone)).build(),
            )
        }
        manager.notify(kind, 1, builder.build())
    }
}
