// The only Trusted Types policy in the app
(() => {
  const SW_URL = "./sw.js";
  const secureContext =
    location.protocol === "https:" ||
    location.hostname === "localhost" ||
    location.hostname === "127.0.0.1";

  if (!("serviceWorker" in navigator) || !secureContext) return;

  let scriptURL = SW_URL;
  if ("trustedTypes" in window) {
    // Chrome: register() requires a TrustedScriptURL.
    const policy = trustedTypes.createPolicy("sw-register", {
      createScriptURL(url) {
        if (url !== SW_URL) throw new TypeError("blocked script URL");
        return url;
      },
    });
    scriptURL = policy.createScriptURL(SW_URL);
  }
  // Firefox/Safari do not implement Trusted Types: plain string is fine there.
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(scriptURL).catch(() => {});
  });
})();
