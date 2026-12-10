import Foundation
import CoreImage
// อ่านข้อความทีละบรรทัดจาก stdin แล้วพิมพ์เมทริกซ์ QR (0/1) ออกมา คั่นแต่ละอันด้วยบรรทัดว่าง
let ctx = CIContext()
while let line = readLine() {
  let f = CIFilter(name: "CIQRCodeGenerator")!
  f.setValue(line.data(using: .utf8), forKey: "inputMessage")
  f.setValue("M", forKey: "inputCorrectionLevel")
  let img = f.outputImage!
  let w = Int(img.extent.width), h = Int(img.extent.height)
  var px = [UInt8](repeating: 0, count: w * h * 4)
  ctx.render(img, toBitmap: &px, rowBytes: w * 4, bounds: img.extent, format: .RGBA8, colorSpace: CGColorSpaceCreateDeviceRGB())
  var out = ""
  for y in 0..<h { var row = ""; for x in 0..<w { row += px[(y * w + x) * 4] < 128 ? "1" : "0" }; out += row + "\n" }
  print(out)
}
