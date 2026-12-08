import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://rxnbuniindlhsgogpceb.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_ZwMLXlZKDDLDJ7Z4Y5nxtQ_yK5NH5DR";

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const loginView = document.querySelector("#login-view");
const appView = document.querySelector("#app-view");
const loginForm = document.querySelector("#login-form");
const loginButton = document.querySelector("#login-button");
const loginMessage = document.querySelector("#login-message");
const logoutButton = document.querySelector("#logout-button");
const signedInEmail = document.querySelector("#signed-in-email");
const workspaceMessage = document.querySelector("#workspace-message");

function showLogin(message = "") {
  loginView.classList.remove("hidden");
  appView.classList.add("hidden");
  loginMessage.textContent = message;
}

async function showWorkspace(session) {
  loginView.classList.add("hidden");
  appView.classList.remove("hidden");
  signedInEmail.textContent = session.user.email || "Signed in";
  workspaceMessage.textContent = "Checking shared workspace access…";

  const { data, error } = await supabase
    .from("workspaces")
    .select("id, name, currency")
    .eq("id", "a9b1e10e-54c2-4e81-9a8a-3d8a6e92c701")
    .single();

  if (error) {
    workspaceMessage.textContent =
      "You are signed in, but the workspace could not be loaded. Check workspace membership and database permissions.";
    console.error("Workspace lookup failed:", error.message);
    return;
  }

  workspaceMessage.textContent =
    `${data.name} · ${data.currency} · Shared workspace connected`;
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginMessage.textContent = "";
  loginButton.disabled = true;
  loginButton.textContent = "Signing in…";

  const email = document.querySelector("#email").value.trim();
  const password = document.querySelector("#password").value;

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  loginButton.disabled = false;
  loginButton.textContent = "Sign in";

  if (error) {
    loginMessage.textContent = error.message;
    return;
  }

  await showWorkspace(data.session);
});

logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;
  const { error } = await supabase.auth.signOut();
  logoutButton.disabled = false;

  if (error) {
    workspaceMessage.textContent = `Sign out failed: ${error.message}`;
    return;
  }

  showLogin("You have signed out.");
});

const { data: { session } } = await supabase.auth.getSession();
if (session) {
  await showWorkspace(session);
} else {
  showLogin();
}

supabase.auth.onAuthStateChange(async (_event, sessionNow) => {
  if (sessionNow) {
    await showWorkspace(sessionNow);
  } else {
    showLogin();
  }
});
