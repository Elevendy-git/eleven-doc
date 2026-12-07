/* Umami Cloud: opt-in configuration, production-only visits and reader events.
   https://umami.is/docs/tracker-configuration
   https://umami.is/docs/tracker-functions */
(() => {
  "use strict";

  if (window.portfolioAnalytics) return;
  const api = { projectOpened() {}, chapterOpened() {} };
  window.portfolioAnalytics = api;

  const websiteId = (document.currentScript?.getAttribute("data-website-id") || "").trim();
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const paths = new Set(["/eleven-doc/", "/eleven-doc/en/"]);
  const location = window.location;
  function privacyDisabled() {
    const navigator = window.navigator || {};
    if (navigator.globalPrivacyControl === true || [navigator.doNotTrack, navigator.msDoNotTrack, window.doNotTrack]
      .some((value) => value === "1" || value === "yes" || value === 1 || value === true)) return true;
    try { return Boolean(window.localStorage.getItem("umami.disabled")); }
    catch { return true; }
  }
  if (!uuid.test(websiteId) || location.protocol !== "https:" || location.hostname !== "elevendy-git.github.io" ||
      !paths.has(location.pathname) || privacyDisabled()) return;

  const projects = new Set(["bing-app", "copilot-mac", "copilot-macos-ui-kit", "competitor-research", "delysium", "digital-china", "deep-blue", "bard-ai"]);
  const groups = new Set(["global", "china", "task", "chat"]);
  const sectionIdPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const locale = document.documentElement.lang.startsWith("en") ? "en" : "zh";
  const queue = [];
  let ready = false;
  let failed = false;
  function stop() {
    failed = true;
    ready = false;
    queue.length = 0;
  }
  function send(event) {
    if (failed) return;
    if (privacyDisabled()) { stop(); return; }
    try {
      if (typeof window.umami?.track !== "function") return;
      const request = event ? window.umami.track(event.name, event.data) : window.umami.track();
      Promise.resolve(request).catch(() => {});
    } catch {
      // Analytics failures must never interrupt reading or navigation.
    }
  }
  function record(name, projectId, sectionId, group) {
    if (failed || !projects.has(projectId) || typeof sectionId !== "string" || sectionId.length > 64 ||
        !sectionIdPattern.test(sectionId) || (group !== undefined && !groups.has(group))) return;
    if (privacyDisabled()) { stop(); return; }
    const data = { project_id: projectId, section_id: sectionId, locale };
    if (group !== undefined) data.group = group;
    const event = { name, data };
    if (ready) send(event);
    else if (queue.length < 32) queue.push(event);
  }
  api.projectOpened = (projectId, sectionId, group) => record("project_open", projectId, sectionId, group);
  api.chapterOpened = (projectId, sectionId, group) => record("chapter_open", projectId, sectionId, group);

  try {
    const script = document.createElement("script");
    script.id = "portfolio-umami";
    script.src = "https://cloud.umami.is/script.js";
    script.async = true;
    script.referrerPolicy = "no-referrer";
    script.setAttribute("data-website-id", websiteId.toLowerCase());
    script.setAttribute("data-domains", "elevendy-git.github.io");
    script.setAttribute("data-auto-track", "false");
    script.setAttribute("data-exclude-search", "true");
    script.setAttribute("data-exclude-hash", "true");
    script.setAttribute("data-do-not-track", "true");
    script.setAttribute("data-fetch-credentials", "omit");
    script.setAttribute("data-performance", "false");
    script.setAttribute("data-errors", "false");
    script.onload = () => {
      if (failed || ready) return;
      try {
        if (privacyDisabled() || typeof window.umami?.track !== "function") { stop(); return; }
        ready = true;
        // Auto tracking is off: record one visit, then the bounded startup queue.
        send();
        queue.splice(0).forEach(send);
      } catch { stop(); }
    };
    script.onerror = stop;
    document.head.append(script);
  } catch { stop(); }
})();
