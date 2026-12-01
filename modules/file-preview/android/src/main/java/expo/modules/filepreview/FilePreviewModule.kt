package expo.modules.filepreview

import android.content.Intent
import android.net.Uri
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class FilePreviewModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("FilePreview")

    AsyncFunction("preview") { contentUri: String, mimeType: String ->
      val intent = Intent(Intent.ACTION_VIEW)
        .setDataAndTypeAndNormalize(Uri.parse(contentUri), mimeType)
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      appContext.throwingActivity.startActivity(intent)
    }
  }
}
