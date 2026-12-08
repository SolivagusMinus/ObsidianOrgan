package org.obsorg.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Bundle
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject

/**
 * The workout campfire: the same ASCII scene the plugin draws, as a loop of
 * frames in a ViewFlipper (the launcher flips them, no app process needed).
 * Small sizes show the middle of the scene; bigger ones the whole camp, a
 * phrase and today's workout.
 */
class CampWidget : AppWidgetProvider() {
    override fun onUpdate(ctx: Context, mgr: AppWidgetManager, ids: IntArray) {
        Widgets.schedule(ctx)
        val data = Store.load(ctx)
        for (id in ids) mgr.updateAppWidget(id, render(ctx, mgr, id, data))
    }

    override fun onAppWidgetOptionsChanged(ctx: Context, mgr: AppWidgetManager, id: Int, options: Bundle) {
        mgr.updateAppWidget(id, render(ctx, mgr, id, Store.load(ctx)))
    }

    override fun onEnabled(ctx: Context) = Widgets.schedule(ctx)

    override fun onDisabled(ctx: Context) {
        if (!Widgets.anyPlaced(ctx)) Widgets.cancel(ctx)
    }

    companion object {
        private val FRAMES = intArrayOf(R.id.f0, R.id.f1, R.id.f2, R.id.f3, R.id.f4, R.id.f5, R.id.f6, R.id.f7)
        private const val PAD = 20f // widget padding, both sides (dp)
        private const val HEADER = 28f
        private const val EXTRAS = 46f // phrase + today line

        fun render(ctx: Context, mgr: AppWidgetManager, id: Int, loaded: Store.Loaded): RemoteViews {
            val v = RemoteViews(ctx.packageName, R.layout.widget_camp)
            v.setOnClickPendingIntent(R.id.refresh, Widgets.refreshIntent(ctx))
            val (wDp, hDp) = Widgets.size(ctx, mgr, id, 250, 110)
            val json = loaded.json
            val camp = json?.optJSONObject("camp")
            if (json == null || camp == null) {
                message(v, loaded.error ?: "Нет данных")
                v.setOnClickPendingIntent(R.id.root, Widgets.appIntent(ctx, 1000 + id))
                return v
            }
            v.setOnClickPendingIntent(R.id.root, Widgets.openIntent(ctx, 1000 + id, json.optString("vault"), "workouts"))

            val today = Widgets.todayKey()
            val current = json.optString("date") == today
            val streak = camp.optInt("streak")
            val best = camp.optInt("best")
            val lit = camp.optInt("fire") > 0

            // Header: streak (and the record when it's higher), data age.
            val title = when {
                streak > 0 && best > streak -> "🔥 Серия $streak · макс $best"
                streak > 0 -> "🔥 Серия $streak"
                lit -> "🔥 Серия 0"
                else -> "🪵 Костёр погас"
            }
            v.setTextViewText(R.id.camp_title, title)
            val age = (if (loaded.fresh) "" else "⚠ ") + Widgets.age(json.optLong("at"))
            v.setTextViewText(R.id.camp_age, age)
            v.setViewVisibility(R.id.camp_age, if (wDp >= 200 || !loaded.fresh) View.VISIBLE else View.GONE)

            // Phrase and today's line only when there's room for them.
            val extras = hDp >= 210
            val sceneW = wDp - PAD
            val sceneH = hDp - PAD - HEADER - (if (extras) EXTRAS else 0f)
            fun fit(cols: Int, rows: Int) = minOf(sceneW / (cols * Widgets.CHAR_W), sceneH / (rows * Widgets.LINE_H))
            val full = fit(camp.optInt("cols", 72), camp.optInt("rows", 30))
            val compactObj = camp.optJSONObject("compact")
            val useFull = compactObj == null || full >= 4.6f
            val frames = (if (useFull) camp.optJSONArray("frames") else compactObj!!.optJSONArray("frames"))
            val masks = (if (useFull) camp.optJSONArray("masks") else compactObj!!.optJSONArray("masks"))
            val size = if (useFull) full else fit(compactObj!!.optInt("cols"), compactObj.optInt("rows"))
            var box = Widgets.box(camp.optJSONObject("fireBox"))
            if (!useFull && box != null) {
                box = intArrayOf(box[0] - compactObj!!.optInt("col"), box[1] - compactObj.optInt("row"), box[2], box[3])
            }
            val n = frames?.length() ?: 0
            for ((i, fid) in FRAMES.withIndex()) {
                val f = if (n > 0) frames!!.optString(i % n) else ""
                val m = if (masks != null && masks.length() == n) masks.optString(i % n) else null
                v.setTextViewText(fid, Widgets.tint(f, m, box, lit))
                v.setTextViewTextSize(fid, TypedValue.COMPLEX_UNIT_DIP, maxOf(2f, size * 0.97f))
            }
            v.setInt(R.id.flipper, "setFlipInterval", camp.optInt("stepMs", 375))

            if (extras) {
                val phrases = camp.optJSONArray("phrases")
                val pn = phrases?.length() ?: 0
                val phrase = if (pn > 0) phrases!!.optString(((System.currentTimeMillis() / (15 * 60_000L)) % pn).toInt()) else ""
                v.setTextViewText(R.id.camp_phrase, phrase)
                v.setViewVisibility(R.id.camp_phrase, if (phrase.isEmpty()) View.GONE else View.VISIBLE)
                v.setTextViewText(R.id.camp_today, todayLine(camp, current))
                v.setViewVisibility(R.id.camp_today, View.VISIBLE)
            } else {
                v.setViewVisibility(R.id.camp_phrase, View.GONE)
                v.setViewVisibility(R.id.camp_today, if (!current) View.VISIBLE else View.GONE)
                if (!current) v.setTextViewText(R.id.camp_today, "Откройте Obsidian, чтобы обновить")
            }
            return v
        }

        private fun todayLine(camp: JSONObject, current: Boolean): String {
            if (!current) return "Откройте Obsidian, чтобы обновить"
            val today = camp.optString("today")
            if (camp.optBoolean("trainedToday") && today.isNotEmpty()) return "Сегодня: $today"
            val week = camp.optInt("week")
            val times = Widgets.plural(week, "раз", "раза", "раз")
            return if (week > 0) "Сегодня без тренировки · за неделю $week $times" else "Сегодня без тренировки"
        }

        private fun message(v: RemoteViews, text: String) {
            for ((i, fid) in FRAMES.withIndex()) {
                v.setTextViewText(fid, if (i == 0) text else text)
                v.setTextViewTextSize(fid, TypedValue.COMPLEX_UNIT_SP, 13f)
            }
            v.setTextViewText(R.id.camp_title, "ObsOrg")
            v.setViewVisibility(R.id.camp_age, View.GONE)
            v.setViewVisibility(R.id.camp_phrase, View.GONE)
            v.setViewVisibility(R.id.camp_today, View.GONE)
        }
    }
}
