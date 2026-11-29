#!/bin/bash
# macOS build of the reference app (for hover / pointer checks): SCREEN=buttons build/mac/GlassRefMac.app/Contents/MacOS/GlassRefMac
set -e
cd "$(dirname "$0")"
export DEVELOPER_DIR=/Applications/Xcode-27.0-RC.app/Contents/Developer
A=build/mac/GlassRefMac.app/Contents
rm -rf build/mac/GlassRefMac.app && mkdir -p $A/MacOS $A/Resources
sed -e 's/Image(uiImage: UIImage(/Image(nsImage: NSImage(/' -e 's/\.statusBarHidden(true)//' App.swift > build/mac/AppMac.swift
xcrun swiftc -parse-as-library -sdk "$(xcrun --sdk macosx --show-sdk-path)" -target arm64-apple-macos26.0 -O build/mac/AppMac.swift -o $A/MacOS/GlassRefMac
cp ../backgrounds/*.png ../probe/bg/*.png ../probe/layout.json $A/Resources/
cat > $A/Info.plist <<'PL'
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>GlassRefMac</string>
<key>CFBundleIdentifier</key><string>dev.liquidglass.refmac</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>LSMinimumSystemVersion</key><string>26.0</string>
</dict></plist>
PL
codesign -s - build/mac/GlassRefMac.app >/dev/null 2>&1 || true
echo built
