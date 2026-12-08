package org.obsorg.widgets

import android.app.PendingIntent
import android.app.job.JobInfo
import android.app.job.JobScheduler
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

/** Helpers shared by both widgets and the app screen. */
object Widgets {
    /** Monospace glyph width and line height, in em (Android's Droid Sans Mono). */
    const val CHAR_W = 0.6f
    const val LINE_H = 1.17f

    private const val JOB_PERIODIC = 100
    private const val JOB_SOON = 101

    /** Widget size in dp (width, height) for the current orientation. */
    fun size(ctx: Context, mgr: AppWidgetManager, id: Int, defW: Int, defH: Int): Pair<Int, Int> {
        val o = mgr.getAppWidgetOptions(id)
        val landscape = ctx.resources.configuration.orientation == Configuration.ORIENTATION_LANDSCAPE
        val w = o.getInt(if (landscape) AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH else AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH)
        val h = o.getInt(if (landscape) AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT else AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT)
        return (if (w > 0) w else defW) to (if (h > 0) h else defH)
    }

    /** obsidian://obsorg?vault=…&open=… opened through [OpenActivity] (which also refreshes the widgets afterwards). */
    fun openIntent(ctx: Context, request: Int, vault: String?, open: String, date: String? = null): PendingIntent {
        val b = Uri.Builder().scheme("obsidian").authority("obsorg")
        if (!vault.isNullOrEmpty()) b.appendQueryParameter("vault", vault)
        b.appendQueryParameter("open", open)
        if (date != null) b.appendQueryParameter("date", date)
        val i = Intent(ctx, OpenActivity::class.java).setData(b.build())
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION)
        return PendingIntent.getActivity(ctx, request, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }

