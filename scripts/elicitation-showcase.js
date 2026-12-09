(() => {
  "use strict";

  const asset = "/assets/copilot-mac/elicitations/";
  const modes = [
    ["single-select", "Single-select"], ["multi-select", "Multi-select"],
    ["connectors", "Connectors"], ["connectors-allowed", "Connectors Allowed"],
    ["folder-access", "Folder Access"], ["web-signed-out", "Web Signed Out"],
    ["web-signed-in", "Web Signed In"], ["schedule", "Schedule"],
    ["permissions", "Permissions"], ["take-control", "Take Control/Sign in"],
  ];
  const titles = {
    "single-select": "Clarification question being asked to the user?",
    "multi-select": "Clarification question being asked to the user?",
    connectors: "I need your permission to access and read your files",
    "connectors-allowed": "I need your permission to access and read your files",
    "folder-access": "I need your permission to access and read your files",
    "web-signed-out": "I need to log into the following websites",
    "web-signed-in": "I need to log into the following websites",
    schedule: "Let’s confirm your schedule",
    permissions: "How would you like emails handled in this task?",
  };
  const permissionOptions = [
    ["Send automatically", "Copilot will send emails for you without asking each time"],
    ["Allow once", "Copilot will send one email, and will ask again next time"],
    ["Ask every time", "Copilot will check with you before sending any email"],
    ["Never send emails", "Copilot won’t send emails on your behalf"],
  ];
  let instances = 0;
  const isQuestion = (mode) => mode === "single-select" || mode === "multi-select";
  const freshState = (mode) => ({
    mode, index: 0,
    answers: Array.from({ length: 4 }, () => ({ choices: mode === "multi-select" ? ["0", "1"] : ["0"], note: "" })),
    oneDrive: mode === "connectors-allowed", googleDrive: false, permissions: "Always allow", time: "9:00am", repeat: "Weekly",
    facebook: mode === "web-signed-in" ? "elvia@outlook.com" : "Sign in", instagram: "Sign in",
    remember: mode === "take-control", result: null,
  });

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }
  function image(file, width, height, className = "") {
    const element = node("img", "elicitation-asset " + className);
    element.src = asset + file;
    element.alt = "";
    element.width = width;
    element.height = height;
    element.decoding = "async";
    return element;
  }

  // Content, option rows, Right attachments and Input Box are separate Figma
  // components. Only the interactive preview composes Content + optional Input.
  function createContent(state, { interactive = false, scope, listen, action, change, register, outer = false } = {}) {
    const mode = state.mode;
    const answer = state.answers[state.index];
    const content = node("div", "elicitation-content");
    content.dataset.mode = mode;
    const divider = (footer = false) => {
      const slot = node("div", "elicitation-divider-slot");
      const line = image(footer ? "divider-footer.svg" : outer ? "divider.svg" : "content-divider.svg", footer || !outer ? 598 : 588, 20, "elicitation-divider");
      if (footer && outer) line.classList.add("elicitation-inner-footer-divider");
      slot.append(line);
      return slot;
    };
    const button = (text, name, strong = false) => {
      const control = node(interactive ? "button" : "span", "elicitation-action" + (strong ? " is-strong" : ""), text);
      control.dataset.action = name;
      if (interactive) {
        control.type = "button";
        listen(control, "click", () => action(name));
        register(name, control);
      }
      return control;
    };
    const buttonGroup = (...buttons) => {
      const group = node("div", "elicitation-button-group");
      group.append(...buttons);
      return group;
    };
    const dropdown = (name, values) => {
      const control = node("div", "elicitation-dropdown-control");
      if ((name === "facebook" || name === "instagram") && state[name] !== "Sign in") {
        control.classList.add("is-account");
        control.append(image("account-checkmark.svg", 16, 16));
      }
      control.append(node("span", "elicitation-dropdown-value", state[name]), image("chevron-down.svg", 12, 12));
      if (interactive) {
        const select = node("select", "elicitation-dropdown");
        select.name = name;
        select.setAttribute("aria-label", name === "facebook" || name === "instagram" ? `${name === "facebook" ? "Facebook" : "Instagram"} account (demo)` : name[0].toUpperCase() + name.slice(1));
        values.forEach((value) => {
          const option = node("option", "", value);
          option.value = value;
          select.append(option);
        });
        select.value = state[name];
        listen(select, "change", () => change(name, select.value));
        register(name, select);
        control.append(select);
      }
      return control;
    };
    const row = ({ title, description, icon, choice, badge = false, right, hover = false, reserveIcon = false }) => {
      const element = node(interactive && choice !== undefined ? "label" : "div", "elicitation-option");
      if (hover && !interactive) element.dataset.state = "hover";
      if (choice !== undefined) {
        element.dataset.value = choice;
        const checked = answer.choices.includes(choice);
        element.dataset.selected = String(checked);
        const slot = node("span", "elicitation-radio-slot");
        if (interactive) {
          const input = node("input", "elicitation-choice-input" + (mode === "multi-select" ? " is-multiple" : ""));
          input.type = mode === "multi-select" ? "checkbox" : "radio";
          input.name = scope + "-choice";
          input.value = choice;
          input.checked = checked;
          listen(input, "change", () => change("choice", { value: choice, checked: input.checked }));
          register("choice-" + choice, input);
          slot.append(input);
        }
        if (mode === "multi-select") slot.append(image(checked ? "checkmark-circle.svg" : "choice-placeholder.svg", checked ? 24 : 20, checked ? 24 : 20));
        else {
          const indicator = node("span", "elicitation-radio-indicator");
          indicator.dataset.checked = String(checked);
          slot.append(indicator);
        }
        element.append(slot);
      } else if (icon || reserveIcon) {
        const slot = node("span", "elicitation-radio-slot");
        if (icon) slot.append(icon);
        element.append(slot);
      }
      const body = node("div", "elicitation-option-body");
      const copy = node("div", "elicitation-option-copy");
      const titleLine = node("div", "elicitation-option-titleline");
      const titleText = node("span", "elicitation-option-title", title);
      if (interactive && mode === "take-control") { titleText.tabIndex = -1; register("heading", titleText); }
      titleLine.append(titleText);
      if (badge) titleLine.append(node("span", "elicitation-badge", "Recommended"));
      copy.append(titleLine);
      if (description) copy.append(node("span", "elicitation-option-description", description));
      body.append(copy);
      if (right) {
        const accessory = node("div", "elicitation-right");
        accessory.append(right);
        body.append(accessory);
      }
      element.append(body);
      return element;
    };
    const remember = (round = false) => {
      const label = node(interactive ? "label" : "div", "elicitation-remember-label" + (round ? " is-round" : ""));
      const slot = node("span", "elicitation-radio-slot");
      if (interactive) {
        const input = node("input", "elicitation-remember");
        input.type = "checkbox";
        input.name = "remember";
        input.checked = state.remember;
        listen(input, "change", () => change("remember", input.checked));
        register("remember", input);
        slot.append(input);
      }
      if (round) slot.append(image(state.remember ? "checkmark-circle.svg" : "choice-placeholder.svg", state.remember ? 24 : 20, state.remember ? 24 : 20));
      else if (!state.remember) slot.append(image("checkbox.svg", 24, 24));
      else slot.append(node("span", "elicitation-checkbox-checked", "✓"));
      label.append(slot, node("span", "", round ? "Remember my data for future sessions" : "Keep me signed in"));
      return label;
    };
    const footer = (buttons, leading) => {
      content.append(divider(true));
      const group = node("div", "elicitation-footer");
      if (leading) group.append(leading);
      group.append(buttons);
      content.append(group);
    };

    if (mode !== "take-control") {
      const header = node("div", "elicitation-titlebar");
      const title = node("h4", "elicitation-question", titles[mode]);
      title.id = scope + "-question";
      if (interactive) { title.tabIndex = -1; register("heading", title); }
      const actions = node("div", "elicitation-header-actions");
      if (mode !== "folder-access") {
        const back = node(interactive ? "button" : "span", "elicitation-back");
        if (interactive) {
          back.type = "button";
          back.disabled = state.index === 0;
          back.setAttribute("aria-label", "Previous question");
          listen(back, "click", () => action("back"));
          register("back", back);
        }
        back.append(image("chevron-left.svg", 20, 20));
        actions.append(back, node("span", "elicitation-counter", `${state.index + 1} / 4`));
      }
      const close = node(interactive ? "button" : "span", "elicitation-close");
      if (interactive) {
        close.type = "button";
        close.setAttribute("aria-label", "Dismiss question");
        listen(close, "click", () => action("cancel"));
        register("close", close);
      }
      close.append(image("dismiss.svg", 20, 20));
      actions.append(close);
      header.append(title, actions);
      content.append(header, divider());
    }

    if (isQuestion(mode) || mode === "permissions") {
      const options = node("div", "elicitation-options");
      if (interactive) {
        options.setAttribute("role", mode === "multi-select" ? "group" : "radiogroup");
        options.setAttribute("aria-labelledby", scope + "-question");
      }
      const choices = mode === "permissions" ? permissionOptions : [
        ["Option title goes here", "Supporting description goes here"],
        ["Option title goes here", "Supporting description goes here"],
        ["Option title goes here", "Supporting description goes here"], ["Other"],
      ];
      choices.forEach(([title, description], index) => options.append(row({
        title, description, choice: index === 3 && mode !== "permissions" ? "other" : String(index), badge: index === 0, hover: index === 1 && mode === "single-select",
      })));
      content.append(options);
      if (mode === "permissions") footer(buttonGroup(button("Cancel", "cancel"), button("Continue", "continue", true)));
    } else if (mode === "connectors" || mode === "connectors-allowed") {
      const switchSlot = node("span", "elicitation-switch-slot");
      const toggle = node(interactive ? "input" : "span", "elicitation-service-switch");
      toggle.dataset.checked = String(state.oneDrive);
      if (interactive) {
        toggle.type = "checkbox";
        toggle.name = "onedrive";
        toggle.checked = state.oneDrive;
        toggle.setAttribute("role", "switch");
        toggle.setAttribute("aria-label", "Microsoft OneDrive");
        listen(toggle, "change", () => change("oneDrive", toggle.checked));
        register("oneDrive", toggle);
      }
      switchSlot.append(toggle);
      content.append(row({ title: "Microsoft OneDrive", description: "Search, read, and analyze files in your OneDrive", icon: image("onedrive.svg", 24, 24), right: switchSlot }),
        row({ title: "Google Drive", description: "Search files in your Google Drive", icon: image("google-drive.svg", 24, 24), right: button(state.googleDrive ? "Connected" : "Connect", "connect-google") }));
      const allowed = state.oneDrive || state.googleDrive;
      footer(allowed ? buttonGroup(button("Reset", "reset"), button("Continue", "continue", true)) : buttonGroup(button("Allow all", "allow-all"), button("Not now", "cancel")));
    } else if (mode === "folder-access") {
      content.append(row({ title: "Desktop", description: "CoWork would like to change files in “Desktop”", icon: image("folder-icon.svg", 20, 17), right: buttonGroup(button("Cancel", "cancel"), button("Allow", "allow", true)) }));
    } else if (mode === "web-signed-out" || mode === "web-signed-in") {
      content.append(row({ title: "Facebook", description: "Access to your photos and videos", icon: image("facebook.svg", 24, 24), right: dropdown("facebook", ["Sign in", "elvia@outlook.com"]) }),
        row({ title: "Instagram", description: "Access to your feed", icon: image("instagram.svg", 24, 24), right: dropdown("instagram", ["Sign in", "elvia@outlook.com"]) }));
      const signedIn = state.facebook !== "Sign in" || state.instagram !== "Sign in";
      footer(signedIn ? buttonGroup(button("Reset", "reset"), button("Continue", "continue", true)) : buttonGroup(button("Not now", "cancel")), signedIn ? remember() : undefined);
    } else if (mode === "schedule") {
      content.append(row({ title: "Permissions", description: "Copilot needs your consent to send this to another person on your behalf", reserveIcon: true, right: dropdown("permissions", ["Always allow", "Ask every time", "Allow once"]) }),
        row({ title: "Time", reserveIcon: true, right: dropdown("time", ["9:00am", "12:00pm", "5:00pm"]) }),
        row({ title: "Repeat", reserveIcon: true, right: dropdown("repeat", ["Weekly", "Daily", "Monthly"]) }));
      footer(buttonGroup(button("Cancel", "cancel"), button("Continue", "continue", true)));
    } else if (mode === "take-control") {
      // The source instance uses Facebook artwork with LinkedIn copy.
      content.append(row({ title: "LinkedIn login", description: "Please enter your LinkedIn credentials", icon: image("facebook-login.svg", 32, 32, "elicitation-login-icon"), right: buttonGroup(button("Not now", "cancel"), button("Take control", "take-control", true)) }), divider());
      const rememberRow = node("div", "elicitation-remember-row");
      rememberRow.append(remember(true));
      content.append(rememberRow);
    }
    return content;
  }

  window.createElicitationShowcase = ({ isEnglish = false } = {}) => {
    const ui = isEnglish ? {
      title: "Elicitations", preview: "Interactive component preview", properties: "Properties", mode: "Content mode", reset: "Reset", showInput: "Show input",
      variants: "Content modes", count: "10 modes", completed: "Response confirmed", dismissed: "Request dismissed", controlled: "Take control demo completed", restart: "Start again",
    } : {
      title: "Elicitations", preview: "组件交互预览", properties: "组件属性", mode: "Content 模式", reset: "重置", showInput: "显示输入框",
      variants: "Content 模式", count: "10 种模式", completed: "回答已确认", dismissed: "已关闭请求", controlled: "接管演示已完成", restart: "重新开始",
    };
    const id = "elicitation-" + ++instances;
    const events = new AbortController();
    let previewEvents = new AbortController();
    let destroyed = false;
    let showInput = true;
    let state = freshState("single-select");
    let refs = new Map();
    const listen = (element, type, fn) => element.addEventListener(type, fn, { signal: events.signal });
    const board = node("div", "toast-showcase elicitation-showcase");
    const brand = node("div", "toast-showcase-brand");
    brand.append(node("span", "", "Microsoft"), node("span", "", "Copilot Mac"));
    const heading = node("header", "toast-showcase-heading");
    heading.append(node("h3", "", ui.title));
    const playground = node("div", "toast-playground elicitation-playground");
    const stage = node("div", "toast-preview");
    const canvas = node("div", "toast-preview-canvas elicitation-preview-canvas");
    const preview = node("div", "toast-preview-content elicitation-preview-content");
    preview.setAttribute("role", "group");
    preview.setAttribute("aria-label", ui.preview);
    canvas.append(preview);
    stage.append(canvas);
    const controls = node("div", "toast-properties");
    const controlsHeading = node("div", "toast-properties-heading");
    const reset = node("button", "toast-showcase-reset elicitation-reset", ui.reset);
    reset.type = "button";
    controlsHeading.append(node("h4", "", ui.properties), reset);
    controls.append(controlsHeading);
    const modeLabel = node("label", "toast-property");
    modeLabel.append(node("span", "", ui.mode));
    const select = node("select", "toast-class-select elicitation-mode-select");
    select.setAttribute("aria-label", ui.mode);
    modes.forEach(([value, name]) => {
      const option = node("option", "", name);
      option.value = value;
      select.append(option);
    });
    modeLabel.append(select);
    const toggleLabel = node("label", "toast-property toast-property-toggle");
    const inputToggle = node("input", "toast-switch");
    inputToggle.type = "checkbox";
    inputToggle.name = "showInput";
    inputToggle.setAttribute("role", "switch");
    toggleLabel.append(node("span", "", ui.showInput), inputToggle);
    controls.append(modeLabel, node("div", "toast-properties-divider"), toggleLabel);
    playground.append(stage, controls);
    const galleryHeading = node("div", "toast-gallery-heading");
    galleryHeading.append(node("h4", "", ui.variants), node("span", "elicitation-mode-count", ui.count));
    const gallery = node("div", "toast-variant-gallery elicitation-variant-gallery");
    modes.forEach(([mode, name], index) => {
      const group = node("div", "toast-variant-group");
      group.dataset.elicitationVariant = mode;
      const label = node("div", "elicitation-variant-label");
      label.append(node("span", "elicitation-mode-number", String(index + 1).padStart(2, "0")), node("h5", "", name));
      const figure = node("figure", "toast-variant elicitation-content-sample");
      figure.append(createContent(freshState(mode), { scope: `${id}-${mode}` }));
      group.append(label, figure);
      gallery.append(group);
    });
    board.append(brand, heading, playground, galleryHeading, gallery);

    function restart() { state = freshState(state.mode); render("heading"); }
    function action(name) {
      if (name === "reset") {
        state = freshState(state.mode.startsWith("web-") ? "web-signed-out" : "connectors");
        return render("heading");
      }
      if (name === "back") {
        if (state.index > 0) { state.index--; render("heading"); }
        return;
      }
      if (name === "allow-all") { state.oneDrive = state.googleDrive = true; state.mode = "connectors-allowed"; return render("continue"); }
      if (name === "connect-google") {
        state.googleDrive = !state.googleDrive;
        state.mode = state.oneDrive || state.googleDrive ? "connectors-allowed" : "connectors";
        return render("connect-google");
      }
      if (name === "cancel") state.result = "dismissed";
      else if (name === "take-control") state.result = "controlled";
      else if (isQuestion(state.mode) && state.index < 3) state.index++;
      else state.result = "completed";
      render("heading");
    }
    function change(key, value) {
      if (key === "choice") {
        const answer = state.answers[state.index];
        if (state.mode === "multi-select") answer.choices = value.checked ? [...new Set([...answer.choices, value.value])] : answer.choices.filter((choice) => choice !== value.value);
        else if (value.checked) answer.choices = [value.value];
        render("choice-" + value.value);
      } else {
        state[key] = value;
        if (key === "oneDrive") state.mode = state.oneDrive || state.googleDrive ? "connectors-allowed" : "connectors";
        if (key === "facebook" || key === "instagram") state.mode = state.facebook !== "Sign in" || state.instagram !== "Sign in" ? "web-signed-in" : "web-signed-out";
        render(key);
      }
    }
    function render(focusKey) {
      if (destroyed) return;
      previewEvents.abort();
      previewEvents = new AbortController();
      refs = new Map();
      const previewListen = (element, type, fn) => element.addEventListener(type, fn, { signal: previewEvents.signal });
      const register = (key, element) => refs.set(key, element);
      if (state.result) {
        const status = node("div", "elicitation-result");
        status.dataset.result = state.result;
        const message = node("p", "", ui[state.result]);
        message.tabIndex = -1;
        message.setAttribute("role", "status");
        register("heading", message);
        const again = node("button", "elicitation-restart", ui.restart);
        again.type = "button";
        previewListen(again, "click", restart);
        status.append(message, again);
        preview.replaceChildren(status);
      } else {
        const wrapper = node("div", "elicitation-component");
        const card = node("form", "copilot-elicitation");
        card.dataset.mode = state.mode;
        card.dataset.questionIndex = String(state.index + 1);
        card.append(createContent(state, { interactive: true, scope: id + "-preview", listen: previewListen, action, change, register, outer: true }));
        if (showInput) {
          const inputBar = node("div", "elicitation-input-bar");
          const note = node("textarea", "elicitation-note");
          note.rows = 1;
          note.value = state.answers[state.index].note;
          note.placeholder = "Type anything to help me get it right";
          note.setAttribute("aria-label", "Additional details");
          previewListen(note, "input", () => { state.answers[state.index].note = note.value; });
          const slot = node("div", "elicitation-continue-slot");
          const next = node("button", "elicitation-continue", "Continue");
          next.type = "submit";
          register("input-continue", next);
          slot.append(next);
          inputBar.append(note, slot);
          card.append(inputBar);
        }
        previewListen(card, "submit", (event) => { event.preventDefault(); action("continue"); });
        wrapper.append(card);
        preview.replaceChildren(wrapper);
      }
      select.value = state.mode;
      inputToggle.checked = showInput;
      refs.get(focusKey)?.focus?.({ preventScroll: true });
    }
    listen(select, "change", () => {
      if (!modes.some(([mode]) => mode === select.value)) return;
      state = freshState(select.value);
      // Preview presets avoid competing primary actions; Show Input remains
      // editable independently and is preserved during in-preview transitions.
      showInput = isQuestion(state.mode);
      render();
    });
    listen(inputToggle, "change", () => { showInput = inputToggle.checked; render(); });
    listen(reset, "click", () => { showInput = true; state = freshState("single-select"); render(); });
    render();
    return { element: board, destroy() {
      if (destroyed) return;
      destroyed = true;
      events.abort();
      previewEvents.abort();
    } };
  };
})();
