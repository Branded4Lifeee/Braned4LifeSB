package net.branded4life.studybible

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.RemoteViews

/**
 * "Call my person": one button on the home screen that opens the call to the
 * one person chosen under "Who to call" (web/src/rooms/pages/Calls.svelte).
 * The name and the number are kept on this phone only.
 */
class PersonWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) = show(context, manager, ids)

    companion object {
        private const val STORE = "b4l_person"

        fun set(context: Context, name: String, phone: String) {
            context.getSharedPreferences(STORE, Context.MODE_PRIVATE).edit()
                .putString("name", name).putString("phone", phone).apply()
            val manager = AppWidgetManager.getInstance(context) ?: return
            show(context, manager, manager.getAppWidgetIds(ComponentName(context, PersonWidget::class.java)))
        }

        private fun show(context: Context, manager: AppWidgetManager, ids: IntArray) {
            val store = context.getSharedPreferences(STORE, Context.MODE_PRIVATE)
            val name = store.getString("name", null).orEmpty()
            val phone = store.getString("phone", null).orEmpty()
            val views = RemoteViews(context.packageName, R.layout.person_widget)
            views.setTextViewText(
                R.id.person_name,
                name.ifBlank { context.getString(R.string.person_name) },
            )
            views.setOnClickPendingIntent(
                android.R.id.background,
                if (phone.isBlank()) Widgets.appIntent(context, 50, "room:calls", null) else dial(context, 51, phone),
            )
            ids.forEach { manager.updateAppWidget(it, views) }
        }

        /** Opens the phone with the number in it: it rings with one more tap, never by accident. */
        fun dial(context: Context, code: Int, phone: String): PendingIntent = PendingIntent.getActivity(
            context,
            code,
            Intent(Intent.ACTION_DIAL, Uri.fromParts("tel", phone, null)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }
}
