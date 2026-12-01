import { Platform } from 'react-native';

import { requireNativeModule } from 'expo';
import type { File } from 'expo-file-system';

const FilePreview = requireNativeModule<{
  preview(uri: string, mimeType?: string): Promise<void>;
}>('FilePreview');

// replace with File.preview() from expo-file-system once on SDK 58
export function previewFile(file: File, mimeType: string): Promise<void> {
  return Platform.OS === 'android'
    ? FilePreview.preview(file.contentUri, mimeType)
    : FilePreview.preview(file.uri);
}
