package net.branded4life.studybible

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.Shader
import android.graphics.Typeface
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMuxer
import android.opengl.EGL14
import android.opengl.EGLConfig
import android.opengl.EGLExt
import android.opengl.GLES20
import android.opengl.GLUtils
import android.view.Surface
import io.flutter.FlutterInjector
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.exp
import kotlin.math.min
import kotlin.math.max
import kotlin.math.sin

/**
 * Makes the videos of "Clip that" and "Verse to reel": the words of a reading
 * lighting up over an engraving, with the voice and the sounds of the place.
 * lib/sound/clip.dart decides what is heard and seen when; the website draws
 * the same thing in web/src/lib/sound/clip.ts.
 */
object Clips {
    private const val RATE = 44100
    private const val FPS = 30
    private const val WAIT = 10_000L

    private class Word(val text: String, val at: Double)
    private class Page(val from: Double, val words: List<Word>)
    private class Packet(val bytes: ByteArray, val time: Long, val flags: Int)

    /** Writes the video to [out]. Slow: never on the main thread. */
    @Suppress("UNCHECKED_CAST")
    fun make(context: Context, plan: Map<String, Any?>, out: File) {
        val length = plan["length"] as Double
        val width = plan["width"] as Int
        val height = plan["height"] as Int
        val pages = (plan["pages"] as List<Map<String, Any?>>).map { page ->
            Page(
                page["from"] as Double,
                (page["words"] as List<List<Any?>>).map { Word(it[0] as String, it[1] as Double) },
            )
        }
        val (packets, format) = encodeSound(mix(context, plan, length))
        val picture = (plan["picture"] as? ByteArray)?.let { BitmapFactory.decodeByteArray(it, 0, it.size) }
        val part = File(out.path + ".part")
        try {
            film(context, part, width, height, length, pages, plan["ref"] as String, picture, packets, format)
            check(part.renameTo(out)) { "Not kept" }
        } finally {
            picture?.recycle()
            part.delete()
        }
    }

    // What is heard.

    @Suppress("UNCHECKED_CAST")
    private fun mix(context: Context, plan: Map<String, Any?>, length: Double): ShortArray {
        val frames = (length * RATE).toInt()
        val sum = FloatArray(frames * 2)
        voice(plan["voice"] as String, plan["start"] as Double, sum)
        val lead = plan["lead"] as Double
        val loops = plan["loops"] as Map<String, Double>
        for ((name, levels) in plan["beds"] as Map<String, List<List<Double>>>) {
            val pcm = Sounds.pcm(context, name) ?: continue
            val end = pcm.size / 2
            val from = (lead * RATE).toInt().coerceIn(0, end - 1)
            val to = (from + ((loops[name] ?: 0.0) * RATE).toInt()).coerceIn(from + 1, end)
            var at = from
            var gain = 0f
            var next = 0
            var target = 0f
            var step = 0f
            val fade = frames - RATE
            for (i in 0 until frames) {
                while (next < levels.size && i >= levels[next][0] * RATE) {
                    target = levels[next][1].toFloat()
                    step = (1 - exp(-1.0 / ((if (next == 0) 0.25 else 0.8) * RATE))).toFloat()
                    next++
                }
                if (i == fade) {
                    target = 0f
                    step = (1 - exp(-1.0 / (0.3 * RATE))).toFloat()
                }
                gain += (target - gain) * step
                sum[i * 2] += pcm[at * 2] / 32768f * gain
                sum[i * 2 + 1] += pcm[at * 2 + 1] / 32768f * gain
                if (++at >= to) at = from
            }
        }
        for ((name, time, level) in plan["hits"] as List<List<Any>>) {
            val pcm = Sounds.pcm(context, name as String) ?: continue
            val begin = ((time as Double) * RATE).toInt()
            val gain = (level as Double).toFloat()
            for (i in 0 until min(pcm.size / 2, frames - begin)) {
                sum[(begin + i) * 2] += pcm[i * 2] / 32768f * gain
                sum[(begin + i) * 2 + 1] += pcm[i * 2 + 1] / 32768f * gain
            }
        }
        return ShortArray(sum.size) { (sum[it].coerceIn(-1f, 1f) * 32767).toInt().toShort() }
    }

