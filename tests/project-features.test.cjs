const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.resolve(__dirname, '../scripts/project-dialog.js'), 'utf8');
function functionsBetween(first, next) {
  return source.slice(source.indexOf(`  function ${first}(`), source.indexOf(`  ${next}`));
}
const feature = {
  id: 'ai-search', title: 'AI Search', src: '/assets/bing-app/ai-search.webp?v=board', width: 2560, height: 1440,
  video: {
    type: 'video', src: '/assets/bing-app/ai-search.mp4?v=video', poster: '/assets/bing-app/ai-search-poster.webp', width: 780, height: 1690,
    frame: { x: 213, y: 265, width: 484, height: 1047.425537109375, radius: 49.641029357910156, stroke: 2.482051372528076 },
  },
};
const ui = { invalidMedia: 'invalid media', invalidSections: 'invalid sections', emptyPages: 'empty pages', pauseVideo: 'Pause video', playVideo: 'Play video', videoProgress: 'Video progress', video: title => `${title} prototype demo`, portfolio: title => `${title} portfolio` };
const configuration = vm.createContext({ isEnglish: false });
vm.runInContext(source.slice(source.indexOf('  const projects ='), source.indexOf('  const manifestCache =')) + '\nglobalThis.projects = projects;', configuration);
const validation = vm.createContext({ ui, URLSearchParams, projects: configuration.projects });
vm.runInContext(functionsBetween('validProjectAsset', 'async function getManifest') + functionsBetween('readPortfolioLink', 'function openLinkedPortfolio'), validation);
validation.validateFeatureBoards([feature], 'bing-app');
for (const mutate of [
  f => { f.width = 0; },
  f => { f.height = Infinity; },
  f => { f.title = ' '; },
  f => { f.src = '/assets/copilot-macos-ui-kit/other.webp'; },
  f => { f.src = '/assets/bing-app/%2e%2e/private.webp'; },
  f => { f.src = '/assets/bing-app/bad%zz.webp'; },
  f => { f.video.poster = 'https://example.test/temporary.webp'; },
  f => { f.video.width = -1; },
  f => { f.video.frame.x = -1; },
  f => { f.video.frame.width = 3000; },
  f => { f.video.frame.y = 500; },
  f => { f.video.frame.radius = 300; },
  f => { f.video.frame.stroke = 484; },
]) {
  const invalid = structuredClone(feature);
  mutate(invalid);
  assert.throws(() => validation.validateFeatureBoards([invalid], 'bing-app'), /invalid media/);
}
assert.throws(() => validation.validateFeatureBoards([feature, feature], 'bing-app'), /invalid media/);
assert.throws(() => validation.validateFeatureBoards([], 'bing-app'), /invalid media/);
const { video: sharedVideo, ...sharedCanvas } = structuredClone(feature);
const multiFeature = {
  ...sharedCanvas, id: 'copilot-search-motion', title: 'Copilot Search in motion',
  videos: ['Search transition', 'Homepage switcher', 'Mini IAB'].map((title, index) => ({
    ...structuredClone(sharedVideo), title,
    frame: { ...sharedVideo.frame, x: 213 + index * 700 },
  })),
};
validation.validateFeatureBoards([multiFeature], 'bing-app');
for (const mutate of [
  f => { f.video = sharedVideo; },
  f => { delete f.videos; },
  f => { f.videos = []; },
  f => { f.videos = null; },
  f => { f.videos = {}; },
  f => { f.videos[1] = null; },
  f => { delete f.videos[0].title; },
  f => { f.videos[1].title = ' '; },
  f => { f.videos[2].title = ' Search transition '; },
  f => { f.videos[2].frame.width = 3000; },
  f => { f.videos[2].src = '/assets/copilot-mac/other.mp4'; },
]) {
  const invalid = structuredClone(multiFeature);
  mutate(invalid);
  assert.throws(() => validation.validateFeatureBoards([invalid], 'bing-app'), /invalid media/);
}
assert.equal(validation.readPortfolioLink('?project=__proto__&section=china-ai'), null);
assert.equal(validation.readPortfolioLink('?project=unknown'), null);
assert.equal(validation.readPortfolioLink('?section=china-ai'), null);
const linked = validation.readPortfolioLink('?project=bing-app&section=china-ai&unrelated=keep');
assert.equal(linked.config.id, 'bing-app');
assert.equal(linked.sectionId, 'china-ai');
const linkedResearch = validation.readPortfolioLink('?project=competitor-research');
assert.equal(linkedResearch.config.title, 'Competitor Research Tools');
assert.equal(linkedResearch.config.contentLayout, 'boards', 'Vibecoding projects use the existing document reader.');
assert.equal(linkedResearch.config.videoTimeline, true);
assert.equal(configuration.projects['copilot-mac'].videoTimeline, true, 'The Task demo exposes playback progress and seeking.');
assert.ok(Object.entries(configuration.projects).every(([id, config]) => ['competitor-research', 'copilot-mac'].includes(id) || !config.videoTimeline), 'Seek timelines are scoped to the research and Copilot Mac demos.');
assert.equal(configuration.projects['copilot-mac'].singleGroup, true);
assert.equal(configuration.projects['copilot-mac'].singleSection, undefined, 'Copilot has grouped pages rather than a separate page for every chapter.');
assert.equal(configuration.projects['bing-app'].singleSection, true);

