Pod::Spec.new do |s|
  s.name           = 'PdfPage'
  s.version        = '1.0.0'
  s.summary        = 'Draws PDF pages to images for Chord Voicer'
  s.description    = 'Draws one page of a PDF to a PNG with PDFKit, so sheet music can be shown with highlights laid over it.'
  s.license        = 'MIT'
  s.author         = 'Chord Voicer'
  s.homepage       = 'https://github.com/jkoontz2010/chord-voicer'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/jkoontz2010/chord-voicer.git' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'PDFKit', 'UIKit'

  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
