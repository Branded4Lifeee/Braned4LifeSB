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
 * where it is is never written down.
 */
object StayAway {
    const val NEAR = "net.branded4life.studybible.STAY_AWAY"
    private const val STORE = "b4l_stay_away"
    private const val CHANNEL = "stayaway"

    fun allowed(context: Context): Boolean {
        fun has(what: String) = context.checkSelfPermission(what) == PackageManager.PERMISSION_GRANTED
        return has(Manifest.permission.ACCESS_FINE_LOCATION) &&
            (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || has(Manifest.permission.ACCESS_BACKGROUND_LOCATION))
    }

    /** Takes the place of what was watched for before; [plan] holds "places" and what to say. */
    fun set(context: Context, plan: String): Boolean {
        drop(context)
        val places = JSONObject(plan).optJSONArray("places") ?: JSONArray()
        context.getSharedPreferences(STORE, Context.MODE_PRIVATE).edit().putString("plan", plan).apply()
        if (places.length() == 0) return true
        return allowed(context) && watch(context)
    }

    /** Again after a restart or an update of the app, which drop it. */
    @SuppressLint("MissingPermission")
    fun watch(context: Context): Boolean {
        if (!allowed(context)) return false
        val manager = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager ?: return false
        each(context) { i, place ->
            runCatching {
                manager.addProximityAlert(
                    place.optDouble("lat"),
                    place.optDouble("lon"),
                    place.optDouble("far", 300.0).toFloat(),
                    -1,
                    operation(context, i),
                )
            }
        }
        return true
    }

    private fun drop(context: Context) {
        val manager = context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager ?: return
        each(context) { i, _ -> runCatching { manager.removeProximityAlert(operation(context, i)) } }
    }

    private fun plan(context: Context) = runCatching {
        JSONObject(context.getSharedPreferences(STORE, Context.MODE_PRIVATE).getString("plan", null)!!)
    }.getOrNull()

    private fun each(context: Context, act: (Int, JSONObject) -> Unit) {
        val places = plan(context)?.optJSONArray("places") ?: return
        for (i in 0 until places.length()) places.optJSONObject(i)?.let { act(i, it) }
    }

    // The phone adds to it whether the place is near or left behind, so it may be changed.
    private fun operation(context: Context, i: Int): PendingIntent = PendingIntent.getBroadcast(
        context,
        i,
        Intent(context, ReminderReceiver::class.java).setAction(NEAR).setData(Uri.fromParts("near", "$i", null)),
        PendingIntent.FLAG_UPDATE_CURRENT or
            (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0),
    )

    fun onNear(context: Context, intent: Intent) {
        if (!intent.getBooleanExtra(LocationManager.KEY_PROXIMITY_ENTERING, false)) return
        val plan = plan(context) ?: return
        // Once an hour is enough, also for someone who walks along its edge.
        val store = context.getSharedPreferences(STORE, Context.MODE_PRIVATE)
        val now = System.currentTimeMillis()
        if (now - store.getLong("said", 0) < 3_600_000) return
        store.edit().putLong("said", now).apply()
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
            .setContentTitle(plan.optString("title"))
            .setContentText(words)
            .setStyle(Notification.BigTextStyle().bigText(words))
            .setContentIntent(Widgets.appIntent(context, 52, "room:calls", null))
            .setAutoCancel(true)
        val phone = plan.optString("phone")
        if (phone.isNotBlank()) {
            @Suppress("DEPRECATION")
            builder.addAction(
                Notification.Action.Builder(0, plan.optString("call"), PersonWidget.dial(context, 53, phone)).build(),
            )
        }
        manager.notify("stayaway", 1, builder.build())
    }
}
