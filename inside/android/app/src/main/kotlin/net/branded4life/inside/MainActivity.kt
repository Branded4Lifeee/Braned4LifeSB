package net.branded4life.inside

import android.media.AudioAttributes
import android.media.MediaPlayer
import android.os.Bundle
import android.view.WindowManager
import io.flutter.FlutterInjector
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

/** Plays the voice, which is inside the app, and keeps the screen private. */
class MainActivity : FlutterActivity() {
    private var player: MediaPlayer? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // The list of open apps shows nothing of a journal.
        window.setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE)
    }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        val channel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "inside/voice")
        channel.setMethodCallHandler { call, result ->
            when (call.method) {
                "play" -> runCatching { play(call.arguments as String, channel) }
                    .onSuccess { result.success(null) }
                    .onFailure { stop(); result.error("voice", it.message, null) }
                "pause" -> { player?.pause(); result.success(null) }
                "resume" -> { player?.start(); result.success(null) }
                "stop" -> { stop(); result.success(null) }
                else -> result.notImplemented()
            }
        }
    }

    private fun play(asset: String, channel: MethodChannel) {
        stop()
        val key = FlutterInjector.instance().flutterLoader().getLookupKeyForAsset(asset)
        player = MediaPlayer().apply {
            setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build()
            )
            assets.openFd(key).use { setDataSource(it.fileDescriptor, it.startOffset, it.length) }
            setOnCompletionListener { channel.invokeMethod("done", null) }
            prepare()
            start()
        }
    }

    private fun stop() {
        player?.release()
        player = null
    }

    override fun onDestroy() {
        stop()
        super.onDestroy()
    }
}
