(() => {
  "use strict";
  // Deliberately browser-local demo with a fixed, indicative price; no network submission.
  const UNIT_PRICE_CENTS = 3290;
  const MAX_NAME = 16;
  const MAX_QUANTITY = 10;
  // CJ product CJJT289626801AZ: only the selected catalog label Red is known.
  const fabrics = Object.freeze({rose: {label: "Rose rayé", supplierCode: "Red", swatch: "#e7b6be"}});
  // Median RGB samples from the supplier's numbered yarn photographs, not calibrated colors.
  // Option 24 exists in the selector but has no corresponding chart sample.
  const threads = Object.freeze({
    "1": {label: "N° 1 · Écru", supplierCode: "Cotton thread color 1", color: "#dfd3c6"},
    "2": {label: "N° 2 · Noir", supplierCode: "Cotton thread color 2", color: "#0f1013"},
    "3": {label: "N° 3 · Blanc", supplierCode: "Cotton thread color 3", color: "#dadff2"},
    "4": {label: "N° 4 · Rouge", supplierCode: "Cotton thread color 4", color: "#b81d23"},
    "5": {label: "N° 5 · Orange", supplierCode: "Cotton thread color 5", color: "#e34826"},
    "6": {label: "N° 6 · Rose vif", supplierCode: "Cotton thread color 6", color: "#f28ba6"},
    "7": {label: "N° 7 · Fuchsia", supplierCode: "Cotton thread color 7", color: "#d23f7e"},
    "8": {label: "N° 8 · Rose pâle", supplierCode: "Cotton thread color 8", color: "#dca7ae"},
    "9": {label: "N° 9 · Bordeaux", supplierCode: "Cotton thread color 9", color: "#6d131d"},
    "10": {label: "N° 10 · Violet foncé", supplierCode: "Cotton thread color 10", color: "#382042"},
    "11": {label: "N° 11 · Beige", supplierCode: "Cotton thread color 11", color: "#aa8f6c"},
    "12": {label: "N° 12 · Brun camel", supplierCode: "Cotton thread color 12", color: "#6f4a29"},
    "13": {label: "N° 13 · Jaune", supplierCode: "Cotton thread color 13", color: "#e9c552"},
    "14": {label: "N° 14 · Café", supplierCode: "Cotton thread color 14", color: "#302420"},
    "15": {label: "N° 15 · Vert clair", supplierCode: "Cotton thread color 15", color: "#abf577"},
    "16": {label: "N° 16 · Vert", supplierCode: "Cotton thread color 16", color: "#2a704d"},
    "17": {label: "N° 17 · Vert foncé", supplierCode: "Cotton thread color 17", color: "#192d29"},
    "18": {label: "N° 18 · Kaki foncé", supplierCode: "Cotton thread color 18", color: "#333429"},
    "19": {label: "N° 19 · Bleu gris", supplierCode: "Cotton thread color 19", color: "#8aa3bb"},
    "20": {label: "N° 20 · Bleu turquoise", supplierCode: "Cotton thread color 20", color: "#2b7cab"},
    "21": {label: "N° 21 · Bleu roi", supplierCode: "Cotton thread color 21", color: "#1e3361"},
    "22": {label: "N° 22 · Gris", supplierCode: "Cotton thread color 22", color: "#99999b"},
    "23": {label: "N° 23 · Gris foncé", supplierCode: "Cotton thread color 23", color: "#232328"},
    "25": {label: "N° 25 · Marine", supplierCode: "Cotton thread color 25", color: "#1a1b26"},
    "26": {label: "N° 26 · Lavande", supplierCode: "Cotton thread color 26", color: "#a38fbd"},
    "27": {label: "N° 27 · Bleu profond", supplierCode: "Cotton thread color 27", color: "#151a2c"}
  });
  const defaultValue = Object.freeze({fabric: "rose", thread: "9", name: "Camille", qty: 1});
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
    const size = count <= 5 ? 165 : count <= 9 ? 145 : 130;
    texts.forEach(t => { t.textContent = name; t.setAttribute("font-size", String(size)); });
    const main = texts[1];
    let actual = 0;
    try { actual = main.getComputedTextLength(); } catch {}
    // Aim for the same approximately 75–85% face-width as the supplier reference.
    // Never force short names into unnaturally wide glyphs; adapt font size only.
    if (actual > 0) {
      const fitted = Math.min(175, size * 665 / actual);
      texts.forEach(t => t.setAttribute("font-size", String(fitted)));
    }
    const color = threads[threadKey].color;
    main.setAttribute("fill", color);
    main.setAttribute("stroke", color);
    main.setAttribute("stroke-width", "4.5");
    const luminance = [1,3,5].map(i => parseInt(color.slice(i,i+2),16)).reduce((sum,c,i)=>sum+c*[.2126,.7152,.0722][i],0);
    texts[0].setAttribute("opacity", luminance > 175 ? ".45" : ".27");
    texts[2].setAttribute("stroke-opacity", luminance > 175 ? ".12" : ".28");
    texts[2].setAttribute("stroke", luminance > 175 ? "#594736" : "#ffffff");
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
      contents.querySelector(".cart-line-options").textContent = fabrics[item.fabric].label + " (" + item.supplierFabricCode + ") · Fil " + threads[item.thread].label + " · " + item.supplierThreadCode;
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
    const supplierCodes = {supplierFabricCode: fabrics[config.fabric].supplierCode, supplierThreadCode: threads[config.thread].supplierCode};
    const updated = editId !== null;
    if (updated) {
      const old = cart.find(item => item.id === editId);
      if (old) Object.assign(old, { fabric: config.fabric, thread: config.thread, qty: config.qty, name: config.name, ...supplierCodes });
      else cart.push({ id: nextId++, fabric: config.fabric, thread: config.thread, qty: config.qty, name: config.name, ...supplierCodes });
      editId = null;
    } else {
      // Each composition remains separately editable, even when two names match.
      cart.push({ id: nextId++, fabric: config.fabric, thread: config.thread, qty: config.qty, name: config.name, ...supplierCodes });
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

  // The original photograph is a generated concept, not a supplier photograph.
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
