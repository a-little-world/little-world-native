import ExpoModulesCore
import QuickLook

public class FilePreviewModule: Module {
  // QLPreviewController holds its data source weakly
  private var session: PreviewSession?

  public func definition() -> ModuleDefinition {
    Name("FilePreview")

    AsyncFunction("preview") { (url: URL, promise: Promise) in
      guard let presenter = self.appContext?.utilities?.currentViewController() else {
        throw Exception(name: "NoViewController", description: "No view controller to present the preview from")
      }
      let session = PreviewSession(url: url) { [weak self] in self?.session = nil }
      let controller = QLPreviewController()
      controller.dataSource = session
      controller.delegate = session
      self.session = session
      presenter.present(controller, animated: true) { promise.resolve() }
    }.runOnQueue(.main)
  }
}

private final class PreviewSession: NSObject, QLPreviewControllerDataSource, QLPreviewControllerDelegate {
  private let url: URL
  private let onDismiss: () -> Void

  init(url: URL, onDismiss: @escaping () -> Void) {
    self.url = url
    self.onDismiss = onDismiss
  }

  func numberOfPreviewItems(in controller: QLPreviewController) -> Int {
    return 1
  }

  func previewController(_ controller: QLPreviewController, previewItemAt index: Int) -> QLPreviewItem {
    return url as NSURL
  }

  func previewControllerDidDismiss(_ controller: QLPreviewController) {
    onDismiss()
  }
}