    fun appIntent(ctx: Context, request: Int): PendingIntent =
        PendingIntent.getActivity(
            ctx, request,
            Intent(ctx, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )

    fun refreshIntent(ctx: Context): PendingIntent =
        PendingIntent.getBroadcast(
            ctx, 1,
            Intent(ctx, RefreshReceiver::class.java).setAction(RefreshReceiver.ACTION),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )

    /** Redraws every placed widget of both kinds. */
    fun updateAll(ctx: Context) {
        val mgr = AppWidgetManager.getInstance(ctx)
        val camp = mgr.getAppWidgetIds(ComponentName(ctx, CampWidget::class.java))
        val cal = mgr.getAppWidgetIds(ComponentName(ctx, CalendarWidget::class.java))
        if (camp.isEmpty() && cal.isEmpty()) return
        val data = Store.load(ctx)
        for (id in camp) mgr.updateAppWidget(id, CampWidget.render(ctx, mgr, id, data))
        for (id in cal) mgr.updateAppWidget(id, CalendarWidget.render(ctx, mgr, id, data))
    }

    fun anyPlaced(ctx: Context): Boolean {
        val mgr = AppWidgetManager.getInstance(ctx)
        return mgr.getAppWidgetIds(ComponentName(ctx, CampWidget::class.java)).isNotEmpty() ||
            mgr.getAppWidgetIds(ComponentName(ctx, CalendarWidget::class.java)).isNotEmpty()
    }

    /** Every 15 minutes while widgets are placed (the system may stretch it while the phone sleeps). */
    fun schedule(ctx: Context) {
        val js = ctx.getSystemService(JobScheduler::class.java) ?: return
        if (js.getPendingJob(JOB_PERIODIC) != null) return
        val job = JobInfo.Builder(JOB_PERIODIC, ComponentName(ctx, RefreshJob::class.java))
            .setPeriodic(15 * 60_000L)
            .setPersisted(true)
            .build()
        runCatching { js.schedule(job) }
    }

    /** A few refreshes after Obsidian was opened from a widget: the plugin writes when you leave it. */
    fun refreshSoon(ctx: Context, delayMs: Long) = refreshSoonStep(ctx, delayMs, 0)

    fun refreshSoonStep(ctx: Context, delayMs: Long, step: Long) {
        val js = ctx.getSystemService(JobScheduler::class.java) ?: return
        val extras = android.os.PersistableBundle().apply { putLong(RefreshJob.EXTRA_STEP, step) }
        val job = JobInfo.Builder(JOB_SOON, ComponentName(ctx, RefreshJob::class.java))
            .setMinimumLatency(delayMs)
            .setOverrideDeadline(delayMs + 60_000L)
            .setExtras(extras)
            .build()
        runCatching { js.schedule(job) }
    }

    fun cancel(ctx: Context) {
        val js = ctx.getSystemService(JobScheduler::class.java) ?: return
        js.cancel(JOB_PERIODIC)
        js.cancel(JOB_SOON)
    }

    // ------------------------------------------------------------- text

    private val ASH = Color.parseColor("#8C867A")

    /** Colour of a character inside the fire box, by its ink density. */
    private fun fireColor(c: Char): Int? = when (c) {
        '@' -> Color.parseColor("#FFE7A0")
        '%', '#' -> Color.parseColor("#FFBE5C")
        '*', '+' -> Color.parseColor("#FF9A3C")
        '=', '~' -> Color.parseColor("#F07A32")
        '-', ':' -> Color.parseColor("#C8642F")
        '.' -> Color.parseColor("#9A5530")
        else -> null
    }

    private val GLOW = Color.parseColor("#A85A30")

    /**
     * An ASCII frame with the fire tinted. `mask` comes from the plugin, cell
     * for cell: "f" = flame/embers, "g" = glow on the ground, "." = the rest.
     * Data from older plugins has no mask, then `box` = (col, row, cols, rows)
     * marks a rough fire area. With the fire out, it stays grey.
     */
    fun tint(frame: String, mask: String?, box: IntArray?, lit: Boolean): CharSequence {
        if (mask == null && box == null) return frame
        val sb = SpannableStringBuilder(frame)
        var row = 0
        var col = 0
        var runStart = -1
        var runColor = 0
        fun flush(end: Int) {
            if (runStart >= 0 && end > runStart) sb.setSpan(ForegroundColorSpan(runColor), runStart, end, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            runStart = -1
        }
        val useMask = mask != null && mask.length == frame.length
        for (i in frame.indices) {
            val c = frame[i]
            if (c == '\n') {
                flush(i)
                row++
                col = 0
                continue
            }
            val kind = if (useMask) mask!![i]
            else if (box != null && col >= box[0] && col < box[0] + box[2] && row >= box[1] && row < box[1] + box[3]) 'f'
            else '.'
            val color = when {
                c == ' ' || kind == '.' -> null
                !lit -> ASH
                kind == 'f' -> fireColor(c)
                else -> GLOW
            }
            if (color == null) {
                flush(i)
            } else if (runStart < 0 || color != runColor) {
                flush(i)
                runStart = i
                runColor = color
            }
            col++
        }
        flush(frame.length)
        return sb
    }

    fun box(o: JSONObject?): IntArray? =
        o?.let { intArrayOf(it.optInt("col"), it.optInt("row"), it.optInt("cols"), it.optInt("rows")) }

    /** Today in the phone's time, "YYYY-MM-DD". */
    fun todayKey(): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

    /** "14:05" for today, "7 дек" before. */
    fun age(at: Long): String {
        if (at <= 0) return ""
        val then = Calendar.getInstance().apply { timeInMillis = at }
        val now = Calendar.getInstance()
        val sameDay = then.get(Calendar.YEAR) == now.get(Calendar.YEAR) && then.get(Calendar.DAY_OF_YEAR) == now.get(Calendar.DAY_OF_YEAR)
        val ru = Locale("ru")
        return if (sameDay) SimpleDateFormat("HH:mm", ru).format(Date(at)) else SimpleDateFormat("d MMM", ru).format(Date(at))
    }

    fun plural(n: Int, one: String, few: String, many: String): String {
        val m10 = n % 10
        val m100 = n % 100
        return when {
            m10 == 1 && m100 != 11 -> one
            m10 in 2..4 && m100 !in 12..14 -> few
            else -> many
        }
    }
}
