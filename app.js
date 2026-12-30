const PYODIDE_INDEX_URL = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";

const state = {
  mode: "encrypt", // "encrypt" | "decrypt"
  pyodide: null,
  ready: false,
  lastOutput: "",
  swapTurns: 0,
  cipherSource: "",
};

const el = {
  statusPill: document.getElementById("statusPill"),
  statusText: document.getElementById("statusText"),
  infoBtn: document.getElementById("infoBtn"),
  sourceModeBtn: document.getElementById("sourceModeBtn"),
  targetModeBtn: document.getElementById("targetModeBtn"),
  sourceLabel: document.getElementById("sourceLabel"),
  targetLabel: document.getElementById("targetLabel"),
  swapBtn: document.getElementById("swapBtn"),
  inputCardLabel: document.getElementById("inputCardLabel"),
  outputCardLabel: document.getElementById("outputCardLabel"),
  outputBadge: document.getElementById("outputBadge"),
  inputText: document.getElementById("inputText"),
  clearBtn: document.getElementById("clearBtn"),
  pasteBtn: document.getElementById("pasteBtn"),
  charCount: document.getElementById("charCount"),
  outputText: document.getElementById("outputText"),
  copyBtn: document.getElementById("copyBtn"),
  copyBtnLabel: document.getElementById("copyBtnLabel"),
  shareBtn: document.getElementById("shareBtn"),
  infoModal: document.getElementById("infoModal"),
  modalBackdrop: document.getElementById("modalBackdrop"),
  closeModalBtn: document.getElementById("closeModalBtn"),
  pythonSourceView: document.getElementById("pythonSourceView"),
  toast: document.getElementById("toast"),
};

let toastTimer = null;
let copyTimer = null;

function showToast(message) {
  el.toast.textContent = message;
  el.toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.toast.classList.remove("is-visible");
  }, 1900);
}

function setStatus(kind, text) {
  el.statusPill.classList.remove("is-loading", "is-ready", "is-error");
  el.statusPill.classList.add(`is-${kind}`);
  el.statusText.textContent = text;
}

function syncModeUI() {
  const isEncrypt = state.mode === "encrypt";

  el.sourceLabel.textContent = isEncrypt ? "Plain Text" : "Encrypted";
  el.targetLabel.textContent = isEncrypt ? "Encrypted" : "Plain Text";
  el.sourceModeBtn.classList.add("is-active");
  el.targetModeBtn.classList.remove("is-active");

  el.inputCardLabel.textContent = isEncrypt ? "Plain Text" : "Encrypted";
  el.outputCardLabel.textContent = isEncrypt ? "Encrypted" : "Plain Text";

  el.inputText.placeholder = isEncrypt ? "Enter text" : "Paste encrypted message";
  // Avoid iOS autocorrect scrambling ciphertext prefixes when decrypting.
  el.inputText.setAttribute("autocorrect", isEncrypt ? "on" : "off");
  el.inputText.setAttribute("autocapitalize", isEncrypt ? "sentences" : "none");
  el.inputText.spellcheck = isEncrypt;
}

function setMode(nextMode, { moveOutput = false } = {}) {
  if (nextMode === state.mode) return;

  const previousOutput = state.lastOutput;
  state.mode = nextMode;
  state.swapTurns += 1;
  el.swapBtn.classList.toggle("is-rotated", state.swapTurns % 2 === 1);

  if (moveOutput && previousOutput) {
    el.inputText.value = previousOutput;
  } else if (nextMode === "encrypt" && !el.inputText.value && state.ready) {
    state.pyodide.runPython("new_random_shift()");
  }

  syncModeUI();
  updateCharCount();
  updateOutput();
}

function updateCharCount() {
  const len = el.inputText.value.length;
  el.charCount.textContent = len === 1 ? "1 char" : `${len} chars`;
  el.clearBtn.classList.toggle("hidden", len === 0);
}

function setOutputActionsEnabled(enabled) {
  el.copyBtn.disabled = !enabled;
  el.shareBtn.disabled = !enabled;
}

function runPythonCipher(mode, text) {
  state.pyodide.globals.set("_cipher_mode", mode);
  state.pyodide.globals.set("_cipher_text", text);
  const raw = state.pyodide.runPython("run_json(_cipher_mode, _cipher_text)");
  return JSON.parse(raw);
}

function updateOutput() {
  const text = el.inputText.value;
  const isEncrypt = state.mode === "encrypt";

  if (!text) {
    if (state.ready && isEncrypt) {
      // Silently roll a fresh random shift for the next message.
      state.pyodide.runPython("new_random_shift()");
    }
    state.lastOutput = "";
    el.outputText.textContent = isEncrypt
      ? "Encrypted message appears here"
      : "Decrypted message appears here";
    el.outputText.className = "card-output-text is-empty";
    el.outputBadge.textContent = "";
    el.outputBadge.className = "output-badge is-hidden";
    setOutputActionsEnabled(false);
    return;
  }

  if (!state.ready) {
    state.lastOutput = "";
    el.outputText.textContent = "Starting Python engine…";
    el.outputText.className = "card-output-text is-empty";
    el.outputBadge.textContent = "Loading";
    el.outputBadge.className = "output-badge";
    setOutputActionsEnabled(false);
    return;
  }

  const res = runPythonCipher(state.mode, text);

  if (!res.ok) {
    state.lastOutput = "";
    el.outputText.textContent = res.error;
    el.outputText.className = "card-output-text is-warning";
    el.outputBadge.textContent = "Check message";
    el.outputBadge.className = "output-badge is-warn";
    setOutputActionsEnabled(false);
    return;
  }

  state.lastOutput = res.text;
  el.outputText.textContent = res.text || " ";
  el.outputText.className = "card-output-text";
  el.outputBadge.textContent = "";
  el.outputBadge.className = "output-badge is-hidden";
  setOutputActionsEnabled(res.text.length > 0);
}

