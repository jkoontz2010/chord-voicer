import CoreAudioKit
import CoreMIDI
import ExpoModulesCore
import UIKit

/// MIDI input for Chord Voicer, straight from CoreMIDI.
/// It connects to every MIDI source the iPad can see (a piano on a USB cable, a paired Bluetooth
/// keyboard, a network session) and sends each message to JavaScript as an array of bytes.
public class CoreMidiModule: Module {
  private var client = MIDIClientRef()
  private var inputPort = MIDIPortRef()
  private var started = false

  public func definition() -> ModuleDefinition {
    Name("CoreMidi")

    Events("onMidiMessage", "onDevicesChanged")

    /// Starts listening (once) and returns the names of the connected inputs.
    Function("start") { () -> [String] in
      try self.startIfNeeded()
      self.connectAllSources()
      return self.sourceNames()
    }

    Function("getInputs") { () -> [String] in
      return self.sourceNames()
    }

    /// Shows Apple's own sheet for finding and pairing a Bluetooth MIDI keyboard.
    AsyncFunction("showBluetoothPicker") { (promise: Promise) in
      guard let root = Self.topViewController() else {
        promise.reject("ERR_NO_VIEW", "There is no window to show the Bluetooth MIDI list in.")
        return
      }
      let picker = CABTMIDICentralViewController()
      let nav = UINavigationController(rootViewController: picker)
      let closer = PickerCloser(nav: nav) { promise.resolve(nil) }
      picker.navigationItem.rightBarButtonItem = UIBarButtonItem(
        barButtonSystemItem: .done, target: closer, action: #selector(PickerCloser.close))
      // the bar button does not keep its target alive, so the picker holds on to it
      objc_setAssociatedObject(picker, &Self.closerKey, closer, .OBJC_ASSOCIATION_RETAIN_NONATOMIC)
      nav.modalPresentationStyle = .formSheet
      nav.presentationController?.delegate = closer
      root.present(nav, animated: true)
    }.runOnQueue(.main)

    OnDestroy {
      self.stop()
    }
  }

  private static var closerKey: UInt8 = 0

  private func startIfNeeded() throws {
    if started { return }
    var status = MIDIClientCreateWithBlock("ChordVoicer" as CFString, &client) { [weak self] notification in
      // sources came or went: connect to whatever is there now and tell JavaScript
      if notification.pointee.messageID == .msgSetupChanged {
        self?.connectAllSources()
        self?.sendEvent("onDevicesChanged", ["inputs": self?.sourceNames() ?? []])
      }
    }
    if status != noErr {
      throw Exception(name: "ERR_MIDI_CLIENT", description: "CoreMIDI client could not be created (\(status)).")
    }
    status = MIDIInputPortCreateWithBlock(client, "ChordVoicer In" as CFString, &inputPort) { [weak self] packetList, _ in
      self?.handle(packetList)
    }
    if status != noErr {
      throw Exception(name: "ERR_MIDI_PORT", description: "CoreMIDI input port could not be created (\(status)).")
    }
    started = true
  }

  private func stop() {
    if !started { return }
    MIDIPortDispose(inputPort)
    MIDIClientDispose(client)
    started = false
  }

  /// Connecting a source that is already connected does nothing, so this is safe to repeat.
  private func connectAllSources() {
    if !started { return }
    let count = MIDIGetNumberOfSources()
    for index in 0..<count {
      let source = MIDIGetSource(index)
      if source != 0 {
        MIDIPortConnectSource(inputPort, source, nil)
      }
    }
  }

  private func sourceNames() -> [String] {
    var names: [String] = []
    let count = MIDIGetNumberOfSources()
    for index in 0..<count {
      let source = MIDIGetSource(index)
      if source == 0 { continue }
      var offline: Int32 = 0
      MIDIObjectGetIntegerProperty(source, kMIDIPropertyOffline, &offline)
      if offline != 0 { continue }
      var unmanaged: Unmanaged<CFString>?
      var name = "MIDI device"
      if MIDIObjectGetStringProperty(source, kMIDIPropertyDisplayName, &unmanaged) == noErr, let value = unmanaged {
        name = value.takeRetainedValue() as String
      }
      names.append(name)
    }
    return names
  }

  /// One packet can hold several messages. Each is sent on its own, as the bytes a browser's Web MIDI would give.
  private func handle(_ packetList: UnsafePointer<MIDIPacketList>) {
    let packetCount = Int(packetList.pointee.numPackets)
    guard let listOffset = MemoryLayout<MIDIPacketList>.offset(of: \MIDIPacketList.packet),
          let dataOffset = MemoryLayout<MIDIPacket>.offset(of: \MIDIPacket.data) else { return }
    var packet = UnsafeRawPointer(packetList).advanced(by: listOffset).assumingMemoryBound(to: MIDIPacket.self)
    for _ in 0..<packetCount {
      let length = Int(packet.pointee.length)
      let bytes = UnsafeRawPointer(packet).advanced(by: dataOffset).assumingMemoryBound(to: UInt8.self)
      var i = 0
      while i < length {
        let status = bytes[i]
        if status < 0x80 { i += 1; continue }           // stray data byte
        if status >= 0xF0 {                             // system messages: clock, sysex and the like are skipped
          if status == 0xF0 {
            i += 1
            while i < length && bytes[i] != 0xF7 { i += 1 }
          }
          i += 1
          continue
        }
        let kind = status & 0xF0
        let size = (kind == 0xC0 || kind == 0xD0) ? 2 : 3
        if i + size > length { break }
        var message: [Int] = []
        for k in 0..<size { message.append(Int(bytes[i + k])) }
        sendEvent("onMidiMessage", ["data": message])
        i += size
      }
      packet = UnsafePointer(MIDIPacketNext(packet))
    }
  }

  private static func topViewController() -> UIViewController? {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    let window = scenes.flatMap { $0.windows }.first { $0.isKeyWindow } ?? scenes.first?.windows.first
    var top = window?.rootViewController
    while let presented = top?.presentedViewController { top = presented }
    return top
  }
}

/// Closes the Bluetooth sheet from its Done button, and notices when it is swiped away.
private class PickerCloser: NSObject, UIAdaptivePresentationControllerDelegate {
  private weak var nav: UINavigationController?
  private var done: (() -> Void)?

  init(nav: UINavigationController, done: @escaping () -> Void) {
    self.nav = nav
    self.done = done
  }

  @objc func close() {
    nav?.dismiss(animated: true) { [weak self] in self?.finish() }
  }

  func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
    finish()
  }

  private func finish() {
    done?()
    done = nil
  }
}
