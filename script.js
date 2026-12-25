const DB_KEY = "cyber_todo_v2_tasks";
const NOTES_KEY = "cyber_todo_v2_notes";
const UI_KEY = "cyber_todo_v2_ui";
const CATEGORIES = ["Təhsil", "İş", "Şəxsi həyat", "Digər"];
const PRIORITIES = new Set(["low", "medium", "high"]);
const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

const shell = document.getElementById("shell");
const openMenuBtn = document.getElementById("openMenuBtn");
const collapseBtn = document.getElementById("collapseBtn");

const taskFiltersNav = document.getElementById("taskFiltersNav");
const categoryNavWrap = document.getElementById("categoryNavWrap");
const categoryNav = document.getElementById("categoryNav");
const taskToolbar = document.getElementById("taskToolbar");
const progressWrap = document.getElementById("progressWrap");
const tasksSection = document.getElementById("tasksSection");
const notesSection = document.getElementById("notesSection");

const kpiTotal = document.getElementById("kpiTotal");
const kpiOverdue = document.getElementById("kpiOverdue");
const kpiRate = document.getElementById("kpiRate");
const viewTitle = document.getElementById("viewTitle");
const progressText = document.getElementById("progressText");
const progressBar = document.getElementById("progressBar");

const taskForm = document.getElementById("taskForm");
const taskTitle = document.getElementById("taskTitle");
const taskPriority = document.getElementById("taskPriority");
const taskCategory = document.getElementById("taskCategory");
const taskDueDate = document.getElementById("taskDueDate");
const taskDueTime = document.getElementById("taskDueTime");
const taskTags = document.getElementById("taskTags");
const taskNotes = document.getElementById("taskNotes");
const submitBtn = document.getElementById("submitBtn");

const noteForm = document.getElementById("noteForm");
const noteTitle = document.getElementById("noteTitle");
const notePassphrase = document.getElementById("notePassphrase");
const noteBody = document.getElementById("noteBody");
const noteList = document.getElementById("noteList");
const notesEmpty = document.getElementById("notesEmpty");

const searchInput = document.getElementById("searchInput");
const sortSelect = document.getElementById("sortSelect");
const taskList = document.getElementById("taskList");
const emptyState = document.getElementById("emptyState");

const clearDoneBtn = document.getElementById("clearDoneBtn");
const exportBtn = document.getElementById("exportBtn");
const importInput = document.getElementById("importInput");
const themeBtn = document.getElementById("themeBtn");
const snowBtn = document.getElementById("snowBtn");
const snowCanvas = document.getElementById("snowCanvas");

let ui = loadUI();
let tasks = loadArray(DB_KEY).map(sanitizeTask).filter(Boolean);
let notes = loadArray(NOTES_KEY).map(sanitizeNote).filter(Boolean);
let unlockedNotes = {};
let editingTaskId = null;

function sanitizeText(val, maxLen = 500) {
  if (typeof val !== "string") return "";
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").slice(0, maxLen);
}

function sanitizeTag(raw) {
  return sanitizeText(raw, 32)
    .toLowerCase()
    .replace(/[^a-z0-9əöüğıçş_\- ]/gi, "")
    .trim();
}

function parseTagsInput(raw) {
  const parts = String(raw || "").split(",");
  const out = [];
  const seen = new Set();
  for (const p of parts) {
    const tag = sanitizeTag(p);
    if (tag && !seen.has(tag)) {
      seen.add(tag);
      out.push(tag);
      if (out.length >= 12) break;
    }
  }
  return out;
}

function sanitizeDue(val) {
  if (typeof val !== "string") return "";
  const s = val.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) return s;
  return "";
}

function sanitizeSubtasks(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 50).map((s) => {
    if (!s || typeof s !== "object") return null;
    const text = sanitizeText(s.text, 200).trim();
    if (!text) return null;
    return { text, done: Boolean(s.done) };
  }).filter(Boolean);
}

function sanitizeTask(raw) {
  if (!raw || typeof raw !== "object") return null;
  const title = sanitizeText(raw.title, 240).trim();
  if (!title) return null;

  const priority = PRIORITIES.has(raw.priority) ? raw.priority : "medium";
  const category = CATEGORIES.includes(raw.category) ? raw.category : "Digər";
  const due = sanitizeDue(raw.due);
  const tags = Array.isArray(raw.tags)
    ? [...new Set(raw.tags.map(sanitizeTag).filter(Boolean))].slice(0, 12)
    : [];
  const notesText = sanitizeText(raw.notes, 2000).trim();
  const subtasks = sanitizeSubtasks(raw.subtasks);
  const id = typeof raw.id === "string" && raw.id.length <= 80 ? raw.id : crypto.randomUUID();
  const createdAt = Number.isFinite(Number(raw.createdAt)) ? Number(raw.createdAt) : Date.now();

  return {
    id,
    title,
    priority,
    category,
    due,
    tags,
    notes: notesText,
    subtasks,
    done: Boolean(raw.done),
    createdAt
  };
}

