package org.obsorg.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.graphics.Color
import android.os.Bundle
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.text.style.RelativeSizeSpan
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews

/**
 * The month like the plugin's calendar: words per day (filled when the goal
 * was met), a dot on workout days, today outlined. Tapping a day opens it.
 */
class CalendarWidget : AppWidgetProvider() {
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
        private val CELLS = intArrayOf(
            R.id.c00, R.id.c01, R.id.c02, R.id.c03, R.id.c04, R.id.c05, R.id.c06,
            R.id.c10, R.id.c11, R.id.c12, R.id.c13, R.id.c14, R.id.c15, R.id.c16,
            R.id.c20, R.id.c21, R.id.c22, R.id.c23, R.id.c24, R.id.c25, R.id.c26,
            R.id.c30, R.id.c31, R.id.c32, R.id.c33, R.id.c34, R.id.c35, R.id.c36,
            R.id.c40, R.id.c41, R.id.c42, R.id.c43, R.id.c44, R.id.c45, R.id.c46,
            R.id.c50, R.id.c51, R.id.c52, R.id.c53, R.id.c54, R.id.c55, R.id.c56,
        )
        private val ROWS = intArrayOf(R.id.row0, R.id.row1, R.id.row2, R.id.row3, R.id.row4, R.id.row5)
        private val MONTHS = arrayOf(
            "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
            "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь",
        )
        private val INK = Color.parseColor("#E9E4D8")
        private val DIM = Color.parseColor("#6E695F")
        private val DARK = Color.parseColor("#141217")
        private val ACCENT = Color.parseColor("#FF9A3C")

        fun render(ctx: Context, mgr: AppWidgetManager, id: Int, loaded: Store.Loaded): RemoteViews {
            val v = RemoteViews(ctx.packageName, R.layout.widget_calendar)
            v.setOnClickPendingIntent(R.id.refresh, Widgets.refreshIntent(ctx))
            val json = loaded.json
            val month = json?.optJSONObject("month")
            if (json == null || month == null) {
                v.setTextViewText(R.id.cal_title, "ObsOrg")
                v.setTextViewText(R.id.cal_stats, "")
                for (c in CELLS) v.setTextViewText(c, "")
                v.setTextViewText(CELLS[15], loaded.error ?: "Нет данных")
                v.setOnClickPendingIntent(R.id.root, Widgets.appIntent(ctx, 2000 + id))
                return v
            }
            val vault = json.optString("vault")
            val year = month.optInt("year")
            val mon = month.optInt("month")
            val first = month.optInt("firstWeekday")
            val days = month.optJSONArray("days")
            val count = days?.length() ?: 0
            val (wDp, hDp) = Widgets.size(ctx, mgr, id, 250, 180)

            val name = MONTHS.getOrElse(mon - 1) { "" }
            // Narrow widget: "Дек" instead of a truncated "Дека…".
            v.setTextViewText(R.id.cal_title, if (wDp < 200) name.take(3) else "$name $year")
            v.setOnClickPendingIntent(R.id.cal_title, Widgets.openIntent(ctx, 2000 + id, vault, "calendar"))
            val words = json.optJSONObject("words")
            val camp = json.optJSONObject("camp")
            val current = json.optString("date") == Widgets.todayKey()
            val stats = buildString {
                if (!loaded.fresh) append("⚠ ")
                if (words != null && current) {
                    val goal = words.optInt("goal")
                    append("✍ ").append(words.optInt("today"))
                    if (goal > 0) append("/").append(goal)
                }
                val streak = camp?.optInt("streak") ?: 0
                if (streak > 0 && wDp >= 180) append("  🔥 ").append(streak)
                if (!current) append(" · ").append(Widgets.age(json.optLong("at")))
            }
            v.setTextViewText(R.id.cal_stats, stats)

            val rows = (first + count + 6) / 7
            for ((r, rid) in ROWS.withIndex()) v.setViewVisibility(rid, if (r < rows) View.VISIBLE else View.GONE)

            // Text fits the cell; a workout dot goes under the number when there's room.
            val cellW = (wDp - 20f) / 7f
            val cellH = (hDp - 20f - 28f - 18f) / rows
            val text = minOf(cellW * 0.42f, cellH * 0.55f, 15f).coerceAtLeast(7f)
            val twoLines = cellH >= text * 2.1f

            val todayKey = Widgets.todayKey()
            val prefix = String.format(java.util.Locale.US, "%04d-%02d-", year, mon)
            for ((i, cid) in CELLS.withIndex()) {
                val d = i - first + 1
                if (d < 1 || d > count) {
                    v.setTextViewText(cid, "")
                    v.setInt(cid, "setBackgroundResource", R.drawable.cell_none)
                    v.setOnClickPendingIntent(cid, Widgets.openIntent(ctx, 2100 + id * 64 + i, vault, "calendar"))
                    continue
                }
                val day = days!!.optJSONObject(d - 1)
                val key = prefix + String.format(java.util.Locale.US, "%02d", d)
                val isToday = key == todayKey
                val future = key > todayKey
                val goal = day?.optBoolean("goal") == true
                val wrote = (day?.optInt("words") ?: 0) > 0
                val sets = day?.optInt("sets") ?: 0
                val bg = when {
                    goal && isToday -> R.drawable.cell_today_goal
                    goal -> R.drawable.cell_goal
                    wrote && isToday -> R.drawable.cell_today_words
                    wrote -> R.drawable.cell_words
                    isToday -> R.drawable.cell_today
                    else -> R.drawable.cell_none
                }
                v.setInt(cid, "setBackgroundResource", bg)
                val color = when {
                    goal -> DARK
                    future -> DIM
                    else -> INK
                }
                val sb = SpannableStringBuilder(d.toString())
                if (sets > 0) {
                    val start = sb.length
                    sb.append(if (twoLines) "\n●" else "•")
                    sb.setSpan(RelativeSizeSpan(if (twoLines) 0.5f else 0.8f), start, sb.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                    sb.setSpan(ForegroundColorSpan(if (goal) DARK else ACCENT), start, sb.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                }
                v.setTextViewText(cid, sb)
                v.setTextColor(cid, color)
                v.setTextViewTextSize(cid, TypedValue.COMPLEX_UNIT_DIP, text)
                val pi = if (future) Widgets.openIntent(ctx, 2100 + id * 64 + i, vault, "calendar")
                else Widgets.openIntent(ctx, 2100 + id * 64 + i, vault, "day", key)
                v.setOnClickPendingIntent(cid, pi)
            }
            return v
        }
    }
}
