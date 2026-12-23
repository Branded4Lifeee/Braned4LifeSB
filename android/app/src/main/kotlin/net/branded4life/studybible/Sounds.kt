package net.branded4life.studybible

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.os.Handler
import android.os.Looper
import android.os.Process
import io.flutter.FlutterInjector
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import java.io.File
import java.nio.ByteOrder
import java.util.concurrent.Executors
import kotlin.concurrent.thread
import kotlin.math.exp

/** What lib/sound/sounds.dart asks for. */
class SoundsChannel(private val context: Context) : MethodChannel.MethodCallHandler {
    override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "beds" -> Sounds.beds(
                context,
                call.argument<Map<String, Double>>("levels")!!,
                call.argument<Map<String, Double>>("loops")!!,
                call.argument<Double>("lead")!!,
                call.argument<Double>("seconds")!!,
            )
            "once" -> {
                // Answers when the sound has been heard through.
                Sounds.once(context, call.argument<String>("name")!!, call.argument<Double>("level")!!.toFloat()) {
                    result.success(null)
                }
                return
            }
            "ready" -> Sounds.ready(context, call.argument<List<String>>("names")!!)
            "stop" -> Sounds.stop()
            else -> {
                result.notImplemented()
                return
            }
        }
        result.success(null)
    }
}

/**
 * The sounds under the reading: loops that fade to the level asked for, and
 * sounds heard once, mixed into one stream beside the voice (Playback.kt or
 * the phone's own speech). They never ask for the phone's attention
 * themselves: the reading does, and Dart quiets these when it pauses.
 */
object Sounds {
    private const val RATE = 44100
    private const val BLOCK = 1024

    /** Samples in pairs, left and right. */
    private class Sound(val pcm: ShortArray)

    private class Voice(val name: String, val looped: Boolean, var target: Float, val ended: (() -> Unit)? = null) {
        var sound: Sound? = null
        var gain = 0f
        var step = 0f
        var at = 0
        var from = 0
        var to = 0
    }

    private val main = Handler(Looper.getMainLooper())
    private val decoder = Executors.newSingleThreadExecutor()

    // Everything below is touched only while holding this object's lock.
    private val kept = LinkedHashMap<String, Sound>(8, 0.75f, true)
    private val voices = ArrayList<Voice>()
    private var mixer: Thread? = null

    @Synchronized
    fun beds(context: Context, levels: Map<String, Double>, loops: Map<String, Double>, lead: Double, seconds: Double) {
        val step = (1 - exp(-3.0 / (seconds.coerceAtLeast(0.05) * RATE))).toFloat()
        for (voice in voices) {
            if (!voice.looped) continue
            voice.target = levels[voice.name]?.toFloat() ?: 0f
            voice.step = step
        }
        for ((name, level) in levels) {
            if (level <= 0 || voices.any { it.looped && it.name == name }) continue
            val voice = Voice(name, true, level.toFloat())
            voice.step = step
            voices.add(voice)
            load(context, name) { sound ->
                if (sound == null) {
                    voices.remove(voice)
                } else {
                    val end = sound.pcm.size / 2
                    voice.from = (lead * RATE).toInt().coerceIn(0, end - 1)
                    voice.to = (voice.from + ((loops[name] ?: 0.0) * RATE).toInt()).coerceIn(voice.from + 1, end)
                    voice.at = voice.from
                    voice.sound = sound
                    mix()
                }
            }
        }
    }

    @Synchronized
    fun once(context: Context, name: String, level: Float, ended: () -> Unit) {
        val voice = Voice(name, false, level, ended)
        voice.gain = level
        voices.add(voice)
        load(context, name) { sound ->
            if (sound == null) {
                if (voices.remove(voice)) main.post(ended)
            } else {
                voice.to = sound.pcm.size / 2
                voice.sound = sound
                mix()
            }
        }
    }

    @Synchronized
    fun ready(context: Context, names: List<String>) {
        for (name in names) load(context, name) {}
    }

    /** Ends everything at once, as when the app is closed. */
    @Synchronized
    fun stop() {
        for (voice in voices) voice.ended?.let { main.post(it) }
        voices.clear()
        kept.clear()
    }

    /** Calls [then], holding the lock, once the sound is in memory; null if it can't be read. */
    private fun load(context: Context, name: String, then: (Sound?) -> Unit) {
        kept[name]?.let {
            then(it)
            return
        }
        val app = context.applicationContext
        decoder.execute {
            val had = synchronized(this) { kept[name] }
            val sound = had ?: runCatching { decode(app, name) }.getOrNull()
            synchronized(this) {
                if (sound != null && had == null) {
                    kept[name] = sound
                    // Enough for the verses around this one; the rest is read again.
                    val spare = kept.keys.filter { key -> key != name && voices.none { it.name == key } }
                    for (key in spare.take((kept.size - 8).coerceAtLeast(0))) kept.remove(key)
                }
                then(sound)
            }
        }
    }

    /** A sound's samples in pairs at 44,100 a second, for a video. Slow; null if it can't be read. */
    fun pcm(context: Context, name: String): ShortArray? =
        synchronized(this) { kept[name] }?.pcm ?: runCatching { decode(context, name).pcm }.getOrNull()