function sanitizeCipher(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (typeof raw.salt !== "string" || typeof raw.iv !== "string" || typeof raw.data !== "string") return null;
  const b64Re = /^[A-Za-z0-9+/=]+$/;
  if (!b64Re.test(raw.salt) || !b64Re.test(raw.iv) || !b64Re.test(raw.data)) return null;
  if (raw.salt.length > 128 || raw.iv.length > 128 || raw.data.length > 200000) return null;
  return { salt: raw.salt, iv: raw.iv, data: raw.data };
}

function sanitizeNote(raw) {
  if (!raw || typeof raw !== "object") return null;
  const title = sanitizeText(raw.title, 200).trim();
  if (!title) return null;
  const cipher = sanitizeCipher(raw.cipher);
  const body = cipher ? "" : sanitizeText(raw.body, 10000);
  const id = typeof raw.id === "string" && raw.id.length <= 80 ? raw.id : crypto.randomUUID();
  const createdAt = Number.isFinite(Number(raw.createdAt)) ? Number(raw.createdAt) : Date.now();
  const updatedAt = Number.isFinite(Number(raw.updatedAt)) ? Number(raw.updatedAt) : createdAt;
  return { id, title, body, cipher, createdAt, updatedAt };
}

function loadArray(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadUI() {
  try {
    const saved = JSON.parse(localStorage.getItem(UI_KEY)) || {};
    return {
      mode: saved.mode === "notes" ? "notes" : "tasks",
      filter: ["all", "active", "today", "overdue", "done"].includes(saved.filter) ? saved.filter : "all",
      category: CATEGORIES.includes(saved.category) ? saved.category : null,
      sidebarClosed: Boolean(saved.sidebarClosed),
      light: Boolean(saved.light),
      snow: typeof saved.snow === "boolean" ? saved.snow : true
    };
  } catch {
    return { mode: "tasks", filter: "all", category: null, sidebarClosed: false, light: false, snow: true };
  }
}

function saveAll() {
  localStorage.setItem(DB_KEY, JSON.stringify(tasks));
  localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
  localStorage.setItem(UI_KEY, JSON.stringify(ui));
}

function pad2(n) { return String(n).padStart(2, "0"); }
function datePart(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
function timePart(d) { return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; }
function nowLocalMinuteStr() { const d = new Date(); return `${datePart(d)}T${timePart(d)}`; }
function todayStr() { return datePart(new Date()); }

function combineDue() {
  const d = taskDueDate.value;
  const t = taskDueTime.value;
  if (!d) return "";
  return sanitizeDue(t ? `${d}T${t}` : `${d}T23:59`);
}

function isOverdue(t) {
  if (!t.due || t.done) return false;
  return t.due.includes("T") ? t.due < nowLocalMinuteStr() : t.due < todayStr();
}

function prioWeight(p) { return p === "high" ? 3 : p === "medium" ? 2 : 1; }

function applySidebarState() {
  shell.classList.toggle("sidebar-closed", ui.sidebarClosed);
}

function applyTheme() {
  document.body.classList.toggle("light-cyber", ui.light);
  themeBtn.textContent = ui.light ? "Rejim: Light Ops" : "Rejim: Neon Dark";
}

function applySnow() {
  document.body.classList.toggle("no-snow", !ui.snow);
  snowBtn.textContent = ui.snow ? "Qar: Açıq" : "Qar: Bağlı";
}

function toggleSidebar(forceState) {
  ui.sidebarClosed = typeof forceState === "boolean" ? forceState : !ui.sidebarClosed;
  applySidebarState();
  saveAll();
}

function resetTaskForm() {
  taskForm.reset();
  taskPriority.value = "medium";
  taskCategory.value = "Təhsil";
  editingTaskId = null;
  submitBtn.textContent = "+ ƏLAVƏ ET";
}

document.querySelectorAll("[data-quick]").forEach((btn) => {
  btn.onclick = () => {
    const mode = btn.dataset.quick;
    const now = new Date();
    if (mode === "clear") {
      taskDueDate.value = "";
      taskDueTime.value = "";
      return;
    }
    if (mode === "plus1h") {
      const target = new Date(now.getTime() + 60 * 60 * 1000);
      taskDueDate.value = datePart(target);
      taskDueTime.value = timePart(target);
    } else if (mode === "today18") {
      taskDueDate.value = datePart(now);
      taskDueTime.value = "18:00";
    } else if (mode === "tom09") {
      const tom = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      taskDueDate.value = datePart(tom);
      taskDueTime.value = "09:00";
    } else if (mode === "tom18") {
      const tom = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      taskDueDate.value = datePart(tom);
      taskDueTime.value = "18:00";
    }
  };
});

// --- Web Crypto (PBKDF2 + AES-GCM) ---
const enc = new TextEncoder();
const dec = new TextDecoder();

function toB64(buf) { return btoa(String.fromCharCode(...new Uint8Array(buf))); }
function fromB64(str) { return Uint8Array.from(atob(str), (c) => c.charCodeAt(0)); }

async function deriveKey(passphrase, saltBytes) {
  const baseKey = await crypto.subtle.importKey("raw", enc.encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: saltBytes, iterations: 150000, hash: "SHA-256" },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

async function encryptText(plainText, passphrase) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt);
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(plainText));
  return { salt: toB64(salt), iv: toB64(iv), data: toB64(cipher) };
}

