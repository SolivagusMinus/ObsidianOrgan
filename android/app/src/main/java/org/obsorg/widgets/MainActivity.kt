package org.obsorg.widgets

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.DocumentsContract
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast

/**
 * The app screen: choose the vault folder once, check that the plugin's data
 * is found (with a live preview of the campfire), add the widgets.
 */
class MainActivity : Activity() {
    private lateinit var status: TextView
    private lateinit var preview: TextView
    private val handler = Handler(Looper.getMainLooper())
    private var frames: List<CharSequence> = emptyList()
    private var frame = 0
    private var stepMs = 375L

    private val ink = Color.parseColor("#E9E4D8")
    private val dim = Color.parseColor("#8C867A")

    private val tick = object : Runnable {
        override fun run() {
            if (frames.isNotEmpty()) {
                frame = (frame + 1) % frames.size
                preview.text = frames[frame]
            }
            handler.postDelayed(this, stepMs)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val pad = dp(20)
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(pad, pad, pad, pad)
        }
        col.addView(text("ObsOrg Виджеты", 24f, ink, bold = true))
        col.addView(
            text(
                "Костёр тренировок и календарь из плагина ObsOrg на рабочем столе.\n\n" +
                    "1. В Obsidian на этом телефоне должен быть включён ObsOrg (настройка «Виджеты на рабочем столе» включена сама). Откройте Obsidian хотя бы раз — плагин запишет файл widget.json.\n" +
                    "2. Выберите ниже папку хранилища (ту, где лежит папка .obsidian).\n" +
                    "3. Добавьте виджеты: кнопками ниже или долгим нажатием на рабочем столе → Виджеты → ObsOrg.\n\n" +
                    "Виджеты обновляются каждые 15 минут, по кнопке ↻ и сами после того, как вы открыли из них Obsidian и вернулись.",
                15f, dim,
            ).also { (it.layoutParams as LinearLayout.LayoutParams).topMargin = dp(8) },
        )
        col.addView(button("Выбрать папку хранилища") { pickFolder() })
        status = text("", 14f, ink).also { (it.layoutParams as LinearLayout.LayoutParams).topMargin = dp(12) }
        col.addView(status)
        preview = TextView(this).apply {
            typeface = Typeface.MONOSPACE
            includeFontPadding = false
            setTextColor(ink)
            gravity = Gravity.CENTER
            setBackgroundColor(Color.parseColor("#0C0B0E"))
            setPadding(dp(8), dp(12), dp(8), dp(12))
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(12) }
        }
        col.addView(preview)
        val mgr = AppWidgetManager.getInstance(this)
        if (mgr.isRequestPinAppWidgetSupported) {
            col.addView(button("Добавить виджет «Тренировки»") { pin(CampWidget::class.java) })
            col.addView(button("Добавить виджет «Календарь»") { pin(CalendarWidget::class.java) })
        }
        col.addView(button("Обновить виджеты") {
            reload()
            Widgets.updateAll(this)
            Toast.makeText(this, "Виджеты обновлены", Toast.LENGTH_SHORT).show()
        })
        col.addView(
            text(
                "Если папка настроек Obsidian называется не .obsidian, выберите саму папку плагина (…/plugins/folder-hub).",
                13f, dim,
            ).also { (it.layoutParams as LinearLayout.LayoutParams).topMargin = dp(16) },
        )
        setContentView(ScrollView(this).apply { addView(col) })
    }

    override fun onResume() {
        super.onResume()
        reload()
        handler.postDelayed(tick, stepMs)
    }

    override fun onPause() {
        super.onPause()
        handler.removeCallbacks(tick)
    }

    @Deprecated("Activity result API without androidx")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        val uri = data?.data
        if (requestCode != PICK || resultCode != RESULT_OK || uri == null) return
        val flags = Intent.FLAG_GRANT_READ_URI_PERMISSION
        // Keep access to the new folder only.
        for (p in contentResolver.persistedUriPermissions) {
            if (p.uri != uri) runCatching { contentResolver.releasePersistableUriPermission(p.uri, flags) }
        }
        runCatching { contentResolver.takePersistableUriPermission(uri, flags) }
        Store.setTree(this, uri)
        reload()
        Widgets.updateAll(this)
    }

    private fun pickFolder() {
        val i = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE)
        Store.tree(this)?.let { t ->
            runCatching {
                i.putExtra(DocumentsContract.EXTRA_INITIAL_URI, DocumentsContract.buildDocumentUriUsingTree(t, DocumentsContract.getTreeDocumentId(t)))
            }
        }
        try {
            @Suppress("DEPRECATION")
            startActivityForResult(i, PICK)
        } catch (e: Exception) {
            Toast.makeText(this, "Не удалось открыть выбор папки", Toast.LENGTH_LONG).show()
        }
    }

    private fun pin(cls: Class<*>) {
        val ok = runCatching { AppWidgetManager.getInstance(this).requestPinAppWidget(ComponentName(this, cls), null, null) }.getOrDefault(false)
        if (!ok) Toast.makeText(this, "Лаунчер не умеет добавлять виджеты так — добавьте с рабочего стола", Toast.LENGTH_LONG).show()
    }

    private fun reload() {
        val loaded = Store.load(this)
        val folder = Store.treeName(this)
        val json = loaded.json
        val lines = ArrayList<String>()
        lines.add(if (folder != null) "Папка: $folder" else "Папка не выбрана")
        if (json != null) {
            val camp = json.optJSONObject("camp")
            val state = if (loaded.fresh) "✓ Данные найдены" else "⚠ Показана последняя сохранённая копия"
            lines.add("$state (хранилище «${json.optString("vault")}», обновлено ${Widgets.age(json.optLong("at"))})")
            if (camp != null) lines.add("Серия тренировок: ${camp.optInt("streak")}, рекорд: ${camp.optInt("best")}")
        }
        loaded.error?.let { lines.add("⚠ $it") }
        status.text = lines.joinToString("\n")

        val camp = json?.optJSONObject("camp")
        val compact = camp?.optJSONObject("compact")
        val arr = compact?.optJSONArray("frames")
        if (camp == null || compact == null || arr == null || arr.length() == 0) {
            frames = emptyList()
            preview.visibility = View.GONE
            return
        }
        val fb = Widgets.box(camp.optJSONObject("fireBox"))
        val box = fb?.let { intArrayOf(it[0] - compact.optInt("col"), it[1] - compact.optInt("row"), it[2], it[3]) }
        val lit = camp.optInt("fire") > 0
        val masks = compact.optJSONArray("masks")?.takeIf { it.length() == arr.length() }
        frames = (0 until arr.length()).map { Widgets.tint(arr.optString(it), masks?.optString(it), box, lit) }
        stepMs = camp.optLong("stepMs", 375L).coerceAtLeast(100L)
        frame = 0
        preview.text = frames[0]
        preview.visibility = View.VISIBLE
        // Fit the scene to the screen width.
        val cols = compact.optInt("cols", 54)
        val widthPx = resources.displayMetrics.widthPixels - dp(56)
        preview.setTextSize(TypedValue.COMPLEX_UNIT_PX, widthPx / (cols * Widgets.CHAR_W) * 0.97f)
    }

    private fun text(s: String, size: Float, color: Int, bold: Boolean = false) = TextView(this).apply {
        text = s
        textSize = size
        setTextColor(color)
        if (bold) typeface = Typeface.DEFAULT_BOLD
        layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
    }

    private fun button(label: String, onClick: () -> Unit) = Button(this).apply {
        text = label
        isAllCaps = false
        setOnClickListener { onClick() }
        layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(10) }
    }

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    companion object {
        private const val PICK = 7
    }
}