const navigationScrolls = [];
const navigationSelections = [];
const chapterTargets = {
  '#project-section-tasks': { offsetTop: 48 },
  '#project-section-settings-v2': { offsetTop: 1600 },
};
let reducedMotion = false;
const navigation = vm.createContext({
  manifest: { sections: [{ id: 'tasks' }, { id: 'settings-v2' }] },
  project: { singleSection: false },
  viewer: {
    scrollTop: 8000, scrollLeft: 0, clientHeight: 800,
    querySelector: selector => chapterTargets[selector],
    scrollTo: options => navigationScrolls.push(options),
  },
  matchMedia: () => ({ matches: reducedMotion }),
  setActiveSection: (...args) => navigationSelections.push(args),
});
vm.runInContext(functionsBetween('goToSection', 'function createDialog'), navigation);
navigation.goToSection('tasks');
assert.equal(navigationScrolls.at(-1).top, 0, 'Returning to the first chapter restores the complete document top, including its 48px inset.');
assert.equal(navigationScrolls.at(-1).behavior, 'smooth', 'A long return to the top still animates.');
navigation.goToSection('settings-v2');
assert.equal(navigationScrolls.at(-1).top, 1600, 'Other chapters retain their own anchor positions.');
chapterTargets['#project-section-tasks'].offsetTop = 24;
navigation.goToSection('tasks');
assert.equal(navigationScrolls.at(-1).top, 0, 'Mobile top padding must not become the first chapter scroll target.');
navigation.project.singleSection = true;
navigation.goToSection('settings-v2');
assert.equal(navigationScrolls.at(-1).top, 0);
assert.equal(navigationScrolls.at(-1).behavior, 'smooth', 'Bing chapters scroll back to the top smoothly too.');
assert.deepEqual(navigationSelections.at(-1), ['settings-v2', true]);
reducedMotion = true;
navigation.goToSection('tasks');
assert.equal(navigationScrolls.at(-1).behavior, 'instant', 'Reduced motion skips the Bing scroll animation.');
navigation.project.singleSection = false;
navigation.goToSection('tasks');
assert.equal(navigationScrolls.at(-1).behavior, 'instant', 'Reduced motion skips continuous-document scroll animations too.');
const navigationCount = navigationScrolls.length;
navigation.goToSection('missing');
assert.equal(navigationScrolls.length, navigationCount);

class Node {
  constructor(tag) {
    this.tagName = tag;
    this.children = [];
    this.style = {};
    this.dataset = {};
    this.attributes = {};
    this.events = {};
    this.classList = { add() {}, remove() {} };
    if (tag === 'video') { this.paused = true; this.plays = 0; this.pauses = 0; this.currentTime = 0; this.duration = NaN; }
  }
  append(...children) { this.children.push(...children); }
  addEventListener(type, callback) { this.events[type] = callback; }
  removeEventListener(type) { delete this.events[type]; }
  setAttribute(name, value) { this.attributes[name] = value; }
  closest(selector) {
    if (this.hiddenSection) return {};
    return selector === 'button' && this.tagName === 'button' ? this : null;
  }
  play() { this.paused = false; this.plays++; this.events.play?.(); return Promise.resolve(); }
  pause() { this.paused = true; this.pauses++; this.events.pause?.(); }
}
const featureVideoControls = new Map();
const rendering = vm.createContext({
  ui, document: { createElement: tag => new Node(tag) }, mediaFailed() {},
  featureVideoControls, dialog: { open: true }, viewer: { contains: () => true },
});
vm.runInContext(functionsBetween('createPortfolioVideo', 'function createVideoGroup'), rendering);
const board = rendering.createFeatureBoard(feature, { title: 'Bing App' });
assert.equal(board.style.aspectRatio, '2560 / 1440');
assert.equal(board.dataset.featureId, 'ai-search');
assert.equal(board.children.length, 2, 'The playback control stays inside the existing video overlay.');
const [image, frame] = board.children;
assert.equal(image.alt, 'AI Search · Bing App portfolio');
assert.equal(image.width, 2560);
assert.equal(image.height, 1440);
const video = frame.children[0];
assert.equal(video.muted, true);
assert.equal(video.defaultMuted, true);
assert.equal(video.loop, true);
assert.equal(video.playsInline, true);
assert.equal(video.preload, 'none');
assert.equal(video.tabIndex, -1);
assert.equal(video.controls, undefined, 'The recording uses a separate control instead of native video controls.');
assert.equal(video.src, feature.video.src);
assert.equal(video.poster, feature.video.poster);
// Reconstruct source-board pixels from the responsive percentages. The
// underlying export retains the stroke instead of a second CSS border.
const inset = feature.video.frame.stroke / 2;
assert.ok(Math.abs(parseFloat(frame.style.left) / 100 * 2560 - (213 + inset)) < 1e-8);
assert.ok(Math.abs(parseFloat(frame.style.top) / 100 * 1440 - (265 + inset)) < 1e-8);
assert.ok(Math.abs(parseFloat(frame.style.width) / 100 * 2560 - (484 - 2 * inset)) < 1e-8);
assert.ok(Math.abs(parseFloat(frame.style.height) / 100 * 1440 - (1047.425537109375 - 2 * inset)) < 1e-8);
assert.match(frame.style.borderRadius, /% \/ .*%$/);
const control = featureVideoControls.get(video);
const toggle = frame.children[1];
assert.equal(toggle.className, 'project-video-toggle project-feature-video-toggle');
assert.equal(toggle.attributes['aria-label'], 'Play video · AI Search');
assert.equal(toggle.dataset.paused, 'true');
control.setActive(true);
assert.equal(video.paused, false, 'Visible videos autoplay initially.');
assert.equal(toggle.attributes['aria-label'], 'Pause video · AI Search');
assert.equal(toggle.dataset.paused, 'false', 'Playing hides the pointer/touch overlay.');
frame.events.click({ target: frame });
assert.equal(video.paused, true, 'Clicking the recording pauses without a visible control.');
assert.equal(toggle.dataset.paused, 'true', 'Pausing exposes the persistent play button.');
let propagationStopped = false;
toggle.events.click({ stopPropagation() { propagationStopped = true; } });
assert.equal(propagationStopped, true);
assert.equal(video.paused, false);
frame.events.click({ target: toggle });
assert.equal(video.paused, false, 'A play-button click is not toggled twice by the recording surface.');
frame.events.click({ target: new Node('button') });
assert.equal(video.paused, false, 'A media-retry button does not also toggle playback.');
assert.equal(toggle.dataset.paused, 'false');
toggle.events.click();
assert.equal(video.paused, true);
control.setActive(false);
control.setActive(true);
assert.equal(video.paused, true, 'A manual pause survives leaving and reentering the viewport.');
const secondVideo = new Node('video');
const secondToggle = rendering.createFeatureVideoControl(secondVideo, 'Second');
const secondControl = featureVideoControls.get(secondVideo);
secondControl.setActive(true);
assert.equal(secondVideo.paused, false, 'Pausing one prototype does not pause another.');
toggle.events.click();
assert.equal(video.paused, false);
control.setActive(false);
assert.equal(video.paused, true);
toggle.events.click();
assert.equal(video.paused, false, 'The user can play from a visible control below the visibility threshold.');
control.setActive(false);
assert.equal(video.paused, true, 'Leaving the viewport stops an explicitly resumed video too.');

