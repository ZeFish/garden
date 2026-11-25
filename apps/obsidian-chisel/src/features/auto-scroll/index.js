"use strict";

const { MarkdownView, Setting, PluginSettingTab, setIcon } = require("obsidian");

const DEFAULT_SETTINGS = {
  enabled: true,
  speed: 20, // px/s — very gentle pace for diagonal reading
  pauseOnManualScroll: true,
};

const MIN_SPEED = 6;
const MAX_SPEED = 160;
const SPEED_STEP = 4;
const MANUAL_RESUME_MS = 2200;

class AutoScrollFeature {
  constructor(app, plugin) {
    this.app = app;
    this.plugin = plugin;
    if (!plugin.settings.autoScroll) {
      plugin.settings.autoScroll = { ...DEFAULT_SETTINGS };
    }
    this.settings = plugin.settings.autoScroll;

    this.active = false;
    this.paused = false;
    this.rafId = null;
    this.lastTime = 0;
    this.fractionCarry = 0;
    this.manualResumeTimer = null;

    this.statusEl = null;
    this.pillEl = null;
    this.speedLabelEl = null;
    this.pauseBtnEl = null;

    this.scroller = null;
    this.onManualInput = this.handleManualInput.bind(this);
  }

  async load() {
    this.plugin.addCommand({
      id: "toggle-auto-scroll",
      name: "Toggle auto-scroll (Beta)",
      callback: () => this.toggle(),
    });

    this.plugin.addCommand({
      id: "auto-scroll-faster",
      name: "Auto-scroll: faster",
      callback: () => this.adjustSpeed(SPEED_STEP),
    });

    this.plugin.addCommand({
      id: "auto-scroll-slower",
      name: "Auto-scroll: slower",
      callback: () => this.adjustSpeed(-SPEED_STEP),
    });

    this.statusEl = this.plugin.addStatusBarItem();
    this.statusEl.addClass("chisel-autoscroll-status");
    this.statusEl.setAttribute("aria-label", "Toggle auto-scroll (Beta)");
    this.statusEl.addEventListener("click", () => this.toggle());
    this.renderStatus();

    this.plugin.registerEvent(
      this.app.workspace.on("active-leaf-change", () => {
        if (this.active) this.rebindScroller();
      }),
    );

    this.plugin.registerEvent(
      this.app.workspace.on("layout-change", () => {
        if (this.active) this.rebindScroller();
      }),
    );
  }

  async unload() {
    this.stop();
    this.statusEl?.remove();
    this.statusEl = null;
  }

  setEnabled(enabled) {
    this.settings.enabled = enabled;
    if (!enabled) this.stop();
    this.renderStatus();
  }

  toggle() {
    if (!this.settings.enabled) return;
    if (this.active) {
      this.stop();
    } else {
      this.start();
    }
  }

  start() {
    if (!this.settings.enabled) return;
    const scroller = this.findActiveScroller();
    if (!scroller) return;

    this.active = true;
    this.paused = false;
    this.fractionCarry = 0;
    this.lastTime = 0;

    this.bindScroller(scroller);
    this.ensurePill();
    this.renderStatus();
    this.renderPill();

    if (!this.rafId) {
      this.rafId = requestAnimationFrame((ts) => this.tick(ts));
    }
  }

  stop() {
    this.active = false;
    this.paused = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.clearManualTimer();
    this.unbindScroller();
    this.removePill();
    this.renderStatus();
  }

  togglePause() {
    if (!this.active) return;
    this.paused = !this.paused;
    this.clearManualTimer();
    this.lastTime = 0;
    this.renderStatus();
    this.renderPill();
  }

  adjustSpeed(delta) {
    const next = Math.min(MAX_SPEED, Math.max(MIN_SPEED, this.settings.speed + delta));
    this.settings.speed = next;
    this.plugin.saveSettings();
    this.renderStatus();
    this.renderPill();
  }

  findActiveScroller() {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view) return null;

