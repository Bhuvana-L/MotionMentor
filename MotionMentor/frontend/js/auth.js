/**
 * auth.js  –  sign-up and sign-in form handlers
 */

function showFormError(message) {
  const el = document.getElementById("form-error");
  if (!el) return;
  el.textContent = message;
  el.classList.add("visible");
}
function clearFormError() {
  const el = document.getElementById("form-error");
  if (el) el.classList.remove("visible");
}

// Redirect already-logged-in users straight to the dashboard.
if (
  Auth.isLoggedIn() &&
  (location.pathname.endsWith("login.html") || location.pathname.endsWith("signup.html"))
) {
  window.location.href = "dashboard.html";
}

// ── Sign-up ──────────────────────────────────────────────────────
const signupForm = document.getElementById("signup-form");
if (signupForm) {
  signupForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearFormError();

    const name     = document.getElementById("name").value.trim();
    const email    = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    const confirm  = document.getElementById("confirm")?.value || "";
    const goal     = document.getElementById("goal")?.value || "general_fitness";

    if (confirm && password !== confirm) {
      showFormError("Passwords do not match.");
      return;
    }

    const btn = document.getElementById("submit-btn");
    btn.disabled = true;
    btn.textContent = "Creating account…";

    try {
      const data = await apiRequest("/auth/signup", {
        method: "POST",
        auth: false,
        body: { name, email, password, confirm, goal },
      });
      Auth.setToken(data.token);
      Auth.setUser(data.user);
      window.location.href = "dashboard.html";
    } catch (err) {
      showFormError(err.message);
      btn.disabled = false;
      btn.textContent = "Create Account";
    }
  });
}

// ── Sign-in ──────────────────────────────────────────────────────
const loginForm = document.getElementById("login-form");
if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearFormError();

    const email    = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    const btn = document.getElementById("submit-btn");
    btn.disabled = true;
    btn.textContent = "Signing in…";

    try {
      const data = await apiRequest("/auth/signin", {
        method: "POST",
        auth: false,
        body: { email, password },
      });
      Auth.setToken(data.token);
      Auth.setUser(data.user);
      window.location.href = "dashboard.html";
    } catch (err) {
      showFormError(err.message);
      btn.disabled = false;
      btn.textContent = "Sign In";
    }
  });
}