// Measure offsets from the currently visible siblings, as browser layout does.
class ReaderNode extends Node {
  constructor(tag) {
    super(tag);
    this.hidden = false;
    this.classList.toggle = () => {};
  }
  append(...children) { children.forEach(child => { child.parent = this; }); super.append(...children); }
  replaceChildren(...children) { this.children = []; this.append(...children); }
  removeAttribute(name) { delete this.attributes[name]; }
  getAttribute(name) { return this.attributes[name]; }
  querySelectorAll(selector) {
    const matches = child => selector === 'video' ? child.tagName === 'video'
      : selector === '[data-project-section]' ? child.dataset.projectSection !== undefined
      : selector.startsWith('#') ? child.id === selector.slice(1)
      : child.className?.split(' ').includes(selector.slice(1));
    return this.children.flatMap(child => [...(matches(child) ? [child] : []), ...(child.querySelectorAll?.(selector) || [])]);
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0]; }
  get offsetTop() { return this.hidden ? 0 : 48 + this.parent.children.filter(child => !child.hidden).indexOf(this) * 1000; }
  get scrollHeight() { return this.querySelectorAll('.project-portfolio-section').filter(section => !section.hidden).length * 1000 + 96; }
}
const groupedPortfolio = {
  groups: [{ id: 'task', title: 'Task' }, { id: 'chat', title: 'Chat' }],
  sections: ['tasks', 'figma-make-template', 'deep-research', 'see-my-thinking', 'connectivity-management', 'settings-v2'].map((id, index) => ({
    id, group: index ? 'chat' : 'task', title: id, type: 'text',
  })),
};
function reader(config, initialId, data = groupedPortfolio, options = {}) {
  const viewer = new ReaderNode('viewer');
  viewer.scrollTop = 0;
  viewer.clientHeight = 800;
  const scrolls = [];
  viewer.scrollTo = options => { scrolls.push(options); viewer.scrollTop = options.top; };
  const mobileDirectory = new ReaderNode('select');
  const directory = new ReaderNode('nav');
  let reduced = false;
  const context = vm.createContext({
    project: config, manifest: null, viewer, directory, mobileDirectory, featureVideoControls, videoRows: new Map(),
    portfolioComponents: new Set(), isEnglish: options.isEnglish || false, window: options.window || {},
    document: { createElement: tag => new ReaderNode(tag) },
    dialog: { querySelector: () => ({}) }, configureDialog() {},
    sectionTitle: (project, section) => section.title,
    createPortfolioText: () => new ReaderNode('copy'), observePortfolioVideos() {},
    matchMedia: () => ({ matches: reduced }),
  });
  vm.runInContext(functionsBetween('destroyPortfolioComponents', 'function stopPortfolioVideos') + functionsBetween('setActiveSection', 'function createDialog') + functionsBetween('renderPortfolio', 'async function loadPortfolio'), context);
  context.renderPortfolio(data, config, initialId);
  return {
    context, viewer, mobileDirectory, scrolls,
    sections: () => viewer.querySelectorAll('.project-portfolio-section'),
    visible: () => viewer.querySelectorAll('.project-portfolio-section').filter(section => !section.hidden).map(section => section.dataset.sectionId),
    setReducedMotion(value) { reduced = value; },
  };
}
for (const [projectId, id, component, factory] of [
  ['copilot-macos-ui-kit', 'toast', 'toast', 'createToastShowcase'],
  ['copilot-mac', 'tasks-elicitations', 'elicitations', 'createElicitationShowcase'],
]) {
  let calls = 0;
  const instance = { element: new ReaderNode('showcase'), destroy() { calls++; } };
  const componentReader = reader(configuration.projects[projectId], id, {
    sections: [{ id, title: component, type: 'component', component }],
  }, {
    isEnglish: true,
    window: { [factory](options) { assert.equal(options.isEnglish, true); return instance; } },
  });
  assert.equal(componentReader.sections()[0].children[0], instance.element, 'Each approved component uses its own showcase factory.');
  assert.equal(componentReader.context.portfolioComponents.has(instance), true, 'Rendered components join the shared lifecycle.');
  componentReader.context.destroyPortfolioComponents();
  assert.equal(calls, 1, 'Unloading destroys each component instance.');
  assert.equal(componentReader.context.portfolioComponents.size, 0);
  componentReader.context.destroyPortfolioComponents();
  assert.equal(calls, 1, 'Repeated cleanup does not destroy an instance twice.');
}
const copilotConfig = configuration.projects['copilot-mac'];
const grouped = reader(copilotConfig);
assert.deepEqual(grouped.visible(), ['tasks'], 'The Task page initially contains only Supersonic.');
const taskSection = grouped.sections()[0];
const taskVideo = new Node('video');
taskVideo.closest = selector => selector === '.project-portfolio-section[hidden]' && taskSection.hidden ? taskSection : null;
taskSection.append(taskVideo);
rendering.createFeatureVideoControl(taskVideo, 'Tasks');
const taskControl = featureVideoControls.get(taskVideo);
taskControl.setActive(true);
assert.equal(taskVideo.paused, false);
grouped.context.goToSection('deep-research');
assert.deepEqual(grouped.visible(), groupedPortfolio.sections.slice(1).map(section => section.id), 'Selecting a Chat subchapter reveals all five Chat sections together.');
assert.equal(grouped.scrolls.at(-1).top, 1048, 'The destination offset is measured after hiding Task and revealing Chat.');
assert.equal(grouped.scrolls.at(-1).behavior, 'smooth');
assert.equal(taskVideo.paused, true, 'Changing pages immediately pauses the now-hidden Task recording.');
assert.equal(taskVideo.autoplay, false);
grouped.context.goToSection('figma-make-template');
assert.equal(grouped.scrolls.at(-1).top, 0, 'The first Chat subchapter retains the complete top inset.');
grouped.viewer.scrollTop = 2090;
grouped.context.updateActiveFromScroll();
assert.equal(grouped.mobileDirectory.value, 'see-my-thinking', 'Scroll tracking ignores the hidden Task offset and follows visible Chat chapters.');
assert.equal(taskSection.hidden, true);
const chatVideo = new Node('video');
grouped.sections()[1].append(chatVideo);
chatVideo.play();
chatVideo.autoplay = true;
grouped.context.goToSection('tasks');
assert.deepEqual(grouped.visible(), ['tasks']);
assert.equal(grouped.scrolls.at(-1).top, 0);
assert.equal(chatVideo.paused, true, 'Uncontrolled video in a hidden page is paused immediately too.');
assert.equal(chatVideo.autoplay, false);
taskControl.setActive(true);
taskControl.toggle();
grouped.context.goToSection('figma-make-template');
grouped.context.goToSection('tasks');
taskControl.setActive(true);
assert.equal(taskVideo.paused, true, 'A manual pause survives switching pages away and back.');
grouped.setReducedMotion(true);
grouped.context.goToSection('settings-v2');
assert.equal(grouped.scrolls.at(-1).top, 4048);
assert.equal(grouped.scrolls.at(-1).behavior, 'instant');
taskControl.destroy();

