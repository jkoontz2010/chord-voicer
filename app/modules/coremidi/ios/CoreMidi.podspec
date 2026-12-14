Pod::Spec.new do |s|
  s.name           = 'CoreMidi'
  s.version        = '1.0.0'
  s.summary        = 'MIDI input from CoreMIDI for Chord Voicer'
  s.description    = 'Listens to every MIDI source the device sees (USB, Bluetooth, network) and passes the messages to JavaScript.'
  s.license        = 'MIT'
  s.author         = 'Chord Voicer'
  s.homepage       = 'https://github.com/jkoontz2010/chord-voicer'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/jkoontz2010/chord-voicer.git' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'CoreMIDI', 'CoreAudioKit'

  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
