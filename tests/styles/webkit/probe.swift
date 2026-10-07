// Loads standard.css and a theme in a real WKWebView (the engine Reveal runs in), under a
// given system appearance, and prints as JSON which `-apple-system-*` keywords WebKit
// accepts and what each token resolves to in each context.
//
//   probe <standard.css> <theme.css> <light|dark> <keywords.json> <tokens.json>
import AppKit
import WebKit

let a = CommandLine.arguments
func read(_ path: String) -> String { try! String(contentsOfFile: path, encoding: .utf8) }
let standard = read(a[1]), theme = read(a[2]), appearance = a[3]
let keywords = a[4], tokens = a[5]

let html = """
<!doctype html><html data-theme="macos"><head><style>\(standard)</style><style>\(theme)</style></head><body></body></html>
"""

let js = """
(() => {
  const keywords = \(keywords), tokens = \(tokens);
  const out = { supports: {}, contexts: {} };
  for (const k of keywords) out.supports[k] = CSS.supports('color', k);
  document.body.innerHTML = '<i id=r></i><div id=n data-theme="macos"><i class=p></i></div><div id=td class="theme-dark"><i class=p></i></div><div id=tl class="theme-light"><i class=p></i></div><div id=iv class="inverse"><i class=p></i></div>';
  const paint = (el, t) => { el.style.cssText = 'background-color:var(' + t + ');display:block;width:1px;height:1px'; return getComputedStyle(el).backgroundColor; };
  const grab = (el) => Object.fromEntries(tokens.map((t) => [t, paint(el, t)]));
  const root = document.documentElement;
  for (const [name, mode] of [['system', null], ['forced-light', 'light'], ['forced-dark', 'dark']]) {
    root.removeAttribute('data-color-mode'); if (mode) root.setAttribute('data-color-mode', mode);
    out.contexts[name] = grab(document.getElementById('r'));
    out.contexts[name + ' · nested [data-theme]'] = grab(document.querySelector('#n .p'));
    out.contexts[name + ' · .theme-dark'] = grab(document.querySelector('#td .p'));
    out.contexts[name + ' · .theme-light'] = grab(document.querySelector('#tl .p'));
    out.contexts[name + ' · .inverse'] = grab(document.querySelector('#iv .p'));
  }
  return JSON.stringify(out);
})()
"""

class Loaded: NSObject, WKNavigationDelegate {
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
    w.evaluateJavaScript(js) { result, error in
      if let s = result as? String { print(s); exit(0) }
      FileHandle.standardError.write("probe failed: \(String(describing: error))\n".data(using: .utf8)!); exit(2)
    }
  }
}

let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let view = WKWebView(frame: NSRect(x: 0, y: 0, width: 600, height: 400))
view.appearance = NSAppearance(named: appearance == "dark" ? .darkAqua : .aqua)
let window = NSWindow(contentRect: view.frame, styleMask: [.borderless], backing: .buffered, defer: false)
window.contentView = view
window.appearance = view.appearance
window.orderBack(nil)
let delegate = Loaded()
view.navigationDelegate = delegate
view.loadHTMLString(html, baseURL: nil)
DispatchQueue.main.asyncAfter(deadline: .now() + 15) { FileHandle.standardError.write("probe timed out\n".data(using: .utf8)!); exit(3) }
app.run()