const linkedChat = reader(copilotConfig, 'figma-make-template');
assert.equal(linkedChat.visible().length, 5);
assert.equal(linkedChat.sections()[0].hidden, true, 'A Chat deep link starts on the Chat page.');
assert.equal(linkedChat.scrolls.at(-1).top, 0, 'A deep link to the first Chat chapter does not skip the top inset.');
const linkedChatChapter = reader(copilotConfig, 'deep-research');
assert.equal(linkedChatChapter.visible().length, 5);
assert.equal(linkedChatChapter.scrolls.at(-1).top, 1048);
assert.equal(linkedChatChapter.scrolls.at(-1).behavior, 'instant');
const continuous = reader(configuration.projects['copilot-macos-ui-kit']);
assert.equal(continuous.visible().length, 6, 'Other projects keep continuous documents.');
continuous.context.goToSection('figma-make-template');
assert.equal(continuous.scrolls.at(-1).top, 1048, 'A group label does not create pages for projects without singleGroup.');
const bingData = { groups: groupedPortfolio.groups, sections: ['global', 'china-fre', 'china-ai'].map((id, index) => ({ id, group: index ? 'chat' : 'task', title: id, type: 'text' })) };
const bingPages = reader(configuration.projects['bing-app'], 'china-ai', bingData);
assert.deepEqual(bingPages.visible(), ['china-ai'], 'Bing still has one section per page.');
assert.equal(bingPages.scrolls.at(-1).top, 0);
bingPages.context.goToSection('china-fre');
assert.deepEqual(bingPages.visible(), ['china-fre']);
assert.equal(bingPages.scrolls.at(-1).top, 0);

