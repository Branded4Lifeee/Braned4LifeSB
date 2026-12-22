package net.branded4life.studybible

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.widget.RemoteViews

/**
 * Emergency verses on the home screen: one button each for fear, anger,
 * temptation and grief, which open that page of the app
 * (lib/moments/sos.dart). It has one look and shows nothing from the app, so
 * it works from the moment it is added.
 */
class SosWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        val views = RemoteViews(context.packageName, R.layout.sos_widget)
        // Codes of their own, apart from the other widgets' (Widgets.kt).
        BUTTONS.forEachIndexed { i, (button, name) ->
            views.setOnClickPendingIntent(button, Widgets.appIntent(context, 40 + i, "sos:$name", null))
        }
        ids.forEach { manager.updateAppWidget(it, views) }
    }

    private companion object {
        val BUTTONS = listOf(
            R.id.sos_fear to "fear",
            R.id.sos_anger to "anger",
            R.id.sos_temptation to "temptation",
            R.id.sos_grief to "grief",
        )
    }
}
