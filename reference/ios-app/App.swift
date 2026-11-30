import SwiftUI

@main
struct RefApp: App {
  init() { dumpAtoms(); if env["DUMP"] == "1" { DispatchQueue.main.async { LayerDumper.shared.begin() } } }
  var body: some Scene { WindowGroup { Root() } }
}

let env = ProcessInfo.processInfo.environment
let screen = env["SCREEN"] ?? "glass"
let bgName = env["BG"] ?? "pattern"
let dark = env["DARK"] == "1"

struct BG: View {
  var body: some View {
    GeometryReader { _ in
      Image(uiImage: UIImage(contentsOfFile: Bundle.main.path(forResource: bgName, ofType: "png")!)!)
        .resizable().interpolation(.none).frame(width: 402, height: 874)
    }.ignoresSafeArea()
  }
}

struct Root: View {
  @State var v: Double = 0.4
  @State var on = true
  @State var off = false
  @State var seg = 1
  @State var tab = 0
  @State var step = 3
  @State var showSheet = screen == "sheet"
  @State var vol: Double = 0.5
  @State var lum: Double = 0.7
  @State var query = ""
  var body: some View {
    ZStack(alignment: .topLeading) {
      BG()
      switch screen {
      case "glass": glass
      case "controls": controls
      case "tabbar": tabbar
      case "buttons": buttons
      case "probe": probe
      case "merge": MergeDemo()
      case "text": text
      case "menu": menu
      case "sheet": sheet
      case "cc": cc
      case "search": search
      case "navbar": navbar
      default: glass
      }
    }
    .preferredColorScheme(dark ? .dark : .light)
    .statusBarHidden(true)
  }

  var glass: some View {
    // absolute positions in points, top-left origin
    ZStack(alignment: .topLeading) {
      Color.clear.frame(width: 80, height: 80).glassEffect(.regular, in: Circle()).offset(x: 24, y: 80)
      Color.clear.frame(width: 80, height: 80).glassEffect(.clear, in: Circle()).offset(x: 124, y: 80)
      Color.clear.frame(width: 80, height: 80).glassEffect(.regular.tint(.blue), in: Circle()).offset(x: 224, y: 80)
      Color.clear.frame(width: 354, height: 64).glassEffect(.regular, in: Capsule()).offset(x: 24, y: 200)
      Color.clear.frame(width: 354, height: 64).glassEffect(.clear, in: Capsule()).offset(x: 24, y: 290)
      Color.clear.frame(width: 354, height: 180).glassEffect(.regular, in: RoundedRectangle(cornerRadius: 36)).offset(x: 24, y: 390)
      Color.clear.frame(width: 354, height: 180).glassEffect(.clear, in: RoundedRectangle(cornerRadius: 36)).offset(x: 24, y: 600)
    }
  }

  // glass over page content (text + icon tiles) — browser twin: demo/text.html
  var text: some View {
    let tiles: [Color] = [
      Color(red: 1, green: 59 / 255, blue: 48 / 255), Color(red: 1, green: 149 / 255, blue: 0),
      Color(red: 52 / 255, green: 199 / 255, blue: 89 / 255), Color(red: 0, green: 122 / 255, blue: 1),
      Color(red: 175 / 255, green: 82 / 255, blue: 222 / 255), Color(red: 28 / 255, green: 28 / 255, blue: 30 / 255),
    ]
    return ZStack(alignment: .topLeading) {
      (dark ? Color.black : Color.white).frame(width: 402, height: 874)
      ForEach(0..<8, id: \.self) { i in
        Text("Liquid Glass \(i)").font(.system(size: 40, weight: .heavy)).foregroundStyle(dark ? Color.white : Color.black)
          .fixedSize().offset(x: 20, y: CGFloat(40 + i * 100))
        HStack(spacing: 12) {
          ForEach(0..<6, id: \.self) { j in RoundedRectangle(cornerRadius: 10).fill(tiles[j]).frame(width: 44, height: 44) }
        }.offset(x: 20, y: CGFloat(92 + i * 100))
      }
      Color.clear.frame(width: 120, height: 120).glassEffect(.clear, in: Circle()).offset(x: 30, y: 60)
      Color.clear.frame(width: 354, height: 64).glassEffect(.regular, in: Capsule()).offset(x: 24, y: 250)
      Color.clear.frame(width: 354, height: 64).glassEffect(.clear, in: Capsule()).offset(x: 24, y: 360)
      Color.clear.frame(width: 354, height: 150).glassEffect(.regular, in: RoundedRectangle(cornerRadius: 36)).offset(x: 24, y: 470)
      Color.clear.frame(width: 354, height: 150).glassEffect(.clear, in: RoundedRectangle(cornerRadius: 36)).offset(x: 24, y: 660)
    }.ignoresSafeArea()
  }