    /** Adds the recording from [start] seconds, brought to our rate. */
    private fun voice(path: String, start: Double, sum: FloatArray) {
        val extractor = MediaExtractor()
        var codec: MediaCodec? = null
        try {
            extractor.setDataSource(path)
            val track = (0 until extractor.trackCount).first {
                extractor.getTrackFormat(it).getString(MediaFormat.KEY_MIME)!!.startsWith("audio/")
            }
            extractor.selectTrack(track)
            val format = extractor.getTrackFormat(track)
            extractor.seekTo((start * 1_000_000).toLong(), MediaExtractor.SEEK_TO_PREVIOUS_SYNC)
            val made = MediaCodec.createDecoderByType(format.getString(MediaFormat.KEY_MIME)!!)
            codec = made
            made.configure(format, null, null, 0)
            made.start()
            var rate = format.getInteger(MediaFormat.KEY_SAMPLE_RATE)
            var channels = format.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
            val frames = sum.size / 2
            val info = MediaCodec.BufferInfo()
            var fed = false
            var last = 0f
            // Our next sample, and the recording's, counted from [start].
            var to = 0
            var heard: Long? = null
            while (to < frames) {
                if (!fed) {
                    val input = made.dequeueInputBuffer(WAIT)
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
                val output = made.dequeueOutputBuffer(info, WAIT)
                if (output == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                    rate = made.outputFormat.getInteger(MediaFormat.KEY_SAMPLE_RATE)
                    channels = made.outputFormat.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
                } else if (output >= 0) {
                    val shorts = made.getOutputBuffer(output)!!.order(ByteOrder.nativeOrder()).asShortBuffer()
                    val offset = info.offset / 2
                    val count = info.size / 2 / channels
                    // Counted from the first piece, whose time the file tells.
                    var at = heard ?: ((info.presentationTimeUs / 1_000_000.0 - start) * rate).toLong()
                    for (i in 0 until count) {
                        var now = 0f
                        for (c in 0 until channels) now += shorts.get(offset + i * channels + c) / 32768f
                        now /= channels
                        while (to < frames) {
                            val want = to.toDouble() * rate / RATE
                            if (want > at) break
                            if (want > at - 1) {
                                val between = (want - (at - 1)).toFloat()
                                val value = last + (now - last) * between
                                sum[to * 2] += value
                                sum[to * 2 + 1] += value
                            }
                            to++
                        }
                        last = now
                        at++
                    }
                    if (count > 0) heard = at
                    made.releaseOutputBuffer(output, false)
                    if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) break
                }
            }
            check(to > 0) { "Nothing heard" }
        } finally {
            runCatching { codec?.stop() }
            codec?.release()
            extractor.release()
        }
    }

