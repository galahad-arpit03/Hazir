package expo.modules.secondlook

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.withTimeoutOrNull

/**
 * Android lets a closed app ask for its position only a few times an hour. While this service runs,
 * the app counts as open for location. It lives only for the seconds that one reading takes;
 * Android normally shows its notification only after ten seconds.
 */
class LookService : Service() {
  private val handler = Handler(Looper.getMainLooper())

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val problem = try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        startForeground(ID, notification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION)
      } else {
        startForeground(ID, notification())
      }
      null
    } catch (e: RuntimeException) {
      e.javaClass.simpleName
    }
    started?.complete(problem ?: "")
    if (problem != null) stopSelf() else {
      handler.removeCallbacksAndMessages(null)
      handler.postDelayed({ stopSelf() }, LONGEST_MS)
    }
    return START_NOT_STICKY
  }

  override fun onDestroy() {
    handler.removeCallbacksAndMessages(null)
    super.onDestroy()
  }

  private fun notification(): Notification {
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      getSystemService(NotificationManager::class.java)
        .createNotificationChannel(NotificationChannel(CHANNEL, "Location check", NotificationManager.IMPORTANCE_MIN))
      Notification.Builder(this, CHANNEL)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(this)
    }
    return builder
      .setContentTitle("Checking the boundary")
      .setSmallIcon(android.R.drawable.ic_menu_mylocation)
      .build()
  }

  companion object {
    private const val ID = 7301
    private const val CHANNEL = "look"
    private const val LONGEST_MS = 30_000L

    @Volatile
    private var started: CompletableDeferred<String>? = null

    /** Null when running; otherwise the reason why Android refused. */
    suspend fun hold(context: Context): String? {
      val waiting = CompletableDeferred<String>()
      started = waiting
      try {
        val intent = Intent(context, LookService::class.java)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(intent) else context.startService(intent)
      } catch (e: RuntimeException) {
        return e.javaClass.simpleName
      }
      return (withTimeoutOrNull(2_000) { waiting.await() } ?: "TooSlow").ifEmpty { null }
    }

    fun release(context: Context) {
      context.stopService(Intent(context, LookService::class.java))
    }
  }
}
