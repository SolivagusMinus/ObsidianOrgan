package org.obsorg.widgets

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** The ↻ button on the widgets. */
class RefreshReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        if (intent.action == ACTION) Widgets.updateAll(ctx)
    }

    companion object {
        const val ACTION = "org.obsorg.widgets.REFRESH"
    }
}
