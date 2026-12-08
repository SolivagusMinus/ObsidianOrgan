package org.obsorg.widgets

import android.app.job.JobParameters
import android.app.job.JobService

/** Periodic refresh, and the follow-ups after Obsidian was opened from a widget. */
class RefreshJob : JobService() {
    override fun onStartJob(params: JobParameters): Boolean {
        Widgets.updateAll(this)
        if (params.jobId != 100) {
            // Follow-ups: 45 s, then 2 and 6 minutes after opening Obsidian.
            val step = params.extras.getLong(EXTRA_STEP, 0)
            val next = when (step) {
                0L -> 75_000L
                1L -> 240_000L
                else -> -1L
            }
            if (next > 0) Widgets.refreshSoonStep(this, next, step + 1)
        }
        return false
    }

    override fun onStopJob(params: JobParameters): Boolean = false

    companion object {
        const val EXTRA_STEP = "step"
    }
}
