/**
 * api.js
 * Shared utilities loaded on every page:
 *   Auth helpers, apiRequest fetch wrapper, showToast, initUserChip
 */

const API_BASE = "http://localhost:5000/api";

const Auth = {
  getToken() { return localStorage.getItem("mm_token"); },
  setToken(t) { localStorage.setItem("mm_token", t); },
  getUser() {
    try { return JSON.parse(localStorage.getItem("mm_user")); }
    catch { return null; }
  },
  setUser(u) { localStorage.setItem("mm_user", JSON.stringify(u)); },
  clear() {
    localStorage.removeItem("mm_token");
    localStorage.removeItem("mm_user");
  },
  isLoggedIn() { return !!this.getToken(); },
  requireAuth() {
    if (!this.isLoggedIn()) window.location.href = "login.html";
  },
};

async function apiRequest(path, { method = "GET", body, auth = true } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth && Auth.getToken()) headers["Authorization"] = `Bearer ${Auth.getToken()}`;

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Cannot reach the server. Is the backend running on port 5000?");
  }

  let data = {};
  try { data = await response.json(); } catch { /* no body */ }

  if (!response.ok) {
    if (response.status === 401 && auth) {
      Auth.clear();
      window.location.href = "login.html";
    }
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

function showToast(message, type = "info") {
  let container = document.getElementById("toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    document.body.appendChild(container);
  }
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => { toast.style.opacity = "0"; setTimeout(() => toast.remove(), 300); }, 3700);
}

function initUserChip() {
  const user = Auth.getUser();

  // user-chip component
  const chip = document.querySelector("[data-user-chip]");
  if (chip && user) {
    const initial = (user.name || "?")[0].toUpperCase();
    const avatarEl = chip.querySelector(".avatar") || chip.querySelector("#user-avatar");
    const nameEl   = chip.querySelector("span")    || chip.querySelector("#user-name");
    if (avatarEl) avatarEl.textContent = initial;
    if (nameEl)   nameEl.textContent   = user.name?.split(" ")[0] || "";
  }

  // standalone avatar + name elements (dashboard etc.)
  const avatarEl = document.getElementById("user-avatar");
  const nameEl   = document.getElementById("user-name");
  if (avatarEl && user) avatarEl.textContent = (user.name || "?")[0].toUpperCase();
  if (nameEl   && user) nameEl.textContent   = user.name?.split(" ")[0] || "";

  // logout buttons
  document.querySelectorAll("[data-logout]").forEach(btn => {
    btn.addEventListener("click", () => {
      Auth.clear();
      window.location.href = "index.html";
    });
  });
}

document.addEventListener("DOMContentLoaded", initUserChip);

/* ── Service Worker registration (PWA) ──────────────────────── */
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js")
      .then(reg => {
        // Check for updates on every page load
        reg.update();
        reg.addEventListener("updatefound", () => {
          const newWorker = reg.installing;
          newWorker?.addEventListener("statechange", () => {
            if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
              // New version available — notify user
              showToast("App updated. Refresh for the latest version.", "info");
            }
          });
        });
      })
      .catch(err => console.warn("[SW] Registration failed:", err));
  });
}
