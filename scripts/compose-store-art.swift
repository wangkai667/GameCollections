import AppKit
import CoreGraphics
import Foundation

struct GameStoreSpec {
    let slug: String
    let widePath: String
    let iconPath: String
    let titleEn: String
    let titleZh: String
    let tagEn: String
    let tagZh: String
    let accentHex: (CGFloat, CGFloat, CGFloat)
    let bgHex: (CGFloat, CGFloat, CGFloat)
    let iconZoom: CGFloat
}

let root = FileManager.default.currentDirectoryPath

func loadCGImage(_ path: String) -> CGImage {
    guard let img = NSImage(contentsOfFile: path),
          let tiff = img.tiffRepresentation,
          let rep = NSBitmapImageRep(data: tiff),
          let cg = rep.cgImage else {
        fputs("Failed to load image: \(path)\n", stderr)
        exit(1)
    }
    return cg
}

func savePNG(_ cgImage: CGImage, to path: String) {
    let url = URL(fileURLWithPath: path)
    try? FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
    let rep = NSBitmapImageRep(cgImage: cgImage)
    guard let data = rep.representation(using: .png, properties: [:]) else {
        fputs("Failed to encode PNG: \(path)\n", stderr)
        exit(1)
    }
    try! data.write(to: url)
}

func makeContext(w: Int, h: Int) -> CGContext {
    let cs = CGColorSpaceCreateDeviceRGB()
    let ctx = CGContext(
        data: nil,
        width: w,
        height: h,
        bitsPerComponent: 8,
        bytesPerRow: w * 4,
        space: cs,
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
    )!
    ctx.interpolationQuality = .high
    return ctx
}

func drawAspectFill(_ ctx: CGContext, img: CGImage, w: CGFloat, h: CGFloat, zoom: CGFloat = 1.0, offsetY: CGFloat = 0.0) {
    let iw = CGFloat(img.width)
    let ih = CGFloat(img.height)
    let scale = max(w / iw, h / ih) * zoom
    let dw = iw * scale
    let dh = ih * scale
    let dx = (w - dw) * 0.5
    let dy = (h - dh) * 0.5 + offsetY
    ctx.draw(img, in: CGRect(x: dx, y: dy, width: dw, height: dh))
}

func drawGradientScrim(_ ctx: CGContext, w: CGFloat, h: CGFloat, topAlpha: CGFloat, botAlpha: CGFloat, rgb: (CGFloat, CGFloat, CGFloat)) {
    let cs = CGColorSpaceCreateDeviceRGB()
    let colors: [CGFloat] = [
        rgb.0, rgb.1, rgb.2, botAlpha,
        rgb.0, rgb.1, rgb.2, 0.05,
        rgb.0, rgb.1, rgb.2, topAlpha,
    ]
    let locs: [CGFloat] = [0.0, 0.45, 1.0]
    let grad = CGGradient(colorSpace: cs, colorComponents: colors, locations: locs, count: 3)!
    ctx.drawLinearGradient(grad, start: CGPoint(x: 0, y: 0), end: CGPoint(x: 0, y: h), options: [])
}

func drawTextBlock(_ ctx: CGContext, text: String, x: CGFloat, y: CGFloat, size: CGFloat, color: NSColor, align: NSTextAlignment = .left, weight: NSFont.Weight = .heavy, shadowBlur: CGFloat = 10) {
    NSGraphicsContext.saveGraphicsState()
    let nsCtx = NSGraphicsContext(cgContext: ctx, flipped: false)
    NSGraphicsContext.current = nsCtx

    let para = NSMutableParagraphStyle()
    para.alignment = align
    let shadow = NSShadow()
    shadow.shadowColor = NSColor(calibratedRed: 0.02, green: 0.04, blue: 0.1, alpha: 0.92)
    shadow.shadowOffset = NSSize(width: 0, height: -max(2, size * 0.06))
    shadow.shadowBlurRadius = shadowBlur

    let font = NSFont.systemFont(ofSize: size, weight: weight)
    let attrs: [NSAttributedString.Key: Any] = [
        .font: font,
        .foregroundColor: color,
        .paragraphStyle: para,
        .shadow: shadow,
    ]
    let str = NSAttributedString(string: text, attributes: attrs)
    let rect: CGRect
    if align == .center {
        rect = CGRect(x: 0, y: y, width: CGFloat(ctx.width), height: size * 1.4)
    } else {
        rect = CGRect(x: x, y: y, width: CGFloat(ctx.width) - x * 2, height: size * 1.4)
    }
    str.draw(in: rect)
    NSGraphicsContext.restoreGraphicsState()
}

