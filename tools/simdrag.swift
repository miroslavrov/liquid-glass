// Mouse drag on the Simulator window (touch on the device).
// usage: swift tools/simdrag.swift ox oy scale  x0 y0 [x y ms]...  (device pt; ox,oy = screen pos of device pt 0,0; scale = screen px per pt)
// a segment "x y ms" moves to (x,y) over ms milliseconds at 120 Hz; "hold ms" = keep still;
// "up ms" = lift and wait, "at x y" = move the lifted pointer, "down" = touch again at the current point (repeated / interrupted taps).
import CoreGraphics
import Foundation
let a = CommandLine.arguments.dropFirst().map { $0 }
let ox = Double(a[0])!, oy = Double(a[1])!, s = Double(a[2])!
func P(_ x: Double, _ y: Double) -> CGPoint { CGPoint(x: ox + x * s, y: oy + y * s) }
func post(_ t: CGEventType, _ p: CGPoint) {
  CGEvent(mouseEventSource: nil, mouseType: t, mouseCursorPosition: p, mouseButton: .left)!.post(tap: .cghidEventTap)
}
var x = Double(a[3])!, y = Double(a[4])!
post(.mouseMoved, P(x, y)); usleep(50_000)
post(.leftMouseDown, P(x, y))
var i = 5
while i < a.count {
  if a[i] == "up" { post(.leftMouseUp, P(x, y)); usleep(useconds_t(Double(a[i + 1])! * 1000)); i += 2; continue }
  if a[i] == "at" { x = Double(a[i + 1])!; y = Double(a[i + 2])!; post(.mouseMoved, P(x, y)); i += 3; continue }
  if a[i] == "down" { post(.leftMouseDown, P(x, y)); i += 1; continue }
  if a[i] == "hold" { usleep(useconds_t(Double(a[i + 1])! * 1000)); post(.leftMouseDragged, P(x, y)); i += 2; continue }
  let tx = Double(a[i])!, ty = Double(a[i + 1])!, ms = Double(a[i + 2])!
  let n = max(1, Int(ms / 8.33))
  for k in 1...n {
    let f = Double(k) / Double(n)
    post(.leftMouseDragged, P(x + (tx - x) * f, y + (ty - y) * f)); usleep(8_333)
  }
  x = tx; y = ty; i += 3
}
post(.leftMouseUp, P(x, y))
