// Move the macOS cursor (global points) without clicking: mousemove x y [x y ...] with 300 ms between points.
import CoreGraphics
import Foundation
let a = CommandLine.arguments.dropFirst().compactMap { Double($0) }
var i = 0
while i + 1 < a.count {
  CGEvent(mouseEventSource: nil, mouseType: .mouseMoved, mouseCursorPosition: CGPoint(x: a[i], y: a[i + 1]), mouseButton: .left)?.post(tap: .cghidEventTap)
  i += 2
  if i + 1 < a.count { usleep(300_000) }
}
