(() => {
  "use strict";
  // Deliberately browser-local demo with a fixed, indicative price; no network submission.
  const UNIT_PRICE_CENTS = 3290;
  const MAX_NAME = 16;
  const MAX_QUANTITY = 10;
  const fabrics = Object.freeze({
    rose: { label: "Rose poudré", swatch: "#e7b6be", delta: [0, 0, 0] },
    bleu: { label: "Bleu brume", swatch: "#a6bbc8", delta: [-52, -1, 21] },
    sauge: { label: "Vert sauge", swatch: "#a7b49c", delta: [-46, -3, -19] },
    sable: { label: "Sable", swatch: "#c9b297", delta: [-24, -4, -26] }
  });
  const threads = Object.freeze({
    bordeaux: { label: "Bordeaux", color: "#7e3546" },
    marine: { label: "Marine", color: "#273e53" },
    cacao: { label: "Cacao", color: "#63433c" },
    ecru: { label: "Écru", color: "#f2dfbc" }
  });
  const defaultValue = Object.freeze({ fabric: "rose", thread: "bordeaux", name: "Camille", qty: 1 });
  const money = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
  const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter("fr", { granularity: "grapheme" }) : null;
  const parts = value => segmenter ? [...segmenter.segment(value)].map(x => x.segment) : Array.from(value.normalize("NFC"));
  const euro = cents => money.format(cents / 100);
  const el = id => document.getElementById(id);
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
  const form = el("customiser");
  const nameInput = el("name");
  const quantityInput = el("quantity");
  const dialog = el("bag-dialog");
  const imageSurface = el("image-surface");
  const canvas = el("pouch-photo");
  const texts = ["embroidery-shadow", "embroidery-name", "embroidery-stitches"].map(el);
  const photo = new Image();
  let originalPixels = null;
  const canvasCache = new Map();
  let cart = [];
  let editId = null;
  let nextId = 1;
  let lastFocus = null;
  let isPhotoReady = false;

  function normalizeName(value) {
    return value.normalize("NFC").trim().replace(/\s+/gu, " ");
  }
  function validateName(value) {
    const normalized = normalizeName(value);
    if (!normalized) return { valid: false, value: normalized, message: "Saisissez un prénom." };
    if (parts(normalized).length > MAX_NAME) return { valid: false, value: normalized, message: "Votre prénom doit contenir au maximum 16 caractères." };
    // Latin letters and marks cover French accents (É, ë, œ, ç) without pretending
    // this sample embroidery font supports every writing system.
    if (!/^[\p{Script=Latin}\p{M}]+(?:[ '\u2019-][\p{Script=Latin}\p{M}]+)*$/u.test(normalized)) {
      return { valid: false, value: normalized, message: "Utilisez des lettres, des espaces, des apostrophes ou des traits d’union." };
    }
    return { valid: true, value: normalized, message: "" };
  }
  function selected(name) {
    return form.querySelector('input[name="' + name + '"]:checked').value;
  }
  function qtyValue() {
    const n = Number(quantityInput.value);
    return Number.isInteger(n) && n >= 1 && n <= MAX_QUANTITY ? n : null;
  }
  function readConfig() {
    const nameResult = validateName(nameInput.value);
    const qty = qtyValue();
    return { fabric: selected("fabric"), thread: selected("thread"), name: nameResult.value, qty, nameResult };
  }
  function makeVariant(fabricKey) {
    if (!originalPixels || !isPhotoReady) return null;
    if (canvasCache.has(fabricKey)) return canvasCache.get(fabricKey);
    const output = document.createElement("canvas");
    output.width = photo.naturalWidth;
    output.height = photo.naturalHeight;
    const context = output.getContext("2d", { willReadFrequently: false });
    if (!context) return null;
    context.drawImage(photo, 0, 0);
    if (fabricKey !== "rose") {
      // Recolor only rose-pink yarn pixels: compare red/green contrast with
      // green/blue contrast to leave the warm neutral background and brass zip intact.
      const copy = context.createImageData(output.width, output.height);
      copy.data.set(originalPixels.data);
      const data = copy.data, w = output.width, h = output.height;
      const delta = fabrics[fabricKey].delta;
      for (let y = Math.floor(h * .225); y < h * .8; y++) {
        for (let x = Math.floor(w * .061); x < w * .94; x++) {
          const i = (y * w + x) * 4;
          const r = data[i], g = data[i+1], b = data[i+2];
          const raw = clamp(((r-g) - .70*Math.max(0,g-b) - 6) / 18, 0, 1);
          // Smooth the blend at boundaries while preserving the original woven texture.
          const weight = raw * raw * (3 - 2*raw);
          if (weight <= .001) continue;
          data[i] = clamp(Math.round(r + delta[0]*weight),0,255);
          data[i+1] = clamp(Math.round(g + delta[1]*weight),0,255);
          data[i+2] = clamp(Math.round(b + delta[2]*weight),0,255);
        }
      }
      context.putImageData(copy,0,0);
    }
    canvasCache.set(fabricKey, output);
    return output;
  }
  function paintPhoto(targetCanvas, fabricKey, thumb = false) {
    const variant = makeVariant(fabricKey);
    if (!variant) {
      targetCanvas.hidden = true;
      return false;
    }
    targetCanvas.hidden = false;
    const dim = thumb ? 192 : variant.width;
    targetCanvas.width = dim;
    targetCanvas.height = thumb ? 192 : variant.height;
    const ctx = targetCanvas.getContext("2d");
    if (!ctx) return false;
    ctx.drawImage(variant, 0, 0, targetCanvas.width, targetCanvas.height);
    return true;
  }
  function setEmbroidery(value, threadKey) {
    // Limit preview to the safe visual area; a full name remains in the input.
    const normalized = normalizeName(value);
    const name = parts(normalized).slice(0,MAX_NAME).join("");
    const count = parts(name).length;
    const size = count <= 9 ? 98 : Math.max(70, 98 - (count - 9)*3.4);
    texts.forEach(t => { t.textContent = name; t.setAttribute("font-size", String(size)); });
    const main = texts[1];
    let actual = 0;
    try { actual = main.getComputedTextLength(); } catch {}
    if (actual > 620) texts.forEach(t => t.setAttribute("font-size", String(Math.max(55,size*620/actual))));
    main.setAttribute("fill", threads[threadKey].color);
    // Darker relief for light thread makes Écru legible against lighter fabric.
    if (threadKey === "ecru") {
      texts[0].setAttribute("opacity", ".42");
      main.setAttribute("stroke", "#8d7863");
      main.setAttribute("stroke-width", ".9");
      main.setAttribute("stroke-opacity", ".52");
    } else {
      texts[0].setAttribute("opacity", ".18");
      main.setAttribute("stroke", "#ffffff");
      main.setAttribute("stroke-width", ".55");
      main.setAttribute("stroke-opacity", ".22");
    }
  }
  function renderConfig({ showErrors = false } = {}) {
    const config = readConfig();
    el("fabric-selection").textContent = fabrics[config.fabric].label;
    el("thread-selection").textContent = threads[config.thread].label;
    el("visual-color").textContent = fabrics[config.fabric].label;
    el("visual-thread").textContent = "Fil " + threads[config.thread].label.toLocaleLowerCase("fr");
    imageSurface.style.setProperty("--fabric", fabrics[config.fabric].swatch);
    imageSurface.setAttribute("aria-label", "Aperçu de la trousse " + fabrics[config.fabric].label + ", prénom " + (config.name || "non saisi") + ", broderie " + threads[config.thread].label);
    if (isPhotoReady && canvas.dataset.fabric !== config.fabric) {
      if (paintPhoto(canvas, config.fabric)) {
        canvas.dataset.fabric = config.fabric;
        imageSurface.classList.add("has-photo");
      }
    }
    setEmbroidery(config.name, config.thread);
    el("name-counter").textContent = parts(config.name).length + " / " + MAX_NAME;
    nameInput.setAttribute("aria-invalid", String(!config.nameResult.valid));
    const show = !config.nameResult.valid && (showErrors || nameInput.value.length > 0);
    el("name-error").textContent = show ? config.nameResult.message : "";
    el("name-error").hidden = !show;
    quantityInput.setAttribute("aria-invalid", String(config.qty === null));
    const effectiveQty = config.qty || 1;
    el("qty-minus").disabled = effectiveQty <= 1;
    el("qty-plus").disabled = effectiveQty >= MAX_QUANTITY;
    el("line-total").textContent = euro(effectiveQty * UNIT_PRICE_CENTS);
    el("add-to-bag").disabled = !config.nameResult.valid || config.qty === null;
    el("add-text").textContent = editId === null ? "Ajouter au panier" : "Mettre à jour le panier";
    return config;
  }
  function setConfig(config) {
    form.querySelector('input[name="fabric"][value="' + config.fabric + '"]').checked = true;
    form.querySelector('input[name="thread"][value="' + config.thread + '"]').checked = true;
    nameInput.value = config.name;
    quantityInput.value = String(config.qty);
    renderConfig();
  }
  function openBag(opener = document.activeElement) {
    if (dialog.open) return;
    lastFocus = opener instanceof HTMLElement ? opener : el("open-bag");
    dialog.showModal();
    document.body.style.overflow = "hidden";
    el("close-bag").focus();
  }
  function closeBag() {
    if (dialog.open) dialog.close();
  }
  function announce(message) {
    el("cart-notice").textContent = message;
  }
  function renderCart() {
    const container = el("cart-items");
    container.replaceChildren();
    const count = cart.reduce((sum, item) => sum + item.qty, 0);
    el("bag-count").textContent = String(count);
    el("open-bag").setAttribute("aria-label", "Panier, " + count + (count === 1 ? " article" : " articles"));
    el("cart-total").textContent = euro(count * UNIT_PRICE_CENTS);
    if (!cart.length) {
      const empty = document.createElement("div");
      empty.className = "cart-empty";
      const title = document.createElement("h3");
      title.textContent = "Le panier est vide.";
      const message = document.createElement("p");
      message.textContent = "Composez votre trousse pour retrouver ici sa personnalisation.";
      empty.append(title,message);
      container.append(empty);
      return;
    }
    cart.forEach(item => {
      const contents = el("cart-line-template").content.cloneNode(true);
      const thumb = contents.querySelector(".cart-thumb");
      thumb.style.setProperty("--mini-fabric", fabrics[item.fabric].swatch);
      thumb.style.setProperty("--mini-thread", threads[item.thread].color);
      paintPhoto(contents.querySelector(".cart-thumb-image"), item.fabric, true);
      const mini = contents.querySelector(".cart-mini-name");
      mini.textContent = item.name;
      if (parts(item.name).length > 11) mini.style.fontSize = ".76rem";
      contents.querySelector(".cart-line-name").textContent = "Trousse « " + item.name + " »";
      contents.querySelector(".cart-line-options").textContent = fabrics[item.fabric].label + " · Fil " + threads[item.thread].label;
      contents.querySelector(".cart-line-qty").textContent = "Quantité : " + item.qty + " × " + euro(UNIT_PRICE_CENTS);
      contents.querySelector(".cart-line-total").textContent = euro(item.qty * UNIT_PRICE_CENTS);
      const edit = contents.querySelector(".cart-edit");
      edit.setAttribute("aria-label", "Modifier la trousse " + item.name);
      edit.addEventListener("click", () => {
        editId = item.id;
        setConfig(item);
        closeBag();
        // Bring the editing controls back into view without discarding the item.
        requestAnimationFrame(() => { nameInput.focus({ preventScroll: true }); form.scrollIntoView({ block: "nearest", behavior: "smooth" }); });
        announce("Modification de la trousse " + item.name + ".");
      });
      const remove = contents.querySelector(".cart-remove");
      remove.setAttribute("aria-label", "Retirer la trousse " + item.name);
      remove.addEventListener("click", () => {
        cart = cart.filter(line => line.id !== item.id);
        if (editId === item.id) { editId = null; renderConfig(); }
        renderCart();
        announce("Trousse " + item.name + " retirée.");
        el("close-bag").focus();
      });
      container.append(contents);
    });
  }

  form.addEventListener("change", event => {
    if (event.target.name === "fabric" || event.target.name === "thread") renderConfig();
  });
  nameInput.addEventListener("input", () => renderConfig());
  nameInput.addEventListener("blur", () => renderConfig({ showErrors: true }));
  quantityInput.addEventListener("input", () => renderConfig());
  quantityInput.addEventListener("blur", () => {
    const n = Number(quantityInput.value);
    quantityInput.value = String(clamp(Number.isFinite(n) ? Math.round(n) : 1,1,MAX_QUANTITY));
    renderConfig();
  });
  el("qty-minus").addEventListener("click", () => {
    quantityInput.value = String(clamp((qtyValue() || 1) - 1,1,MAX_QUANTITY)); renderConfig();
  });
  el("qty-plus").addEventListener("click", () => {
    quantityInput.value = String(clamp((qtyValue() || 1) + 1,1,MAX_QUANTITY)); renderConfig();
  });
  el("reset").addEventListener("click", () => { editId = null; setConfig(defaultValue); announce("Personnalisation réinitialisée."); });
  form.addEventListener("submit", event => {
    event.preventDefault();
    const config = renderConfig({ showErrors: true });
    if (!config.nameResult.valid) { nameInput.focus(); return; }
    if (config.qty === null) { quantityInput.focus(); return; }
    const updated = editId !== null;
    if (updated) {
      const old = cart.find(item => item.id === editId);
      if (old) Object.assign(old, { fabric: config.fabric, thread: config.thread, qty: config.qty, name: config.name });
      else cart.push({ id: nextId++, fabric: config.fabric, thread: config.thread, qty: config.qty, name: config.name });
      editId = null;
    } else {
      // Each composition remains separately editable, even when two names match.
      cart.push({ id: nextId++, fabric: config.fabric, thread: config.thread, qty: config.qty, name: config.name });
    }
    renderConfig();
    renderCart();
    announce(updated ? "Votre composition a été modifiée." : "Votre composition a été ajoutée au panier de démonstration.");
    openBag(el("add-to-bag"));
  });
  el("open-bag").addEventListener("click", () => { renderCart(); openBag(el("open-bag")); });
  el("close-bag").addEventListener("click", closeBag);
  el("continue-customising").addEventListener("click", closeBag);
  dialog.addEventListener("click", event => { if (event.target === dialog) closeBag(); });
  dialog.addEventListener("close", () => {
    document.body.style.overflow = "";
    if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
  });

  // One local image is enough for all four compositions. The original photograph
  // is a generated concept, not a supplier photograph. Recolor only in the UI.
  photo.onload = () => {
    try {
      const source = document.createElement("canvas");
      source.width = photo.naturalWidth;
      source.height = photo.naturalHeight;
      const ctx = source.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(photo,0,0);
      originalPixels = ctx.getImageData(0,0,source.width,source.height);
      isPhotoReady = true;
      renderConfig();
      renderCart();
    } catch { isPhotoReady = false; }
  };
  photo.onerror = () => { isPhotoReady = false; };
  photo.src = "assets/pouch-base.webp";
  if (document.fonts) document.fonts.ready.then(() => renderConfig()).catch(() => {});
  renderConfig();
  renderCart();
})();
