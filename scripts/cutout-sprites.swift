#!/usr/bin/env swift
/**
 * High-Precision Chroma-Key Sprite Sheet Slicer & Alpha Cutout Tool (macOS CoreGraphics).
 *
 * Usage:
 *   swift scripts/cutout-sprites.swift <mode> ...
 *
 * Modes:
 *   backdrop <inputImg> <outJpg> <width> <height> <quality>
 *     Resizes & saves a crisp 16:9 JPEG stage backdrop.
 *
 *   sheet <inputImg> <outDir> <cols> <rows> <keyHex> <maxSize> <namesCsv>
 *     Slices a cols x rows sprite sheet (auto-detecting the dominant chroma background color
 *     around each cell's border, flood-filling from cell borders so interior dark-outlined colors
 *     are NEVER damaged, applying smooth anti-aliased alpha edge feathering + color spill
 *     suppression, tight-cropping to non-transparent bounds with padding, and writing crisp PNGs).
 */
import Foundation
import AppKit
import CoreGraphics

struct RGB {
    var r: Double
    var g: Double
    var b: Double
}

func colorDist(_ a: RGB, _ b: RGB) -> Double {
    let dr = a.r - b.r
    let dg = a.g - b.g
    let db = a.b - b.b
    return sqrt(dr * dr + dg * dg + db * db)
}

func isChromaPixel(_ c: RGB, _ key: RGB, _ mode: String, _ tol: Double) -> Bool {
    let d = colorDist(c, key)
    if d < tol * 0.72 { return true }
    if mode == "magenta" {
        // Pure chroma magenta: R and B both high and close to each other, G much lower
        let mScore = min(c.r, c.b) - c.g
        if mScore > 75 && abs(c.r - c.b) < 58 && c.r > 155 && c.b > 155 && d < tol * 1.45 { return true }
    } else if mode == "green" {
        let gScore = c.g - max(c.r, c.b)
        if gScore > 65 && c.g > 140 && d < tol * 1.45 { return true }
    }
    return false
}

func loadBitmap(path: String) -> (width: Int, height: Int, pixels: [UInt8])? {
    guard let img = NSImage(contentsOfFile: path) else {
        fputs("ERROR: Failed to load image \(path)\n", stderr)
        return nil
    }
    var rect = CGRect(origin: .zero, size: img.size)
    guard let cg = img.cgImage(forProposedRect: &rect, context: nil, hints: nil) else {
        fputs("ERROR: Failed to get CGImage for \(path)\n", stderr)
        return nil
    }
    let w = cg.width
    let h = cg.height
    var data = [UInt8](repeating: 0, count: w * h * 4)
    let cs = CGColorSpaceCreateDeviceRGB()
    let bitmapInfo = CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue
    guard let ctx = CGContext(
        data: &data,
        width: w,
        height: h,
        bitsPerComponent: 8,
        bytesPerRow: w * 4,
        space: cs,
        bitmapInfo: bitmapInfo
    ) else { return nil }
    ctx.draw(cg, in: CGRect(x: 0, y: 0, width: w, height: h))
    // Unpremultiply
    for i in stride(from: 0, to: data.count, by: 4) {
        let a = Int(data[i + 3])
        if a > 0 && a < 255 {
            data[i] = UInt8(min(255, Int(data[i]) * 255 / a))
            data[i + 1] = UInt8(min(255, Int(data[i + 1]) * 255 / a))
            data[i + 2] = UInt8(min(255, Int(data[i + 2]) * 255 / a))
        }
    }
    return (w, h, data)
}