  var controls: some View {
    VStack(alignment: .leading, spacing: 28) {
      Slider(value: $v).frame(width: 354)
      HStack(spacing: 40) { Toggle("", isOn: $on).labelsHidden(); Toggle("", isOn: $off).labelsHidden() }
      Picker("", selection: $seg) { Text("One").tag(0); Text("Two").tag(1); Text("Three").tag(2) }.pickerStyle(.segmented).frame(width: 354)
      Stepper("", value: $step).labelsHidden()
      ProgressView(value: 0.6).frame(width: 354)
    }.padding(.leading, 24).padding(.top, 100)
  }

  var buttons: some View {
    VStack(alignment: .leading, spacing: 24) {
      Button("Glass") {}.buttonStyle(.glass).controlSize(.large)
      Button("Prominent") {}.buttonStyle(.glassProminent).controlSize(.large)
      Button { } label: { Image(systemName: "plus").font(.title2).frame(width: 44, height: 44) }.buttonStyle(.glass).buttonBorderShape(.circle)
      GlassEffectContainer(spacing: 20) {
        HStack(spacing: 8) {
          Image(systemName: "pencil").frame(width: 56, height: 56).glassEffect()
          Image(systemName: "eraser").frame(width: 56, height: 56).glassEffect()
        }
      }
    }.padding(.leading, 24).padding(.top, 100)
  }

  // Menu from a glass button (browser twin: demo/menu.html)
  var menu: some View {
    VStack(alignment: .leading) {
      Menu {
        Button("Copy", systemImage: "doc.on.doc") {}
        Button("Duplicate", systemImage: "plus.square.on.square") {}
        Button("Rename", systemImage: "pencil") {}
        Divider()
        Button("Delete", systemImage: "trash", role: .destructive) {}
      } label: { Label("Options", systemImage: "ellipsis.circle") }
      .buttonStyle(.glass).controlSize(.large)
    }.padding(.leading, 24).padding(.top, 100)
  }

  var sheet: some View {
    Color.clear.sheet(isPresented: $showSheet) {
      VStack(alignment: .leading, spacing: 12) {
        Text("Sheet").font(.title2.bold())
        Text("Drag the grabber between detents.").foregroundStyle(.secondary)
      }.padding(24).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      .presentationDetents([.medium, .large]).presentationDragIndicator(.visible)
    }
  }

  // Control Center-style module: four round actions and two tall level sliders in one glass container.
  var cc: some View {
    GlassEffectContainer(spacing: 16) {
      VStack(spacing: 16) {
        HStack(spacing: 16) {
          ForEach(["airplane", "wifi", "antenna.radiowaves.left.and.right", "flashlight.off.fill"], id: \.self) { n in
            Button {} label: { Image(systemName: n).font(.title2).frame(width: 64, height: 64) }
              .buttonStyle(.plain).glassEffect(.regular.interactive(), in: Circle())
          }
        }
        HStack(spacing: 16) {
          LevelBar(value: $lum, icon: "sun.max.fill")
          LevelBar(value: $vol, icon: "speaker.wave.2.fill")
        }
      }
    }.padding(.leading, 41).padding(.top, 120)
  }

  var search: some View {
    NavigationStack {
      List(["Alpha", "Bravo", "Charlie", "Delta", "Echo"], id: \.self) { Text($0) }
        .scrollContentBackground(.hidden).background(BG())
        .navigationTitle("Search")
    }.searchable(text: $query)
  }

