package net.branded4life.studybible

import android.content.Context
import android.os.Handler
import android.os.Looper
import io.flutter.FlutterInjector
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import org.tukaani.xz.XZInputStream
import java.io.File
import java.util.concurrent.Executors
import java.util.zip.GZIPInputStream

/**
 * Unpacks the databases the app carries, for lib/data/bible_repository.dart.
 * Published builds pack them with xz (tool/pack_assets.sh) and others with
 * gzip; the first byte says which.
 */
class Unpack(private val context: Context) : MethodChannel.MethodCallHandler {
    private val workers = Executors.newFixedThreadPool(3)
    private val main = Handler(Looper.getMainLooper())

    override fun onMethodCall(call: MethodCall, result: MethodChannel.Result) {
        val asset = call.argument<String>("asset")
        val to = call.argument<String>("to")
        if (call.method != "unpack" || asset == null || to == null) {
            result.notImplemented()
            return
        }
        workers.execute {
            try {
                unpack(asset, File(to))
                main.post { result.success(null) }
            } catch (error: Throwable) {
                main.post { result.error("unpack", "$asset: $error", null) }
            }
        }
    }

    private fun unpack(asset: String, to: File) {
        val key = FlutterInjector.instance().flutterLoader().getLookupKeyForAsset(asset)
        context.assets.open(key).buffered(1 shl 16).use { packed ->
            packed.mark(1)
            val first = packed.read()
            packed.reset()
            val plain = if (first == 0xFD) XZInputStream(packed) else GZIPInputStream(packed, 1 shl 16)
            plain.use { from -> to.outputStream().use { from.copyTo(it, 1 shl 16) } }
        }
    }
}
