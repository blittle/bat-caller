// Makes the page an app: it opens with no network, and it can be installed.
let offer = null;
export const installer = {
  /** True when the browser can install the game now. Safari never says so: there it is Share, then Add to Home Screen. */
  get ready() { return !!offer; },
  async ask() { const o = offer; offer = null; await o?.prompt(); },
};
addEventListener("beforeinstallprompt", e => { e.preventDefault(); offer = e; });
addEventListener("appinstalled", () => { offer = null; });

// Only the published page has versions, and a <base> that names one. While you work on the game nothing is kept.
if (document.querySelector("base") && "serviceWorker" in navigator) {
  const top = new URL("../../", document.baseURI);
  const start = () => navigator.serviceWorker.register(new URL("sw.js", top), { scope: top }).catch(e => console.warn("No offline play:", e));
  if (document.readyState === "complete") start(); else addEventListener("load", start);
}