  // Toolbar buttons in a navigation bar (jelly in bar context): a single leading button, a grouped trailing pair
  var navbar: some View {
    NavigationStack {
      BG().ignoresSafeArea()
        .navigationTitle("Title").navigationBarTitleDisplayMode(.inline)
        .toolbar {
          ToolbarItem(placement: .topBarLeading) { Button { } label: { Image(systemName: "chevron.left") } }
          ToolbarItemGroup(placement: .topBarTrailing) {
            Button { } label: { Image(systemName: "square.and.arrow.up") }
            Button { } label: { Image(systemName: "ellipsis") }
          }
        }
    }
  }

  var tabbar: some View {
    TabView(selection: $tab) {
      Tab("Home", systemImage: "house.fill", value: 0) { BG() }
      Tab("Browse", systemImage: "square.grid.2x2.fill", value: 1) { BG() }
      Tab("Radio", systemImage: "dot.radiowaves.left.and.right", value: 2) { BG() }
      Tab("Search", systemImage: "magnifyingglass", value: 3, role: .search) { BG() }
    }
  }
}

// Probe layout from layout.json: one glass shape per cell, absolute screen points.
struct Cell { let x, y, w, h, gw, gh, r: Double; let shape: String }
let probeCells: [Cell] = {
  guard let p = Bundle.main.path(forResource: "layout", ofType: "json"),
        let d = try? Data(contentsOf: URL(fileURLWithPath: p)),
        let j = try? JSONSerialization.jsonObject(with: d) as? [String: [[String: Any]]],
        let cells = j[env["LAYOUT"] ?? "A"] else { return [] }
  return cells.map { c in
    let n = { (k: String) in (c[k] as? NSNumber)?.doubleValue ?? 0 }
    return Cell(x: n("x"), y: n("y"), w: n("w"), h: n("h"), gw: n("gw"), gh: n("gh"), r: n("r"), shape: c["shape"] as? String ?? "rect")
  }
}()
let probeGlass: Glass = env["VAR"] == "clear" ? .clear : .regular

extension Root {
  var probe: some View {
    ZStack(alignment: .topLeading) {
      ForEach(Array(probeCells.enumerated()), id: \.offset) { _, c in
        Group {
          switch c.shape {
          case "circle": Color.clear.frame(width: c.gw, height: c.gh).glassEffect(probeGlass, in: Circle())
          case "capsule": Color.clear.frame(width: c.gw, height: c.gh).glassEffect(probeGlass, in: Capsule())
          default: Color.clear.frame(width: c.gw, height: c.gh).glassEffect(probeGlass, in: RoundedRectangle(cornerRadius: c.r))
          }
        }
        .offset(x: c.x + (c.w - c.gw) / 2, y: c.y + (c.h - c.gh) / 2)
      }
    }
    .frame(width: 402, height: 874, alignment: .topLeading)
    .ignoresSafeArea()
  }
}

// Two glass shapes in one GlassEffectContainer whose distance oscillates: shows how
// Liquid Glass shapes blend into each other when close (metaball-like merge).
struct MergeDemo: View {
  var body: some View {
    TimelineView(.animation) { tl in
      let t = tl.date.timeIntervalSinceReferenceDate
      let d = Double(env["GAP"] ?? "") ?? (60 + 50 * sin(t * 0.8))
      VStack(spacing: 70) {
        GlassEffectContainer(spacing: 40) {
          HStack(spacing: d) {
            Color.clear.frame(width: 80, height: 80).glassEffect(.regular, in: Circle())
            Color.clear.frame(width: 80, height: 80).glassEffect(.regular, in: Circle())
          }
        }
        GlassEffectContainer(spacing: 40) {
          HStack(spacing: d) {
            Color.clear.frame(width: 80, height: 80).glassEffect(.clear, in: Circle())
            Color.clear.frame(width: 120, height: 56).glassEffect(.clear, in: Capsule())
          }
        }
        GlassEffectContainer(spacing: 40) {
          VStack(spacing: d * 0.6) {
            Color.clear.frame(width: 200, height: 56).glassEffect(.regular, in: Capsule())
            Color.clear.frame(width: 56, height: 56).glassEffect(.regular, in: Circle())
          }
        }
      }
      .frame(width: 402, height: 874)
    }
    .ignoresSafeArea()
  }
}

