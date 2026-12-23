(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const types = {
    guest: "Guest signature",
    wish: "Birthday wish",
    dua: "Dua",
    memory: "Memory"
  };
  const dateFormat = new Intl.DateTimeFormat(undefined, {
    day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit"
  });
  let password = "";
  let endpoint = "";
  let messages = [];
  let filtered = [];
  let epoch = 0;
  let refreshing = false;

  function notice(element, text, error = false) {
    element.textContent = text;
    element.dataset.state = error ? "error" : "";
  }

  async function readAdminBook(secret) {
    const paths = endpoint ? [endpoint] : ["api/guestbook?view=admin", "guestbook.php?view=admin"];
    for (const path of paths) {
      let response, data;
      try {
        response = await fetch(path, {
          cache: "no-store",
          credentials: "same-origin",
          headers: { "X-Guestbook-Admin": secret }
        });
        data = await response.json();
      } catch {
        continue;
      }

      if (response.status === 404) continue;
      if (!response.ok && typeof data.error === "string") {
        const error = new Error(data.error);
        error.status = response.status;
        throw error;
      }
      if (response.ok && data.admin === true && Array.isArray(data.messages)) {
        endpoint = path;
        return data;
      }
    }
    throw new Error("The organizer service could not be reached. Check the guestbook server configuration.");
  }

  function namedCell(row, text) {
    const cell = document.createElement("td");
    cell.textContent = text;
    row.append(cell);
    return cell;
  }

  function formattedDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : dateFormat.format(date);
  }

  function renderEntries() {
    const query = $("admin-search").value.trim().toLocaleLowerCase();
    const kind = $("admin-kind").value;
    const order = $("admin-sort").value;

    filtered = messages.filter(entry => {
      const matchesType = kind === "all" || entry.kind === kind;
      const matchesQuery = !query || [entry.name, entry.message, types[entry.kind] || entry.kind]
        .some(value => String(value || "").toLocaleLowerCase().includes(query));
      return matchesType && matchesQuery;
    });

    filtered.sort((first, second) => {
      if (order === "name") return String(first.name).localeCompare(String(second.name));
      const difference = new Date(second.createdAt) - new Date(first.createdAt);
      return order === "oldest" ? -difference : difference;
    });

    const rows = document.createDocumentFragment();
    for (const entry of filtered) {
      const row = document.createElement("tr");
      const name = document.createElement("strong");
      name.textContent = entry.name;
      namedCell(row, "").append(name);
      const badge = document.createElement("span");
      badge.className = "admin-entry-tag";
      badge.dataset.kind = entry.kind;
      badge.textContent = types[entry.kind] || entry.kind || "Message";
      namedCell(row, "").append(badge);
      namedCell(row, entry.message || "Signed the guestbook.");
      const received = namedCell(row, "");
      const time = document.createElement("time");
      time.dateTime = entry.createdAt;
      time.textContent = formattedDate(entry.createdAt);
      received.append(time);
      rows.append(row);
    }

    $("admin-entries").replaceChildren(rows);
    $("admin-empty").hidden = filtered.length !== 0;
    $("admin-empty").querySelector("strong").textContent = messages.length ? "No matching entries." : "No entries yet.";
    $("admin-empty").querySelector("p").textContent = messages.length
      ? "Try a different search or entry type." : "Guest signatures and heartfelt messages will appear here as they arrive.";
    $("admin-list-count").textContent = `${filtered.length} of ${messages.length} ${messages.length === 1 ? "entry" : "entries"}`;
    $("admin-export").disabled = filtered.length === 0;
  }

  function renderSuggestions(suggestions) {
    const entries = Array.isArray(suggestions) ? suggestions : [];
    const rows = document.createDocumentFragment();
    for (const suggestion of entries) {
      const row = document.createElement("tr");
      const name = document.createElement("strong");
      name.textContent = suggestion.name;
      namedCell(row, "").append(name);
      const gift = document.createElement("strong");
      gift.textContent = suggestion.gift;
      namedCell(row, "").append(gift);
      const details = namedCell(row, "");
      if (suggestion.budget) {
        const price = document.createElement("p");
        price.className = "admin-suggestion-price";
        price.textContent = suggestion.budget;
        details.append(price);
      }
      if (suggestion.link) {
        try {
          const url = new URL(suggestion.link);
          if (["http:", "https:"].includes(url.protocol) && !url.username && !url.password) {
            const link = document.createElement("a");
            link.className = "admin-suggestion-link";
            link.href = url.href;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = "View suggested item ↗";
            details.append(link);
          }
        } catch { /* Older or invalid links are never opened. */ }
      }
      if (suggestion.note) {
        const note = document.createElement("p");
        note.textContent = suggestion.note;
        details.append(note);
      }
      if (!details.hasChildNodes()) details.textContent = "—";
      namedCell(row, formattedDate(suggestion.createdAt));
      rows.append(row);
    }
    $("admin-suggestion-entries").replaceChildren(rows);
    $("admin-suggestions-empty").hidden = entries.length !== 0;
    $("admin-suggestions-count").textContent = `${entries.length} ${entries.length === 1 ? "suggestion" : "suggestions"}`;
  }

  function renderBook(data) {
    messages = data.messages;
    $("stat-total").textContent = String(messages.length);
    $("stat-guests").textContent = String(messages.filter(entry => entry.kind === "guest").length);
    $("stat-wishes").textContent = String(messages.filter(entry => entry.kind === "wish").length);
    $("stat-duas").textContent = String(messages.filter(entry => entry.kind === "dua").length);
    $("stat-memories").textContent = String(messages.filter(entry => entry.kind === "memory").length);
    $("admin-book-state").textContent = data.unlocked
      ? "The birthday book is open to visitors. You're viewing the organizer copy."
      : "The birthday book is sealed to visitors until December 29. You have private early access.";
    $("admin-last-updated").textContent = "Updated " + formattedDate(new Date());
    renderEntries();
    renderSuggestions(data.suggestions);
  }

  function logout(message = "") {
    epoch++;
    password = "";
    endpoint = "";
    messages = [];
    filtered = [];
    $("admin-entries").replaceChildren();
    renderSuggestions([]);
    $("admin-dashboard").hidden = true;
    $("admin-login").hidden = false;
    $("admin-logout").hidden = true;
    $("admin-site-link").hidden = false;
    $("admin-password").value = "";
    notice($("admin-login-status"), message, Boolean(message));
    $("admin-password").focus();
  }

  $("admin-show-password").addEventListener("click", () => {
    const input = $("admin-password");
    const revealed = input.type === "password";
    input.type = revealed ? "text" : "password";
    $("admin-show-password").textContent = revealed ? "Hide" : "Show";
    $("admin-show-password").setAttribute("aria-pressed", String(revealed));
  });

  $("admin-login-form").addEventListener("submit", async event => {
    event.preventDefault();
    if ($("admin-login-button").disabled) return;
    const supplied = $("admin-password").value;
    $("admin-login-button").disabled = true;
    $("admin-login-button").textContent = "Opening the guestbook…";
    notice($("admin-login-status"), "");

    try {
      const data = await readAdminBook(supplied);
      password = supplied;
      epoch++;
      $("admin-password").value = "";
      $("admin-password").type = "password";
      $("admin-show-password").textContent = "Show";
      $("admin-show-password").setAttribute("aria-pressed", "false");
      $("admin-login").hidden = true;
      $("admin-dashboard").hidden = false;
      $("admin-logout").hidden = false;
      $("admin-site-link").hidden = true;
      $("admin-search").value = "";
      $("admin-kind").value = "all";
      $("admin-sort").value = "newest";
      notice($("admin-update-status"), "");
      renderBook(data);
    } catch (error) {
      notice($("admin-login-status"), error.message, true);
    } finally {
      $("admin-login-button").disabled = false;
      $("admin-login-button").textContent = "Open the guestbook ↗";
    }
  });

  async function refresh() {
    if (!password || refreshing) return;
    refreshing = true;
    const requestEpoch = epoch;
    $("admin-refresh").disabled = true;
    notice($("admin-update-status"), "");
    try {
      const data = await readAdminBook(password);
      if (requestEpoch === epoch && password) renderBook(data);
    } catch (error) {
      if (requestEpoch !== epoch) return;
      if (error.status === 401) logout("Please sign in again.");
      else notice($("admin-update-status"), error.message, true);
    } finally {
      refreshing = false;
      $("admin-refresh").disabled = false;
    }
  }

  $("admin-search").addEventListener("input", renderEntries);
  $("admin-kind").addEventListener("change", renderEntries);
  $("admin-sort").addEventListener("change", renderEntries);
  $("admin-refresh").addEventListener("click", refresh);
  $("admin-logout").addEventListener("click", () => logout());
  setInterval(() => {
    if (!document.hidden) refresh();
  }, 30000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refresh();
  });

  function csvCell(value) {
    let text = String(value || "");
    // Spreadsheet programs interpret leading formula symbols, even in quoted CSV values.
    if (/^\s*[=+\-@\t\r\n]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }

  $("admin-export").addEventListener("click", () => {
    if (!password || filtered.length === 0) return;
    const data = [["Name", "Type", "Message", "Received (UTC)"], ...filtered.map(entry => [
      entry.name, types[entry.kind] || entry.kind, entry.message, entry.createdAt
    ])].map(row => row.map(csvCell).join(",")).join("\r\n");

    const blob = new Blob(["\uFEFF", data], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "waliyah-guestbook.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  });

  // Clear the in-memory organizer credential when leaving the private page.
  window.addEventListener("pagehide", () => {
    password = "";
    messages = [];
    filtered = [];
    epoch++;
    $("admin-entries").replaceChildren();
    renderSuggestions([]);
    $("admin-dashboard").hidden = true;
    $("admin-login").hidden = false;
    $("admin-logout").hidden = true;
    $("admin-site-link").hidden = false;
  });
})();
