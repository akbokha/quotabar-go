// Run with macOS osascript. Input arrives through stdin, never a command-line argument.
ObjC.import('AppKit')
ObjC.import('CoreImage')
function run(argv) {
  const input = $.NSFileHandle.fileHandleWithStandardInput.readDataToEndOfFile
  const filter = $.CIFilter.filterWithName('CIQRCodeGenerator')
  filter.setValueForKey(input, 'inputMessage')
  const raw = filter.outputImage
  const scale = 9, pad = 42
  const side = raw.extent.size.width * scale
  const size = side + pad * 2
  const image = $.NSImage.alloc.initWithSize($.NSMakeSize(size,size))
  image.lockFocus
  $.NSColor.whiteColor.setFill
  $.NSRectFill($.NSMakeRect(0,0,size,size))
  $.NSGraphicsContext.currentContext.imageInterpolation = 1
  const rep = $.NSCIImageRep.imageRepWithCIImage(raw)
  rep.drawInRect($.NSMakeRect(pad,pad,side,side))
  image.unlockFocus
  const bitmap = $.NSBitmapImageRep.imageRepWithData(image.TIFFRepresentation)
  const png = bitmap.representationUsingTypeProperties(4,$({}))
  if (!png.writeToFileAtomically(argv[0],true)) throw Error('Cannot save pairing image')
}