async function decryptText(payload, passphrase) {
  const salt = fromB64(payload.salt);
  const iv = fromB64(payload.iv);
  const key = await deriveKey(passphrase, salt);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, fromB64(payload.data));
  return dec.decode(plain);
}

function makeEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (typeof text === "string") el.textContent = text;
  return el;
}

function renderCategories() {
  categoryNav.innerHTML = "";
  const allBtn = makeEl("button", `cat-pill${!ui.category ? " active" : ""}`, "Hamısı");
  allBtn.type = "button";
  allBtn.onclick = () => { ui.category = null; saveAll(); render(); };
  categoryNav.appendChild(allBtn);

  CATEGORIES.forEach((cat) => {
    const btn = makeEl("button", `cat-pill${ui.category === cat ? " active" : ""}`, cat);
    btn.type = "button";
    btn.onclick = () => { ui.category = ui.category === cat ? null : cat; saveAll(); render(); };
    categoryNav.appendChild(btn);
  });
}

function renderKPIs() {
  const total = tasks.length;
  const done = tasks.filter((t) => t.done).length;
  const overdue = tasks.filter(isOverdue).length;
  const rate = total ? Math.round((done / total) * 100) : 0;

  kpiTotal.textContent = String(total);
  kpiOverdue.textContent = String(overdue);
  kpiRate.textContent = `${rate}%`;
  progressText.textContent = `${done} / ${total} tamamlandı (${rate}%)`;
  progressBar.style.width = `${rate}%`;
}

