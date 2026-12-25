package net.branded4life.studybible

import android.app.Activity
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.TextView

/**
 * The app on a TV: the big screen page (web/src/tv), which is moved through
 * with the arrows of the remote alone. Android TV starts this one because of
 * its LEANBACK_LAUNCHER; a phone never does.
 */
class TvActivity : Activity() {
    private lateinit var page: WebView
    private lateinit var trouble: TextView
    private var failed = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Readings and the picture frame go on for hours without a press.
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        page = WebView(this).apply {
            setBackgroundColor(NIGHT)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) =
                    request.url.host != HOST

                override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                    if (request.isForMainFrame) show(false)
                }

                override fun onPageFinished(view: WebView, url: String) {
                    if (!failed) view.requestFocus()
                }
            }
        }
        trouble = TextView(this).apply {
            setBackgroundColor(NIGHT)
            setTextColor(Color.rgb(247, 239, 226))
            textSize = 28f
            gravity = Gravity.CENTER
            text = getString(R.string.tv_offline)
            visibility = View.GONE
        }
        val all = ViewGroup.LayoutParams.MATCH_PARENT
        setContentView(FrameLayout(this).apply {
            addView(page, all, all)
            addView(trouble, all, all)
        })
        page.loadUrl(ADDRESS)
    }

    private fun show(there: Boolean) {
        failed = !there
        trouble.visibility = if (there) View.GONE else View.VISIBLE
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (event.keyCode == KeyEvent.KEYCODE_BACK) {
            if (event.action == KeyEvent.ACTION_UP) {
                if (!failed && page.canGoBack()) page.goBack() else finish()
            }
            return true
        }
        if (failed) {
            if (event.action == KeyEvent.ACTION_UP && event.keyCode in OK) {
                show(true)
                page.loadUrl(ADDRESS)
            }
            return true
        }
        // The page view keeps these to itself, so they are passed on by name.
        MEDIA[event.keyCode]?.let { key ->
            if (event.action == KeyEvent.ACTION_DOWN) {
                page.evaluateJavascript("window.dispatchEvent(new KeyboardEvent('keydown',{key:'$key'}))", null)
            }
            return true
        }
        return super.dispatchKeyEvent(event)
    }

    // The page stops its sound when it is hidden.
    override fun onStop() {
        page.onPause()
        super.onStop()
    }

    override fun onStart() {
        super.onStart()
        page.onResume()
    }

    override fun onDestroy() {
        page.destroy()
        super.onDestroy()
    }

    private companion object {
        const val HOST = "branded4life.net"
        const val ADDRESS = "https://$HOST/StudyBible/tv"
        val NIGHT = Color.rgb(11, 10, 12)
        val OK = setOf(KeyEvent.KEYCODE_DPAD_CENTER, KeyEvent.KEYCODE_ENTER, KeyEvent.KEYCODE_BUTTON_A)
        val MEDIA = mapOf(
            KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE to "MediaPlayPause",
            KeyEvent.KEYCODE_MEDIA_PLAY to "MediaPlay",
            KeyEvent.KEYCODE_MEDIA_PAUSE to "MediaPause",
            KeyEvent.KEYCODE_MEDIA_FAST_FORWARD to "MediaFastForward",
            KeyEvent.KEYCODE_MEDIA_NEXT to "MediaTrackNext",
            KeyEvent.KEYCODE_MEDIA_REWIND to "MediaRewind",
            KeyEvent.KEYCODE_MEDIA_PREVIOUS to "MediaTrackPrevious",
        )
    }
}
