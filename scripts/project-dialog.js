(() => {
  "use strict";

  const isEnglish = document.documentElement.lang.startsWith("en");
  const ui = isEnglish ? {
    close: "Close portfolio",
    contents: "Contents",
    chooseSection: "Choose a portfolio chapter",
    directory: "Portfolio contents",
    content: "Portfolio content",
    loading: "Opening…",
    loadFailed: "The portfolio could not be loaded.",
    imageFailed: "This page could not be loaded.",
    videoFailed: "This video could not be loaded.",
    retry: "Reload",
    viewFigma: "View in Figma",
    manifestFailed: "Could not load the portfolio contents",
    emptySections: "The portfolio contents are empty",
    invalidSections: "Invalid portfolio contents",
    emptyPages: "The portfolio has no pages",
    invalidMedia: "Invalid portfolio media data",
    placeholder: "Content coming soon",
    videoPlaceholder: "Video coming soon",
    pauseVideos: "Pause all videos",
    playVideos: "Play all videos",
    pauseVideo: "Pause video",
    playVideo: "Play video",
    videoProgress: "Video progress",
    portfolio: (title) => title + " portfolio",
    closePortfolio: (title) => "Close " + title + " portfolio",
    projectDirectory: (title) => title + " portfolio contents",
    projectContent: (title) => title + " portfolio content",
    page: (number) => ` · Page ${number}`,
    video: (title) => title + " prototype demo",
  } : {
    close: "关闭作品集",
    contents: "目录",
    chooseSection: "选择作品集章节",
    directory: "作品集目录",
    content: "作品集内容",
    loading: "正在打开…",
    loadFailed: "作品集暂时没有加载出来。",
    imageFailed: "这一页暂时没有加载出来。",
    videoFailed: "这段视频暂时没有加载出来。",
    retry: "重新加载",
    viewFigma: "在 Figma 中查看",
    manifestFailed: "作品集目录加载失败",
    emptySections: "作品集目录为空",
    invalidSections: "作品集目录格式错误",
    emptyPages: "作品集页面为空",
    invalidMedia: "作品集媒体格式错误",
    placeholder: "内容待补充",
    videoPlaceholder: "视频待补充",
    pauseVideos: "暂停全部视频",
    playVideos: "播放全部视频",
    pauseVideo: "暂停视频",
    playVideo: "播放视频",
    videoProgress: "视频进度",
    portfolio: (title) => title + " 作品集",
    closePortfolio: (title) => "关闭 " + title + " 作品集",
    projectDirectory: (title) => title + " 作品集目录",
    projectContent: (title) => title + " 作品集内容",
    page: (number) => ` · 第 ${number} 页`,
    video: (title) => title + " 交互演示",
  };
  // Reader copy and authored text are translated; exported portfolio images
  // and their manifest paths remain shared by both language versions.
  const englishChapters = {
    "copilot-mac": {
      "tasks-workspace": "Start and manage tasks",
      "tasks-artifacts": "Create and refine your work",
      "tasks-library": "Organize and create content",
    },
    "copilot-macos-ui-kit": {
      background: "Project Background",
      overview: "UI Kit Overview",
      fundamentals: "Design Fundamentals",
      components: "Core Components",
      "native-components": "Native Components",
      materials: "Materials",
      typography: "Typography",
      navigation: "Navigation",
      dialogs: "Dialogs & Guidelines",
      "code-components": "DS: Continue building components in code base",
      toast: "Prototype",
    },
    delysium: {
      overview: "Project Overview",
      "sso-process": "Account Login · Research & Flows",
      "sso-design": "Account Login · UI Design",
      dma: "DMA · Website Design",
      marketplace: "Marketplace · Asset Management",
      "design-system": "404 & Design System",
    },
    "digital-china": {
      "overview-and-system": "Project Overview & Design Guidelines",
      "website-design": "Website Design",
      "ai-content": "AI Content Generation",
    },
    "deep-blue": {
      overview: "Project Overview",
      research: "Research & Opportunities",
      architecture: "Information Architecture & Prototypes",
      "design-system": "Design Guidelines & Components",
      channels: "Interests & Channels",
      social: "Social Feed & Login",
    },
    "bard-ai": {
      overview: "Project Overview & Design System",
      "core-experience": "Login · Home & App Details",
      "discovery-content": "Search · Discover & Publishing",
      "chat-settings": "AI Chat · Settings & Dark Mode",
    },
  };

  function sectionTitle(config, section) {
    return isEnglish ? englishChapters[config.id]?.[section.id] || section.title : section.title;
  }

  const projects = {
    "bing-app": {
      id: "bing-app",
      title: "Bing App",
      contentLayout: "boards",
      singleSection: true,
    },
    "copilot-mac": {
      id: "copilot-mac",
      title: "Copilot Mac",
      contentLayout: "boards",
      singleGroup: true,
      videoTimeline: true,
    },
    "copilot-macos-ui-kit": {
      id: "copilot-macos-ui-kit",
      title: "Copilot macOS UI Kit",
      contentLayout: "boards",
    },
    "competitor-research": {
      id: "competitor-research",
      title: "Competitor Research Tools",
      contentLayout: "boards",
      videoTimeline: true,
    },
    delysium: {
      id: "delysium",
      title: "Delysium",
      period: "2022 — 2023",
      figmaUrl: "https://www.figma.com/design/8HdZmBq2w1oBD00XlrxQVk/Portfolio?node-id=1961-5487",
    },
    "digital-china": {
      id: "digital-china",
      title: isEnglish ? "Digital China" : "神州数码",
      figmaUrl: "https://www.figma.com/design/8HdZmBq2w1oBD00XlrxQVk/Portfolio?node-id=1875-5823",
    },
    "deep-blue": {
      id: "deep-blue",
      title: isEnglish ? "Deep Blue Community" : "深蓝社区",
      figmaUrl: "https://www.figma.com/design/8HdZmBq2w1oBD00XlrxQVk/Portfolio?node-id=2250-500",
    },
    "bard-ai": {
      id: "bard-ai",
      title: "Bard AI",
      figmaUrl: "https://www.figma.com/design/mBp3DgYZ1sL6R9EzcIwIH6/Bard-AI?node-id=799-110",
    },
  };
  const manifestCache = new Map();
  const manifestRequests = new Map();
  const triggerSelector = "[data-project-open]";
  let dialog;
  let viewer;
  let directory;
  let mobileDirectory;
  let project;
  let manifest;
  let controller;
  let videoObserver;
  const videoRows = new Map();
  const featureVideoControls = new Map();
  const portfolioComponents = new Set();
  let loadingToken = 0;

  function destroyPortfolioComponents() {
    portfolioComponents.forEach((component) => component.destroy());
    portfolioComponents.clear();
  }

  function stopPortfolioVideos() {
    videoObserver?.disconnect();
    videoRows.forEach((row) => row.setActive(false));
    videoRows.clear();
    featureVideoControls.forEach((control) => control.destroy());
    featureVideoControls.clear();
    viewer.querySelectorAll("video").forEach((video) => {
      video.autoplay = false;
      video.pause();
    });
  }

  function observePortfolioVideos() {
    const videos = Array.from(viewer.querySelectorAll("video")).filter((video) => !video.closest(".project-video-row"));
    if (!videos.length) return;
    videoObserver = new IntersectionObserver((entries) => {
      entries.forEach(({ target: video, isIntersecting, intersectionRatio }) => {
        const active = dialog.open && viewer.contains(video) && !video.closest(".project-portfolio-section[hidden]") && isIntersecting && intersectionRatio >= .5;
        const control = featureVideoControls.get(video);
        if (control) {
          control.setActive(active);
        } else if (active) {
          video.autoplay = true;
          video.play().catch(() => {});
        } else {
          video.autoplay = false;
          video.pause();
        }
      });
    }, { root: viewer, threshold: [0, .5] });
    videos.forEach((video) => videoObserver.observe(video));
  }

  function setActiveSection(id, restartVideos = false) {
    const section = manifest?.sections.find((item) => item.id === id);
    if (!section) return;
    if (project.singleSection || project.singleGroup) {
      viewer.querySelectorAll(".project-portfolio-section").forEach((panel) => {
        const wasHidden = panel.hidden;
        panel.hidden = project.singleSection ? panel.dataset.sectionId !== id : panel.dataset.projectGroup !== section.group;
        if (panel.hidden && !wasHidden) {
          panel.querySelectorAll("video").forEach((video) => {
            const control = featureVideoControls.get(video);
            if (control) control.setActive(false);
            else { video.autoplay = false; video.pause(); }
          });
        }
      });
    }
    directory.querySelectorAll("[data-project-section]").forEach((button) => {
      const active = button.dataset.projectSection === id;
      button.classList.toggle("is-active", active);
      if (active) button.setAttribute("aria-current", "location");
      else button.removeAttribute("aria-current");
    });
    mobileDirectory.value = id;
    videoRows.forEach((row, sectionId) => row.setActive(sectionId === id, restartVideos && sectionId === id));
  }

  function updateActiveFromScroll() {
    if (!manifest || project.singleSection || viewer.getAttribute("aria-busy") === "true") return;
    const sections = Array.from(viewer.querySelectorAll(".project-portfolio-section")).filter((section) => !section.hidden);
    let active = sections[0];
    // Allow for fractional image heights at the exact chapter boundary.
    for (const section of sections) {
      if (section.offsetTop <= viewer.scrollTop + 2) active = section;
      else break;
    }
    // A short final chapter cannot always align with the top of the viewer.
    if (viewer.scrollTop > 0 && viewer.scrollTop + viewer.clientHeight >= viewer.scrollHeight - 2) {
      active = sections[sections.length - 1];
    }
    if (active) setActiveSection(active.dataset.sectionId);
  }

  function goToSection(id) {
    const target = viewer.querySelector("#project-section-" + id);
    const section = manifest?.sections.find((item) => item.id === id);
    if (!target || !section) return;
    const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
    // Reveal the destination page before measuring its chapter offsets.
    setActiveSection(id, true);
    const first = project.singleGroup ? manifest.sections.find((item) => item.group === section.group) : manifest.sections[0];
    // Each page's first chapter includes the complete document top inset.
    const top = project.singleSection || section === first ? 0 : target.offsetTop;
    viewer.scrollTo({
      top,
      left: 0,
      behavior,
    });
    try { window.portfolioAnalytics?.chapterOpened(project.id, section.id, section.group); } catch {}
  }

  function createDialog() {
    const element = document.createElement("dialog");
    element.id = "project-dialog";
    element.className = "project-dialog";
    element.innerHTML = `
      <button class="project-dialog-close" data-dialog-close type="button" aria-label="${ui.close}" autofocus>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6 18 18 M18 6 6 18"/></svg>
      </button>
      <div class="project-dialog-mobile-nav" hidden>
        <label for="project-dialog-section-select">${ui.contents}</label>
        <select id="project-dialog-section-select" aria-label="${ui.chooseSection}"></select>
      </div>
      <div class="project-dialog-body">
        <aside class="project-dialog-sidebar">
          <div class="project-dialog-heading">
            <h2 id="project-dialog-title"></h2>
            <p hidden></p>
          </div>
          <nav class="project-dialog-directory" aria-label="${ui.directory}"></nav>
        </aside>
        <div class="project-dialog-viewer" tabindex="0" aria-label="${ui.content}"></div>
      </div>
    `;
    document.body.append(element);
    dialog = element;
    viewer = element.querySelector(".project-dialog-viewer");
    directory = element.querySelector(".project-dialog-directory");
    mobileDirectory = element.querySelector("#project-dialog-section-select");
    controller = window.createDialogController(element, {
      className: "project-dialog",
      onClose() {
        ++loadingToken;
        stopPortfolioVideos();
        destroyPortfolioComponents();
        manifest = null;
      },
    });
    directory.addEventListener("click", (event) => {
      const target = event.target.closest("[data-project-section]");
      if (target) goToSection(target.dataset.projectSection);
    });
    mobileDirectory.addEventListener("change", () => goToSection(mobileDirectory.value));
    viewer.addEventListener("scroll", updateActiveFromScroll, { passive: true });
    return element;
  }

  function configureDialog(config, period = config.period || "") {
    dialog.dataset.projectId = config.id;
    dialog.dataset.contentLayout = config.contentLayout || "";
    dialog.setAttribute("aria-label", ui.portfolio(config.title));
    dialog.querySelector("#project-dialog-title").textContent = config.title;
    const dates = dialog.querySelector(".project-dialog-heading p");
    dates.textContent = period;
    dates.hidden = !period;
    dialog.querySelector(".project-dialog-close").setAttribute("aria-label", ui.closePortfolio(config.title));
    directory.setAttribute("aria-label", ui.projectDirectory(config.title));
    mobileDirectory.setAttribute("aria-label", ui.chooseSection);
    viewer.setAttribute("aria-label", ui.projectContent(config.title));
  }

  function validProjectAsset(path, projectId) {
    if (typeof path !== "string" || !path.startsWith(`/assets/${projectId}/`)) return false;
    try {
      const pathname = decodeURIComponent(path.split(/[?#]/, 1)[0]);
      return !pathname.includes("\\") && !pathname.split("/").some((part) => part === "." || part === "..");
    } catch {
      return false;
    }
  }

  function validateFeatureBoards(features, projectId) {
    if (!Array.isArray(features) || !features.length) throw new Error(ui.invalidMedia);
    const ids = new Set();
    const positive = (value) => Number.isFinite(value) && value > 0;
    for (const feature of features) {
      if (!feature || typeof feature.id !== "string" || !/^[a-zA-Z0-9_-]+$/.test(feature.id) || ids.has(feature.id) || typeof feature.title !== "string" || !feature.title.trim()) throw new Error(ui.invalidMedia);
      ids.add(feature.id);
      if (!Number.isInteger(feature.width) || !positive(feature.width) || !Number.isInteger(feature.height) || !positive(feature.height) || !validProjectAsset(feature.src, projectId)) throw new Error(ui.invalidMedia);
      if ((feature.video !== undefined) === (feature.videos !== undefined)) throw new Error(ui.invalidMedia);
      const videos = feature.videos ?? [feature.video];
      if (!Array.isArray(videos) || !videos.length) throw new Error(ui.invalidMedia);
      const videoTitles = new Set();
      for (const video of videos) {
        if (feature.videos !== undefined) {
          if (typeof video?.title !== "string" || !video.title.trim() || videoTitles.has(video.title.trim())) throw new Error(ui.invalidMedia);
          videoTitles.add(video.title.trim());
        }
        if (!video || video.type !== "video" || !Number.isInteger(video.width) || !positive(video.width) || !Number.isInteger(video.height) || !positive(video.height) || !validProjectAsset(video.src, projectId) || !validProjectAsset(video.poster, projectId)) throw new Error(ui.invalidMedia);
        const frame = video.frame;
        if (!frame || ![frame.x, frame.y, frame.radius, frame.stroke ?? 0].every((value) => Number.isFinite(value) && value >= 0) || !positive(frame.width) || !positive(frame.height)) throw new Error(ui.invalidMedia);
        const stroke = frame.stroke ?? 0;
        if (frame.x + frame.width > feature.width || frame.y + frame.height > feature.height || frame.radius > Math.min(frame.width, frame.height) / 2 || stroke >= Math.min(frame.width, frame.height)) throw new Error(ui.invalidMedia);
      }
    }
  }

  async function getManifest(config) {
    if (manifestCache.has(config.id)) return manifestCache.get(config.id);
    if (!manifestRequests.has(config.id)) {
      const request = fetch(`/assets/${config.id}/portfolio-manifest.json`, { cache: "no-cache" })
        .then((response) => {
          if (!response.ok) throw new Error(ui.manifestFailed);
          return response.json();
        })
        .then((data) => {
          if (!Array.isArray(data.sections) || !data.sections.length) throw new Error(ui.emptySections);
          const groups = new Set();
          if (data.groups !== undefined) {
            if (!Array.isArray(data.groups) || !data.groups.length) throw new Error(ui.invalidSections);
            for (const group of data.groups) {
              if (!group || typeof group.id !== "string" || !/^[a-zA-Z0-9_-]+$/.test(group.id) || groups.has(group.id) || typeof group.title !== "string" || !group.title.trim()) throw new Error(ui.invalidSections);
              groups.add(group.id);
            }
          }
          const ids = new Set();
          for (const section of data.sections) {
            if (!section || typeof section.id !== "string" || !/^[a-zA-Z0-9_-]+$/.test(section.id) || ids.has(section.id) || typeof section.title !== "string") throw new Error(ui.invalidSections);
            if (data.groups !== undefined ? !groups.has(section.group) : section.group !== undefined) throw new Error(ui.invalidSections);
            ids.add(section.id);
            if (section.type !== undefined && !["image", "video", "text", "component"].includes(section.type)) throw new Error(ui.invalidSections);
            if (section.component !== undefined && section.type !== "component") throw new Error(ui.invalidSections);
            if (section.features !== undefined && section.type !== "text") throw new Error(ui.invalidSections);
            if (section.layout !== undefined && section.layout !== "media-row") throw new Error(ui.invalidSections);
            if (section.type === "component") {
              const knownComponent = config.id === "copilot-macos-ui-kit" && section.id === "toast" && section.component === "toast"
                || config.id === "copilot-mac" && section.id === "tasks-elicitations" && section.component === "elicitations";
              if (!knownComponent || ["src", "pages", "layout", "placeholder", "paragraphs", "width", "height"].some((key) => section[key] !== undefined)) throw new Error(ui.invalidSections);
              continue;
            }
            if (section.type === "text") {
              if (section.layout !== undefined || section.placeholder !== undefined) throw new Error(ui.invalidSections);
              for (const locale of ["zh", "en"]) {
                const paragraphs = section.paragraphs?.[locale];
                if (!Array.isArray(paragraphs) || !paragraphs.length || paragraphs.some((text) => typeof text !== "string" || !text.trim())) throw new Error(ui.invalidSections);
              }
              if (section.features !== undefined) {
                validateFeatureBoards(section.features, config.id);
              }
              if (section.pages === undefined) continue;
            }
            if (section.placeholder === true) continue;
            const media = section.pages === undefined ? [section] : section.pages;
            if (!Array.isArray(media) || !media.length) throw new Error(ui.emptyPages);
            const validPath = (path) => typeof path === "string" && path.startsWith(`/assets/${config.id}/`) && !path.includes("..");
            const validSize = (item) => Number.isInteger(item?.width) && item.width > 0 && Number.isInteger(item.height) && item.height > 0;
            for (const item of media) {
              if (!validSize(item)) throw new Error(ui.invalidMedia);
              if (section.layout === "media-row" && (!["video", "placeholder"].includes(item.type) || item.width !== media[0].width || item.height !== media[0].height)) throw new Error(ui.invalidMedia);
              if (item.type === "placeholder" && section.layout === "media-row") continue;
              if (!validPath(item.src) || (item.type !== undefined && !["image", "video"].includes(item.type))) throw new Error(ui.invalidMedia);
              if (item.mobile !== undefined && (item.type === "video" || !validSize(item.mobile) || !validPath(item.mobile.src))) throw new Error(ui.invalidMedia);
              if (item.type === "video" && !validPath(item.poster)) throw new Error(ui.invalidMedia);
            }
          }
          manifestCache.set(config.id, data);
          return data;
        })
        .finally(() => { manifestRequests.delete(config.id); });
      manifestRequests.set(config.id, request);
    }
    return manifestRequests.get(config.id);
  }

  function mediaFailed(page, media, message = ui.imageFailed) {
    page.classList.add("has-media-error");
    let error = page.querySelector(".project-media-error");
    if (!error) {
      error = document.createElement("div");
      error.className = "project-media-error";
      error.setAttribute("role", "status");
      const description = document.createElement("p");
      description.textContent = message;
      const retry = document.createElement("button");
      retry.type = "button";
      retry.textContent = ui.retry;
      retry.addEventListener("click", () => {
        error.remove();
        page.classList.remove("has-media-error");
        if (media instanceof HTMLVideoElement) {
          media.load();
          const row = videoRows.get(media.closest(".project-portfolio-section")?.dataset.sectionId);
          const control = featureVideoControls.get(media);
          if (control) control.sync();
          else if (row) row.sync();
          else media.play().catch(() => {});
        } else {
          const src = media.getAttribute("src");
          media.removeAttribute("src");
          media.src = src;
        }
      });
      error.append(description, retry);
      page.append(error);
    }
  }

  function createPortfolioText(data, title) {
    const content = document.createElement("div");
    content.className = "project-text-content";
    const heading = document.createElement("h3");
    heading.textContent = title;
    const copy = document.createElement("div");
    copy.className = "project-text-copy";
    data.paragraphs[isEnglish ? "en" : "zh"].forEach((text) => {
      const paragraph = document.createElement("p");
      paragraph.textContent = text;
      copy.append(paragraph);
    });
    content.append(heading, copy);
    return content;
  }

  function createVideoHeading(title) {
    const heading = document.createElement("div");
    heading.className = "project-video-heading";
    const text = document.createElement("h3");
    text.textContent = title;
    heading.append(text);
    return heading;
  }

  function createPortfolioVideo(data, page, title) {
    const video = document.createElement("video");
    video.className = "project-portfolio-video";
    video.width = data.width;
    video.height = data.height;
    video.muted = true;
    video.defaultMuted = true;
    video.loop = true;
    video.playsInline = true;
    video.disablePictureInPicture = true;
    video.disableRemotePlayback = true;
    video.tabIndex = -1;
    video.preload = "none";
    video.poster = data.poster;
    video.setAttribute("aria-label", ui.video(title));
    video.addEventListener("loadeddata", () => {
      page.classList.add("is-loaded");
      page.classList.remove("has-media-error");
      page.querySelector(".project-media-error")?.remove();
    });
    video.addEventListener("error", () => mediaFailed(page, video, ui.videoFailed));
    video.src = data.src;
    return video;
  }

  function updateVideoToggle(button, paused, label) {
    button.setAttribute("aria-label", label);
    button.title = label;
    button.innerHTML = paused
      ? '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M4 2.5a.5.5 0 0 1 .75-.43l9 5.5a.5.5 0 0 1 0 .86l-9 5.5a.5.5 0 0 1-.75-.43z"/></svg>'
      : '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="2" width="3" height="12" rx=".6"/><rect x="10" y="2" width="3" height="12" rx=".6"/></svg>';
  }

  function createFeatureVideoTimeline(video, title) {
    const element = document.createElement("div");
    element.className = "project-feature-video-timeline";
    const current = document.createElement("span");
    const total = document.createElement("span");
    [current, total].forEach((label) => {
      label.className = "project-video-time";
      label.setAttribute("aria-hidden", "true");
    });
    const seek = document.createElement("input");
    seek.type = "range";
    seek.className = "project-video-seek";
    seek.min = "0";
    seek.step = "0.1";
    seek.setAttribute("aria-label", `${ui.videoProgress} · ${title}`);
    element.append(current, seek, total);
    let dragging = false;
    const listeners = [];
    const listen = (target, type, listener) => {
      target.addEventListener(type, listener);
      listeners.push([target, type, listener]);
    };
    const duration = () => Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
    const clamp = (value, limit) => Number.isFinite(value) ? Math.min(limit, Math.max(0, value)) : 0;
    const format = (value) => {
      const seconds = Math.floor(value);
      const minutes = Math.floor(seconds / 60);
      const tail = String(seconds % 60).padStart(2, "0");
      return minutes >= 60 ? `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}:${tail}` : `${minutes}:${tail}`;
    };
    const sync = () => {
      const limit = duration();
      seek.disabled = !limit;
      seek.max = String(limit);
      if (!limit) dragging = false;
      if (!dragging) seek.value = String(clamp(video.currentTime, limit));
      current.textContent = format(clamp(Number(seek.value), limit));
      total.textContent = limit ? format(limit) : "--:--";
      seek.setAttribute("aria-valuetext", `${current.textContent} / ${total.textContent}`);
    };
    const seekToValue = () => {
      const limit = duration();
      const value = Number(seek.value);
      if (!limit || !Number.isFinite(value) || !String(seek.value).trim()) {
        dragging = false;
        sync();
        return;
      }
      const time = clamp(value, limit);
      try {
        video.currentTime = time;
      } catch {
        dragging = false;
        sync();
        return;
      }
      seek.value = String(time);
      sync();
    };
    const finishDrag = () => { dragging = false; sync(); };
    listen(seek, "pointerdown", (event) => {
      if (seek.disabled || (event.button !== undefined && event.button !== 0)) return;
      dragging = true;
      try { seek.setPointerCapture?.(event.pointerId); } catch {}
    });
    listen(seek, "input", seekToValue);
    listen(seek, "change", () => { seekToValue(); finishDrag(); });
    ["pointerup", "pointercancel", "lostpointercapture", "blur"].forEach((type) => listen(seek, type, finishDrag));
    listen(element, "click", (event) => event.stopPropagation());
    ["loadedmetadata", "durationchange", "timeupdate", "seeked", "emptied"].forEach((type) => listen(video, type, sync));
    sync();
    return {
      element,
      destroy() {
        listeners.forEach(([target, type, listener]) => target.removeEventListener(type, listener));
        listeners.length = 0;
        dragging = false;
        seek.disabled = true;
      },
    };
  }

  function createFeatureVideoControl(video, title, videoTimeline = false) {
    let active = false;
    let userPaused = false;
    let playBlocked = false;
    let playRequest = 0;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "project-video-toggle project-feature-video-toggle";
    const update = () => {
      const paused = video.paused || userPaused || playBlocked;
      button.dataset.paused = String(paused);
      updateVideoToggle(button, paused, `${paused ? ui.playVideo : ui.pauseVideo} · ${title}`);
    };
    const sync = (explicitPlay = false) => {
      const request = ++playRequest;
      const shouldPlay = dialog.open && viewer.contains(video) && !video.closest(".project-portfolio-section[hidden]") && !userPaused && (active || explicitPlay);
      video.autoplay = shouldPlay;
      playBlocked = false;
      if (!shouldPlay) {
        video.pause();
        update();
        return;
      }
      Promise.resolve(video.play()).catch(() => {
        if (request !== playRequest || !dialog.open || userPaused) return;
        playBlocked = true;
        update();
      });
      update();
    };
    const toggle = (event) => {
      event?.stopPropagation();
      const play = video.paused || userPaused || playBlocked;
      userPaused = !play;
    // An explicit click can resume a video that is less than half visible.
      sync(play);
    };
    button.addEventListener("click", toggle);
    video.addEventListener("play", update);
    video.addEventListener("pause", update);
    update();
    const timeline = videoTimeline ? createFeatureVideoTimeline(video, title) : null;
    const control = {
      button,
      timeline: timeline?.element,
      toggle,
      sync,
      setActive(next) {
        active = next;
        sync();
      },
      destroy() {
        timeline?.destroy();
        active = false;
        ++playRequest;
        video.autoplay = false;
        video.pause();
        button.removeEventListener("click", toggle);
        video.removeEventListener("play", update);
        video.removeEventListener("pause", update);
      },
    };
    featureVideoControls.set(video, control);
    return button;
  }

  function createFeatureBoard(data, config) {
    const board = document.createElement("div");
    board.className = "project-portfolio-page project-feature-board";
    board.dataset.featureId = data.id;
    board.style.aspectRatio = `${data.width} / ${data.height}`;
    const image = document.createElement("img");
    image.alt = `${data.title} · ${ui.portfolio(config.title)}`;
    image.width = data.width;
    image.height = data.height;
    image.loading = "lazy";
    image.decoding = "async";
    image.addEventListener("load", () => board.classList.add("is-loaded"));
    image.addEventListener("error", () => mediaFailed(board, image));
    image.src = data.src;

    board.append(image);
    (data.videos ?? [data.video]).forEach((videoData) => {
      const title = data.videos ? videoData.title : data.title;
      const videoFrame = document.createElement("div");
      videoFrame.className = "project-feature-video-frame";
      const frame = videoData.frame;
      // The exported board already contains the original white stroke and shadow.
      const inset = (frame.stroke ?? 0) / 2;
      const width = frame.width - inset * 2;
      const height = frame.height - inset * 2;
      const radius = Math.max(0, frame.radius - inset);
      videoFrame.style.left = `${(frame.x + inset) / data.width * 100}%`;
      videoFrame.style.top = `${(frame.y + inset) / data.height * 100}%`;
      videoFrame.style.width = `${width / data.width * 100}%`;
      videoFrame.style.height = `${height / data.height * 100}%`;
      videoFrame.style.borderRadius = `${radius / width * 100}% / ${radius / height * 100}%`;
      const video = createPortfolioVideo(videoData, videoFrame, title);
      videoFrame.append(video, createFeatureVideoControl(video, title, config.videoTimeline));
      const timeline = featureVideoControls.get(video).timeline;
      if (timeline) videoFrame.append(timeline);
      videoFrame.addEventListener("click", (event) => {
        if (event.target?.closest?.("button")) return;
        featureVideoControls.get(video)?.toggle();
      });
      board.append(videoFrame);
    });
    return board;
  }

  function createVideoGroup(videos, title) {
    let active = false;
    let userPaused = false;
    let playBlocked = false;
    let playRequest = 0;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "project-video-toggle";
    const update = () => {
      const paused = userPaused || playBlocked;
      const label = `${paused ? ui.playVideos : ui.pauseVideos} · ${title}`;
      updateVideoToggle(button, paused, label);
    };
    const sync = () => {
      const request = ++playRequest;
      const shouldPlay = dialog.open && active && !userPaused;
      playBlocked = false;
      update();
      const requests = videos.map((video) => {
        video.autoplay = shouldPlay;
        if (shouldPlay) return video.play();
        video.pause();
      });
      if (shouldPlay) Promise.allSettled(requests).then((results) => {
        if (request !== playRequest || !dialog.open || !active || userPaused) return;
        if (results.every((result) => result.status === "rejected")) {
          playBlocked = true;
          update();
        }
      });
    };
    button.addEventListener("click", () => {
      userPaused = playBlocked ? false : !userPaused;
      sync();
    });
    update();
    return {
      button,
      sync,
      setActive(nextActive, restart = false) {
        if (active === nextActive && !restart) return;
        if (nextActive) userPaused = false;
        active = nextActive;
        update();
        sync();
      },
    };
  }

  function createVideoRow(media, title, sectionId) {
    const stage = document.createElement("div");
    stage.className = "project-video-stage project-video-row";
    stage.append(createVideoHeading(title));
    const content = document.createElement("div");
    content.className = "project-video-content";
    const gallery = document.createElement("div");
    gallery.className = "project-video-gallery";
    gallery.tabIndex = 0;
    gallery.setAttribute("role", "group");
    gallery.setAttribute("aria-label", ui.video(title));
    const grid = document.createElement("div");
    grid.className = "project-video-grid";
    grid.style.setProperty("--project-video-columns", media.length);
    grid.style.setProperty("--project-video-ratio", media[0].width / media[0].height);
    const videos = [];
    media.forEach((data, index) => {
      const slot = document.createElement("div");
      slot.className = "project-portfolio-page project-video-slot";
      if (data.type === "placeholder") {
        slot.classList.add("is-loaded");
        const placeholder = document.createElement("div");
        placeholder.className = "project-video-placeholder";
        placeholder.textContent = ui.videoPlaceholder;
        slot.append(placeholder);
      } else {
        const video = createPortfolioVideo(data, slot, `${title} ${index + 1}`);
        videos.push(video);
        slot.append(video);
      }
      grid.append(slot);
    });
    gallery.append(grid);
    content.append(gallery);
    if (videos.length) {
      const group = createVideoGroup(videos, title);
      videoRows.set(sectionId, group);
      content.append(group.button);
    }
    stage.append(content);
    return stage;
  }

  function renderPortfolio(data, config, initialSectionId) {
    manifest = data;
    configureDialog(config, typeof data.period === "string" ? data.period.trim() : config.period || "");
    const initialSection = data.sections.find((section) => section.id === initialSectionId) || data.sections[0];
    directory.replaceChildren();
    mobileDirectory.replaceChildren();
    const pages = document.createElement("div");
    pages.className = "project-portfolio-pages";
    const groups = new Map();
    (data.groups || []).forEach((group) => {
      const wrapper = document.createElement("div");
      wrapper.className = "project-directory-group";
      const heading = document.createElement("h3");
      heading.id = "project-group-" + group.id;
      heading.textContent = group.title;
      wrapper.setAttribute("role", "group");
      wrapper.setAttribute("aria-labelledby", heading.id);
      wrapper.append(heading);
      directory.append(wrapper);
      const options = document.createElement("optgroup");
      options.label = group.title;
      mobileDirectory.append(options);
      groups.set(group.id, { ...group, wrapper, options, count: 0 });
    });
    data.sections.forEach((item, index) => {
      const chapterTitle = sectionTitle(config, item);
      const group = groups.get(item.group);
      const chapterNumber = String(group ? ++group.count : index + 1).padStart(2, "0");
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.projectSection = item.id;
      button.setAttribute("aria-controls", "project-section-" + item.id);
      const number = document.createElement("span");
      number.className = "project-section-number";
      number.textContent = chapterNumber;
      const title = document.createElement("span");
      title.textContent = chapterTitle;
      button.append(number, title);
      (group?.wrapper || directory).append(button);
      const option = document.createElement("option");
      option.value = item.id;
      option.textContent = group ? `${group.shortTitle || group.title} · ${chapterTitle}` : `${chapterNumber} · ${chapterTitle}`;
      (group?.options || mobileDirectory).append(option);
      const section = document.createElement("section");
      section.className = "project-portfolio-section";
      section.id = "project-section-" + item.id;
      section.dataset.sectionId = item.id;
      if (item.group !== undefined) section.dataset.projectGroup = item.group;
      section.hidden = config.singleSection ? item.id !== initialSection.id : config.singleGroup ? item.group !== initialSection.group : false;
      section.setAttribute("aria-label", chapterTitle);
      if (item.type === "component") {
        const component = item.component === "elicitations" ? window.createElicitationShowcase({ isEnglish }) : window.createToastShowcase({ isEnglish });
        portfolioComponents.add(component);
        section.append(component.element);
        pages.append(section);
        return;
      }
      if (item.type === "text") {
        section.append(createPortfolioText(item, chapterTitle));
        if (!item.pages && !item.features) {
          pages.append(section);
          return;
        }
        section.classList.add("has-intro-media");
      }
      if (item.placeholder === true) {
        const placeholder = document.createElement("div");
        placeholder.className = "project-content-placeholder";
        const heading = document.createElement("h3");
        heading.textContent = chapterTitle;
        const message = document.createElement("p");
        message.className = "project-placeholder-message";
        message.textContent = ui.placeholder;
        const preview = document.createElement("img");
        preview.src = "/assets/placeholders/project-cover.svg";
        preview.alt = "";
        preview.width = 1600;
        preview.height = 1000;
        placeholder.append(heading, message, preview);
        section.append(placeholder);
        pages.append(section);
        return;
      }
      const media = item.pages || (item.type === "text" ? [] : [item]);
      if (item.layout === "media-row" && media.length) {
        section.append(createVideoRow(media, chapterTitle, item.id));
      } else {
        media.forEach((mediaData, pageIndex) => {
          const page = document.createElement("div");
          page.className = "project-portfolio-page";
          if (mediaData.type === "video") {
            page.classList.add("project-video-stage");
            page.append(createVideoHeading(chapterTitle), createPortfolioVideo(mediaData, page, chapterTitle));
            section.append(page);
            return;
          }
          const image = document.createElement("img");
          image.alt = mediaData.alt?.[isEnglish ? "en" : "zh"]
            || chapterTitle + (media.length > 1 ? ui.page(pageIndex + 1) : "") + " · " + ui.portfolio(config.title);
          image.width = Number(mediaData.width);
          image.height = Number(mediaData.height);
          image.loading = index === 0 && pageIndex === 0 ? "eager" : "lazy";
          image.decoding = "async";
          image.addEventListener("load", () => {
            page.classList.add("is-loaded");
            page.classList.remove("has-media-error");
            page.querySelector(".project-media-error")?.remove();
            if (section.querySelectorAll(".project-portfolio-page:not(.project-feature-board).is-loaded").length === media.length) section.classList.add("is-loaded");
          });
          image.addEventListener("error", () => mediaFailed(page, image));
          if (mediaData.mobile) {
            const picture = document.createElement("picture");
            const source = document.createElement("source");
            source.media = "(max-width: 600px)";
            source.srcset = mediaData.mobile.src;
            source.width = mediaData.mobile.width;
            source.height = mediaData.mobile.height;
            picture.append(source, image);
            page.append(picture);
          } else {
            page.append(image);
          }
          image.src = mediaData.src;
          section.append(page);
        });
      }
      item.features?.forEach((feature) => section.append(createFeatureBoard(feature, config)));
      pages.append(section);
    });
    viewer.replaceChildren(pages);
    dialog.querySelector(".project-dialog-mobile-nav").hidden = false;
    viewer.setAttribute("aria-busy", "false");
    viewer.scrollTo({ top: 0, left: 0, behavior: "instant" });
    setActiveSection(initialSection.id);
    const first = config.singleGroup ? data.sections.find((section) => section.group === initialSection.group) : data.sections[0];
    if (!config.singleSection && initialSection !== first) {
      viewer.scrollTo({ top: viewer.querySelector("#project-section-" + initialSection.id).offsetTop, left: 0, behavior: "instant" });
    }
    observePortfolioVideos();
    return initialSection;
  }

  async function loadPortfolio(initialSectionId) {
    const requestedProject = project;
    const token = ++loadingToken;
    stopPortfolioVideos();
    destroyPortfolioComponents();
    manifest = null;
    directory.replaceChildren();
    mobileDirectory.replaceChildren();
    dialog.querySelector(".project-dialog-mobile-nav").hidden = true;
    viewer.setAttribute("aria-busy", "true");
    viewer.scrollTo({ top: 0, left: 0, behavior: "instant" });
    viewer.innerHTML = `<div class="project-dialog-state" role="status"><span class="project-dialog-spinner" aria-hidden="true"></span><p>${ui.loading}</p></div>`;
    try {
      const data = await getManifest(requestedProject);
      if (token === loadingToken && dialog.open && project === requestedProject) {
        const section = renderPortfolio(data, requestedProject, initialSectionId);
        try { window.portfolioAnalytics?.projectOpened(requestedProject.id, section.id, section.group); } catch {}
        try { window.portfolioAnalytics?.chapterOpened(requestedProject.id, section.id, section.group); } catch {}
      }
    } catch {
      if (token !== loadingToken || !dialog.open || project !== requestedProject) return;
      viewer.setAttribute("aria-busy", "false");
      viewer.innerHTML = `<div class="project-dialog-state" role="status"><p>${ui.loadFailed}</p><button type="button" class="project-dialog-retry">${ui.retry}</button>${requestedProject.figmaUrl ? `<a href="${requestedProject.figmaUrl}" target="_blank" rel="noopener noreferrer">${ui.viewFigma} <span aria-hidden="true">↗</span></a>` : ""}</div>`;
      viewer.querySelector(".project-dialog-retry").addEventListener("click", () => loadPortfolio(initialSectionId));
    }
  }

  function openPortfolio(config, trigger, event, initialSectionId) {
    if (!dialog) createDialog();
    if (dialog.open) return;
    project = config;
    configureDialog(config);
    controller.open(trigger, event, () => loadPortfolio(initialSectionId));
  }

  document.addEventListener("click", (event) => {
    const trigger = event.target instanceof Element ? event.target.closest(triggerSelector) : null;
    if (!trigger || trigger.matches(":disabled")) return;
    if (!Object.hasOwn(projects, trigger.dataset.projectOpen)) return;
    const config = projects[trigger.dataset.projectOpen];
    event.preventDefault();
    event.stopPropagation();
    openPortfolio(config, trigger, event);
  }, true);

  function readPortfolioLink(search) {
    const parameters = new URLSearchParams(search);
    const id = parameters.get("project");
    return Object.hasOwn(projects, id) ? { config: projects[id], sectionId: parameters.get("section") } : null;
  }

  function openLinkedPortfolio() {
    const linked = readPortfolioLink(location.search);
    if (!linked) return;
    let scheduled = false;
    let finished = false;
    const isReady = () => !document.documentElement.classList.contains("is-booting") && !document.querySelector(".site-loader");
    const observer = new MutationObserver(ready);
    const linkedTrigger = () => document.querySelector(`${triggerSelector}[data-project-open="${linked.config.id}"]`);
    function open() {
      scheduled = false;
      if (finished || !isReady()) return;
      // Selecting a tab may replace its cards; retain the current trigger for
      // the dialog controller so closing can restore focus to a visible card.
      const trigger = linkedTrigger();
      if (!trigger || trigger.matches(":disabled")) return;
      const panel = trigger.closest('[role="tabpanel"]');
      if (panel?.hidden || panel?.getAttribute("aria-hidden") === "true") return;
      finished = true;
      observer.disconnect();
      openPortfolio(linked.config, trigger, { detail: 0 }, linked.sectionId);
    }
    function ready() {
      if (finished || scheduled || !isReady()) return;
      scheduled = true;
      // Wait until hydration has finished replacing the server-rendered cards.
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
        if (!isReady()) { scheduled = false; return; }
        const trigger = linkedTrigger();
        if (!trigger || trigger.matches(":disabled")) { scheduled = false; return; }
        const panel = trigger.closest('[role="tabpanel"]');
        const tab = (panel?.getAttribute("aria-labelledby") || "").split(/\s+/)
          .filter(Boolean)
          .map((id) => document.getElementById(id))
          .find((element) => element?.getAttribute("role") === "tab" &&
            (element.getAttribute("aria-controls") || "").split(/\s+/).includes(panel.id));
        if (tab && tab.getAttribute("aria-selected") !== "true") {
          tab.click();
          // Give the tab's state update a frame to reveal its panel before
          // showModal records page position and the return-focus target.
          window.requestAnimationFrame(open);
        } else {
          open();
        }
      }));
    }
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "hidden", "aria-hidden", "aria-selected"], childList: true, subtree: true });
    ready();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", openLinkedPortfolio, { once: true });
  else openLinkedPortfolio();
})();