function renderTasks() {
  const titles = {
    all: "HAMISI",
    active: "AKTİV NÖVBƏ",
    today: "BU GÜN",
    overdue: "GECİKMİŞLƏR",
    done: "TAMAMLANAN"
  };
  viewTitle.textContent = ui.category ? `${titles[ui.filter]} // ${ui.category.toUpperCase()}` : titles[ui.filter];

  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.filter === ui.filter);
  });

  const q = searchInput.value.trim().toLowerCase();
  const today = todayStr();

  const list = tasks
    .filter((t) => {
      if (ui.filter === "active" && t.done) return false;
      if (ui.filter === "done" && !t.done) return false;
      if (ui.filter === "today" && (!t.due || !t.due.startsWith(today))) return false;
      if (ui.filter === "overdue" && !isOverdue(t)) return false;
      if (ui.category && t.category !== ui.category) return false;
      if (q) {
        const hay = `${t.title} ${t.category} ${t.notes || ""} ${(t.tags || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortSelect.value === "priority") return prioWeight(b.priority) - prioWeight(a.priority);
      if (sortSelect.value === "due") {
        if (!a.due && !b.due) return b.createdAt - a.createdAt;
        if (!a.due) return 1;
        if (!b.due) return -1;
        return a.due.localeCompare(b.due);
      }
      return b.createdAt - a.createdAt;
    });

  taskList.innerHTML = "";
  emptyState.hidden = list.length > 0;

  list.forEach((t) => {
    const card = makeEl("li", `task-card ${t.priority}${t.done ? " done" : ""}`);
    const overdue = isOverdue(t);
    const subs = Array.isArray(t.subtasks) ? t.subtasks : [];

    const head = makeEl("div", "task-head");
    const left = makeEl("div", "task-left");

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = Boolean(t.done);
    cb.setAttribute("aria-label", "Tamamlandı");
    cb.onchange = () => { t.done = !t.done; saveAll(); render(); };

    const infoWrap = document.createElement("div");
    infoWrap.appendChild(makeEl("div", "task-title", t.title));

    const metaRow = makeEl("div", "meta-row");
    metaRow.appendChild(makeEl("span", "chip", t.priority.toUpperCase()));
    metaRow.appendChild(makeEl("span", "chip", CATEGORIES.includes(t.category) ? t.category : "Digər"));

    if (t.due) {
      const dueChip = makeEl("span", `chip${overdue ? " overdue" : ""}`, `${overdue ? "GECİKMİŞ" : "DUE"}: ${t.due.replace("T", " ")}`);
      metaRow.appendChild(dueChip);
    }

    (t.tags || []).forEach((tag) => {
      const tagChip = makeEl("span", "chip", `#${tag}`);
      tagChip.onclick = () => { searchInput.value = tag; renderTasks(); };
      metaRow.appendChild(tagChip);
    });

    infoWrap.appendChild(metaRow);
    left.append(cb, infoWrap);

    const actions = makeEl("div", "task-actions");
    const editBtn = makeEl("button", "btn ghost edit-btn", "Düzəlt");
    editBtn.type = "button";
    editBtn.onclick = () => {
      editingTaskId = t.id;
      taskTitle.value = t.title;
      taskPriority.value = t.priority;
      taskCategory.value = CATEGORIES.includes(t.category) ? t.category : "Digər";
      if (t.due && t.due.includes("T")) {
        const [d, tm] = t.due.split("T");
        taskDueDate.value = d;
        taskDueTime.value = tm;
      } else {
        taskDueDate.value = t.due || "";
        taskDueTime.value = "";
      }
      taskTags.value = (t.tags || []).join(", ");
      taskNotes.value = t.notes || "";
      submitBtn.textContent = "YADDA SAXLA";
      taskTitle.focus();
    };

    const delBtn = makeEl("button", "btn danger-outline del-btn", "Sil");
    delBtn.type = "button";
    delBtn.onclick = () => {
      if (!confirm(`"${t.title}" tapşırığını silmək istədiyinizə əminsiniz?`)) return;
      tasks = tasks.filter((x) => x.id !== t.id);
      if (editingTaskId === t.id) resetTaskForm();
      saveAll();
      render();
    };

    actions.append(editBtn, delBtn);
    head.append(left, actions);
    card.appendChild(head);

    if (t.notes) {
      card.appendChild(makeEl("div", "task-notes", t.notes));
    }

    const subWrap = makeEl("div", "subtasks");
    subs.forEach((s, idx) => {
      const label = makeEl("label", `sub-row${s.done ? " done" : ""}`);
      const subCb = document.createElement("input");
      subCb.type = "checkbox";
      subCb.checked = Boolean(s.done);
      subCb.onchange = () => {
        subs[idx].done = !subs[idx].done;
        saveAll();
        render();
      };
      label.append(subCb, makeEl("span", "", s.text));
      subWrap.appendChild(label);
    });

    const subAdd = makeEl("div", "sub-add");
    const subInput = document.createElement("input");
    subInput.type = "text";
    subInput.maxLength = 200;
    subInput.placeholder = "Alt-tapşırıq əlavə et...";

    const addSubBtn = makeEl("button", "btn ghost add-sub-btn", "+");
    addSubBtn.type = "button";

    const addSub = () => {
      const txt = sanitizeText(subInput.value, 200).trim();
      if (!txt) return;
      t.subtasks = [...subs, { text: txt, done: false }];
      saveAll();
      render();
    };
    addSubBtn.onclick = addSub;
    subInput.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); addSub(); } };

    subAdd.append(subInput, addSubBtn);
    subWrap.appendChild(subAdd);
    card.appendChild(subWrap);

    taskList.appendChild(card);
  });
}