func drawBadgeBar(_ ctx: CGContext, x: CGFloat, y: CGFloat, w: CGFloat, h: CGFloat, accent: (CGFloat, CGFloat, CGFloat)) {
    ctx.setFillColor(red: accent.0, green: accent.1, blue: accent.2, alpha: 1.0)
    ctx.fill(CGRect(x: x, y: y, width: w, height: h))
}

func composeTitleArt(_ ctx: CGContext, spec: GameStoreSpec, w: CGFloat, h: CGFloat, compact: Bool, centered: Bool) {
    let titleSize = compact ? h * 0.165 : (centered ? w * 0.095 : h * 0.12)
    let subSize = titleSize * 0.44
    let padX = w * 0.055
    let accentCol = NSColor(calibratedRed: spec.accentHex.0, green: spec.accentHex.1, blue: spec.accentHex.2, alpha: 1.0)

    if centered {
        let baseY = h * 0.062
        drawBadgeBar(ctx, x: w * 0.34, y: baseY + subSize * 1.58, w: w * 0.32, h: max(3, h * 0.004), accent: spec.accentHex)
        drawTextBlock(ctx, text: spec.titleEn, x: 0, y: baseY + subSize * 1.88, size: titleSize, color: .white, align: .center, weight: .black)
        drawTextBlock(ctx, text: "\(spec.titleZh)  ·  \(spec.tagZh)", x: 0, y: baseY, size: subSize, color: accentCol, align: .center, weight: .bold, shadowBlur: 6)
    } else {
        let baseY = h * 0.09
        drawBadgeBar(ctx, x: padX, y: baseY + 4, w: max(4, w * 0.008), h: titleSize * 1.58, accent: spec.accentHex)
        let tx = padX + max(12, w * 0.022)
        drawTextBlock(ctx, text: spec.titleEn, x: tx, y: baseY + subSize * 1.35, size: titleSize, color: .white, align: .left, weight: .black)
        drawTextBlock(ctx, text: "\(spec.titleZh)  //  \(spec.tagEn)", x: tx, y: baseY, size: subSize, color: accentCol, align: .left, weight: .bold, shadowBlur: 6)
    }
}

let games = [
    GameStoreSpec(
        slug: "arena-grapple-3d",
        widePath: "\(root)/packaging/store-art/afps_wide.jpg",
        iconPath: "\(root)/packaging/store-art/afps_icon.jpg",
        titleEn: "ARENA GRAPPLE 3D",
        titleZh: "灰盒钩索 3D",
        tagEn: "OFFLINE SCI-FI ROGUELITE FPS",
        tagZh: "纯单机高速立体钩索射击",
        accentHex: (0.22, 0.74, 0.97),
        bgHex: (0.02, 0.05, 0.14),
        iconZoom: 1.12
    ),
    GameStoreSpec(
        slug: "midnight-rescue",
        widePath: "\(root)/packaging/store-art/zr_wide.jpg",
        iconPath: "\(root)/packaging/store-art/zr_icon.jpg",
        titleEn: "MIDNIGHT RESCUE",
        titleZh: "暗夜街区双枪",
        tagEn: "OFFLINE TWIN-STICK ACTION ROGUELITE",
        tagZh: "纯单机暗夜双枪撤离肉鸽",
        accentHex: (0.13, 0.83, 0.93),
        bgHex: (0.04, 0.03, 0.12),
        iconZoom: 1.02
    ),
]

