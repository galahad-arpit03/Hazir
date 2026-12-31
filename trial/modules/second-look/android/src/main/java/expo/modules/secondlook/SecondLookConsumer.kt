package expo.modules.secondlook

import android.app.AlarmManager
import android.app.PendingIntent
import android.app.job.JobParameters
import android.app.job.JobService
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.PersistableBundle
import expo.modules.interfaces.taskManager.TaskConsumer
import expo.modules.interfaces.taskManager.TaskInterface
import expo.modules.interfaces.taskManager.TaskManagerUtilsInterface

/**
 * An alarm that runs a JavaScript task. Android gives a background task 15 seconds, so the app
 * cannot simply wait five minutes for its second reading. The alarm belongs to the system and
 * survives the app being closed; expo-task-manager restores it after a restart.
 */
class SecondLookConsumer(context: Context?, utils: TaskManagerUtilsInterface?) : TaskConsumer(context, utils) {
  private var task: TaskInterface? = null
  private var intent: PendingIntent? = null

  override fun taskType() = "second-look"

  override fun didRegister(task: TaskInterface) {
    this.task = task
    setAlarm()
  }

  override fun setOptions(options: MutableMap<String, Any>?) {
    setAlarm()
  }

  override fun didUnregister() {
    intent?.let { alarms()?.cancel(it) }
    intent?.cancel()
    intent = null
    task = null
  }

  override fun didReceiveBroadcast(intent: Intent?) {
    val current = task ?: return
    taskManagerUtils.scheduleJob(context, current, listOf(PersistableBundle()))
  }

  override fun didExecuteJob(jobService: JobService, params: JobParameters): Boolean {
    val current = task ?: return false
    current.execute(null, null) { jobService.jobFinished(params, false) }
    return true
  }

  private fun alarms() = context?.getSystemService(Context.ALARM_SERVICE) as? AlarmManager

  private fun setAlarm() {
    val current = task ?: return
    val at = (current.options?.get("at") as? Number)?.toLong() ?: return
    val pending = taskManagerUtils.createTaskIntent(context, current) ?: return
    intent = pending
    val alarms = alarms() ?: return
    // Exact alarms are allowed once the battery limit is lifted. Otherwise Android may be some minutes late.
    val exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()
    try {
      if (exact) return alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending)
    } catch (_: SecurityException) {
      // The right was taken away in between.
    }
    alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending)
  }
}