function renderNotes() {
  viewTitle.textContent = "QEYDLƏR";
  progressText.textContent = `${notes.length} qeyd`;
  noteList.innerHTML = "";
  notesEmpty.hidden = notes.length > 0;

  notes.forEach((n) => {
    const isLocked = Boolean(n.cipher && !unlockedNotes[n.id]);
    const card = makeEl("li", `task-card${isLocked ? " locked" : ""}`);

    const head = makeEl("div", "task-head");
    const info = document.createElement("div");
    info.appendChild(makeEl("div", "task-title", n.title));

    const meta = makeEl("div", "meta-row");
    meta.appendChild(makeEl("span", `chip${isLocked ? " locked" : ""}`, n.cipher ? (isLocked ? "KİLİDLİ" : "AÇIQ") : "QEYD"));
    meta.appendChild(makeEl("span", "chip", new Date(n.updatedAt || n.createdAt).toLocaleString("az-AZ")));
    info.appendChild(meta);
    head.appendChild(info);

    const actions = makeEl("div", "task-actions");
    if (n.cipher) {
      const lockToggle = makeEl("button", "btn ghost", isLocked ? "Kilidi aç" : "Kilidlə");
      lockToggle.type = "button";
      lockToggle.onclick = async () => {
        if (!isLocked) {
          delete unlockedNotes[n.id];
          renderNotes();
          return;
        }
        const pass = prompt("Qeydin kilid parolunu daxil edin:");
        if (!pass) return;
        try {
          unlockedNotes[n.id] = await decryptText(n.cipher, pass);
          renderNotes();
        } catch {
          alert("Parol yanlışdır və ya məlumat zədələnib.");
        }
      };
      actions.appendChild(lockToggle);
    }

    const delNoteBtn = makeEl("button", "btn danger-outline del-note-btn", "Sil");
    delNoteBtn.type = "button";
    delNoteBtn.onclick = () => {
      if (!confirm(`"${n.title}" qeydini silmək istədiyinizə əminsiniz?`)) return;
      notes = notes.filter((x) => x.id !== n.id);
      delete unlockedNotes[n.id];
      saveAll();
      renderNotes();
    };
    actions.appendChild(delNoteBtn);
    head.appendChild(actions);

    const bodyText = isLocked
      ? "Bu qeyd kilidlidir. Oxumaq üçün parol daxil edin."
      : (n.cipher ? unlockedNotes[n.id] : (n.body || ""));

    card.append(head, makeEl("div", "task-notes", bodyText));
    noteList.appendChild(card);
  });
}

function render() {
  renderKPIs();
  renderCategories();

  const isNotes = ui.mode === "notes";
  document.querySelectorAll(".mode-btn").forEach((b) => b.classList.toggle("active", b.dataset.mode === ui.mode));
  taskFiltersNav.hidden = isNotes;
  categoryNavWrap.hidden = isNotes;
  taskToolbar.hidden = isNotes;
  progressWrap.hidden = isNotes;
  tasksSection.hidden = isNotes;
  notesSection.hidden = !isNotes;

  if (isNotes) renderNotes();
  else renderTasks();
}

// --- Events ---
taskForm.onsubmit = (e) => {
  e.preventDefault();
  const title = sanitizeText(taskTitle.value, 240).trim();
  if (!title) return;

  const priority = PRIORITIES.has(taskPriority.value) ? taskPriority.value : "medium";
  const category = CATEGORIES.includes(taskCategory.value) ? taskCategory.value : "Digər";
  const tags = parseTagsInput(taskTags.value);
  const payload = {
    title,
    priority,
    category,
    due: combineDue(),
    tags,
    notes: sanitizeText(taskNotes.value, 2000).trim()
  };

  if (editingTaskId) {
    const target = tasks.find((t) => t.id === editingTaskId);
    if (target) Object.assign(target, payload);
  } else {
    tasks.push({ id: crypto.randomUUID(), ...payload, subtasks: [], done: false, createdAt: Date.now() });
  }

  saveAll();
  resetTaskForm();
  render();
};

noteForm.onsubmit = async (e) => {
  e.preventDefault();
  const title = sanitizeText(noteTitle.value, 200).trim();
  const body = sanitizeText(noteBody.value, 10000);
  const pass = notePassphrase.value;
  if (!title) return;

  const id = crypto.randomUUID();
  let cipher = null;
  if (pass) {
    cipher = await encryptText(body, pass);
    unlockedNotes[id] = body;
  }

  notes.unshift({ id, title, body: cipher ? "" : body, cipher, createdAt: Date.now(), updatedAt: Date.now() });
  saveAll();
  noteForm.reset();
  renderNotes();
};

document.querySelectorAll(".mode-btn").forEach((btn) => {
  btn.onclick = () => {
    ui.mode = btn.dataset.mode === "notes" ? "notes" : "tasks";
    saveAll();
    render();
  };
});

