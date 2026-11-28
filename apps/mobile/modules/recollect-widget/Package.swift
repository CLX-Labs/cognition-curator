// swift-tools-version: 5.9
import PackageDescription

let package = Package(
  name: "RecollectWidgetTests",
  platforms: [.macOS(.v14), .iOS("18.4")],
  targets: [
    .target(name: "RecollectWidgetCore", path: "ios",
      exclude: ["RecollectWidgetModule.swift", "RecollectWidget.podspec", "PrivacyInfo.xcprivacy"]),
    .testTarget(name: "RecollectWidgetTests", dependencies: ["RecollectWidgetCore"], path: "tests")
  ]
)
