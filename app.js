(() => {
  "use strict";

  const CANVAS_W = 2560;
  const CANVAS_H = 1440;
  const BATCH_STORAGE_KEY = "image_pos_collector_batch_v1";

  const state = {
    stageScale: 0.4,
    activeLayer: 2,
    guidesVisible: true,
    anchorMode: "center", // "center" | "top-left"
    exportTab: "current", // "current" | "batch"
    layer1: {
      src: "",
      isObjectUrl: false,
      preset: "dark",
      visible: true,
      locked: true,
      x: 0,
      y: 0,
      naturalWidth: 0,
      naturalHeight: 0,
    },
    layer2: {
      src: "",
      isObjectUrl: false,
      itemId: "",
      sourceLabel: "",
      visible: true,
      opacity: 1,
      prevOpacityBeforeHalf: 1,
      centerOffsetX: 0,
      centerOffsetY: 0,
      scale: 1,
      naturalWidth: 0,
      naturalHeight: 0,
    },
    layer3: {
      src: "",
      isObjectUrl: false,
      visible: true,
      locked: true,
      opacity: 1,
      showSampleGuide: false,
      x: 0,
      y: 0,
      naturalWidth: 0,
      naturalHeight: 0,
    },
    batch: loadBatchFromStorage(),
  };

  // DOM References
  const el = {
    stageViewport: document.getElementById("stage-viewport"),
    stageFrame: document.getElementById("stage-frame"),
    canvasStage: document.getElementById("canvas-stage"),
    stageScaleReadout: document.getElementById("stage-scale-readout"),
    hudCoords: document.getElementById("hud-coords"),
    emptyHint: document.getElementById("empty-hint"),
    guidesOverlay: document.getElementById("guides-overlay"),
    dropOverlay: document.getElementById("drop-overlay"),
    sidebar: document.getElementById("sidebar"),
    toast: document.getElementById("toast"),

    // Toolbar buttons
    activeLayerBtns: document.querySelectorAll("[data-active-layer]"),
    btnToggleHalfOpacity: document.getElementById("btn-toggle-half-opacity"),
    btnToggleGuides: document.getElementById("btn-toggle-guides"),
    btnToggleSidebar: document.getElementById("btn-toggle-sidebar"),

    // Layer 1
    l1El: document.getElementById("layer-1-el"),
    l1Img: document.getElementById("layer-1-img"),
    l1Card: document.getElementById("card-layer-1"),
    l1Meta: document.getElementById("l1-meta"),
    l1VisBtn: document.getElementById("l1-vis-btn"),
    l1LockBtn: document.getElementById("l1-lock-btn"),
    l1FileInput: document.getElementById("l1-file-input"),
    l1PresetSelect: document.getElementById("l1-preset-select"),
    l1ResetBtn: document.getElementById("l1-reset-btn"),
    l1ClearBtn: document.getElementById("l1-clear-btn"),
    l1OffsetReadout: document.getElementById("l1-offset-readout"),

    // Layer 2
    l2El: document.getElementById("layer-2-el"),
    l2Transform: document.getElementById("layer-2-transform"),
    l2Img: document.getElementById("layer-2-img"),
    l2Bbox: document.getElementById("layer-2-bbox"),
    l2Card: document.getElementById("card-layer-2"),
    l2Meta: document.getElementById("l2-meta"),
    l2VisBtn: document.getElementById("l2-vis-btn"),
    l2HalfOpBtn: document.getElementById("l2-half-op-btn"),
    l2FileInput: document.getElementById("l2-file-input"),
    l2CenterBtn: document.getElementById("l2-center-btn"),
    l2FitHBtn: document.getElementById("l2-fit-h-btn"),
    l2ClearBtn: document.getElementById("l2-clear-btn"),
    itemIdInput: document.getElementById("item-id-input"),
    nanokaTemplateInput: document.getElementById("nanoka-template-input"),
    btnLoadNanoka: document.getElementById("btn-load-nanoka"),
    l2XInput: document.getElementById("l2-x-input"),
    l2YInput: document.getElementById("l2-y-input"),
    l2ScaleInput: document.getElementById("l2-scale-input"),
    l2ScaleSlider: document.getElementById("l2-scale-slider"),
    l2ScaleVal: document.getElementById("l2-scale-val"),
    l2Opacity: document.getElementById("l2-opacity"),
    l2OpacityVal: document.getElementById("l2-opacity-val"),

    // Layer 3
    l3El: document.getElementById("layer-3-el"),
    l3Img: document.getElementById("layer-3-img"),
    l3Card: document.getElementById("card-layer-3"),
    l3Meta: document.getElementById("l3-meta"),
    l3VisBtn: document.getElementById("l3-vis-btn"),
    l3LockBtn: document.getElementById("l3-lock-btn"),
    l3FileInput: document.getElementById("l3-file-input"),
    l3SampleBtn: document.getElementById("l3-sample-btn"),
    l3ResetBtn: document.getElementById("l3-reset-btn"),
    l3ClearBtn: document.getElementById("l3-clear-btn"),
    l3Opacity: document.getElementById("l3-opacity"),
    l3OpacityVal: document.getElementById("l3-opacity-val"),
    l3OffsetReadout: document.getElementById("l3-offset-readout"),
    sampleUiGuide: document.getElementById("sample-ui-guide"),

    // Export
    exportTabs: document.querySelectorAll("[data-export-tab]"),
    tabCurrent: document.getElementById("tab-current"),
    tabBatch: document.getElementById("tab-batch"),
    anchorModeSelect: document.getElementById("anchor-mode-select"),
    jsonPreview: document.getElementById("json-preview"),
    btnCopyJson: document.getElementById("btn-copy-json"),
    btnSaveBatch: document.getElementById("btn-save-batch"),
    btnDownloadCurrent: document.getElementById("btn-download-current"),
    btnImportJson: document.getElementById("btn-import-json"),
    batchCount: document.getElementById("batch-count"),
    batchList: document.getElementById("batch-list"),
    btnCopyBatch: document.getElementById("btn-copy-batch"),
    btnDownloadBatch: document.getElementById("btn-download-batch"),
    btnClearBatch: document.getElementById("btn-clear-batch"),
  };

  let toastTimer = null;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.hidden = true;
    }, 2200);
  }

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function round3(val) {
    return Math.round(val * 1000) / 1000;
  }

  function loadBatchFromStorage() {
    try {
      const raw = localStorage.getItem(BATCH_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveBatchToStorage() {
    try {
      localStorage.setItem(BATCH_STORAGE_KEY, JSON.stringify(state.batch));
    } catch {
      // Ignore quota errors
    }
  }

  // Fit 2560x1440 canvas strictly in 16:9 inside viewport
  function fitStageToViewport() {
    const style = getComputedStyle(el.stageViewport);
    const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    const padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const availW = Math.max(160, el.stageViewport.clientWidth - padX);
    const availH = Math.max(90, el.stageViewport.clientHeight - padY);

    const scale = Math.min(availW / CANVAS_W, availH / CANVAS_H);
    state.stageScale = scale;

    const frameW = Math.floor(CANVAS_W * scale);
    const frameH = Math.floor(CANVAS_H * scale);

    el.stageFrame.style.width = `${frameW}px`;
    el.stageFrame.style.height = `${frameH}px`;
    el.canvasStage.style.transform = `scale(${scale})`;

    el.stageScaleReadout.textContent = `Display: ${(scale * 100).toFixed(1)}% (${frameW}×${frameH})`;
  }

  // Geometry helpers for Layer 2
  function getLayer2Geometry() {
    const l2 = state.layer2;
    const natW = l2.naturalWidth || 0;
    const natH = l2.naturalHeight || 0;
    const scaledW = natW * l2.scale;
    const scaledH = natH * l2.scale;
    const topLeftX = CANVAS_W / 2 + l2.centerOffsetX - scaledW / 2;
    const topLeftY = CANVAS_H / 2 + l2.centerOffsetY - scaledH / 2;
    return { natW, natH, scaledW, scaledH, topLeftX, topLeftY };
  }

  function getExportedOffsets() {
    const geom = getLayer2Geometry();
    if (state.anchorMode === "top-left") {
      return {
        offset_x: Math.round(geom.topLeftX),
        offset_y: Math.round(geom.topLeftY),
      };
    }
    return {
      offset_x: Math.round(state.layer2.centerOffsetX),
      offset_y: Math.round(state.layer2.centerOffsetY),
    };
  }

  function buildCurrentExportObject() {
    const l2 = state.layer2;
    const geom = getLayer2Geometry();
    const { offset_x, offset_y } = getExportedOffsets();

    const payload = {
      canvas: { width: CANVAS_W, height: CANVAS_H },
      item_id: l2.itemId || null,
      anchor: state.anchorMode,
      offset_x,
      offset_y,
      scale: round3(l2.scale),
    };

    if (geom.natW > 0 && geom.natH > 0) {
      payload.bounds = {
        x: Math.round(geom.topLeftX),
        y: Math.round(geom.topLeftY),
        width: Math.round(geom.scaledW),
        height: Math.round(geom.scaledH),
      };
      payload.source = {
        natural_width: geom.natW,
        natural_height: geom.natH,
      };
    }
    return payload;
  }

  // Rendering
  function render() {
    renderLayer1();
    renderLayer2();
    renderLayer3();
    renderActiveLayerUI();
    renderGuidesAndHint();
    renderExportPanel();
  }

  function renderLayer1() {
    const l1 = state.layer1;
    el.l1El.hidden = !l1.visible;
    el.l1El.style.transform = `translate(${Math.round(l1.x)}px, ${Math.round(l1.y)}px)`;
    el.l1El.classList.toggle("is-locked", l1.locked || state.activeLayer !== 1);

    el.l1El.classList.remove("preset-dark", "preset-amber", "preset-cyan");
    if (!l1.src && l1.preset && l1.preset !== "none") {
      el.l1El.classList.add(`preset-${l1.preset}`);
    }

    el.l1VisBtn.classList.toggle("is-off", !l1.visible);
    el.l1LockBtn.textContent = l1.locked ? "🔒" : "🔓";
    el.l1LockBtn.classList.toggle("is-locked", l1.locked);
    el.l1LockBtn.classList.toggle("is-unlocked", !l1.locked);

    const hasMoved = Math.round(l1.x) !== 0 || Math.round(l1.y) !== 0;
    el.l1OffsetReadout.hidden = l1.locked && !hasMoved;
    if (!el.l1OffsetReadout.hidden) {
      el.l1OffsetReadout.querySelector(".mono-val").textContent = `${Math.round(l1.x)}, ${Math.round(l1.y)}`;
    }

    const lockText = l1.locked ? "Locked" : "Unlocked (drag)";
    if (l1.naturalWidth) {
      el.l1Meta.textContent = `${l1.naturalWidth}×${l1.naturalHeight} · ${lockText}`;
    } else {
      el.l1Meta.textContent = `16:9 · ${lockText}`;
    }
  }

  function renderLayer2() {
    const l2 = state.layer2;
    const geom = getLayer2Geometry();

    el.l2El.hidden = !l2.visible;
    el.l2El.style.opacity = String(l2.opacity);

    if (l2.src && geom.natW > 0) {
      el.l2Img.hidden = false;
      el.l2Bbox.hidden = state.activeLayer !== 2;
      el.l2Transform.style.transform = `translate(${geom.topLeftX}px, ${geom.topLeftY}px) scale(${l2.scale})`;
      el.l2Meta.textContent = `${geom.natW}×${geom.natH} → ${Math.round(geom.scaledW)}×${Math.round(geom.scaledH)}`;
    } else {
      el.l2Img.hidden = true;
      el.l2Bbox.hidden = true;
      el.l2Meta.textContent = "Any size · No image loaded";
    }

    const { offset_x, offset_y } = getExportedOffsets();
    if (document.activeElement !== el.l2XInput) {
      el.l2XInput.value = String(offset_x);
    }
    if (document.activeElement !== el.l2YInput) {
      el.l2YInput.value = String(offset_y);
    }
    if (document.activeElement !== el.l2ScaleInput) {
      el.l2ScaleInput.value = round3(l2.scale).toFixed(3);
    }

    el.l2ScaleSlider.value = String(clamp(l2.scale, parseFloat(el.l2ScaleSlider.min), parseFloat(el.l2ScaleSlider.max)));
    el.l2ScaleVal.textContent = `${l2.scale.toFixed(2)}×`;

    el.l2Opacity.value = String(l2.opacity);
    el.l2OpacityVal.textContent = `${Math.round(l2.opacity * 100)}%`;

    const isHalf = Math.abs(l2.opacity - 0.5) < 0.01;
    el.btnToggleHalfOpacity.classList.toggle("is-active", isHalf);
    el.l2HalfOpBtn.classList.toggle("is-active", isHalf);
    el.l2VisBtn.classList.toggle("is-off", !l2.visible);

    el.hudCoords.textContent = `${state.anchorMode === "top-left" ? "tl" : "x"}: ${offset_x}, y: ${offset_y} · scale: ${round3(l2.scale).toFixed(3)}`;
  }

  function renderLayer3() {
    const l3 = state.layer3;
    el.l3El.hidden = !l3.visible;
    el.l3El.style.opacity = String(l3.opacity);
    el.l3El.style.transform = `translate(${Math.round(l3.x)}px, ${Math.round(l3.y)}px)`;
    // Keep pointer-events: none unless explicitly unlocked AND active
    el.l3El.classList.toggle("is-locked", l3.locked || state.activeLayer !== 3);

    el.sampleUiGuide.hidden = !l3.showSampleGuide;
    el.l3SampleBtn.classList.toggle("is-active", l3.showSampleGuide);
    el.l3VisBtn.classList.toggle("is-off", !l3.visible);
    el.l3LockBtn.textContent = l3.locked ? "🔒" : "🔓";
    el.l3LockBtn.classList.toggle("is-locked", l3.locked);
    el.l3LockBtn.classList.toggle("is-unlocked", !l3.locked);

    el.l3Opacity.value = String(l3.opacity);
    el.l3OpacityVal.textContent = `${Math.round(l3.opacity * 100)}%`;

    const hasMoved = Math.round(l3.x) !== 0 || Math.round(l3.y) !== 0;
    el.l3OffsetReadout.hidden = l3.locked && !hasMoved;
    if (!el.l3OffsetReadout.hidden) {
      el.l3OffsetReadout.querySelector(".mono-val").textContent = `${Math.round(l3.x)}, ${Math.round(l3.y)}`;
    }

    const modeNote = l3.locked ? "pointer-events: none" : "Unlocked (drag)";
    if (l3.naturalWidth) {
      el.l3Meta.textContent = `${l3.naturalWidth}×${l3.naturalHeight} · ${modeNote}`;
    } else {
      el.l3Meta.textContent = `16:9 · ${modeNote}`;
    }
  }

  function renderActiveLayerUI() {
    el.activeLayerBtns.forEach((btn) => {
      btn.classList.toggle("is-active", Number(btn.dataset.activeLayer) === state.activeLayer);
    });
    el.l1Card.classList.toggle("is-selected", state.activeLayer === 1);
    el.l2Card.classList.toggle("is-selected", state.activeLayer === 2);
    el.l3Card.classList.toggle("is-selected", state.activeLayer === 3);
  }

  function renderGuidesAndHint() {
    el.guidesOverlay.hidden = !state.guidesVisible;
    el.btnToggleGuides.classList.toggle("is-active", state.guidesVisible);

    const anyImage = Boolean(state.layer1.src || state.layer2.src || state.layer3.src || state.layer3.showSampleGuide);
    el.emptyHint.hidden = anyImage;
  }

  function renderExportPanel() {
    const exportObj = buildCurrentExportObject();
    el.jsonPreview.textContent = JSON.stringify(exportObj, null, 2);

    const keys = Object.keys(state.batch);
    el.batchCount.textContent = String(keys.length);

    if (keys.length === 0) {
      el.batchList.innerHTML = `<div class="batch-empty">No saved entries yet. Set an <code>item_id</code> and click <strong>+ Save to Batch</strong>.</div>`;
    } else {
      el.batchList.innerHTML = "";
      keys.forEach((key) => {
        const entry = state.batch[key];
        const row = document.createElement("div");
        row.className = "batch-item";

        const info = document.createElement("div");
        info.className = "batch-item-info";
        info.title = "Click to apply these coordinates to Layer 2";
        info.innerHTML = `
          <div class="batch-item-id">${escapeHtml(key)}</div>
          <div class="batch-item-vals">x:${entry.offset_x} y:${entry.offset_y} · s:${entry.scale} (${entry.anchor || "center"})</div>
        `;
        info.addEventListener("click", () => applySavedEntry(key, entry));

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "batch-item-del";
        delBtn.title = "Remove entry";
        delBtn.textContent = "✕";
        delBtn.addEventListener("click", () => {
          delete state.batch[key];
          saveBatchToStorage();
          renderExportPanel();
          showToast(`Removed ${key} from batch`);
        });

        row.appendChild(info);
        row.appendChild(delBtn);
        el.batchList.appendChild(row);
      });
    }
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[ch]));
  }

  // Image Loading Helpers
  function setLayerImageSource(layerNum, src, isObjectUrl, filenameHint = "") {
    const layer = state[`layer${layerNum}`];
    const imgEl = layerNum === 1 ? el.l1Img : layerNum === 2 ? el.l2Img : el.l3Img;

    if (layer.isObjectUrl && layer.src) {
      URL.revokeObjectURL(layer.src);
    }

    layer.src = src;
    layer.isObjectUrl = isObjectUrl;

    imgEl.onload = () => {
      layer.naturalWidth = imgEl.naturalWidth;
      layer.naturalHeight = imgEl.naturalHeight;
      imgEl.hidden = false;

      if (layerNum === 2) {
        // Center newly loaded image if it's a fresh load
        if (filenameHint && !state.layer2.itemId) {
          const match = filenameHint.match(/IconRole([^./\\]+)|(\d{3,5})/i);
          if (match) {
            const extracted = match[1] || match[2];
            state.layer2.itemId = extracted;
            el.itemIdInput.value = extracted;
          }
        }
        showToast(`Loaded Layer 2 (${imgEl.naturalWidth}×${imgEl.naturalHeight})`);
      } else {
        showToast(`Loaded Layer ${layerNum} (${imgEl.naturalWidth}×${imgEl.naturalHeight})`);
      }
      render();
    };

    imgEl.onerror = () => {
      showToast(`Failed to load Layer ${layerNum} image`);
      if (isObjectUrl) URL.revokeObjectURL(src);
      layer.src = "";
      layer.isObjectUrl = false;
      layer.naturalWidth = 0;
      layer.naturalHeight = 0;
      imgEl.hidden = true;
      render();
    };

    imgEl.src = src;
  }

  function loadFileToLayer(layerNum, file) {
    if (!file || !file.type.startsWith("image/")) {
      showToast("Please choose a valid image file");
      return;
    }
    const url = URL.createObjectURL(file);
    setLayerImageSource(layerNum, url, true, file.name);
  }

  function clearLayer(layerNum) {
    const layer = state[`layer${layerNum}`];
    const imgEl = layerNum === 1 ? el.l1Img : layerNum === 2 ? el.l2Img : el.l3Img;
    if (layer.isObjectUrl && layer.src) {
      URL.revokeObjectURL(layer.src);
    }
    layer.src = "";
    layer.isObjectUrl = false;
    layer.naturalWidth = 0;
    layer.naturalHeight = 0;
    imgEl.removeAttribute("src");
    imgEl.hidden = true;

    if (layerNum === 2) {
      layer.centerOffsetX = 0;
      layer.centerOffsetY = 0;
      layer.scale = 1;
    } else {
      layer.x = 0;
      layer.y = 0;
    }
    render();
  }

  function loadLayer2FromItemIdOrUrl() {
    const raw = el.itemIdInput.value.trim();
    if (!raw) {
      showToast("Enter an item_id or image URL first");
      return;
    }

    let url = raw;
    let itemId = raw;

    if (!/^https?:\/\//i.test(raw)) {
      const tpl = el.nanokaTemplateInput.value.trim() || "https://static.nanoka.cc/zzz/IconRole{item_id}.webp";
      url = tpl.replace(/\{item_id\}/g, encodeURIComponent(raw));
    } else {
      const match = raw.match(/IconRole([^./?]+)|\/([^/?]+)\.[a-z]+$/i);
      if (match) {
        itemId = match[1] || match[2];
      }
    }

    state.layer2.itemId = itemId;
    setLayerImageSource(2, url, false);
  }

  function setActiveLayer(layerNum) {
    state.activeLayer = layerNum;
    // Automatically unlock Layer 1 or Layer 3 only if the user explicitly wants to move it?
    // Keep lock state explicit, but inform user if locked!
    if ((layerNum === 1 || layerNum === 3) && state[`layer${layerNum}`].locked) {
      showToast(`Layer ${layerNum} selected — click 🔒 to unlock dragging`);
    }
    render();
  }

  function toggleHalfOpacity() {
    const l2 = state.layer2;
    if (Math.abs(l2.opacity - 0.5) < 0.01) {
      l2.opacity = l2.prevOpacityBeforeHalf > 0.05 && Math.abs(l2.prevOpacityBeforeHalf - 0.5) >= 0.01
        ? l2.prevOpacityBeforeHalf
        : 1;
    } else {
      l2.prevOpacityBeforeHalf = l2.opacity;
      l2.opacity = 0.5;
    }
    renderLayer2();
  }

  function applySavedEntry(key, entry) {
    state.layer2.itemId = key;
    el.itemIdInput.value = key;
    const savedAnchor = entry.anchor || "center";
    if (savedAnchor !== state.anchorMode) {
      state.anchorMode = savedAnchor;
      el.anchorModeSelect.value = savedAnchor;
    }

    state.layer2.scale = clamp(Number(entry.scale) || 1, 0.02, 10);
    if (savedAnchor === "top-left") {
      const geom = getLayer2Geometry();
      state.layer2.centerOffsetX = (Number(entry.offset_x) || 0) - CANVAS_W / 2 + geom.scaledW / 2;
      state.layer2.centerOffsetY = (Number(entry.offset_y) || 0) - CANVAS_H / 2 + geom.scaledH / 2;
    } else {
      state.layer2.centerOffsetX = Number(entry.offset_x) || 0;
      state.layer2.centerOffsetY = Number(entry.offset_y) || 0;
    }
    render();
    showToast(`Applied coordinates for ${key}`);
  }

  // Canvas Pointer Drag & Wheel Zoom
  let dragState = null;

  el.canvasStage.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;

    let targetLayer = 2;
    if (state.activeLayer === 1 && !state.layer1.locked) {
      targetLayer = 1;
    } else if (state.activeLayer === 3 && !state.layer3.locked) {
      targetLayer = 3;
    }

    if (targetLayer === 2 && !state.layer2.src) return;
    if (targetLayer === 1 && !state.layer1.src) return;
    if (targetLayer === 3 && !state.layer3.src && !state.layer3.showSampleGuide) return;

    e.preventDefault();
    el.canvasStage.focus({ preventScroll: true });
    el.canvasStage.setPointerCapture(e.pointerId);
    el.canvasStage.classList.add("is-dragging");

    const obj = state[`layer${targetLayer}`];
    dragState = {
      pointerId: e.pointerId,
      layer: targetLayer,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: targetLayer === 2 ? obj.centerOffsetX : obj.x,
      startY: targetLayer === 2 ? obj.centerOffsetY : obj.y,
    };
  });

  el.canvasStage.addEventListener("pointermove", (e) => {
    if (!dragState || e.pointerId !== dragState.pointerId) return;

    const dx = (e.clientX - dragState.startClientX) / state.stageScale;
    const dy = (e.clientY - dragState.startClientY) / state.stageScale;

    if (dragState.layer === 2) {
      state.layer2.centerOffsetX = dragState.startX + dx;
      state.layer2.centerOffsetY = dragState.startY + dy;
      renderLayer2();
      renderExportPanel();
    } else if (dragState.layer === 1) {
      state.layer1.x = dragState.startX + dx;
      state.layer1.y = dragState.startY + dy;
      renderLayer1();
    } else if (dragState.layer === 3) {
      state.layer3.x = dragState.startX + dx;
      state.layer3.y = dragState.startY + dy;
      renderLayer3();
    }
  });

  function endDrag(e) {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    dragState = null;
    el.canvasStage.classList.remove("is-dragging");
  }
  el.canvasStage.addEventListener("pointerup", endDrag);
  el.canvasStage.addEventListener("pointercancel", endDrag);

  // Scroll wheel updates Layer 2 scale
  el.canvasStage.addEventListener("wheel", (e) => {
    if (!state.layer2.src) return;
    e.preventDefault();
    const step = e.shiftKey ? 0.01 : 0.04;
    const factor = e.deltaY < 0 ? 1 + step : 1 / (1 + step);
    state.layer2.scale = clamp(round3(state.layer2.scale * factor), 0.02, 10);
    renderLayer2();
    renderExportPanel();
  }, { passive: false });

  // Keyboard shortcuts & pixel nudging
  window.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    const isTyping = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
    if (isTyping) return;

    if (e.key === "o" || e.key === "O") {
      e.preventDefault();
      toggleHalfOpacity();
      return;
    }

    if (e.key === "g" || e.key === "G") {
      e.preventDefault();
      state.guidesVisible = !state.guidesVisible;
      renderGuidesAndHint();
      return;
    }

    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
      const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;

      if (state.activeLayer === 1 && !state.layer1.locked) {
        state.layer1.x += dx;
        state.layer1.y += dy;
        renderLayer1();
      } else if (state.activeLayer === 3 && !state.layer3.locked) {
        state.layer3.x += dx;
        state.layer3.y += dy;
        renderLayer3();
      } else {
        state.layer2.centerOffsetX += dx;
        state.layer2.centerOffsetY += dy;
        renderLayer2();
        renderExportPanel();
      }
    }
  });

  // Clipboard Paste (Ctrl+V) into active layer (defaults to Layer 2)
  window.addEventListener("paste", (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;

    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          loadFileToLayer(state.activeLayer, file);
          e.preventDefault();
          return;
        }
      }
    }
  });

  // Drag & Drop onto Stage
  let dragDepth = 0;
  el.stageViewport.addEventListener("dragenter", (e) => {
    if (!e.dataTransfer?.types?.includes("Files")) return;
    e.preventDefault();
    dragDepth += 1;
    el.dropOverlay.hidden = false;
  });

  el.stageViewport.addEventListener("dragover", (e) => {
    if (!e.dataTransfer?.types?.includes("Files")) return;
    e.preventDefault();
    const zone = e.target.closest(".drop-zone");
    el.dropOverlay.querySelectorAll(".drop-zone").forEach((z) => {
      z.classList.toggle("is-hover", z === zone);
    });
  });

  el.stageViewport.addEventListener("dragleave", (e) => {
    if (!e.dataTransfer?.types?.includes("Files")) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) {
      el.dropOverlay.hidden = true;
    }
  });

  el.stageViewport.addEventListener("drop", (e) => {
    if (!e.dataTransfer?.files?.length) return;
    e.preventDefault();
    dragDepth = 0;
    el.dropOverlay.hidden = true;
    el.dropOverlay.querySelectorAll(".drop-zone").forEach((z) => z.classList.remove("is-hover"));

    const zone = e.target.closest(".drop-zone");
    const targetLayer = zone ? Number(zone.dataset.dropLayer) : state.activeLayer;
    loadFileToLayer(targetLayer, e.dataTransfer.files[0]);
  });

  // Toolbar Bindings
  el.activeLayerBtns.forEach((btn) => {
    btn.addEventListener("click", () => setActiveLayer(Number(btn.dataset.activeLayer)));
  });

  el.btnToggleHalfOpacity.addEventListener("click", toggleHalfOpacity);
  el.l2HalfOpBtn.addEventListener("click", toggleHalfOpacity);

  el.btnToggleGuides.addEventListener("click", () => {
    state.guidesVisible = !state.guidesVisible;
    renderGuidesAndHint();
  });

  el.btnToggleSidebar.addEventListener("click", () => {
    el.sidebar.classList.toggle("is-collapsed");
    requestAnimationFrame(fitStageToViewport);
  });

  // Layer 1 Bindings
  el.l1FileInput.addEventListener("change", (e) => {
    if (e.target.files?.[0]) loadFileToLayer(1, e.target.files[0]);
    e.target.value = "";
  });

  el.l1PresetSelect.addEventListener("change", (e) => {
    if (!e.target.value) return;
    state.layer1.preset = e.target.value;
    if (state.layer1.src) clearLayer(1);
    else renderLayer1();
    e.target.value = "";
  });

  el.l1VisBtn.addEventListener("click", () => {
    state.layer1.visible = !state.layer1.visible;
    renderLayer1();
  });

  el.l1LockBtn.addEventListener("click", () => {
    state.layer1.locked = !state.layer1.locked;
    if (!state.layer1.locked) state.activeLayer = 1;
    else if (state.activeLayer === 1) state.activeLayer = 2;
    render();
  });

  el.l1ResetBtn.addEventListener("click", () => {
    state.layer1.x = 0;
    state.layer1.y = 0;
    renderLayer1();
  });

  el.l1ClearBtn.addEventListener("click", () => {
    state.layer1.preset = "none";
    clearLayer(1);
  });

  // Layer 2 Bindings
  el.l2FileInput.addEventListener("change", (e) => {
    if (e.target.files?.[0]) loadFileToLayer(2, e.target.files[0]);
    e.target.value = "";
  });

  el.l2VisBtn.addEventListener("click", () => {
    state.layer2.visible = !state.layer2.visible;
    renderLayer2();
  });

  el.l2CenterBtn.addEventListener("click", () => {
    state.layer2.centerOffsetX = 0;
    state.layer2.centerOffsetY = 0;
    render();
  });

  el.l2FitHBtn.addEventListener("click", () => {
    if (!state.layer2.naturalHeight) return;
    state.layer2.scale = round3(CANVAS_H / state.layer2.naturalHeight);
    state.layer2.centerOffsetX = 0;
    state.layer2.centerOffsetY = 0;
    render();
  });

  el.l2ClearBtn.addEventListener("click", () => clearLayer(2));

  el.itemIdInput.addEventListener("input", () => {
    state.layer2.itemId = el.itemIdInput.value.trim();
    renderExportPanel();
  });

  el.itemIdInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      loadLayer2FromItemIdOrUrl();
    }
  });

  el.btnLoadNanoka.addEventListener("click", loadLayer2FromItemIdOrUrl);

  el.l2XInput.addEventListener("input", () => {
    const val = parseFloat(el.l2XInput.value);
    if (Number.isNaN(val)) return;
    if (state.anchorMode === "top-left") {
      const geom = getLayer2Geometry();
      state.layer2.centerOffsetX = val - CANVAS_W / 2 + geom.scaledW / 2;
    } else {
      state.layer2.centerOffsetX = val;
    }
    renderLayer2();
    renderExportPanel();
  });

  el.l2YInput.addEventListener("input", () => {
    const val = parseFloat(el.l2YInput.value);
    if (Number.isNaN(val)) return;
    if (state.anchorMode === "top-left") {
      const geom = getLayer2Geometry();
      state.layer2.centerOffsetY = val - CANVAS_H / 2 + geom.scaledH / 2;
    } else {
      state.layer2.centerOffsetY = val;
    }
    renderLayer2();
    renderExportPanel();
  });

  el.l2ScaleInput.addEventListener("input", () => {
    const val = parseFloat(el.l2ScaleInput.value);
    if (Number.isNaN(val) || val <= 0) return;
    state.layer2.scale = clamp(val, 0.02, 10);
    renderLayer2();
    renderExportPanel();
  });

  el.l2ScaleSlider.addEventListener("input", () => {
    state.layer2.scale = clamp(parseFloat(el.l2ScaleSlider.value), 0.02, 10);
    renderLayer2();
    renderExportPanel();
  });

  el.l2Opacity.addEventListener("input", () => {
    state.layer2.opacity = clamp(parseFloat(el.l2Opacity.value), 0.1, 1);
    renderLayer2();
  });

  // Layer 3 Bindings
  el.l3FileInput.addEventListener("change", (e) => {
    if (e.target.files?.[0]) loadFileToLayer(3, e.target.files[0]);
    e.target.value = "";
  });

  el.l3VisBtn.addEventListener("click", () => {
    state.layer3.visible = !state.layer3.visible;
    renderLayer3();
  });

  el.l3LockBtn.addEventListener("click", () => {
    state.layer3.locked = !state.layer3.locked;
    if (!state.layer3.locked) state.activeLayer = 3;
    else if (state.activeLayer === 3) state.activeLayer = 2;
    render();
  });

  el.l3SampleBtn.addEventListener("click", () => {
    state.layer3.showSampleGuide = !state.layer3.showSampleGuide;
    render();
  });

  el.l3ResetBtn.addEventListener("click", () => {
    state.layer3.x = 0;
    state.layer3.y = 0;
    renderLayer3();
  });

  el.l3ClearBtn.addEventListener("click", () => {
    state.layer3.showSampleGuide = false;
    clearLayer(3);
  });

  el.l3Opacity.addEventListener("input", () => {
    state.layer3.opacity = clamp(parseFloat(el.l3Opacity.value), 0, 1);
    renderLayer3();
  });

  // Export Bindings
  el.exportTabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.exportTab = btn.dataset.exportTab;
      el.exportTabs.forEach((b) => b.classList.toggle("is-active", b === btn));
      el.tabCurrent.hidden = state.exportTab !== "current";
      el.tabBatch.hidden = state.exportTab !== "batch";
    });
  });

  el.anchorModeSelect.addEventListener("change", () => {
    state.anchorMode = el.anchorModeSelect.value;
    renderLayer2();
    renderExportPanel();
  });

  el.btnCopyJson.addEventListener("click", async () => {
    const text = JSON.stringify(buildCurrentExportObject(), null, 2);
    try {
      await navigator.clipboard.writeText(text);
      showToast("Copied pos_export JSON");
    } catch {
      showToast("Clipboard blocked — copy from preview box");
    }
  });

  function downloadJson(filename, dataObj) {
    const blob = new Blob([JSON.stringify(dataObj, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  el.btnDownloadCurrent.addEventListener("click", () => {
    const obj = buildCurrentExportObject();
    const suffix = obj.item_id ? `_${obj.item_id}` : "";
    downloadJson(`pos_export${suffix}.json`, obj);
  });

  el.btnSaveBatch.addEventListener("click", () => {
    const id = (state.layer2.itemId || el.itemIdInput.value).trim() || `item_${Object.keys(state.batch).length + 1}`;
    state.layer2.itemId = id;
    el.itemIdInput.value = id;

    const current = buildCurrentExportObject();
    const { offset_x, offset_y, scale, anchor, bounds, source } = current;
    state.batch[id] = {
      anchor,
      offset_x,
      offset_y,
      scale,
      ...(bounds ? { bounds } : {}),
      ...(source ? { source } : {}),
    };
    saveBatchToStorage();
    renderExportPanel();
    showToast(`Saved "${id}" to batch`);
  });

  el.btnCopyBatch.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(state.batch, null, 2));
      showToast("Copied entire batch JSON");
    } catch {
      showToast("Clipboard blocked");
    }
  });

  el.btnDownloadBatch.addEventListener("click", () => {
    downloadJson("pos_export.json", state.batch);
  });

  el.btnClearBatch.addEventListener("click", () => {
    state.batch = {};
    saveBatchToStorage();
    renderExportPanel();
    showToast("Cleared batch collection");
  });

  el.btnImportJson.addEventListener("click", () => {
    const raw = window.prompt("Paste pos_export JSON (single object or batch dictionary):");
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        if ("offset_x" in parsed && "offset_y" in parsed) {
          applySavedEntry(parsed.item_id || state.layer2.itemId || "imported", parsed);
        } else {
          // Treat as batch dictionary
          Object.assign(state.batch, parsed);
          saveBatchToStorage();
          renderExportPanel();
          showToast(`Imported ${Object.keys(parsed).length} batch entries`);
        }
      }
    } catch {
      showToast("Invalid JSON");
    }
  });

  // ResizeObserver for crisp 16:9 fit
  const ro = new ResizeObserver(fitStageToViewport);
  ro.observe(el.stageViewport);
  window.addEventListener("resize", fitStageToViewport);

  // Initial render
  fitStageToViewport();
  render();
})();
