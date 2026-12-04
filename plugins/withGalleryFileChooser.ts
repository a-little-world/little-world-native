import { ConfigPlugin, withMainActivity } from 'expo/config-plugins';

// The webview's file chooser only offers camera and the files app. It opens via
// startActivityForResult on MainActivity, so the photo picker is added there.

const MARKER = 'withGalleryOption';

const IMPORTS = `
import android.content.Intent
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts.PickMultipleVisualMedia
import androidx.activity.result.contract.ActivityResultContracts.PickVisualMedia
import androidx.core.content.IntentCompat`;

const METHODS = `
  @Deprecated("Deprecated in Java")
  override fun startActivityForResult(intent: Intent, requestCode: Int, options: Bundle?) {
    super.startActivityForResult(${MARKER}(intent), requestCode, options)
  }

  private fun ${MARKER}(chooser: Intent): Intent {
    if (chooser.action != Intent.ACTION_CHOOSER) return chooser
    val fileIntent = IntentCompat.getParcelableExtra(chooser, Intent.EXTRA_INTENT, Intent::class.java)
    if (fileIntent?.action != Intent.ACTION_GET_CONTENT) return chooser

    val mimeTypes = fileIntent.getStringArrayExtra(Intent.EXTRA_MIME_TYPES) ?: arrayOf(fileIntent.type ?: "*/*")
    val acceptsImages = mimeTypes.any { it == "*/*" || it.startsWith("image/") }
    val acceptsVideos = mimeTypes.any { it == "*/*" || it.startsWith("video/") }
    val mediaType = when {
      acceptsImages && acceptsVideos -> PickVisualMedia.ImageAndVideo
      acceptsImages -> PickVisualMedia.ImageOnly
      acceptsVideos -> PickVisualMedia.VideoOnly
      else -> return chooser
    }

    val request = PickVisualMediaRequest(mediaType)
    val galleryIntent =
      if (fileIntent.getBooleanExtra(Intent.EXTRA_ALLOW_MULTIPLE, false)) PickMultipleVisualMedia().createIntent(this, request)
      else PickVisualMedia().createIntent(this, request)
    val initialIntents = IntentCompat.getParcelableArrayExtra(chooser, Intent.EXTRA_INITIAL_INTENTS, Intent::class.java).orEmpty()
    return chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, arrayOf(*initialIntents, galleryIntent))
  }
`;

const withGalleryFileChooser: ConfigPlugin = config =>
  withMainActivity(config, config => {
    if (config.modResults.language !== 'kt') {
      throw new Error('withGalleryFileChooser: MainActivity is not Kotlin');
    }
    const contents = config.modResults.contents;
    if (contents.includes(MARKER)) return config;

    config.modResults.contents = contents
      .replace(/^package .*$/m, match => match + IMPORTS)
      .replace(
        /^class MainActivity : ReactActivity\(\) \{$/m,
        match => match + METHODS,
      );
    return config;
  });

export default withGalleryFileChooser;
