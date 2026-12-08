package org.obsorg.widgets

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.os.Bundle
import android.widget.Toast

/**
 * Taps on the widgets come here first: open Obsidian at the right view and
 * schedule a few widget refreshes for when you come back (the plugin writes
 * fresh data when Obsidian goes to the background).
 */
class OpenActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val uri = intent?.data
        if (uri != null) {
            try {
                startActivity(Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                Widgets.refreshSoon(this, 45_000L)
            } catch (e: ActivityNotFoundException) {
                Toast.makeText(this, "Obsidian не установлен", Toast.LENGTH_LONG).show()
            }
        }
        finish()
    }
}
