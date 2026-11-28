import ExpoModulesCore
import Foundation
import WidgetKit

public final class RecollectWidgetModule: Module {
  private let queue = DispatchQueue(label: "app.recollect.widget-publish")

  public func definition() -> ModuleDefinition {
    Name("RecollectWidget")
    AsyncFunction("setWidgetOwner") { (ownerId: String?) throws in
      let defaults = try Self.requireDefaults()
      RecollectWidgetStore.clear(defaults)
      if let ownerId {
        guard UUID(uuidString: ownerId) != nil else { throw Self.failure("Invalid widget account.") }
        defaults.set(ownerId.lowercased(), forKey: RecollectWidgetStore.ownerKey)
        defaults.synchronize()
      }
      Self.reload()
    }.runOnQueue(queue)

    AsyncFunction("publishWidget") { (json: String?) throws in
      let defaults = try Self.requireDefaults()
      guard let json else {
        RecollectWidgetStore.clear(defaults)
        Self.reload()
        return
      }
      guard json.utf8.count <= RecollectWidgetSnapshot.maximumBytes,
            let data = json.data(using: .utf8) else { throw Self.failure("Widget content is too large.") }
      let snapshot = try RecollectWidgetSnapshot.decode(data,
        activeOwner: defaults.string(forKey: RecollectWidgetStore.ownerKey))
      let safeData = try JSONEncoder().encode(snapshot)
      guard safeData.count <= RecollectWidgetSnapshot.maximumBytes else {
        throw Self.failure("Widget content is too large.")
      }
      // One encoded value makes content updates atomic at the snapshot level.
      defaults.set(safeData, forKey: RecollectWidgetStore.snapshotKey)
      defaults.synchronize()
      Self.reload()
    }.runOnQueue(queue)
  }

  private static func requireDefaults() throws -> UserDefaults {
    guard let defaults = RecollectWidgetStore.defaults() else {
      throw failure("The shared widget container is unavailable. Check this build's App Group entitlement.")
    }
    return defaults
  }
  private static func failure(_ message: String) -> NSError {
    NSError(domain: "RecollectWidget", code: 1, userInfo: [NSLocalizedDescriptionKey: message])
  }
  private static func reload() {
    WidgetCenter.shared.reloadTimelines(ofKind: "CognitionCuratorWidget")
    if #available(iOS 18.0, *) { ControlCenter.shared.reloadControls(ofKind: "CognitionCuratorWidgetControl") }
  }
}