const timedBoard = rendering.createFeatureBoard(feature, linkedResearch.config);
const timedFrame = timedBoard.children[1];
const timedVideo = timedFrame.children[0];
const timedControl = featureVideoControls.get(timedVideo);
const timeline = timedFrame.children[2];
assert.equal(timeline, timedControl.timeline);
assert.equal(timeline.className, 'project-feature-video-timeline');
const [currentTime, seek, totalTime] = timeline.children;
assert.equal(seek.type, 'range');
assert.equal(seek.attributes['aria-label'], 'Video progress · AI Search');
assert.equal(currentTime.attributes['aria-hidden'], 'true');
assert.equal(totalTime.attributes['aria-hidden'], 'true');
assert.equal(seek.disabled, true, 'The timeline cannot seek before metadata is available.');
assert.equal(totalTime.textContent, '--:--');
timedVideo.duration = 125.4;
timedVideo.events.loadedmetadata();
assert.equal(seek.disabled, false);
assert.equal(seek.max, '125.4');
assert.equal(totalTime.textContent, '2:05');
timedControl.setActive(true);
const beforePlayingSeek = [timedVideo.plays, timedVideo.pauses];
seek.value = '47.6';
seek.events.input();
assert.equal(timedVideo.currentTime, 47.6, 'The range can jump to an arbitrary point in the recording.');
assert.equal(timedVideo.paused, false);
assert.deepEqual([timedVideo.plays, timedVideo.pauses], beforePlayingSeek, 'Seeking does not call play or pause on a playing recording.');
assert.equal(currentTime.textContent, '0:47');
assert.equal(seek.attributes['aria-valuetext'], '0:47 / 2:05');
timedControl.toggle();
const beforePausedSeek = [timedVideo.plays, timedVideo.pauses];
seek.value = '100.1';
seek.events.change();
assert.equal(timedVideo.currentTime, 100.1);
assert.equal(timedVideo.paused, true, 'Seeking preserves a manually paused recording.');
assert.deepEqual([timedVideo.plays, timedVideo.pauses], beforePausedSeek);
seek.value = '200';
seek.events.input();
assert.equal(timedVideo.currentTime, 125.4, 'Out-of-range input is clamped to the duration.');
seek.value = '-10';
seek.events.change();
assert.equal(timedVideo.currentTime, 0);
seek.value = 'not-a-time';
seek.events.input();
assert.equal(timedVideo.currentTime, 0, 'Invalid input cannot corrupt currentTime.');
for (const finish of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) {
  seek.events.pointerdown({ pointerId: 1, button: 0 });
  seek.value = '64.7';
  seek.events.input();
  timedVideo.currentTime = 66;
  timedVideo.events.timeupdate();
  timedVideo.events.seeked();
  assert.equal(seek.value, '64.7', 'Media events do not move the thumb away from the active drag.');
  seek.events[finish]();
  assert.equal(seek.value, '66', `${finish} ends scrubbing and resumes playback-progress updates.`);
}
seek.events.pointerdown({ pointerId: 1, button: 0 });
seek.value = '42.3';
seek.events.change();
timedVideo.currentTime = 43;
timedVideo.events.timeupdate();
assert.equal(seek.value, '43', 'A committed change also ends the drag.');
let timelineClickStopped = false;
timeline.events.click({ stopPropagation() { timelineClickStopped = true; } });
if (!timelineClickStopped) timedFrame.events.click({ target: seek });
assert.equal(timelineClickStopped, true);
assert.equal(timedVideo.paused, true, 'Clicking the seek bar cannot trigger the frame playback toggle.');
assert.deepEqual([timedVideo.plays, timedVideo.pauses], beforePausedSeek);
for (const invalidDuration of [NaN, Infinity, -1, 0]) {
  timedVideo.duration = invalidDuration;
  timedVideo.events.durationchange();
  assert.equal(seek.disabled, true);
  assert.equal(seek.max, '0');
  seek.value = '12';
  seek.events.input();
  assert.equal(timedVideo.currentTime, 43, 'Unknown or invalid duration prevents seeking.');
}
timedVideo.duration = 3661;
timedVideo.currentTime = 3601;
timedVideo.events.loadedmetadata();
assert.equal(seek.attributes['aria-valuetext'], '1:00:01 / 1:01:01');
timedVideo.duration = NaN;
timedVideo.events.emptied();
assert.equal(seek.disabled, true);
assert.equal(currentTime.textContent, '0:00');
timedControl.destroy();
assert.equal(seek.disabled, true);
assert.deepEqual(Object.keys(seek.events), [], 'Closing removes drag and input listeners.');
assert.deepEqual(Object.keys(timeline.events), []);
for (const type of ['loadedmetadata', 'durationchange', 'timeupdate', 'seeked', 'emptied']) {
  assert.equal(timedVideo.events[type], undefined, `Closing removes the ${type} listener.`);
}

for (const [language, label] of [['en', 'Video progress'], ['zh-CN', '视频进度']]) {
  const localized = vm.createContext({
    document: { documentElement: { lang: language }, createElement: tag => new Node(tag) },
    testVideo: new Node('video'),
  });
  vm.runInContext(source.slice(source.indexOf('  const isEnglish'), source.indexOf('  // Reader copy')) + functionsBetween('createFeatureVideoTimeline', 'function createFeatureVideoControl') + '\nglobalThis.timeline = createFeatureVideoTimeline(testVideo, "Demo");', localized);
  assert.equal(localized.timeline.element.children[1].attributes['aria-label'], `${label} · Demo`);
  localized.timeline.destroy();
}

