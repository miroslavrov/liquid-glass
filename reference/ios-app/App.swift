import SwiftUI

@main
struct RefApp: App {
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