for spec in games {
    let outDir = "\(root)/release/store-assets/\(spec.slug)"
    let wideImg = loadCGImage(spec.widePath)
    let iconImg = loadCGImage(spec.iconPath)

    // 1. Steam Header Capsule (460x215)
    do {
        let ctx = makeContext(w: 460, h: 215)
        drawAspectFill(ctx, img: wideImg, w: 460, h: 215)
        drawGradientScrim(ctx, w: 460, h: 215, topAlpha: 0.12, botAlpha: 0.82, rgb: spec.bgHex)
        composeTitleArt(ctx, spec: spec, w: 460, h: 215, compact: true, centered: false)
        savePNG(ctx.makeImage()!, to: "\(outDir)/steam_header_460x215.png")
    }

    // 2. Steam Main Capsule (616x353)
    do {
        let ctx = makeContext(w: 616, h: 353)
        drawAspectFill(ctx, img: wideImg, w: 616, h: 353)
        drawGradientScrim(ctx, w: 616, h: 353, topAlpha: 0.15, botAlpha: 0.84, rgb: spec.bgHex)
        composeTitleArt(ctx, spec: spec, w: 616, h: 353, compact: false, centered: false)
        savePNG(ctx.makeImage()!, to: "\(outDir)/steam_main_616x353.png")
    }

    // 3. Steam Library Hero Banner (1920x620, pure clean key art for Steam separate logo overlay!)
    do {
        let ctx = makeContext(w: 1920, h: 620)
        drawAspectFill(ctx, img: wideImg, w: 1920, h: 620, zoom: 1.0, offsetY: -36)
        drawGradientScrim(ctx, w: 1920, h: 620, topAlpha: 0.12, botAlpha: 0.55, rgb: spec.bgHex)
        savePNG(ctx.makeImage()!, to: "\(outDir)/steam_hero_1920x620.png")
    }

    // 4. Steam Transparent Library Logo PNG (1280x400)
    do {
        let ctx = makeContext(w: 1280, h: 400)
        let accentCol = NSColor(calibratedRed: spec.accentHex.0, green: spec.accentHex.1, blue: spec.accentHex.2, alpha: 1.0)
        drawBadgeBar(ctx, x: 42, y: 112, w: 14, h: 174, accent: spec.accentHex)
        drawTextBlock(ctx, text: spec.titleEn, x: 82, y: 178, size: 96, color: .white, align: .left, weight: .black, shadowBlur: 18)
        drawTextBlock(ctx, text: "\(spec.titleZh)  //  \(spec.tagEn)", x: 84, y: 112, size: 36, color: accentCol, align: .left, weight: .bold, shadowBlur: 12)
        savePNG(ctx.makeImage()!, to: "\(outDir)/steam_logo_1280x400.png")
    }

    // 5. Steam Library Vertical Capsule (600x900)
    do {
        let ctx = makeContext(w: 600, h: 900)
        drawAspectFill(ctx, img: wideImg, w: 600, h: 900, zoom: 1.02)
        drawGradientScrim(ctx, w: 600, h: 900, topAlpha: 0.25, botAlpha: 0.88, rgb: spec.bgHex)
        composeTitleArt(ctx, spec: spec, w: 600, h: 900, compact: false, centered: true)
        savePNG(ctx.makeImage()!, to: "\(outDir)/steam_library_600x900.png")
    }

    // 6. TapTap / Steam Full-Bleed App Icon (512x512)
    do {
        let ctx = makeContext(w: 512, h: 512)
        ctx.setFillColor(red: spec.bgHex.0, green: spec.bgHex.1, blue: spec.bgHex.2, alpha: 1.0)
        ctx.fill(CGRect(x: 0, y: 0, width: 512, height: 512))
        drawAspectFill(ctx, img: iconImg, w: 512, h: 512, zoom: spec.iconZoom)
        savePNG(ctx.makeImage()!, to: "\(outDir)/taptap_icon_512x512.png")
    }

    // 7. TapTap Featured Landscape Banner (1920x1080)
    do {
        let ctx = makeContext(w: 1920, h: 1080)
        drawAspectFill(ctx, img: wideImg, w: 1920, h: 1080)
        drawGradientScrim(ctx, w: 1920, h: 1080, topAlpha: 0.14, botAlpha: 0.78, rgb: spec.bgHex)
        composeTitleArt(ctx, spec: spec, w: 1920, h: 1080, compact: false, centered: false)
        savePNG(ctx.makeImage()!, to: "\(outDir)/taptap_banner_1920x1080.png")
    }

    // 8. TapTap Mobile Portrait Poster (1080x1920)
    do {
        let ctx = makeContext(w: 1080, h: 1920)
        drawAspectFill(ctx, img: wideImg, w: 1080, h: 1920, zoom: 1.04)
        drawGradientScrim(ctx, w: 1080, h: 1920, topAlpha: 0.25, botAlpha: 0.88, rgb: spec.bgHex)
        composeTitleArt(ctx, spec: spec, w: 1080, h: 1920, compact: false, centered: true)
        savePNG(ctx.makeImage()!, to: "\(outDir)/taptap_portrait_1080x1920.png")
    }

    print("[compose-store-art] Generated 8 official Steam/TapTap visual assets -> \(outDir)")
}
