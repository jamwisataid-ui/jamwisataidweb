package expo.modules.broadcastservice

import android.content.Intent
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Starts and stops the microphone foreground service that keeps a muthowif's live broadcast
 * audible while the app is in the background. The JS side calls start() once the LiveKit room
 * is live and stop() when the broadcast ends or the panel unmounts.
 */
class BroadcastServiceModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("BroadcastService")

    Function("start") { title: String, body: String ->
      val context = appContext.reactContext ?: return@Function false
      val intent = Intent(context, BroadcastForegroundService::class.java)
        .putExtra(BroadcastForegroundService.EXTRA_TITLE, title)
        .putExtra(BroadcastForegroundService.EXTRA_BODY, body)
      try {
        ContextCompat.startForegroundService(context, intent)
        true
      } catch (error: Exception) {
        // Android refuses to start a microphone service from the background or without the
        // RECORD_AUDIO grant; the broadcast still works in the foreground.
        false
      }
    }

    Function("stop") {
      val context = appContext.reactContext ?: return@Function false
      context.stopService(Intent(context, BroadcastForegroundService::class.java))
    }
  }
}