const multiBoard = rendering.createFeatureBoard(multiFeature, { title: 'Bing App' });
assert.equal(multiBoard.children.length, 4, 'A shared canvas has one background and three recording overlays.');
assert.equal(multiBoard.children.filter(child => child.tagName === 'img').length, 1);
const multiFrames = multiBoard.children.slice(1);
const multiVideos = multiFrames.map(item => item.children[0]);
const multiControls = multiVideos.map(item => featureVideoControls.get(item));
multiFrames.forEach((item, index) => {
  const descriptor = multiFeature.videos[index];
  assert.equal(item.children[0].attributes['aria-label'], `${descriptor.title} prototype demo`);
  assert.equal(item.children[1].attributes['aria-label'], `Play video · ${descriptor.title}`);
  assert.ok(Math.abs(parseFloat(item.style.left) / 100 * 2560 - (descriptor.frame.x + inset)) < 1e-8);
  multiControls[index].setActive(true);
});
assert.ok(multiVideos.every(item => !item.paused));
multiFrames[1].events.click({ target: multiFrames[1] });
assert.equal(multiVideos[1].paused, true);
assert.equal(multiVideos[0].paused, false, 'Pausing one recording leaves its shared-canvas neighbors playing.');
assert.equal(multiVideos[2].paused, false);
multiControls.forEach(item => item.setActive(false));
multiControls.forEach(item => item.setActive(true));
assert.equal(multiVideos[1].paused, true, 'A manual pause survives visibility changes on the shared canvas.');
assert.equal(multiVideos[0].paused, false);
assert.equal(multiVideos[2].paused, false);
multiControls.forEach(item => item.destroy());
assert.ok(multiVideos.every(item => item.paused));
assert.ok(multiFrames.every(item => item.children[1].events.click === undefined));

const videos = [0, 1, 2, 3].map(() => ({
  plays: 0, pauses: 0, closest(selector) { return selector === '.project-portfolio-section[hidden]' && this.hiddenSection ? {} : null; },
  play() { this.plays++; return Promise.resolve(); }, pause() { this.pauses++; },
}));
const observers = [];
const dialog = { open: true };
const lifecycle = vm.createContext({
  videoRows: new Map(), featureVideoControls: new Map(), dialog, videoObserver: undefined,
  viewer: { querySelectorAll: () => videos, contains: video => videos.includes(video) },
  IntersectionObserver: class {
    constructor(callback, options) { this.callback = callback; this.options = options; this.targets = []; observers.push(this); }
    observe(target) { this.targets.push(target); }
    disconnect() { this.disconnected = true; }
  },
});
vm.runInContext(functionsBetween('stopPortfolioVideos', 'function setActiveSection'), lifecycle);
lifecycle.observePortfolioVideos();
assert.equal(observers[0].targets.length, 4);
observers[0].callback([{ target: videos[0], isIntersecting: true, intersectionRatio: .8 }]);
assert.equal(videos[0].plays, 1);
assert.equal(videos[0].autoplay, true);
observers[0].callback([{ target: videos[0], isIntersecting: false, intersectionRatio: 0 }]);
assert.equal(videos[0].pauses, 1);
assert.equal(videos[0].autoplay, false);
videos[3].hiddenSection = true;
observers[0].callback([{ target: videos[3], isIntersecting: true, intersectionRatio: 1 }]);
assert.equal(videos[3].plays, 0, 'A queued visibility callback cannot start a hidden page video.');
assert.equal(videos[3].autoplay, false);
dialog.open = false;
observers[0].callback([{ target: videos[1], isIntersecting: true, intersectionRatio: 1 }]);
assert.equal(videos[1].plays, 0, 'A queued observer callback cannot start playback after close.');
lifecycle.stopPortfolioVideos();
assert.equal(observers[0].disconnected, true);
assert.ok(videos.every(video => video.autoplay === false && video.pauses > 0));

const openings = [];
const frames = [];
let booting = true;
let loader = true;
let routeObserver;
const hydratedTrigger = { matches: () => false, closest: () => null };
const route = vm.createContext({
  triggerSelector: '[data-project-open]', location: { search: '?project=bing-app&section=china-ai' },
  readPortfolioLink: () => linked,
  openPortfolio: (...args) => openings.push(args),
  window: { requestAnimationFrame: callback => frames.push(callback) },
  document: {
    documentElement: { classList: { contains: () => booting } },
    querySelector: selector => selector === '.site-loader' ? loader : hydratedTrigger,
  },
  MutationObserver: class {
    constructor(callback) { this.callback = callback; routeObserver = this; }
    observe() {} disconnect() { this.disconnected = true; }
  },
});
vm.runInContext(functionsBetween('openLinkedPortfolio', 'if (document.readyState'), route);
route.openLinkedPortfolio();
assert.equal(openings.length, 0);
booting = false;
routeObserver.callback();
assert.equal(frames.length, 0, 'The route waits until the loader has unmounted.');
loader = false;
routeObserver.callback();
routeObserver.callback();
assert.equal(frames.length, 1, 'Repeated hydration mutations schedule a single open.');
while (frames.length) frames.shift()();
assert.equal(openings.length, 1);
assert.equal(openings[0][1], hydratedTrigger);
assert.equal(openings[0][3], 'china-ai');
assert.equal(routeObserver.disconnected, true);
routeObserver.callback();
assert.equal(openings.length, 1, 'A linked portfolio opens only once.');