    private fun decode(context: Context, name: String): Sound {
        // Fetched by lib/offline/extras.dart, or in the app.
        val fetched = File(context.filesDir, "extras/sound/$name.mp3")
        val file = if (fetched.exists()) fetched else File.createTempFile("sound", ".mp3", context.cacheDir)
        val extractor = MediaExtractor()
        var codec: MediaCodec? = null
        try {
            if (file !== fetched) {
                val key = FlutterInjector.instance().flutterLoader().getLookupKeyForAsset("assets/sounds/$name.mp3")
                context.assets.open(key).use { from -> file.outputStream().use { from.copyTo(it) } }
            }
            extractor.setDataSource(file.path)
            extractor.selectTrack(0)
            val format = extractor.getTrackFormat(0)
            val made = MediaCodec.createDecoderByType(format.getString(MediaFormat.KEY_MIME)!!)
            codec = made
            made.configure(format, null, null, 0)
            made.start()
            var pcm = ShortArray((format.getLong(MediaFormat.KEY_DURATION) * RATE / 1_000_000).toInt() * 2 + RATE)
            var size = 0
            val info = MediaCodec.BufferInfo()
            var fed = false
            while (true) {
                if (!fed) {
                    val input = made.dequeueInputBuffer(10_000)
                    if (input >= 0) {
                        val read = extractor.readSampleData(made.getInputBuffer(input)!!, 0)
                        if (read < 0) {
                            made.queueInputBuffer(input, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                            fed = true
                        } else {
                            made.queueInputBuffer(input, 0, read, extractor.sampleTime, 0)
                            extractor.advance()
                        }
                    }
                }
                val output = made.dequeueOutputBuffer(info, 10_000)
                if (output >= 0) {
                    val shorts = made.getOutputBuffer(output)!!.order(ByteOrder.nativeOrder()).asShortBuffer()
                    shorts.position(info.offset / 2)
                    val count = info.size / 2
                    if (size + count > pcm.size) pcm = pcm.copyOf((size + count) * 2)
                    shorts.get(pcm, size, count)
                    size += count
                    made.releaseOutputBuffer(output, false)
                    if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) break
                }
            }
            check(size > 2) { "Empty sound" }
            return Sound(pcm.copyOf(size))
        } finally {
            runCatching { codec?.stop() }
            codec?.release()
            extractor.release()
            if (file !== fetched) file.delete()
        }
    }

    /** Starts the thread that mixes, if it is not going. */
    private fun mix() {
        if (mixer != null) return
        mixer = thread(name = "sounds") {
            Process.setThreadPriority(Process.THREAD_PRIORITY_AUDIO)
            var track: AudioTrack? = null
            try {
                track = open()
                track.play()
                val sum = FloatArray(BLOCK * 2)
                val out = ShortArray(BLOCK * 2)
                while (true) {
                    val going = synchronized(this) {
                        fill(sum).also { if (!it) mixer = null }
                    }
                    if (!going) break
                    for (i in sum.indices) out[i] = (sum[i].coerceIn(-1f, 1f) * 32767).toInt().toShort()
                    if (track.write(out, 0, out.size) < 0) break
                }
                track.stop()
            } catch (error: Exception) {
                android.util.Log.w("Sounds", "No sound under the reading", error)
            } finally {
                track?.release()
                synchronized(this) {
                    if (mixer === Thread.currentThread()) {
                        mixer = null
                        for (voice in voices) voice.ended?.let { main.post(it) }
                        voices.clear()
                    }
                }
            }
        }
    }

    private fun open(): AudioTrack {
        val least = AudioTrack.getMinBufferSize(RATE, AudioFormat.CHANNEL_OUT_STEREO, AudioFormat.ENCODING_PCM_16BIT)
        return AudioTrack(
            AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                .build(),
            AudioFormat.Builder()
                .setSampleRate(RATE)
                .setChannelMask(AudioFormat.CHANNEL_OUT_STEREO)
                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .build(),
            maxOf(least, BLOCK * 4 * 8),
            AudioTrack.MODE_STREAM,
            0,
        )
    }

    /** Adds up the next moment of every sound; false when there is none left. */
    private fun fill(sum: FloatArray): Boolean {
        sum.fill(0f)
        val each = voices.iterator()
        while (each.hasNext()) {
            val voice = each.next()
            val pcm = voice.sound?.pcm ?: continue
            var at = voice.at
            var gain = voice.gain
            var over = false
            for (i in 0 until BLOCK) {
                if (at >= voice.to) {
                    if (!voice.looped) {
                        over = true
                        break
                    }
                    at = voice.from
                }
                gain += (voice.target - gain) * voice.step
                sum[i * 2] += pcm[at * 2] / 32768f * gain
                sum[i * 2 + 1] += pcm[at * 2 + 1] / 32768f * gain
                at++
            }
            voice.at = at
            voice.gain = gain
            if (voice.looped && voice.target == 0f && gain < 0.0005f) over = true
            if (over) {
                each.remove()
                voice.ended?.let { main.post(it) }
            }
        }
        // One still being read from the app keeps the stream open.
        return voices.isNotEmpty()
    }
}
