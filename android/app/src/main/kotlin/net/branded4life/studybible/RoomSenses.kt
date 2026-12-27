package net.branded4life.studybible

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import io.flutter.plugin.common.MethodChannel
import kotlin.concurrent.thread

/**
 * What the rooms (lib/rooms/) ask of the phone: steps walked, where it is, and
 * the apps on it. Each is asked for only when a room needs it, and none of it
 * leaves the phone.
 */
class RoomSenses(private val activity: Activity) {
    private val main = Handler(Looper.getMainLooper())
    private var asking: ((Boolean) -> Unit)? = null

    private fun may(permission: String) =
        activity.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED

    private fun ask(permissions: Array<String>, code: Int, then: (Boolean) -> Unit) {
        if (permissions.any(::may)) return then(true)
        // One question at a time.
        if (asking != null) return then(false)
        asking = then
        activity.requestPermissions(permissions, code)
    }

    /** Returns false if the answer is someone else's. */
    fun onPermission(code: Int, grants: IntArray): Boolean {
        if (code != STEPS && code != PLACE) return false
        val then = asking
        asking = null
        then?.invoke(grants.any { it == PackageManager.PERMISSION_GRANTED })
        return true
    }

    /** The steps since the phone was started; null where it cannot count them. */
    fun steps(result: MethodChannel.Result) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return StepCount.read(activity.applicationContext, main, result)
        ask(arrayOf(Manifest.permission.ACTIVITY_RECOGNITION), STEPS) { yes ->
            if (yes) StepCount.read(activity.applicationContext, main, result) else result.success(null)
        }
    }

    /** Whether the phone may say where it is while the app is closed; asks for it step by step. */
    fun always(then: (Boolean) -> Unit) {
        val app = activity.applicationContext
        if (StayAway.allowed(app)) return then(true)
        if (!may(Manifest.permission.ACCESS_FINE_LOCATION)) {
            return ask(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION), PLACE) { yes -> if (yes) always(then) else then(false) }
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return then(true)
        ask(arrayOf(Manifest.permission.ACCESS_BACKGROUND_LOCATION), PLACE) { then(StayAway.allowed(app)) }
    }

    /** Latitude and longitude, or null. */
    fun here(result: MethodChannel.Result) = ask(
        arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION),
        PLACE,
    ) { yes -> if (yes) locate(result) else result.success(null) }

    @SuppressLint("MissingPermission")
    private fun locate(result: MethodChannel.Result) {
        val places = activity.getSystemService(Context.LOCATION_SERVICE) as? LocationManager
            ?: return result.success(null)
        val fine = may(Manifest.permission.ACCESS_FINE_LOCATION)
        val ways = listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER).filter {
            (fine || it != LocationManager.GPS_PROVIDER) && runCatching { places.isProviderEnabled(it) }.getOrDefault(false)
        }
        val last = ways.mapNotNull { runCatching { places.getLastKnownLocation(it) }.getOrNull() }.maxByOrNull { it.time }
        if (ways.isEmpty()) return result.success(last?.let(::pair))
        if (last != null && System.currentTimeMillis() - last.time < 3_000 && last.accuracy <= 40f) return result.success(pair(last))
        var told = false
        // The network answers first and is a block off; the satellites get four seconds to do better.
        var rough: Location? = null
        lateinit var listener: LocationListener
        fun tell(found: Location?) {
            if (told) return
            told = true
            places.removeUpdates(listener)
            result.success(found?.let(::pair))
        }
        listener = object : LocationListener {
            override fun onLocationChanged(location: Location) { if (location.accuracy <= 40f || ways.size == 1) tell(location) else rough = location }
            override fun onProviderDisabled(provider: String) {}
            override fun onProviderEnabled(provider: String) {}
            @Deprecated("Only older phones call it, and they need it to be here.")
            override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}
        }
        for (way in ways) places.requestLocationUpdates(way, 0L, 0f, listener, Looper.getMainLooper())
        main.postDelayed({ rough?.let(::tell) }, 4_000)
        main.postDelayed({ tell(rough ?: last) }, 12_000)
    }

    private fun pair(at: Location) = mapOf("lat" to at.latitude, "lon" to at.longitude)

    /** The apps with a place in the phone's own list, by name. */
    fun apps(result: MethodChannel.Result) {
        thread(name = "apps") {
            val packages = activity.packageManager
            val open = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
            val all = runCatching {
                packages.queryIntentActivities(open, 0)
                    .filter { it.activityInfo.packageName != activity.packageName }
                    .distinctBy { it.activityInfo.packageName }
                    .map { mapOf("id" to it.activityInfo.packageName, "name" to it.loadLabel(packages).toString()) }
                    .sortedBy { it["name"]?.lowercase() }
            }.getOrDefault(emptyList())
            activity.runOnUiThread { result.success(all) }
        }
    }

    fun launch(id: String?): Boolean {
        val open = id?.let { activity.packageManager.getLaunchIntentForPackage(it) } ?: return false
        return runCatching { activity.startActivity(open) }.isSuccess
    }

    private companion object {
        const val STEPS = 4105
        const val PLACE = 4106
    }
}

/** Keeps listening once asked, because some phones count only for a listener. */
private object StepCount : SensorEventListener {
    private var latest: Int? = null
    private var listening = false
    private val waiting = mutableListOf<MethodChannel.Result>()

    fun read(context: Context, main: Handler, result: MethodChannel.Result) {
        val sensors = context.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
            ?: return result.success(null)
        val sensor = sensors.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) ?: return result.success(null)
        if (!listening) listening = sensors.registerListener(this, sensor, SensorManager.SENSOR_DELAY_NORMAL)
        latest?.let { return result.success(it) }
        waiting += result
        main.postDelayed({ if (waiting.remove(result)) result.success(latest) }, 5_000)
    }

    override fun onSensorChanged(event: SensorEvent) {
        latest = event.values[0].toInt()
        waiting.toList().also { waiting.clear() }.forEach { it.success(latest) }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}
}