    private fun encodeSound(pcm: ShortArray): Pair<List<Packet>, MediaFormat> {
        val format = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_AAC, RATE, 2)
        format.setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC)
        format.setInteger(MediaFormat.KEY_BIT_RATE, 160_000)
        val codec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC)
        try {
            codec.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
            codec.start()
            val packets = ArrayList<Packet>()
            val info = MediaCodec.BufferInfo()
            var made: MediaFormat? = null
            var at = 0
            var fed = false
            while (true) {
                if (!fed) {
                    val input = codec.dequeueInputBuffer(WAIT)
                    if (input >= 0) {
                        val buffer = codec.getInputBuffer(input)!!.order(ByteOrder.nativeOrder())
                        buffer.clear()
                        // Whole pairs, left and right.
                        val count = min(buffer.remaining() / 4 * 2, pcm.size - at)
                        buffer.asShortBuffer().put(pcm, at, count)
                        val time = at / 2 * 1_000_000L / RATE
                        at += count
                        fed = at >= pcm.size
                        codec.queueInputBuffer(input, 0, count * 2, time, if (fed) MediaCodec.BUFFER_FLAG_END_OF_STREAM else 0)
                    }
                }
                val output = codec.dequeueOutputBuffer(info, WAIT)
                if (output == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                    made = codec.outputFormat
                } else if (output >= 0) {
                    packet(codec, output, info)?.let(packets::add)
                    codec.releaseOutputBuffer(output, false)
                    if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) break
                }
            }
            return packets to made!!
        } finally {
            runCatching { codec.stop() }
            codec.release()
        }
    }

    /** What the encoder made, or null for its settings, which go in the file's head. */
    private fun packet(codec: MediaCodec, index: Int, info: MediaCodec.BufferInfo): Packet? {
        if (info.size == 0 || info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG != 0) return null
        val buffer = codec.getOutputBuffer(index)!!
        buffer.position(info.offset)
        val bytes = ByteArray(info.size)
        buffer.get(bytes)
        return Packet(bytes, info.presentationTimeUs, info.flags and MediaCodec.BUFFER_FLAG_KEY_FRAME)
    }

    // What is seen.

    private fun film(
        context: Context,
        out: File,
        width: Int,
        height: Int,
        length: Double,
        pages: List<Page>,
        ref: String,
        picture: Bitmap?,
        sound: List<Packet>,
        soundFormat: MediaFormat,
    ) {
        val format = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, width, height)
        format.setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface)
        format.setInteger(MediaFormat.KEY_BIT_RATE, 6_000_000)
        format.setInteger(MediaFormat.KEY_FRAME_RATE, FPS)
        format.setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1)
        val codec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC)
        var surface: Surface? = null
        var stage: Stage? = null
        var muxer: MediaMuxer? = null
        try {
            codec.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
            surface = codec.createInputSurface()
            codec.start()
            stage = Stage(surface, width, height)
            val writer = MediaMuxer(out.path, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
            muxer = writer
            val info = MediaCodec.BufferInfo()
            var filmTrack = -1
            var soundTrack = -1
            var said = 0
            fun write(track: Int, packet: Packet) {
                info.set(0, packet.bytes.size, packet.time, packet.flags)
                writer.writeSampleData(track, ByteBuffer.wrap(packet.bytes), info)
            }
            // Takes what the encoder has made; to the very end if [all].
            fun drain(all: Boolean) {
                while (true) {
                    val output = codec.dequeueOutputBuffer(info, if (all) WAIT else 0)
                    if (output == MediaCodec.INFO_TRY_AGAIN_LATER) {
                        if (all) continue else return
                    }
                    if (output == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                        filmTrack = writer.addTrack(codec.outputFormat)
                        soundTrack = writer.addTrack(soundFormat)
                        writer.start()
                    } else if (output >= 0) {
                        val ended = info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0
                        packet(codec, output, info)?.let { frame ->
                            while (said < sound.size && sound[said].time <= frame.time) write(soundTrack, sound[said++])
                            write(filmTrack, frame)
                        }
                        codec.releaseOutputBuffer(output, false)
                        if (ended) return
                    }
                }
            }

            val set = Setting(context, width, height, ref, picture)
            val back = picture?.let(stage::texture)
            val veil = stage.texture(set.veil())
            val glow = stage.texture(set.glow())
            val words = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
            val wordsTexture = stage.texture(words)
            var drawn = Double.NaN
            for (i in 0 until (length * FPS).toInt()) {
                val t = i.toDouble() / FPS
                stage.clear()
                if (back != null && picture != null) {
                    // The picture drifts closer, slowly.
                    val zoom = max(width.toDouble() / picture.width, height.toDouble() / picture.height) *
                        (1.04 + 0.14 * t / length)
                    val w = picture.width * zoom
                    val h = picture.height * zoom
                    stage.draw(back, (width - w) * (0.5 + 0.12 * t / length), (height - h) / 2, w, h, 1f)
                }
                stage.draw(veil, 0.0, 0.0, width.toDouble(), height.toDouble(), 1f)
                stage.draw(glow, 0.0, 0.0, width.toDouble(), height.toDouble(), (0.85 + 0.15 * sin(t * 1.3)).toFloat())
                val page = pages.indexOfLast { it.from <= t }.coerceAtLeast(0)
                // Drawn again only while a word is changing.
                val state = set.state(pages[page], page, t)
                if (state != drawn) {
                    words.eraseColor(Color.TRANSPARENT)
                    set.words(Canvas(words), pages[page], page == 0, t)
                    stage.update(wordsTexture, words)
                    drawn = state
                }
                stage.draw(wordsTexture, 0.0, 0.0, width.toDouble(), height.toDouble(), 1f)
                stage.show(i * 1_000_000_000L / FPS)
                drain(false)
            }
            codec.signalEndOfInputStream()
            drain(true)
            while (said < sound.size) write(soundTrack, sound[said++])
            writer.stop()
            words.recycle()
        } finally {
            stage?.release()
            surface?.release()
            runCatching { codec.stop() }
            codec.release()
            runCatching { muxer?.release() }
        }
    }

    /** Draws everything but the picture. Sizes are for a video 1080 wide. */
    private class Setting(
        context: Context,
        private val w: Int,
        private val h: Int,
        private val ref: String,
        private val picture: Bitmap?,
    ) {
        private val unit = w / 1080f
        private val serif = font(context, "Spectral-SemiBold")
        private val sans = font(context, "AtkinsonHyperlegible-Regular")
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG)

        private fun font(context: Context, name: String): Typeface {
            val key = FlutterInjector.instance().flutterLoader().getLookupKeyForAsset("assets/fonts/$name.ttf")
            return runCatching { Typeface.createFromAsset(context.assets, key) }.getOrDefault(Typeface.SERIF)
        }

        /** The dark over the picture, with the reference and our name. */
        fun veil(): Bitmap {
            val made = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(made)
            if (picture != null) canvas.drawColor(Color.argb(107, 20, 10, 5))
            val shade = Paint()
            shade.shader = LinearGradient(
                0f, h * 0.18f, 0f, h.toFloat(),
                intArrayOf(Color.argb(0, 11, 8, 7), Color.argb(140, 11, 8, 7), Color.argb(184, 11, 8, 7)),
                floatArrayOf(0f, 0.45f, 1f),
                Shader.TileMode.CLAMP,
            )
            canvas.drawRect(0f, 0f, w.toFloat(), h.toFloat(), shade)
            val foot = Paint(Paint.ANTI_ALIAS_FLAG)
            foot.textAlign = Paint.Align.CENTER
            foot.typeface = serif
            foot.textSize = 46 * unit
            foot.color = Color.rgb(220, 179, 106)
            canvas.drawText(ref, w / 2f, h * 0.86f, foot)
            foot.typeface = sans
            foot.textSize = 30 * unit
            foot.color = Color.argb(178, 248, 240, 228)
            canvas.drawText("Branded 4 Life", w / 2f, h * 0.86f + 56 * unit, foot)
            return made
        }

        fun glow(): Bitmap {
            // Soft, so a quarter of the size is enough.
            val made = Bitmap.createBitmap(w / 4, h / 4, Bitmap.Config.ARGB_8888)
            val warm = Paint()
            warm.shader = RadialGradient(
                w / 8f, h / 4 * 1.05f, h / 4 * 0.78f,
                intArrayOf(Color.argb(140, 217, 116, 42), Color.argb(36, 217, 116, 42), Color.argb(0, 217, 116, 42)),
                floatArrayOf(0f, 0.55f, 1f),
                Shader.TileMode.CLAMP,
            )
            Canvas(made).drawRect(0f, 0f, made.width.toFloat(), made.height.toFloat(), warm)
            return made
        }

        /** A number that changes whenever the words look different. */
        fun state(page: Page, index: Int, t: Double): Double {
            val moving = t - page.from < 0.35 || page.words.any { t - it.at > -0.05 && t - it.at < 0.5 }
            return if (moving) t else -1.0 - index * 1000 - page.words.count { it.at < t }
        }

        fun words(canvas: Canvas, page: Page, first: Boolean, t: Double) {
            paint.typeface = serif
            var size = 92 * unit
            var lines: List<List<Word>>
            while (true) {
                paint.textSize = size
                lines = lay(page.words)
                if (size <= 44 * unit || lines.size * size * 1.25f <= h * 0.5f) break
                size -= 6 * unit
            }
            val show = min(1.0, (t - page.from) / 0.3 + if (first) 1 else 0).coerceAtLeast(0.0)
            val space = paint.measureText(" ")
            // From the middle of a line down to where its letters stand.
            val drop = -(paint.ascent() + paint.descent()) / 2
            var y = h * 0.5f - (lines.size - 1) * size * 1.25f / 2 + ((1 - show) * 24 * unit).toFloat() + drop
            for (line in lines) {
                var x = (w - paint.measureText(line.joinToString(" ") { it.text })) / 2
                for (word in line) {
                    val lit = ((t - word.at) / 0.18 + 0.2).coerceIn(0.0, 1.0)
                    paint.color = if (lit > 0 && t < word.at + 0.45) Color.rgb(255, 226, 166) else Color.rgb(248, 240, 228)
                    paint.alpha = (255 * show * (0.42 + 0.58 * lit)).toInt()
                    canvas.drawText(word.text, x, y, paint)
                    x += paint.measureText(word.text) + space
                }
                y += size * 1.25f
            }
        }

        private fun lay(words: List<Word>): List<List<Word>> {
            val lines = ArrayList<ArrayList<Word>>()
            for (word in words) {
                val line = lines.lastOrNull()
                if (line != null && paint.measureText((line + word).joinToString(" ") { it.text }) <= w * 0.84f) {
                    line.add(word)
                } else {
                    lines.add(arrayListOf(word))
                }
            }
            return lines
        }
    }

    /** Puts pictures on the encoder's surface, each frame with its own time. */
    private class Stage(surface: Surface, private val width: Int, private val height: Int) {
        private val display = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY)
        private val context: android.opengl.EGLContext
        private val window: android.opengl.EGLSurface
        private val program: Int
        private val corners = ByteBuffer.allocateDirect(32).order(ByteOrder.nativeOrder()).asFloatBuffer()

        init {
            val version = IntArray(2)
            check(EGL14.eglInitialize(display, version, 0, version, 1)) { "No display" }
            val configs = arrayOfNulls<EGLConfig>(1)
            val count = IntArray(1)
            // 0x3142 is EGL_RECORDABLE_ANDROID: a surface an encoder can read.
            val wanted = intArrayOf(
                EGL14.EGL_RED_SIZE, 8, EGL14.EGL_GREEN_SIZE, 8, EGL14.EGL_BLUE_SIZE, 8, EGL14.EGL_ALPHA_SIZE, 8,
                EGL14.EGL_RENDERABLE_TYPE, EGL14.EGL_OPENGL_ES2_BIT, 0x3142, 1, EGL14.EGL_NONE,
            )
            check(EGL14.eglChooseConfig(display, wanted, 0, configs, 0, 1, count, 0) && count[0] > 0) { "No surface" }
            context = EGL14.eglCreateContext(
                display, configs[0], EGL14.EGL_NO_CONTEXT,
                intArrayOf(EGL14.EGL_CONTEXT_CLIENT_VERSION, 2, EGL14.EGL_NONE), 0,
            )
            window = EGL14.eglCreateWindowSurface(display, configs[0], surface, intArrayOf(EGL14.EGL_NONE), 0)
            check(EGL14.eglMakeCurrent(display, window, window, context)) { "Cannot draw" }
            program = GLES20.glCreateProgram()
            shader(
                GLES20.GL_VERTEX_SHADER,
                "attribute vec2 corner; uniform vec4 place; varying vec2 at;" +
                    "void main() { at = corner; vec2 p = place.xy + corner * place.zw;" +
                    "gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0); }",
            )
            shader(
                GLES20.GL_FRAGMENT_SHADER,
                "precision mediump float; varying vec2 at; uniform sampler2D picture; uniform float alpha;" +
                    "void main() { gl_FragColor = texture2D(picture, at) * alpha; }",
            )
            GLES20.glLinkProgram(program)
            val linked = IntArray(1)
            GLES20.glGetProgramiv(program, GLES20.GL_LINK_STATUS, linked, 0)
            check(linked[0] != 0) { "No program: ${GLES20.glGetProgramInfoLog(program)}" }
            GLES20.glUseProgram(program)
            corners.put(floatArrayOf(0f, 0f, 1f, 0f, 0f, 1f, 1f, 1f)).position(0)
            val corner = GLES20.glGetAttribLocation(program, "corner")
            GLES20.glEnableVertexAttribArray(corner)
            GLES20.glVertexAttribPointer(corner, 2, GLES20.GL_FLOAT, false, 0, corners)
            GLES20.glViewport(0, 0, width, height)
            GLES20.glEnable(GLES20.GL_BLEND)
            // Bitmaps come with their colours already multiplied by their alpha.
            GLES20.glBlendFunc(GLES20.GL_ONE, GLES20.GL_ONE_MINUS_SRC_ALPHA)
        }

        private fun shader(type: Int, source: String) {
            val made = GLES20.glCreateShader(type)
            GLES20.glShaderSource(made, source)
            GLES20.glCompileShader(made)
            GLES20.glAttachShader(program, made)
        }

        fun texture(bitmap: Bitmap): Int {
            val made = IntArray(1)
            GLES20.glGenTextures(1, made, 0)
            GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, made[0])
            GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR)
            GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR)
            GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE)
            GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE)
            GLUtils.texImage2D(GLES20.GL_TEXTURE_2D, 0, bitmap, 0)
            return made[0]
        }

        fun update(texture: Int, bitmap: Bitmap) {
            GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, texture)
            GLUtils.texSubImage2D(GLES20.GL_TEXTURE_2D, 0, 0, 0, bitmap)
        }

        fun clear() {
            GLES20.glClearColor(11 / 255f, 8 / 255f, 7 / 255f, 1f)
            GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT)
        }

        fun draw(texture: Int, x: Double, y: Double, w: Double, h: Double, alpha: Float) {
            GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, texture)
            GLES20.glUniform4f(
                GLES20.glGetUniformLocation(program, "place"),
                (x / width).toFloat(), (y / height).toFloat(), (w / width).toFloat(), (h / height).toFloat(),
            )
            GLES20.glUniform1f(GLES20.glGetUniformLocation(program, "alpha"), alpha)
            GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4)
        }

        fun show(nanos: Long) {
            EGLExt.eglPresentationTimeANDROID(display, window, nanos)
            check(EGL14.eglSwapBuffers(display, window)) { "The encoder stopped" }
        }

        // The display is the whole app's, Flutter's too, so it is left open.
        fun release() {
            EGL14.eglMakeCurrent(display, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT)
            EGL14.eglDestroySurface(display, window)
            EGL14.eglDestroyContext(display, context)
            EGL14.eglReleaseThread()
        }
    }
}
