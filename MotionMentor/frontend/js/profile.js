Auth.requireAuth();
initUserChip();

async function loadProfile() {
  try {
    const { user } = await apiRequest("/auth/me");
    Auth.setUser(user); // keep local cache fresh

    const initial = (user.name || "?")[0].toUpperCase();
    setText("profile-avatar", initial);
    setText("profile-name",   user.name);
    setText("profile-email",  user.email);

    const goalSel = document.getElementById("goal-select");
    if (goalSel && user.goal) goalSel.value = user.goal;

    const voiceToggle = document.getElementById("voice-toggle");
    if (voiceToggle) voiceToggle.checked = user.voiceEnabled !== false;
  } catch (err) {
    showToast(err.message, "error");
  }
}

document.getElementById("save-prefs-btn")?.addEventListener("click", async () => {
  const goal         = document.getElementById("goal-select")?.value;
  const voiceEnabled = document.getElementById("voice-toggle")?.checked ?? true;

  try {
    const { user } = await apiRequest("/auth/preferences", {
      method: "PUT",
      body: { goal, voiceEnabled },
    });
    Auth.setUser(user);
    showToast("Preferences saved.", "success");
  } catch (err) {
    showToast(err.message, "error");
  }
});

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val ?? "";
}

loadProfile();
