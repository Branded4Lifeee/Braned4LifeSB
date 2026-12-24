package net.branded4life.studybible

import android.app.Activity
import android.nfc.NdefMessage
import android.nfc.NdefRecord
import android.nfc.NfcAdapter
import android.nfc.Tag
import android.nfc.tech.Ndef
import android.nfc.tech.NdefFormatable
import android.os.Handler
import android.os.Looper
import io.flutter.plugin.common.MethodChannel

/**
 * Writes a web address to a blank NFC tag, for the tap cards (lib/keep/).
 * Answers done, none (no NFC here), off, locked, small, failed or stopped.
 */
class TagWriter(private val activity: Activity) {
    private val main = Handler(Looper.getMainLooper())
    private var waiting: MethodChannel.Result? = null
    private val rest = Runnable { runCatching { NfcAdapter.getDefaultAdapter(activity)?.disableReaderMode(activity) } }

    fun write(url: String?, result: MethodChannel.Result) {
        answer("stopped")
        val adapter = NfcAdapter.getDefaultAdapter(activity)
        if (adapter == null || url == null) return result.success("none")
        if (!adapter.isEnabled) return result.success("off")
        main.removeCallbacks(rest)
        waiting = result
        val kinds = NfcAdapter.FLAG_READER_NFC_A or NfcAdapter.FLAG_READER_NFC_B or
            NfcAdapter.FLAG_READER_NFC_F or NfcAdapter.FLAG_READER_NFC_V
        val message = NdefMessage(NdefRecord.createUri(url))
        // Tags are met on a thread of their own.
        adapter.enableReaderMode(activity, { tag ->
            val said = runCatching { put(tag, message) }.getOrDefault("failed")
            main.post { if (waiting === result) finish(said) }
        }, kinds, null)
    }

    fun stop() = finish("stopped")

    private fun put(tag: Tag, message: NdefMessage): String {
        Ndef.get(tag)?.use { ndef ->
            ndef.connect()
            if (!ndef.isWritable) return "locked"
            if (ndef.maxSize < message.toByteArray().size) return "small"
            ndef.writeNdefMessage(message)
            return "done"
        }
        val blank = NdefFormatable.get(tag) ?: return "locked"
        blank.use {
            it.connect()
            it.format(message)
        }
        return "done"
    }

    private fun answer(said: String) {
        val result = waiting
        waiting = null
        result?.success(said)
    }

    private fun finish(said: String) {
        answer(said)
        // The tag is still at the phone: listening on for a moment keeps
        // Android from opening the address that was just written.
        main.removeCallbacks(rest)
        main.postDelayed(rest, 2500)
    }
}
