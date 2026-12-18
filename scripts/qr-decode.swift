// Prints the text of every QR code in an image or on the first page of a PDF (rendered at 3x).
// Used by the tests to check the invoice's Scan-to-pay code encodes the right UPI link.
// Run: swift scripts/qr-decode.swift file.pdf|image.png
import AppKit
import CoreImage
import PDFKit

let path = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : ""
let url = URL(fileURLWithPath: path)
var image: CIImage?
if path.lowercased().hasSuffix(".pdf"), let page = PDFDocument(url: url)?.page(at: 0) {
  let box = page.bounds(for: .mediaBox)
  let thumb = page.thumbnail(of: NSSize(width: box.width * 3, height: box.height * 3), for: .mediaBox)
  if let tiff = thumb.tiffRepresentation { image = CIImage(data: tiff) }
} else {
  image = CIImage(contentsOf: url)
}
guard let input = image,
      let detector = CIDetector(ofType: CIDetectorTypeQRCode, context: nil, options: [CIDetectorAccuracy: CIDetectorAccuracyHigh])
else {
  FileHandle.standardError.write("usage: qr-decode.swift file.pdf|image.png\n".data(using: .utf8)!)
  exit(1)
}
for feature in detector.features(in: input) {
  if let qr = feature as? CIQRCodeFeature, let text = qr.messageString { print(text) }
}