    const mode = view.getMode?.();
    if (mode === "preview") {
      return (
        view.containerEl.querySelector(".markdown-preview-view") ||
        view.containerEl.querySelector(".markdown-preview-scroller")
      );
    }
    return (
      view.containerEl.querySelector(".cm-scroller") ||
      view.containerEl.querySelector(".markdown-preview-view")
    );
  }

  rebindScroller() {
    const next = this.findActiveScroller();
    if (!next) {
      this.stop();
      return;
    }
    if (next !== this.scroller) {
      this.fractionCarry = 0;
      this.bindScroller(next);
    }
  }

  bindScroller(scroller) {
    this.unbindScroller();
    this.scroller = scroller;
    this.scroller.addEventListener("wheel", this.onManualInput, { passive: true });
    this.scroller.addEventListener("touchstart", this.onManualInput, { passive: true });
  }

  unbindScroller() {
    if (this.scroller) {
      this.scroller.removeEventListener("wheel", this.onManualInput);
      this.scroller.removeEventListener("touchstart", this.onManualInput);
      this.scroller = null;
    }
  }

  handleManualInput() {
    if (!this.active || !this.settings.pauseOnManualScroll) return;
    this.paused = true;
    this.renderStatus();
    this.renderPill();
    this.clearManualTimer();
    this.manualResumeTimer = setTimeout(() => {
      if (!this.active) return;
      this.paused = false;
      this.lastTime = 0;
      this.renderStatus();
      this.renderPill();
    }, MANUAL_RESUME_MS);
  }

  clearManualTimer() {
    if (this.manualResumeTimer) {
      clearTimeout(this.manualResumeTimer);
      this.manualResumeTimer = null;
    }
  }

  tick(ts) {
    if (!this.active) {
      this.rafId = null;
      return;
    }

    if (!this.paused && this.scroller) {
      if (this.lastTime > 0) {
        const dt = Math.min((ts - this.lastTime) / 1000, 0.1);
        this.fractionCarry += this.settings.speed * dt;
        const step = Math.trunc(this.fractionCarry);
        if (step >= 1) {
          this.fractionCarry -= step;
          const maxScroll = this.scroller.scrollHeight - this.scroller.clientHeight;
          if (this.scroller.scrollTop + step >= maxScroll - 1) {
            this.scroller.scrollTop = maxScroll;
            this.stop();
            return;
          }
          this.scroller.scrollTop += step;
        }
      }
      this.lastTime = ts;
    } else {
      this.lastTime = 0;
    }

    this.rafId = requestAnimationFrame((nextTs) => this.tick(nextTs));
  }

  ensurePill() {
    if (this.pillEl) return;

    const pill = document.createElement("div");
    pill.className = "chisel-autoscroll-pill";

    const slowerBtn = document.createElement("button");
    slowerBtn.type = "button";
    slowerBtn.className = "chisel-autoscroll-btn";
    slowerBtn.setAttribute("aria-label", "Slower");
    setIcon(slowerBtn, "minus");
    slowerBtn.addEventListener("click", () => this.adjustSpeed(-SPEED_STEP));

    const speedLabel = document.createElement("span");
    speedLabel.className = "chisel-autoscroll-speed";

    const pauseBtn = document.createElement("button");
    pauseBtn.type = "button";
    pauseBtn.className = "chisel-autoscroll-btn";
    pauseBtn.addEventListener("click", () => this.togglePause());

    const fasterBtn = document.createElement("button");
    fasterBtn.type = "button";
    fasterBtn.className = "chisel-autoscroll-btn";
    fasterBtn.setAttribute("aria-label", "Faster");
    setIcon(fasterBtn, "plus");
    fasterBtn.addEventListener("click", () => this.adjustSpeed(SPEED_STEP));

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "chisel-autoscroll-btn";
    closeBtn.setAttribute("aria-label", "Stop auto-scroll");
    setIcon(closeBtn, "x");
    closeBtn.addEventListener("click", () => this.stop());

    pill.append(slowerBtn, speedLabel, pauseBtn, fasterBtn, closeBtn);
    document.body.appendChild(pill);

    this.pillEl = pill;
    this.speedLabelEl = speedLabel;
    this.pauseBtnEl = pauseBtn;
  }

  removePill() {
    this.pillEl?.remove();
    this.pillEl = null;
    this.speedLabelEl = null;
    this.pauseBtnEl = null;
  }

  renderPill() {
    if (!this.pillEl) return;
    this.speedLabelEl.textContent = `${this.settings.speed}px`;
    setIcon(this.pauseBtnEl, this.paused ? "play" : "pause");
    this.pauseBtnEl.setAttribute("aria-label", this.paused ? "Resume" : "Pause");
    this.pillEl.toggleClass("is-paused", this.paused);
  }

  renderStatus() {
    if (!this.statusEl) return;
    this.statusEl.toggleClass("is-hidden", !this.settings.enabled);
    this.statusEl.toggleClass("is-active", this.active && !this.paused);
    this.statusEl.toggleClass("is-paused", this.active && this.paused);
    if (!this.active) {
      this.statusEl.setText("Scroll");
    } else if (this.paused) {
      this.statusEl.setText(`Scroll · Pause`);
    } else {
      this.statusEl.setText(`Scroll · ${this.settings.speed}px`);
    }
  }
}

class AutoScrollSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(containerEl) {
    const target = containerEl || this.containerEl;
    if (!containerEl) target.empty();

    const feature = this.plugin.features?.find(
      (f) => f instanceof AutoScrollFeature,
    );
    const settings = this.plugin.settings.autoScroll;

    new Setting(target).setName("Auto-scroll (Beta)").setHeading();

    new Setting(target)
      .setName("Enable auto-scroll")
      .setDesc(
        "Smooth teleprompter scroll for diagonal reading. Toggle via status bar or command palette.",
      )
      .addToggle((toggle) =>
        toggle.setValue(settings.enabled).onChange(async (value) => {
          feature?.setEnabled(value);
          await this.plugin.saveSettings();
        }),
      );

    new Setting(target)
      .setName("Default speed")
      .setDesc("Scroll speed in pixels per second (6–160 px/s).")
      .addSlider((slider) =>
        slider
          .setLimits(MIN_SPEED, MAX_SPEED, 2)
          .setValue(settings.speed)
          .setDynamicTooltip()
          .onChange(async (value) => {
            settings.speed = value;
            feature?.renderStatus();
            feature?.renderPill();
            await this.plugin.saveSettings();
          }),
      );

    new Setting(target)
      .setName("Pause on manual scroll")
      .setDesc(
        "Temporarily pauses when you use your trackpad or mouse wheel, then resumes automatically.",
      )
      .addToggle((toggle) =>
        toggle.setValue(settings.pauseOnManualScroll).onChange(async (value) => {
          settings.pauseOnManualScroll = value;
          await this.plugin.saveSettings();
        }),
      );
  }
}

module.exports = {
  AutoScrollFeature,
  AutoScrollSettingTab,
};