async function initPython() {
  if (location.protocol === "file:") {
    setStatus("error", "Needs web server");
    el.pythonSourceView.textContent =
      "Open this folder via a local web server or host it (e.g., GitHub Pages) so your browser can load cipher.py.";
    showToast("Run via HTTPS / localhost to load Python");
    return;
  }

  if (typeof loadPyodide !== "function") {
    setStatus("error", "Offline / Retry");
    el.pythonSourceView.textContent =
      "Could not reach the Pyodide CDN. Connect to the internet once so the app can cache Python offline.";
    return;
  }

  try {
    setStatus("loading", "Loading Python…");

    const sourcePromise = fetch("./cipher.py", { cache: "no-cache" }).then((r) => {
      if (!r.ok) throw new Error(`Could not load cipher.py (${r.status})`);
      return r.text();
    });

    const pyodidePromise = loadPyodide({ indexURL: PYODIDE_INDEX_URL });

    const [source, pyodide] = await Promise.all([sourcePromise, pyodidePromise]);

    state.cipherSource = source;
    el.pythonSourceView.textContent = source;

    // Load cipher.py as a module (__name__ = "cipher") so its CLI __main__ block never calls input() in the browser.
    pyodide.globals.set("_cipher_source", source);
    pyodide.runPython(`
import types as _types
_cipher_mod = _types.ModuleType("cipher")
exec(_cipher_source, _cipher_mod.__dict__)
run_json = _cipher_mod.run_json
new_random_shift = _cipher_mod.new_random_shift
del _cipher_source
`);
    state.pyodide = pyodide;
    state.ready = true;

    setStatus("ready", "Python ready");
    updateOutput();
  } catch (err) {
    console.error(err);
    setStatus("error", "Load failed · Tap");
    showToast("Couldn't start Python — tap status to retry");
  }
}

async function copyOutput() {
  if (!state.lastOutput) return;

  try {
    await navigator.clipboard.writeText(state.lastOutput);
  } catch {
    const temp = document.createElement("textarea");
    temp.value = state.lastOutput;
    temp.style.position = "fixed";
    temp.style.opacity = "0";
    document.body.appendChild(temp);
    temp.focus();
    temp.select();
    document.execCommand("copy");
    document.body.removeChild(temp);
  }

  el.copyBtn.classList.add("is-copied");
  el.copyBtnLabel.textContent = "Copied";
  showToast("Copied to clipboard");

  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => {
    el.copyBtn.classList.remove("is-copied");
    el.copyBtnLabel.textContent = "Copy";
  }, 1500);
}

async function pasteInput() {
  try {
    if (!navigator.clipboard || !navigator.clipboard.readText) {
      throw new Error("Clipboard API unavailable");
    }
    const text = await navigator.clipboard.readText();
    if (!text) {
      showToast("Clipboard is empty");
      return;
    }
    el.inputText.value = text;
    updateCharCount();
    updateOutput();
    showToast("Pasted");
  } catch {
    el.inputText.focus();
    showToast("Tap and hold the text box to paste");
  }
}

async function shareOutput() {
  if (!state.lastOutput || !navigator.share) return;
  try {
    await navigator.share({ text: state.lastOutput });
  } catch (err) {
    if (err && err.name !== "AbortError") {
      showToast("Couldn't open share sheet");
    }
  }
}

function openModal() {
  el.infoModal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function closeModal() {
  el.infoModal.classList.add("hidden");
  document.body.style.overflow = "";
}

function bindEvents() {
  el.inputText.addEventListener("input", () => {
    updateCharCount();
    updateOutput();
  });

  el.clearBtn.addEventListener("click", () => {
    el.inputText.value = "";
    updateCharCount();
    updateOutput();
    el.inputText.focus();
  });

  el.swapBtn.addEventListener("click", () => {
    const next = state.mode === "encrypt" ? "decrypt" : "encrypt";
    setMode(next, { moveOutput: true });
  });

  el.targetModeBtn.addEventListener("click", () => {
    const next = state.mode === "encrypt" ? "decrypt" : "encrypt";
    setMode(next, { moveOutput: true });
  });

  el.copyBtn.addEventListener("click", copyOutput);
  el.pasteBtn.addEventListener("click", pasteInput);
  el.shareBtn.addEventListener("click", shareOutput);

  el.statusPill.addEventListener("click", () => {
    if (!state.ready && el.statusPill.classList.contains("is-error")) {
      if (typeof loadPyodide !== "function") {
        location.reload();
      } else {
        initPython();
      }
    } else if (state.ready) {
      openModal();
    }
  });

  el.infoBtn.addEventListener("click", openModal);
  el.modalBackdrop.addEventListener("click", closeModal);
  el.closeModalBtn.addEventListener("click", closeModal);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !el.infoModal.classList.contains("hidden")) {
      closeModal();
    }
  });
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    navigator.serviceWorker.register("./sw.js").catch((err) => {
      console.warn("Service worker registration skipped:", err);
    });
  }
}

function boot() {
  if (typeof navigator.share === "function") {
    el.shareBtn.classList.remove("hidden");
  }

  syncModeUI();
  updateCharCount();
  updateOutput();
  bindEvents();
  registerServiceWorker();
  initPython();
}

boot();
