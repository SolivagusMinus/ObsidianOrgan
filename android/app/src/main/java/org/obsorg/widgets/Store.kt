package org.obsorg.widgets

import android.content.Context
import android.net.Uri
import android.provider.DocumentsContract
import org.json.JSONObject
import java.io.File

/**
 * Finds and reads widget.json, which the ObsOrg plugin writes into its folder
 * inside the vault (.obsidian/plugins/folder-hub/). The vault folder is chosen
 * once in the app (Storage Access Framework); the last good copy is kept so
 * the widgets still draw when the folder can't be read for a moment.
 */
object Store {
    private const val PREFS = "obsorg"
    private const val KEY_TREE = "tree"
    private const val KEY_DOC = "doc"
    private const val FILE = "widget.json"
    private const val PLUGIN = "folder-hub"

    /** Paths tried below the chosen folder: the vault, its .obsidian, plugins or the plugin folder itself. */
    private val CANDIDATES = listOf(
        listOf(".obsidian", "plugins", PLUGIN, FILE),
        listOf("plugins", PLUGIN, FILE),
        listOf(PLUGIN, FILE),
        listOf(FILE),
    )

    class Loaded(val json: JSONObject?, val fresh: Boolean, val error: String?)

    private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun tree(ctx: Context): Uri? = prefs(ctx).getString(KEY_TREE, null)?.let(Uri::parse)

    fun setTree(ctx: Context, uri: Uri) {
        prefs(ctx).edit().putString(KEY_TREE, uri.toString()).remove(KEY_DOC).apply()
    }

    /** A readable name for the chosen folder ("Documents/Vault"). */
    fun treeName(ctx: Context): String? {
        val t = tree(ctx) ?: return null
        val id = runCatching { DocumentsContract.getTreeDocumentId(t) }.getOrNull() ?: return t.toString()
        return id.substringAfter(':', id).ifEmpty { id }
    }

    fun load(ctx: Context): Loaded {
        val cache = File(ctx.filesDir, FILE)
        var error: String? = null
        val tree = tree(ctx)
        if (tree == null) {
            error = "Выберите папку хранилища в приложении ObsOrg Виджеты"
        } else {
            try {
                val doc = find(ctx, tree)
                if (doc == null) {
                    error = "widget.json не найден: откройте Obsidian на телефоне"
                } else {
                    val text = ctx.contentResolver.openInputStream(doc)?.use { it.readBytes().toString(Charsets.UTF_8) }
                    if (text != null) {
                        val json = JSONObject(text)
                        if (json.has("camp")) {
                            runCatching { cache.writeText(text) }
                            return Loaded(json, true, null)
                        }
                    }
                    error = "widget.json не читается"
                }
            } catch (e: SecurityException) {
                error = "Нет доступа к папке: выберите её заново"
            } catch (e: Exception) {
                error = "Не удалось прочитать widget.json"
            }
        }
        if (cache.exists()) {
            val json = runCatching { JSONObject(cache.readText()) }.getOrNull()
            if (json != null) return Loaded(json, false, error)
        }
        return Loaded(null, false, error)
    }

    private fun find(ctx: Context, tree: Uri): Uri? {
        val p = prefs(ctx)
        p.getString(KEY_DOC, null)?.let { saved ->
            val uri = Uri.parse(saved)
            if (exists(ctx, uri)) return uri
        }
        val found = findFresh(ctx, tree) ?: return null
        p.edit().putString(KEY_DOC, found.toString()).apply()
        return found
    }

    private fun findFresh(ctx: Context, tree: Uri): Uri? {
        val rootId = DocumentsContract.getTreeDocumentId(tree)
        // Fast path: providers whose ids are paths (internal storage, SD cards).
        for (parts in CANDIDATES) {
            val sep = if (rootId.endsWith(":") || rootId.endsWith("/")) "" else "/"
            val uri = DocumentsContract.buildDocumentUriUsingTree(tree, rootId + sep + parts.joinToString("/"))
            if (exists(ctx, uri)) return uri
        }
        // Slow path: walk folders by name; the plugin folder may be named differently.
        for (parts in CANDIDATES) {
            var id: String? = rootId
            for (name in parts) {
                val parent = id ?: break
                id = child(ctx, tree, parent, name)
                if (id == null && name == PLUGIN) id = pluginByFile(ctx, tree, parent)
            }
            if (id != null) return DocumentsContract.buildDocumentUriUsingTree(tree, id)
        }
        return null
    }

    private fun exists(ctx: Context, uri: Uri): Boolean = try {
        ctx.contentResolver.query(uri, arrayOf(DocumentsContract.Document.COLUMN_DOCUMENT_ID), null, null, null)
            ?.use { it.moveToFirst() } ?: false
    } catch (e: Exception) {
        false
    }

    private fun children(ctx: Context, tree: Uri, parentId: String): List<Pair<String, String>> = try {
        val uri = DocumentsContract.buildChildDocumentsUriUsingTree(tree, parentId)
        val cols = arrayOf(DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME)
        val out = ArrayList<Pair<String, String>>()
        ctx.contentResolver.query(uri, cols, null, null, null)?.use { c ->
            while (c.moveToNext()) out.add(c.getString(0) to (c.getString(1) ?: ""))
        }
        out
    } catch (e: Exception) {
        emptyList()
    }

    private fun child(ctx: Context, tree: Uri, parentId: String, name: String): String? =
        children(ctx, tree, parentId).firstOrNull { it.second == name }?.first

    /** A plugin folder (under plugins/) that has widget.json. */
    private fun pluginByFile(ctx: Context, tree: Uri, pluginsId: String): String? {
        for ((id, _) in children(ctx, tree, pluginsId)) {
            if (child(ctx, tree, id, FILE) != null) return id
        }
        return null
    }
}