document.querySelectorAll(".filter-btn").forEach((btn) => {
  btn.onclick = () => {
    ui.mode = "tasks";
    ui.filter = btn.dataset.filter;
    saveAll();
    render();
  };
});

openMenuBtn.onclick = () => toggleSidebar();
collapseBtn.onclick = () => toggleSidebar(true);

clearDoneBtn.onclick = () => {
  const doneCount = tasks.filter((t) => t.done).length;
  if (!doneCount) return;
  if (!confirm(`${doneCount} tamamlanmış tapşırığı silmək istədiyinizə əminsiniz?`)) return;
  tasks = tasks.filter((t) => !t.done);
  saveAll();
  render();
};

themeBtn.onclick = () => { ui.light = !ui.light; applyTheme(); saveAll(); };
snowBtn.onclick = () => { ui.snow = !ui.snow; applySnow(); saveAll(); };

exportBtn.onclick = () => {
  const bundle = { version: 2, exportedAt: new Date().toISOString(), tasks, notes };
  const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "cyber-todo-backup.json";
  a.click();
  URL.revokeObjectURL(a.href);
};

importInput.onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    if (f.size > MAX_IMPORT_BYTES) {
      alert("JSON faylı çox böyükdür (maksimum 2 MB).");
      return;
    }
    const parsed = JSON.parse(await f.text());
    let rawTasks = [];
    let rawNotes = null;

    if (Array.isArray(parsed)) {
      rawTasks = parsed;
    } else if (parsed && typeof parsed === "object" && Array.isArray(parsed.tasks)) {
      rawTasks = parsed.tasks;
      if (Array.isArray(parsed.notes)) rawNotes = parsed.notes;
    } else {
      alert("JSON faylı düzgün formatda deyil.");
      return;
    }

    const cleanTasks = rawTasks.map(sanitizeTask).filter(Boolean);
    const cleanNotes = rawNotes ? rawNotes.map(sanitizeNote).filter(Boolean) : notes;

    if (rawTasks.length > 0 && cleanTasks.length === 0) {
      alert("İdxal edilə bilən etibarlı tapşırıq tapılmadı.");
      return;
    }

    const msg = rawNotes
      ? `${cleanTasks.length} tapşırıq və ${cleanNotes.length} qeyd idxal olunsun? Mövcud məlumatlar əvəz ediləcək.`
      : `${cleanTasks.length} tapşırıq idxal olunsun? Mövcud tapşırıqlar əvəz ediləcək.`;

    if (!confirm(msg)) return;

    tasks = cleanTasks;
    notes = cleanNotes;
    unlockedNotes = {};
    editingTaskId = null;
    resetTaskForm();
    saveAll();
    render();
  } catch {
    alert("JSON faylı oxuna bilmədi və ya zədələnib.");
  } finally {
    importInput.value = "";
  }
};

searchInput.oninput = renderTasks;
sortSelect.onchange = renderTasks;

document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") { e.preventDefault(); toggleSidebar(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); searchInput.focus(); }
  if (e.key === "Escape" && editingTaskId) resetTaskForm();
});

// --- Qar animasiyası ---
(function initSnow() {
  const ctx = snowCanvas.getContext("2d");
  let w = 0, h = 0;
  const flakes = Array.from({ length: 70 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 1.2 + Math.random() * 2.6,
    s: 0.4 + Math.random() * 1.1,
    d: (Math.random() - 0.5) * 0.4
  }));

  function resize() {
    w = snowCanvas.width = window.innerWidth;
    h = snowCanvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener("resize", resize);

  function tick() {
    ctx.clearRect(0, 0, w, h);
    if (ui.snow) {
      ctx.fillStyle = ui.light ? "rgba(100, 140, 190, 0.55)" : "rgba(226, 241, 255, 0.8)";
      for (const f of flakes) {
        f.y += (f.s * 0.9) / Math.max(h, 400);
        f.x += f.d / Math.max(w, 600);
        if (f.y > 1) { f.y = -0.02; f.x = Math.random(); }
        if (f.x < 0) f.x = 1;
        if (f.x > 1) f.x = 0;
        ctx.beginPath();
        ctx.arc(f.x * w, f.y * h, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    requestAnimationFrame(tick);
  }
  tick();
})();

if ("serviceWorker" in navigator && window.location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {});
  });
}

applyTheme();
applySnow();
applySidebarState();
render();
if ("serviceWorker" in navigator && window.location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {});
  });
}