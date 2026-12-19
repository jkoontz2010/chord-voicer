import ExpoModulesCore
import PDFKit
import UIKit

/// Draws pages of a PDF to PNG files for Chord Voicer's sheet music screen.
/// The notes are read from the PDF in JavaScript; this only makes the picture that is shown.
public class PdfPageModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PdfPage")

    /// Draws page `page` (from 0) of the PDF at `uri`, `width` pixels wide, on white.
    /// Resolves with the PNG's file URL and its size in pixels.
    AsyncFunction("render") { (uri: String, page: Int, width: Double, promise: Promise) in
      let url: URL
      if let parsed = URL(string: uri), parsed.scheme != nil {
        url = parsed
      } else {
        url = URL(fileURLWithPath: uri)
      }
      guard let doc = PDFDocument(url: url) else {
        promise.reject("ERR_PDF_OPEN", "The PDF could not be opened.")
        return
      }
      guard let pdfPage = doc.page(at: page) else {
        promise.reject("ERR_PDF_PAGE", "The PDF has no such page.")
        return
      }
      let box = pdfPage.bounds(for: .cropBox)
      guard box.width > 0, box.height > 0, width > 0 else {
        promise.reject("ERR_PDF_SIZE", "The page has no size.")
        return
      }
      let scale = CGFloat(width) / box.width
      let size = CGSize(width: (box.width * scale).rounded(), height: (box.height * scale).rounded())
      let format = UIGraphicsImageRendererFormat()
      format.scale = 1
      format.opaque = true
      let image = UIGraphicsImageRenderer(size: size, format: format).image { ctx in
        UIColor.white.setFill()
        ctx.fill(CGRect(origin: .zero, size: size))
        let cg = ctx.cgContext
        // PDF pages have their origin at the bottom left
        cg.translateBy(x: 0, y: size.height)
        cg.scaleBy(x: scale, y: -scale)
        pdfPage.draw(with: .cropBox, to: cg)
      }
      guard let png = image.pngData() else {
        promise.reject("ERR_PDF_IMAGE", "The page could not be drawn.")
        return
      }
      let folder = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
      // a new name every time, so an image view never shows the page of an earlier PDF
      if page == 0, let old = try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil) {
        for file in old where file.lastPathComponent.hasPrefix("cv-sheet-page-") {
          try? FileManager.default.removeItem(at: file)
        }
      }
      let out = folder.appendingPathComponent("cv-sheet-page-\(UUID().uuidString)-\(page).png")
      do {
        try png.write(to: out, options: .atomic)
      } catch {
        promise.reject("ERR_PDF_WRITE", "The page image could not be saved.")
        return
      }
      promise.resolve([
        "uri": out.absoluteString,
        "width": Double(size.width),
        "height": Double(size.height)
      ])
    }
  }
}
