// Prints the text of a PDF (macOS PDFKit). Used by the tests to check what an invoice says.
// Run: swift scripts/pdf-text.swift file.pdf
import Foundation
import PDFKit

guard CommandLine.arguments.count > 1, let doc = PDFDocument(url: URL(fileURLWithPath: CommandLine.arguments[1])) else {
  FileHandle.standardError.write("usage: pdf-text.swift file.pdf\n".data(using: .utf8)!)
  exit(1)
}
print(doc.string ?? "")