func savePNG(width: Int, height: Int, rgba: [UInt8], maxDim: Int, to outPath: String) {
    // Premultiply for CGImage
    var premul = rgba
    for i in stride(from: 0, to: premul.count, by: 4) {
        let a = Int(premul[i + 3])
        premul[i] = UInt8((Int(premul[i]) * a) / 255)
        premul[i + 1] = UInt8((Int(premul[i + 1]) * a) / 255)
        premul[i + 2] = UInt8((Int(premul[i + 2]) * a) / 255)
    }
    let cs = CGColorSpaceCreateDeviceRGB()
    let bitmapInfo = CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue
    guard let provider = CGDataProvider(data: Data(premul) as CFData),
          let cgImg = CGImage(
            width: width,
            height: height,
            bitsPerComponent: 8,
            bitsPerPixel: 32,
            bytesPerRow: width * 4,
            space: cs,
            bitmapInfo: CGBitmapInfo(rawValue: bitmapInfo),
            provider: provider,
            decode: nil,
            shouldInterpolate: true,
            intent: .defaultIntent
          ) else { return }

    var finalImg = cgImg
    let largest = max(width, height)
    if largest > maxDim {
        let scale = Double(maxDim) / Double(largest)
        let nw = max(1, Int(round(Double(width) * scale)))
        let nh = max(1, Int(round(Double(height) * scale)))
        if let ctx = CGContext(
            data: nil,
            width: nw,
            height: nh,
            bitsPerComponent: 8,
            bytesPerRow: nw * 4,
            space: cs,
            bitmapInfo: bitmapInfo
        ) {
            ctx.interpolationQuality = .high
            ctx.draw(cgImg, in: CGRect(x: 0, y: 0, width: nw, height: nh))
            if let scaled = ctx.makeImage() {
                finalImg = scaled
            }
        }
    }

    let rep = NSBitmapImageRep(cgImage: finalImg)
    if let pngData = rep.representation(using: .png, properties: [:]) {
        try? FileManager.default.createDirectory(
            atPath: (outPath as NSString).deletingLastPathComponent,
            withIntermediateDirectories: true
        )
        try? pngData.write(to: URL(fileURLWithPath: outPath))
    }
}

func saveBackdropJPEG(inPath: String, outPath: String, width: Int, height: Int, quality: Double) {
    guard let img = NSImage(contentsOfFile: inPath) else {
        fputs("ERROR: Could not open backdrop \(inPath)\n", stderr)
        exit(1)
    }
    var rect = CGRect(origin: .zero, size: img.size)
    guard let cg = img.cgImage(forProposedRect: &rect, context: nil, hints: nil) else { exit(1) }
    let cs = CGColorSpaceCreateDeviceRGB()
    let bitmapInfo = CGImageAlphaInfo.noneSkipLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue
    guard let ctx = CGContext(
        data: nil,
        width: width,
        height: height,
        bitsPerComponent: 8,
        bytesPerRow: width * 4,
        space: cs,
        bitmapInfo: bitmapInfo
    ) else { exit(1) }
    ctx.interpolationQuality = .high
    ctx.draw(cg, in: CGRect(x: 0, y: 0, width: width, height: height))
    guard let scaled = ctx.makeImage() else { exit(1) }
    let rep = NSBitmapImageRep(cgImage: scaled)
    if let jpgData = rep.representation(using: .jpeg, properties: [.compressionFactor: quality]) {
        try? FileManager.default.createDirectory(
            atPath: (outPath as NSString).deletingLastPathComponent,
            withIntermediateDirectories: true
        )
        try? jpgData.write(to: URL(fileURLWithPath: outPath))
        print("[cutout] Backdrop saved: \(outPath) (\(jpgData.count / 1024) KB)")
    }
}