// DUMP=1: every display frame from DUMP_START s after launch for DUMP_DUR s, write the presentation layer tree of
// every window (geometry, filters and their inputs, running animations) to tmp/layers.txt in the app container.
// Records the finger (window pt) from UIWindow.sendEvent, before any gesture handling, so dumps carry the input too.
final class TouchProbe {
  static var loc: CGPoint?; static var phase = "-"
  static func install() {
    guard let m1 = class_getInstanceMethod(UIWindow.self, #selector(UIWindow.sendEvent(_:))),
          let m2 = class_getInstanceMethod(UIWindow.self, #selector(UIWindow.lg_sendEvent(_:))) else { return }
    method_exchangeImplementations(m1, m2)
  }
}
extension UIWindow {
  @objc func lg_sendEvent(_ e: UIEvent) {
    if let t = e.allTouches?.first {
      TouchProbe.loc = t.location(in: self)
      TouchProbe.phase = ["B", "M", "S", "E", "C"][min(Int(t.phase.rawValue), 4)]
    }
    lg_sendEvent(e)
  }
}

final class LayerDumper: NSObject {
  static let shared = LayerDumper()
  static let inputKeys = "inputAberrationAmount inputAberrationAngle inputAberrationHeight inputAberrationOffset inputAdaptive inputAddColor inputAddWhite inputAmount inputAngle inputAspectRatio inputBias inputBleedAmount inputBleedBlurRadius inputBleedColorMatrixBlack inputBleedColorMatrixFillColor inputBleedColorMatrixSaturation inputBleedColorMatrixWhite inputBleedDarkenBlend inputBleedDistance0 inputBleedDistance1 inputBleedHeight inputBleedOffset inputBleedOpacity inputBleedSaturation inputBlurDistance0 inputBlurDistance1 inputBlurDistance2 inputBlurDistance3 inputBlurDistance4 inputBlurFillBlurRadius inputBlurFillDarkenOpacity inputBlurFillLightenOpacity inputBlurFillNormalOpacity inputBlurOpacity0 inputBlurOpacity1 inputBlurOpacity2 inputBlurOpacity3 inputBlurOpacity4 inputBlurRadius inputBounds inputClamp inputColor inputColorMatrix inputEdgeEnd inputEdgeOpacityEnd inputEdgeOpacityStart inputEdgeStart inputExtendEdges inputFaceColorMatrixBlack inputFaceColorMatrixFillColor inputFaceColorMatrixMaxLuma inputFaceColorMatrixMaxLumaSDR inputFaceColorMatrixSaturation inputFaceColorMatrixWhite inputFaceOpacity inputHardEdges inputInnerRefractionAmount inputInnerRefractionHeight inputKeyFillHighlightAmount inputKeyFillHighlightAngle inputKeyFillHighlightColorBias inputKeyFillHighlightEffectOffset inputKeyFillHighlightHeight inputKeyFillHighlightSpread inputKeyFillHighlightSpreadSDR inputLinear inputNormalizeEdges inputNormalizeEdgesTransparent inputOffset inputOuterRefractionAmount inputOuterRefractionHeight inputOverlayOpacity inputQuality inputRadius inputRefractionAmount inputRefractionAngle inputRefractionDistance0 inputRefractionDistance1 inputRefractionHeight inputRefractionOffset inputRefractionOpacity inputRingShadowBlurRadius inputRingShadowOffset inputRingShadowOpacity inputRingShadowStrokeWidth inputSDRGradientDistance0 inputSDRGradientDistance1 inputSDRShadowOpacity inputScale inputShadowAmount inputShadowBlurRadius inputShadowColor inputShadowColorMatrixBlack inputShadowColorMatrixFillColor inputShadowColorMatrixSaturation inputShadowColorMatrixWhite inputShadowDistanceOffset inputShadowHeight inputShadowOffset inputShadowOpacity inputShadowRadius inputShadowVibrancyContribution inputSourceSublayerName inputValues".split(separator: " ").map(String.init)
  static let layerKeys = ["smoothness", "effect", "effectOffset", "gaussianRadius", "mergeElements", "mode", "operation", "gradientOvalization", "contentsOneValueDistance", "contentsZeroValueDistance", "cornerRadii", "mesh", "zoom", "scale", "marginWidth", "groupName"]
  var link: CADisplayLink?
  var bits: [UIView] = []
  var frame = 0
  var t0 = CACurrentMediaTime()
  var out = ""
  var seen = Set<String>()
  let start = Double(env["DUMP_START"] ?? "6") ?? 6
  let dur = Double(env["DUMP_DUR"] ?? "2.5") ?? 2.5
  func settings(_ o: NSObject, _ d: Int, _ acc: inout String) {
    if d > 5 { return }
    var c: AnyClass? = object_getClass(o)
    while let cc = c, !["NSObject", "PTSettings"].contains(NSStringFromClass(cc)) {
      var n: UInt32 = 0
      if let ps = class_copyPropertyList(cc, &n) {
        for i in 0..<Int(n) {
          let k = String(cString: property_getName(ps[i]))
          guard let v = o.value(forKey: k) else { continue }
          let ind = String(repeating: " ", count: d * 2)
          if let so = v as? NSObject, (NSStringFromClass(type(of: so)).contains("Settings") || NSStringFromClass(type(of: so)).contains("Spec")) && !NSStringFromClass(type(of: so)).contains("FrameRate") { acc += "\(ind)\(k): \(type(of: so))\n"; settings(so, d + 1, &acc) }
          else { acc += "\(ind)\(k) = \(desc(v))\n" }
        }
        free(ps)
      }
      c = class_getSuperclass(cc)
    }
  }
  func dumpSettings() {
    var acc = ""
    for name in (env["DUMP_SETTINGS"] ?? "").split(separator: ",") {
      guard let dom = NSClassFromString(String(name)) as? NSObject.Type else { acc += "no class \(name)\n"; continue }
      let sel = NSSelectorFromString("rootSettings")
      guard dom.responds(to: sel), let r = dom.perform(sel)?.takeUnretainedValue() as? NSObject else { acc += "no rootSettings \(name)\n"; continue }
      acc += "== \(name) -> \(type(of: r))\n"; settings(r, 0, &acc)
    }
    try? acc.write(to: FileManager.default.temporaryDirectory.appendingPathComponent("settings.txt"), atomically: true, encoding: .utf8)
  }
  func begin() { TouchProbe.install(); dumpSettings(); t0 = CACurrentMediaTime(); link = CADisplayLink(target: self, selector: #selector(tick)); link?.add(to: .main, forMode: .common) }
  @objc func tick() {
    let t = CACurrentMediaTime() - t0
    if t < start { return }
    if t > start + dur {
      link?.invalidate(); link = nil
      let url = FileManager.default.temporaryDirectory.appendingPathComponent("layers.txt")
      try? out.write(to: url, atomically: true, encoding: .utf8); print("DUMPED \(url.path)"); return
    }
    // binary frame index in a 12-cell strip at the top-left corner, so every video frame names its dump frame
    if bits.isEmpty, let w = UIApplication.shared.connectedScenes.compactMap({ ($0 as? UIWindowScene)?.windows.first }).first {
      for i in 0..<12 { let v = UIView(frame: CGRect(x: CGFloat(i) * 4, y: 0, width: 4, height: 4)); v.isUserInteractionEnabled = false; w.addSubview(v); bits.append(v) }
    }
    for (i, v) in bits.enumerated() { v.backgroundColor = (frame >> i) & 1 == 1 ? .white : .black; v.superview?.bringSubviewToFront(v) }
    out += "=== t=\(String(format: "%.4f", CACurrentMediaTime())) i=\(frame)\n"
    if let p = TouchProbe.loc { out += "TOUCH \(String(format: "%.2f %.2f", p.x, p.y)) \(TouchProbe.phase)\n" }
    frame += 1
    for sc in UIApplication.shared.connectedScenes {
      guard let ws = sc as? UIWindowScene else { continue }
      for w in ws.windows { out += "WINDOW \(type(of: w)) level=\(w.windowLevel.rawValue) hidden=\(w.isHidden)\n"; dump(w.layer, 0, w.layer) }
    }
  }
  func desc(_ o: Any?) -> String { guard let o = o else { return "nil" }; if let d = o as? NSData { return "hex:" + (d as Data).map { String(format: "%02x", $0) }.joined() }
    if let v = o as? NSValue, !(o is NSNumber) { var n = 0; NSGetSizeAndAlignment(v.objCType, &n, nil); if n >= 64 { var buf = [UInt8](repeating: 0, count: n); v.getValue(&buf, size: n); return "hex:" + buf.map { String(format: "%02x", $0) }.joined() } }
    if let e = o as? NSObject, NSStringFromClass(type(of: e)).contains("Effect") {
      let ks = ["curvature", "global", "keyAmount", "keyAngle", "keyColor", "keyHeight", "keyHeightOffset", "keyHeightScale", "keySpread", "keySpreadOffset", "keySpreadScale", "fillAmount", "fillAngle", "fillColor", "fillHeight", "fillHeightOffset", "fillHeightScale", "fillSpread", "fillSpreadOffset", "fillSpreadScale", "diffuseAmountScale", "diffuseHeightScale", "diffuseSpreadScale"]
      let kv = ks.filter { e.responds(to: NSSelectorFromString($0)) }.map { "\($0)=" + String(describing: e.value(forKey: $0) ?? "nil").replacingOccurrences(of: "\n", with: " ") }
      return "<" + NSStringFromClass(type(of: e)) + " " + kv.joined(separator: " ") + ">" }
    return String(describing: o).replacingOccurrences(of: "\n", with: " ") }
  func methods(_ o: AnyObject) -> String {
    var r: [String] = []
    var c: AnyClass? = object_getClass(o)
    while let cc = c, NSStringFromClass(cc) != "NSObject" {
      var n: UInt32 = 0
      if let m = class_copyMethodList(cc, &n) { for i in 0..<Int(n) { r.append(NSStringFromSelector(method_getName(m[i]))) }; free(m) }
      r.append("|" + NSStringFromClass(cc) + "|")
      c = class_getSuperclass(cc)
    }
    return r.joined(separator: " ")
  }
  func filt(_ f: Any) -> String {
    guard let o = f as? NSObject else { return desc(f) }
    let cls = NSStringFromClass(type(of: o))
    if !seen.contains(cls) { seen.insert(cls); out += "  CLASS \(cls) methods: \(methods(o))\n" }
    var s = desc(o)
    if cls.contains("Filter") { for k in LayerDumper.inputKeys { if let v = o.value(forKey: k) { s += " \(k.dropFirst(5))=\(desc(v))" } } }
    return s
  }
  static let liteKeys = ["inputOuterRefractionAmount", "inputOuterRefractionHeight", "inputInnerRefractionAmount", "inputInnerRefractionHeight", "inputBlurRadius", "inputBlurDistance0", "inputBlurOpacity0", "inputBlurOpacity1", "inputBleedAmount", "inputBleedOpacity", "inputShadowOpacity", "inputShadowRadius", "inputRadius", "inputAmount", "inputFaceOpacity", "inputRefractionOpacity"]
  func lite(_ l: CALayer, _ root: CALayer, _ d: Int = 0) {
    let cls = NSStringFromClass(type(of: l))
    if cls.contains("SDF") || cls.contains("Morph") || cls.contains("Backdrop") || (l.filters?.isEmpty == false) || (l.presentation() ?? l).opacity < 0.999 || l.mask != nil {
      let p = l.presentation() ?? l
      let f = p.convert(p.bounds, to: root.presentation() ?? root)
      let t = p.transform
      out += "\(cls.suffix(24)) \(l.name ?? "") f=\(fmt(f)) s=\(String(format: "%.4f,%.4f", t.m11, t.m22)) op=\(p.opacity) d=\(d)\(l.mask != nil ? " mask" : "")"
      if cls.contains("SDF") { for k in ["cornerRadius", "gradientOvalization", "smoothness"] where p.responds(to: NSSelectorFromString(k)) { if let v = p.value(forKey: k) { out += " \(k)=\(desc(v))" } } }
      if cls.contains("SDFElement") {
        out += String(format: " b=%.3f,%.3f cc=%@", p.bounds.width, p.bounds.height, p.cornerCurve.rawValue)
        if p.responds(to: NSSelectorFromString("cornerRadii")), let v = p.value(forKey: "cornerRadii") as? NSValue {
          var raw = [Double](repeating: 0, count: 8); v.getValue(&raw, size: 64); out += " radii=" + raw.map { String(format: "%.3f", $0) }.joined(separator: ",")
        }
        for k in l.animationKeys() ?? [] { if let a = l.animation(forKey: k) { let d = "\(Unmanaged.passUnretained(l).toOpaque()) \(k) " + anim(a); if !seen.contains(d) { seen.insert(d); out += "\n  A " + d } } }
      }
      out += "\n"
      for x in (l.filters ?? []) + (l.backgroundFilters ?? []) {
        guard let o = x as? NSObject, NSStringFromClass(type(of: o)).contains("Filter") else { continue }
        out += "  F \(o.value(forKey: "name") ?? "")"
        for k in LayerDumper.liteKeys { if let v = o.value(forKey: k) as? NSNumber { out += " \(k.dropFirst(5))=\(v)" } }
        out += "\n"
        if "\(o.value(forKey: "name") ?? "")" == "opacityPair" {
          let t = p.transform, st = p.sublayerTransform
          out += String(format: "  OP bounds=%.2f,%.2f,%.2f,%.2f pos=%.2f,%.2f anchor=%.3f,%.3f T=%.4f,%.4f,%.4f,%.4f,%.2f,%.2f ST=%.4f,%.4f,%.2f,%.2f", p.bounds.minX, p.bounds.minY, p.bounds.width, p.bounds.height, p.position.x, p.position.y, p.anchorPoint.x, p.anchorPoint.y, t.m11, t.m12, t.m21, t.m22, t.m41, t.m42, st.m11, st.m22, st.m41, st.m42)
          out += " super=\(NSStringFromClass(type(of: l.superlayer ?? l))) \(l.superlayer?.name ?? "") subs=" + (l.sublayers ?? []).map { NSStringFromClass(type(of: $0)) + "/" + ($0.name ?? "") }.joined(separator: ",")
          out += " desc=\(o.description.replacingOccurrences(of: "\n", with: " ")) clip=\(p.masksToBounds)"
          for sub in l.sublayers ?? [] {
            let sp = sub.presentation() ?? sub
            out += String(format: " PORTAL f=%@ clip=%d", fmt(sp.frame), sp.masksToBounds ? 1 : 0)
            for k in ["sourceLayer", "hidesSourceLayer", "matchesOpacity", "matchesPosition", "matchesTransform", "sourceContextId", "sourceLayerRenderId", "crossDisplay"] where sub.responds(to: NSSelectorFromString(k)) {
              if let v = sub.value(forKey: k) { if let sl = v as? CALayer { let q = sl.presentation() ?? sl; out += " \(k)=\(NSStringFromClass(type(of: sl)))/\(sl.name ?? "")@\(fmt(q.convert(q.bounds, to: root.presentation() ?? root)))" } else { out += " \(k)=\(v)" } }
            }
          }
          for k in l.animationKeys() ?? [] { if let an = l.animation(forKey: k) { out += " A[\(k)]=" + anim(an) } }
          out += "\n"
        }
      }
    }
    for s in l.sublayers ?? [] { lite(s, root, d + 1) }
    if let m = l.mask { out += "MASK of d=\(d): "; lite(m, root, d + 1) }
  }
  func fmt(_ r: CGRect) -> String { String(format: "%.2f,%.2f,%.2f,%.2f", r.minX, r.minY, r.width, r.height) }
  func anim(_ a: CAAnimation) -> String {
    var s = "\(NSStringFromClass(type(of: a))) dur=\(a.duration) begin=\(a.beginTime) speed=\(a.speed) tf=\(desc(a.timingFunction))"
    if let p = a as? CAPropertyAnimation { s += " key=\(p.keyPath ?? "") add=\(p.isAdditive)" }
    if let b = a as? CABasicAnimation { s += " from=\(desc(b.fromValue)) to=\(desc(b.toValue)) by=\(desc(b.byValue))" }
    if let sp = a as? CASpringAnimation { s += " mass=\(sp.mass) k=\(sp.stiffness) c=\(sp.damping) v0=\(sp.initialVelocity)" }
    if let k = a as? CAKeyframeAnimation { s += " values=\(desc(k.values)) times=\(desc(k.keyTimes))" }
    if let g = a as? CAAnimationGroup { s += " group[" + (g.animations ?? []).map { anim($0) }.joined(separator: " | ") + "]" }
    return s
  }
  func dump(_ l: CALayer, _ d: Int, _ root: CALayer) {
    if env["DUMP_LITE"] == "1" { lite(l, root); return }
    let p = l.presentation() ?? l
    let f = p.convert(p.bounds, to: root.presentation() ?? root)
    let ind = String(repeating: " ", count: d)
    let cls = NSStringFromClass(type(of: l))
    if !seen.contains(cls) { seen.insert(cls); out += "\(ind)CLASS \(cls) methods: \(methods(l))\n" }
    out += "\(ind)\(cls) \(l.name ?? "") f=\(fmt(f)) r=\(p.cornerRadius) cc=\(p.cornerCurve.rawValue) op=\(p.opacity) hid=\(p.isHidden) tf=\(CATransform3DIsIdentity(p.transform) ? "I" : desc(p.transform)) d=\(l.delegate.map { String(describing: type(of: $0)) } ?? "")"
    if let sh = p as? CAShapeLayer, let path = sh.path { out += " path=\(fmt(path.boundingBox))" }
    if cls.contains("SDF") || cls.contains("Backdrop") { for k in LayerDumper.layerKeys where p.responds(to: NSSelectorFromString(k)) { if let v = p.value(forKey: k) { out += " \(k)=\(desc(v))" } } }
    out += "\n"
    for x in l.filters ?? [] { out += "\(ind) filter \(filt(x))\n" }
    for x in l.backgroundFilters ?? [] { out += "\(ind) bgfilter \(filt(x))\n" }
    if let c = l.compositingFilter { out += "\(ind) comp \(filt(c))\n" }
    for k in l.animationKeys() ?? [] { if let a = l.animation(forKey: k) { out += "\(ind) anim \(k): \(anim(a))\n" } }
    if let m = l.mask { out += "\(ind) MASK\n"; dump(m, d + 2, root) }
    for s in l.sublayers ?? [] { dump(s, d + 1, root) }
  }
}

func dumpAtoms() {
  guard env["DUMP_ATOMS"] == "1", let h = dlopen(nil, RTLD_NOW), let f = dlsym(h, "CAAtomGetString") else { return }
  typealias F = @convention(c) (UInt32) -> Unmanaged<CFString>?
  let g = unsafeBitCast(f, to: F.self)
  var o = ""
  for i in UInt32(0)..<UInt32(700) { if let s = g(i) { o += "ATOM \(i) \(s.takeUnretainedValue())\n" } }
  try? o.write(toFile: NSTemporaryDirectory() + "atoms.txt", atomically: true, encoding: .utf8)
}

struct LevelBar: View {
  @Binding var value: Double
  let icon: String
  var body: some View {
    GeometryReader { g in
      ZStack(alignment: .bottom) {
        Rectangle().fill(.white).frame(height: g.size.height * value).frame(maxHeight: .infinity, alignment: .bottom)
        Image(systemName: icon).font(.title2).foregroundStyle(.gray).padding(.bottom, 18)
      }
    }
    .frame(width: 144, height: 176)
    .clipShape(RoundedRectangle(cornerRadius: 40, style: .continuous))
    .glassEffect(.regular.interactive(), in: RoundedRectangle(cornerRadius: 40, style: .continuous))
    .gesture(DragGesture(minimumDistance: 0).onChanged { d in value = min(1, max(0, value - d.translation.height / 176 / 8)) })
  }
}