// A linked card can belong to any tab, including one hidden during hydration.
// Exercise the real dialog controller to check the return-focus target too.
const researchFrames = [];
const researchOpenings = [];
const researchEvents = [];
const rootClasses = new Set(['is-booting']);
let researchLoader = true;
let researchObserver;
let researchTabSelected = false;
let productsTabSelected = true;
let focusedResearchTrigger;
const researchPanel = {
  id: 'panel-vibecoding', hidden: true,
  getAttribute(name) {
    if (name === 'aria-labelledby') return 'vibe-heading work-tab-vibecoding';
    if (name === 'aria-hidden') return this.hidden ? 'true' : 'false';
    return null;
  },
};
function researchTrigger() {
  return {
    isConnected: true, matches: () => false,
    closest: selector => selector === '[role="tabpanel"]' ? researchPanel : null,
    focus() { focusedResearchTrigger = this; },
  };
}
const staleResearchTrigger = researchTrigger();
const freshResearchTrigger = researchTrigger();
let currentResearchTrigger = staleResearchTrigger;
const researchTab = {
  getAttribute(name) {
    return ({ role: 'tab', 'aria-controls': researchPanel.id, 'aria-selected': String(researchTabSelected) })[name] ?? null;
  },
  click() {
    researchEvents.push('select-tab');
    researchFrames.push(() => {
      researchTabSelected = true;
      productsTabSelected = false;
      researchPanel.hidden = false;
      staleResearchTrigger.isConnected = false;
      currentResearchTrigger = freshResearchTrigger;
      researchObserver.callback();
    });
  },
};
const researchModal = {
  open: false, dataset: {}, events: {},
  addEventListener(type, callback) { this.events[type] = callback; },
  querySelector() { return { addEventListener() {} }; },
  showModal() { this.open = true; researchEvents.push('open-modal'); },
  close() { this.open = false; this.events.close(); },
};
let researchController;
const researchRoute = vm.createContext({
  triggerSelector: '[data-project-open]', location: { search: '?project=competitor-research' },
  readPortfolioLink: () => linkedResearch,
  openPortfolio: (...args) => { researchOpenings.push(args); researchController.open(args[1], args[2]); },
  window: {
    requestAnimationFrame: callback => researchFrames.push(callback),
    scrollX: 0, scrollY: 400, scrollTo() {},
  },
  document: {
    documentElement: { classList: {
      contains: name => rootClasses.has(name),
      add: name => rootClasses.add(name), remove: name => rootClasses.delete(name),
    } },
    querySelector(selector) {
      if (selector === '.site-loader') return researchLoader;
      if (selector === '[data-project-open][data-project-open="competitor-research"]') return currentResearchTrigger;
      return null;
    },
    getElementById: id => id === 'work-tab-vibecoding' ? researchTab : { getAttribute: () => 'heading' },
  },
  MutationObserver: class {
    constructor(callback) { this.callback = callback; researchObserver = this; }
    observe() {} disconnect() { this.disconnected = true; }
  },
});
vm.runInContext(fs.readFileSync(path.resolve(__dirname, '../scripts/dialog-controller.js'), 'utf8'), researchRoute);
researchController = researchRoute.window.createDialogController(researchModal, { className: 'project-dialog' });
vm.runInContext(functionsBetween('openLinkedPortfolio', 'if (document.readyState'), researchRoute);
researchRoute.openLinkedPortfolio();
assert.equal(researchFrames.length, 0, 'Vibecoding links also wait for hydration and the loader.');
rootClasses.delete('is-booting');
researchObserver.callback();
assert.equal(researchFrames.length, 0);
researchLoader = false;
researchObserver.callback();
researchFrames.shift()();
researchFrames.shift()();
assert.deepEqual(researchEvents, ['select-tab']);
assert.equal(researchModal.open, false, 'The hidden tab is selected before opening the dialog.');
researchFrames.shift()();
assert.equal(researchOpenings.length, 0, 'Tab updates can replace the SSR card before the dialog captures its trigger.');
researchFrames.shift()();
assert.deepEqual(researchEvents, ['select-tab', 'open-modal']);
assert.equal(researchOpenings.length, 1);
assert.equal(researchOpenings[0][1], freshResearchTrigger, 'The controller receives the current connected card for focus restoration.');
assert.equal(researchObserver.disconnected, true);
researchModal.close();
assert.equal(focusedResearchTrigger, freshResearchTrigger, 'Closing a deep-linked Vibecoding project restores focus to its visible card.');
assert.equal(researchTabSelected, true);
assert.equal(productsTabSelected, false, 'Closing the reader keeps the originating tab selected.');
researchObserver.callback();
assert.equal(researchOpenings.length, 1, 'Closing the reader cannot reopen the deep link.');

