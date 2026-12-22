package net.branded4life.studybible

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.SystemClock
import io.flutter.plugin.common.EventChannel
import kotlin.math.abs
import kotlin.math.sqrt

/**
 * Tells the thank you jar (lib/moments/thanks.dart) when the phone is shaken.
 * The sensor runs only while that page listens.
 */
class Shake(context: Context) : EventChannel.StreamHandler, SensorEventListener {
    private val sensors = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
    private var events: EventChannel.EventSink? = null
    private var quietUntil = 0L

    override fun onListen(arguments: Any?, sink: EventChannel.EventSink) {
        events = sink
        val sensor = sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER) ?: return
        sensors.registerListener(this, sensor, SensorManager.SENSOR_DELAY_UI)
    }

    override fun onCancel(arguments: Any?) {
        sensors.unregisterListener(this)
        events = null
    }

    override fun onSensorChanged(event: SensorEvent) {
        val (x, y, z) = event.values
        val push = abs(sqrt(x * x + y * y + z * z) - SensorManager.GRAVITY_EARTH)
        val now = SystemClock.elapsedRealtime()
        if (push < HARD || now < quietUntil) return
        quietUntil = now + 1500
        events?.success(null)
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit

    private companion object {
        /** Beyond gravity, in metres a second squared: a shake, not a step. */
        const val HARD = 12f
    }
}
