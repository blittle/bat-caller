// Makes the page an app: it opens with no network, and it can be installed.
let offer = null, tell = () => {};
const installed = () => ["standalone", "fullscreen"].some(m => matchMedia(`(display-mode: ${m})`).matches) && !document.fullscreenElement || navigator.standalone === true;
// An iPad says it is a Mac, but a Mac has no touch screen.
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export const installer = {
  /** True when the browser can install the game now. */
  get ready() { return !!offer; },
  /** True on an iPhone or iPad, where only the player can install it: Share, then Add to Home Screen. */
  get byHand() { return apple && !installed(); },
  /** Call f whenever the answers above may have changed. */
  watch(f) { tell = f; },
  async ask() { const o = offer; offer = null; await o?.prompt(); tell(); },
};
addEventListener("beforeinstallprompt", e => { e.preventDefault(); offer = e; tell(); });
addEventListener("appinstalled", () => { offer = null; tell(); });

// Only the published page has versions, and a <base> that names one. While you work on the game nothing is kept.
if (document.querySelector("base") && "serviceWorker" in navigator) {
  const top = new URL("../../", document.baseURI);
  const start = () => navigator.serviceWorker.register(new URL("sw.js", top), { scope: top }).catch(e => console.warn("No offline play:", e));
  if (document.readyState === "complete") start(); else addEventListener("load", start);
}