async function manifest(data, projectId = 'bing-app') {
  const context = vm.createContext({
    ui, manifestCache: new Map(), manifestRequests: new Map(),
    fetch: async () => ({ ok: true, json: async () => data }),
  });
  const start = source.indexOf('  async function getManifest(');
  const end = source.indexOf('  function mediaFailed(');
  vm.runInContext(functionsBetween('validProjectAsset', 'async function getManifest') + source.slice(start, end), context);
  return context.getManifest({ id: projectId });
}
(async () => {
  const blockedVideo = new Node('video');
  blockedVideo.play = function () { this.plays++; return Promise.reject(new Error('Autoplay blocked')); };
  const blockedToggle = rendering.createFeatureVideoControl(blockedVideo, 'Blocked');
  const blockedControl = featureVideoControls.get(blockedVideo);
  blockedControl.setActive(true);
  await Promise.resolve();
  assert.equal(blockedToggle.attributes['aria-label'], 'Play video · Blocked');
  blockedVideo.play = Node.prototype.play;
  blockedToggle.events.click();
  assert.equal(blockedVideo.paused, false, 'A click retries blocked playback.');
  blockedVideo.hiddenSection = true;
  blockedControl.setActive(true);
  blockedToggle.events.click();
  assert.equal(blockedVideo.paused, true, 'Controls cannot restart a hidden chapter.');
  let rejectOldPlay;
  const rapidVideo = new Node('video');
  rapidVideo.play = function () {
    this.paused = false;
    this.events.play?.();
    return new Promise((resolve, reject) => { rejectOldPlay = reject; });
  };
  const rapidToggle = rendering.createFeatureVideoControl(rapidVideo, 'Rapid');
  featureVideoControls.get(rapidVideo).setActive(true);
  rapidToggle.events.click();
  assert.equal(rapidVideo.paused, true);
  rapidVideo.play = Node.prototype.play;
  rapidToggle.events.click();
  rejectOldPlay(new Error('Old request aborted'));
  await Promise.resolve();
  assert.equal(rapidVideo.paused, false);
  assert.equal(rapidToggle.attributes['aria-label'], 'Pause video · Rapid', 'An old rejected request cannot overwrite a newer successful play.');
  const featureObserver = observers[0];
  lifecycle.featureVideoControls.set(videos[2], { setActive: next => { lifecycle.featureActive = next; }, destroy() { lifecycle.featureDestroyed = true; } });
  dialog.open = true;
  featureObserver.callback([{ target: videos[2], isIntersecting: true, intersectionRatio: 1 }]);
  assert.equal(lifecycle.featureActive, true, 'The observer delegates controlled prototypes.');
  dialog.open = false;
  lifecycle.stopPortfolioVideos();
  assert.equal(lifecycle.featureDestroyed, true);
  assert.equal(lifecycle.featureVideoControls.size, 0);
  control.destroy();
  assert.equal(video.paused, true);
  assert.equal(toggle.events.click, undefined, 'Closing removes stale controls.');
  const text = { id: 'china-ai', title: 'Bing China AI', type: 'text', paragraphs: { zh: ['介绍'], en: ['Introduction'] } };
  await manifest({ sections: [text] });
  await manifest({ sections: [{ ...text, features: [feature] }] });
  await manifest({ sections: [{ ...text, features: [multiFeature] }] });
  const staticPage = { src: '/assets/bing-app/homepage.webp', width: 2560, height: 1440 };
  const mixed = { ...text, pages: [staticPage, { ...staticPage, src: '/assets/bing-app/homepage-2.webp' }], features: [feature] };
  assert.equal((await manifest({ sections: [mixed] })).sections[0].pages.length, 2, 'A text chapter can keep its static pages alongside recording boards.');
  await assert.rejects(manifest({ sections: [{ ...mixed, pages: [] }] }), /empty pages/);
  await assert.rejects(manifest({ sections: [{ ...mixed, pages: [{ ...staticPage, src: '/assets/other-project/page.webp' }] }] }), /invalid media/);
  await assert.rejects(manifest({ sections: [{ ...mixed, pages: [{ ...staticPage, width: 0 }] }] }), /invalid media/);
  await assert.rejects(manifest({ sections: [{ ...mixed, features: [] }] }), /invalid media/);
  await assert.rejects(manifest({ sections: [{ ...mixed, features: [{ ...feature, video: { ...feature.video, poster: 'https://example.test/poster.webp' } }] }] }), /invalid media/);
  await assert.rejects(manifest({ sections: [{ id: 'image', title: 'Image', features: [feature] }] }), /invalid sections/);
  await assert.rejects(manifest({ sections: [{ ...text, features: [] }] }), /invalid media/);
  for (const [projectId, id, component] of [
    ['copilot-macos-ui-kit', 'toast', 'toast'],
    ['copilot-mac', 'tasks-elicitations', 'elicitations'],
  ]) {
    const section = { id, title: component, type: 'component', component };
    await manifest({ sections: [section] }, projectId);
    for (const wrongProject of ['bing-app', projectId === 'copilot-mac' ? 'copilot-macos-ui-kit' : 'copilot-mac']) {
      await assert.rejects(manifest({ sections: [section] }, wrongProject), /invalid sections/);
    }
    for (const invalid of [
      { ...section, id: 'other-section' },
      { ...section, component: 'other-component' },
      { ...section, paragraphs: { zh: ['介绍'], en: ['Introduction'] } },
      { ...section, pages: [] },
    ]) await assert.rejects(manifest({ sections: [invalid] }, projectId), /invalid sections/);
  }
  console.log('Passed: chapter top alignment, grouped Task/Chat pages and deep links, smooth/reduced-motion navigation, single/shared-canvas feature validation, responsive geometry, hidden-page playback prevention, persistent manual pause, seek timelines with unchanged playback state and drag cleanup, blocked-play retry, close cleanup, mixed text manifests, hydration-safe links, and cross-tab deep-link focus restoration.');
})().catch(error => { console.error(error); process.exitCode = 1; });
