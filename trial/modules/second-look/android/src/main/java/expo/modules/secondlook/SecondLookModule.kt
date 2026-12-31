package expo.modules.secondlook

import android.provider.Settings
import expo.modules.interfaces.taskManager.TaskManagerInterface
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class SecondLookModule : Module() {
  private val taskManager: TaskManagerInterface
    get() = appContext.legacyModule<TaskManagerInterface>()
      ?: throw IllegalStateException("expo-task-manager is missing")

  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("SecondLook")

    /** Runs the task once at about `at` (ms since 1970), even if the app has been closed by then. */
    AsyncFunction("schedule") { taskName: String, at: Double ->
      taskManager.registerTask(taskName, SecondLookConsumer::class.java, mapOf("at" to at))
    }

    AsyncFunction("cancel") { taskName: String ->
      if (taskManager.taskHasConsumerOfClass(taskName, SecondLookConsumer::class.java)) {
        taskManager.unregisterTask(taskName, SecondLookConsumer::class.java)
      }
    }

    /** Lets a closed app read its position properly. Returns null, or why Android refused. */
    AsyncFunction("hold") Coroutine { -> LookService.hold(context) }

    AsyncFunction("release") { -> LookService.release(context) }

    /** Goes up by one at every restart of the phone. */
    Function("bootCount") {
      Settings.Global.getInt(context.contentResolver, Settings.Global.BOOT_COUNT, 0)
    }
  }
}