func processSpriteCell(
    srcPixels: [UInt8],
    srcW: Int,
    x0: Int, y0: Int, cw: Int, ch: Int,
    mode: String,
    maxSize: Int,
    outPath: String
) {
    var cell = [UInt8](repeating: 0, count: cw * ch * 4)
    for y in 0..<ch {
        for x in 0..<cw {
            let si = ((y0 + y) * srcW + (x0 + x)) * 4
            let di = (y * cw + x) * 4
            cell[di] = srcPixels[si]
            cell[di + 1] = srcPixels[si + 1]
            cell[di + 2] = srcPixels[si + 2]
            cell[di + 3] = 255
        }
    }

    // Sample average chroma key color from cell border pixels
    var sumR = 0.0, sumG = 0.0, sumB = 0.0, cnt = 0.0
    for x in 0..<cw {
        for y in [0, 1, ch - 2, ch - 1] {
            let i = (y * cw + x) * 4
            sumR += Double(cell[i]); sumG += Double(cell[i + 1]); sumB += Double(cell[i + 2]); cnt += 1
        }
    }
    for y in 0..<ch {
        for x in [0, 1, cw - 2, cw - 1] {
            let i = (y * cw + x) * 4
            sumR += Double(cell[i]); sumG += Double(cell[i + 1]); sumB += Double(cell[i + 2]); cnt += 1
        }
    }
    let key = RGB(r: sumR / max(1, cnt), g: sumG / max(1, cnt), b: sumB / max(1, cnt))

    // BFS flood-fill from cell edges to mark exterior background
    var bgMask = [Bool](repeating: false, count: cw * ch)
    var queue = [Int]()
    queue.reserveCapacity(cw * ch / 2)

    func tryPush(_ x: Int, _ y: Int) {
        let idx = y * cw + x
        if bgMask[idx] { return }
        let p = idx * 4
        let c = RGB(r: Double(cell[p]), g: Double(cell[p + 1]), b: Double(cell[p + 2]))
        if isChromaPixel(c, key, mode, 108.0) {
            bgMask[idx] = true
            queue.append(idx)
        }
    }

    for x in 0..<cw { tryPush(x, 0); tryPush(x, ch - 1) }
    for y in 0..<ch { tryPush(0, y); tryPush(cw - 1, y) }

    var head = 0
    while head < queue.count {
        let idx = queue[head]; head += 1
        let x = idx % cw
        let y = idx / cw
        if x > 0 { tryPush(x - 1, y) }
        if x + 1 < cw { tryPush(x + 1, y) }
        if y > 0 { tryPush(x, y - 1) }
        if y + 1 < ch { tryPush(x, y + 1) }
    }

    // Also clear any internal enclosed pure chroma pockets (e.g. inside bow/legs/rings)
    // using a stricter chroma threshold so dark-outlined art is untouched
    for idx in 0..<(cw * ch) {
        if bgMask[idx] { continue }
        let p = idx * 4
        let c = RGB(r: Double(cell[p]), g: Double(cell[p + 1]), b: Double(cell[p + 2]))
        if isChromaPixel(c, key, mode, 62.0) {
            bgMask[idx] = true
        }
    }

    // Apply alpha + soft 1px fringe despill
    for idx in 0..<(cw * ch) {
        let p = idx * 4
        if bgMask[idx] {
            cell[p + 3] = 0
        } else {
            let x = idx % cw
            let y = idx / cw
            var nearBg = false
            for dy in -1...1 {
                for dx in -1...1 {
                    let nx = x + dx, ny = y + dy
                    if nx >= 0 && nx < cw && ny >= 0 && ny < ch && bgMask[ny * cw + nx] {
                        nearBg = true
                    }
                }
            }
            if nearBg {
                let r = Double(cell[p]), g = Double(cell[p + 1]), b = Double(cell[p + 2])
                let d = colorDist(RGB(r: r, g: g, b: b), key)
                if mode == "magenta" {
                    let spill = max(0.0, min(r, b) - g)
                    if spill > 25 {
                        // Despill magenta fringe cleanly into neutral dark/luma
                        let target = min(r, b) - spill * 0.78
                        cell[p] = UInt8(max(0, min(255, target)))
                        cell[p + 2] = UInt8(max(0, min(255, target)))
                        if d < 145 {
                            cell[p + 3] = UInt8(max(40, min(255, Int((d - 55) * 2.4))))
                        }
                    }
                } else if mode == "green" {
                    let spill = max(0.0, g - max(r, b))
                    if spill > 25 {
                        let target = g - spill * 0.82
                        cell[p + 1] = UInt8(max(0, min(255, target)))
                        if d < 145 {
                            cell[p + 3] = UInt8(max(40, min(255, Int((d - 55) * 2.4))))
                        }
                    }
                }
            }
        }
    }

    // Tight crop to opaque bounding box (ignore tiny 1-2px noise specs at edges via alpha > 30)
    var minX = cw, minY = ch, maxX = -1, maxY = -1
    for y in 2..<(ch - 2) {
        for x in 2..<(cw - 2) {
            if cell[(y * cw + x) * 4 + 3] > 35 {
                if x < minX { minX = x }
                if x > maxX { maxX = x }
                if y < minY { minY = y }
                if y > maxY { maxY = y }
            }
        }
    }
    if maxX <= minX || maxY <= minY {
        fputs("WARN: Empty sprite cell for \(outPath)\n", stderr)
        return
    }
    let pad = 4
    let bx0 = max(0, minX - pad)
    let by0 = max(0, minY - pad)
    let bx1 = min(cw - 1, maxX + pad)
    let by1 = min(ch - 1, maxY + pad)
    let bw = bx1 - bx0 + 1
    let bh = by1 - by0 + 1

    var cropped = [UInt8](repeating: 0, count: bw * bh * 4)
    for y in 0..<bh {
        for x in 0..<bw {
            let si = ((by0 + y) * cw + (bx0 + x)) * 4
            let di = (y * bw + x) * 4
            cropped[di] = cell[si]
            cropped[di + 1] = cell[si + 1]
            cropped[di + 2] = cell[si + 2]
            cropped[di + 3] = cell[si + 3]
        }
    }
    savePNG(width: bw, height: bh, rgba: cropped, maxDim: maxSize, to: outPath)
    print("[cutout] Sprite saved: \(outPath) (\(bw)x\(bh) -> max \(maxSize))")
}

