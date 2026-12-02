import AppKit
let folder = CommandLine.arguments[1]
for size in [16, 32, 128, 256, 512] {
    for scale in [1, 2] {
        let pixels = size * scale
        let bitmap = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: pixels, pixelsHigh: pixels, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)!
        let p = CGFloat(pixels)
        NSColor(red: 0.94, green: 0.43, blue: 0.31, alpha: 1).setFill()
        NSBezierPath(roundedRect: NSRect(x: p * 0.03, y: p * 0.03, width: p * 0.94, height: p * 0.94), xRadius: p * 0.22, yRadius: p * 0.22).fill()
        let play = NSBezierPath()
        play.move(to: NSPoint(x: p * 0.42, y: p * 0.27))
        play.line(to: NSPoint(x: p * 0.76, y: p * 0.50))
        play.line(to: NSPoint(x: p * 0.42, y: p * 0.73))
        play.close()
        NSColor.white.setFill(); play.fill()
        NSColor.white.withAlphaComponent(0.45).setFill()
        NSBezierPath(roundedRect: NSRect(x: p * 0.27, y: p * 0.27, width: p * 0.04, height: p * 0.46), xRadius: p * 0.02, yRadius: p * 0.02).fill()
        NSGraphicsContext.restoreGraphicsState()
        let suffix = scale == 2 ? "@2x" : ""
        try bitmap.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: folder + "/icon_\(size)x\(size)\(suffix).png"))
    }
}
