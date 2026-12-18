// Registers the service worker and watches for updates in IIFE
// Hosts the app's only Trusted Types policy (CSP: trusted-types sw-register)
(() => {
  const SW_URL = "./sw.js";

  const secureContext =
    location.protocol === "https:" ||
    location.hostname === "localhost" ||
    location.hostname === "127.0.0.1";

  // file:// and plain http: no service workers, fail silently.
  if (!("serviceWorker" in navigator) || !secureContext) return;

  let scriptURL = SW_URL;
  if ("trustedTypes" in window) {
    // Chromium: register() demands a TrustedScriptURL object, not a string.
    // Firefox/Safari have no Trusted Types: the plain string above is fine.
    const policy = trustedTypes.createPolicy("sw-register", {
      createScriptURL(url) {
        if (url !== SW_URL) throw new TypeError("blocked script URL");
        return url;
      },
    });
    scriptURL = policy.createScriptURL(SW_URL);
  }

  // The new worker that finished installing and is waiting
  let pendingWorker = null;

  window.addEventListener("load", () => {
    // Wire the Reload button once. During "load" the whole DOM exists, so getElementById is guaranteed to find it.
    document.getElementById("updateReloadBtn").addEventListener("click", () => {
      if (!pendingWorker) return; // no update pending: button does nothing
      pendingWorker.postMessage("SKIP_WAITING"); // tell the worker: activate now
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        window.location.reload(); // reload only after the new worker is in control
      });
      setTimeout(() => window.location.reload(), 2000); // fallback if that event never fires
    });

    navigator.serviceWorker
      .register(scriptURL)
      .then((reg) => {
        reg.update().catch(() => {});
        watchForUpdates(reg);
      })
      .catch(() => {});
  });

  function watchForUpdates(reg) {
    if (reg.waiting) {
      showUpdateBanner(reg.waiting);
      return;
    }
    const track = (worker) => {
      if (!worker) return;
      worker.addEventListener("statechange", () => {
        if (
          worker.state === "installed" &&
          navigator.serviceWorker.controller
        ) {
          showUpdateBanner(worker);
        }
      });
    };
    if (reg.installing) track(reg.installing); // update already in flight
    reg.addEventListener("updatefound", () => track(reg.installing));
  }

  function showUpdateBanner(worker) {
    pendingWorker = worker; // park it for the click handler
    const banner = document.getElementById("updateBanner");
    if (banner && banner.hidden) banner.hidden = false; // reveal w/o focus steal
  }
})();