// ---- CLI Entry ----
let args = CommandLine.arguments
if args.count < 2 {
    fputs("Usage: cutout-sprites.swift backdrop|sheet ...\n", stderr)
    exit(1)
}

if args[1] == "backdrop" && args.count >= 7 {
    saveBackdropJPEG(
        inPath: args[2],
        outPath: args[3],
        width: Int(args[4]) ?? 1280,
        height: Int(args[5]) ?? 720,
        quality: Double(args[6]) ?? 0.86
    )
} else if args[1] == "sheet" && args.count >= 9 {
    let inPath = args[2]
    let outDir = args[3]
    let cols = Int(args[4]) ?? 4
    let rows = Int(args[5]) ?? 2
    let mode = args[6] // "magenta" or "green"
    let maxSize = Int(args[7]) ?? 256
    let names = args[8].split(separator: ",").map(String.init)
    guard let bmp = loadBitmap(path: inPath) else { exit(1) }
    let cw = bmp.width / cols
    let ch = bmp.height / rows
    for (idx, name) in names.enumerated() {
        let r = idx / cols
        let c = idx % cols
        if r >= rows { break }
        let outPath = (outDir as NSString).appendingPathComponent("\(name).png")
        processSpriteCell(
            srcPixels: bmp.pixels,
            srcW: bmp.width,
            x0: c * cw,
            y0: r * ch,
            cw: cw,
            ch: ch,
            mode: mode,
            maxSize: maxSize,
            outPath: outPath
        )
    }
} else if args[1] == "rects" && args.count >= 7 {
    // rects <inputImg> <outDir> <mode> <maxSize> <spec1;spec2;...>
    // where each spec is name:x0,y0,x1,y1 (normalized 0..1)
    let inPath = args[2]
    let outDir = args[3]
    let mode = args[4]
    let maxSize = Int(args[5]) ?? 256
    let specs = args[6].split(separator: ";").map(String.init)
    guard let bmp = loadBitmap(path: inPath) else { exit(1) }
    for spec in specs {
        let parts = spec.split(separator: ":")
        if parts.count != 2 { continue }
        let name = String(parts[0])
        let coords = parts[1].split(separator: ",").compactMap { Double($0) }
        if coords.count != 4 { continue }
        let x0 = max(0, min(bmp.width - 2, Int(round(coords[0] * Double(bmp.width)))))
        let y0 = max(0, min(bmp.height - 2, Int(round(coords[1] * Double(bmp.height)))))
        let x1 = max(x0 + 2, min(bmp.width, Int(round(coords[2] * Double(bmp.width)))))
        let y1 = max(y0 + 2, min(bmp.height, Int(round(coords[3] * Double(bmp.height)))))
        let outPath = (outDir as NSString).appendingPathComponent("\(name).png")
        processSpriteCell(
            srcPixels: bmp.pixels,
            srcW: bmp.width,
            x0: x0,
            y0: y0,
            cw: x1 - x0,
            ch: y1 - y0,
            mode: mode,
            maxSize: maxSize,
            outPath: outPath
        )
    }
} else {
    fputs("Invalid arguments\n", stderr)
    exit(1)
}
