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
        .resizable().frame(width: 402, height: 874)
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

  var tabbar: some View {
    TabView(selection: $tab) {
      Tab("Home", systemImage: "house.fill", value: 0) { BG() }
      Tab("Browse", systemImage: "square.grid.2x2.fill", value: 1) { BG() }
      Tab("Radio", systemImage: "dot.radiowaves.left.and.right", value: 2) { BG() }
      Tab("Search", systemImage: "magnifyingglass", value: 3, role: .search) { BG() }
    }
  }
}
