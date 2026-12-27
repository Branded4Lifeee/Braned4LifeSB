package net.branded4life.studybible

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.view.View
import android.widget.RemoteViews

/**
 * "Porch light": a lamp on the home screen, left on for someone who is not
 * home (web/src/rooms/pages/Porch.svelte). A tap opens its page.
 */
class PorchWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) = show(context, manager, ids)

    companion object {
        private const val STORE = "b4l_porch"

        fun set(context: Context, on: Boolean, name: String) {
            context.getSharedPreferences(STORE, Context.MODE_PRIVATE).edit()
                .putBoolean("on", on).putString("name", name).apply()
            val manager = AppWidgetManager.getInstance(context) ?: return
            show(context, manager, manager.getAppWidgetIds(ComponentName(context, PorchWidget::class.java)))
        }

        private fun show(context: Context, manager: AppWidgetManager, ids: IntArray) {
            val store = context.getSharedPreferences(STORE, Context.MODE_PRIVATE)
            val on = store.getBoolean("on", false)
            val name = store.getString("name", null).orEmpty()
            val views = RemoteViews(context.packageName, R.layout.porch_widget)
            views.setImageViewResource(R.id.porch_lamp, if (on) R.drawable.porch_on else R.drawable.porch_off)
            views.setTextViewText(R.id.porch_for, name)
            views.setViewVisibility(R.id.porch_for, if (on && name.isNotBlank()) View.VISIBLE else View.GONE)
            views.setOnClickPendingIntent(android.R.id.background, Widgets.appIntent(context, 54, "room:porch", null))
            ids.forEach { manager.updateAppWidget(it, views) }
        }
    }
}
