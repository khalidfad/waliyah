(() => {
  "use strict";

  const field = id => document.getElementById(id);
  const form = field("guest-form");
  const nameInput = field("guest-name");
  const messageInput = field("guest-message");
  const submitButton = field("guest-submit");
  const formStatus = field("guest-form-status");
  const bookState = field("guest-book-state");
  const wall = field("guest-wall");
  const wallGrid = field("guest-wall-grid");
  const emptyMessage = field("guest-empty");
  const labels = {
    wish: { icon: "♡", title: "Birthday wish" },
    dua: { icon: "✧", title: "Dua" },
    memory: { icon: "✎", title: "Memory" },
    guest: { icon: "✦", title: "Guest signature" }
  };

  let submitting = false;
  let refreshing = false;
  let revision = 0;
  let pendingPostcard = null;
  let visibleMessages = "";
  let endpointPromise;

  function status(text, state = "") {
    formStatus.textContent = text;
    formStatus.dataset.state = state;
  }

  function updateCharacterCount() {
    field("guest-character-count").textContent = `${messageInput.value.length} / 500`;
  }

  function updateGuestKind() {
    const signing = form.elements.kind.value === "guest";
    messageInput.required = !signing;
    field("guest-message-label").textContent = signing ? "Your message (optional)" : "Your message";
    messageInput.placeholder = signing ? "A little hello, if you'd like…" : "May this new chapter bring you…";
    if (!submitting) submitButton.textContent = signing ? "Sign the guestbook ✦" : "Send your postcard ↗";
  }

  messageInput.addEventListener("input", updateCharacterCount);
  form.addEventListener("change", updateGuestKind);
  form.addEventListener("input", () => {
    if (!submitting) pendingPostcard = null;
  });

  async function identifyEndpoint() {
    // Discover the server route using a read, never by retrying a submission on a second backend.
    for (const candidate of ["api/guestbook", "guestbook.php"]) {
      try {
        const response = await fetch(candidate, { cache: "no-store", credentials: "same-origin" });
        const result = await response.json();
        if (Number.isInteger(result.count) || typeof result.error === "string") return candidate;
      } catch {
        // A hosting platform may not expose the other platform's endpoint.
      }
    }
    throw new Error("The shared birthday book is unavailable. Please try again.");
  }

  async function requestBook(options = {}) {
    if (!endpointPromise) {
      endpointPromise = identifyEndpoint().catch(error => {
        endpointPromise = null;
        throw error;
      });
    }
    const endpoint = await endpointPromise;
    const response = await fetch(endpoint, {
      cache: "no-store",
      credentials: "same-origin",
      ...options
    });
    let result;
    try {
      result = await response.json();
    } catch {
      throw new Error("The shared birthday book is unavailable. Please try again.");
    }
    if (!response.ok || result.error) {
      throw new Error(result.error || "The birthday book could not be reached.");
    }
    if (!Number.isInteger(result.count) || !Array.isArray(result.messages) ||
        typeof result.unlocked !== "boolean") {
      throw new Error("The shared birthday book is unavailable. Please try again.");
    }
    return result;
  }

  function appendText(parent, tag, className, value) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = value;
    parent.append(element);
    return element;
  }

  function makeNote(postcard) {
    const note = document.createElement("article");
    note.className = "guest-note";
    const type = labels[postcard.kind] || labels.wish;
    appendText(note, "span", "guest-note-icon", type.icon).setAttribute("aria-hidden", "true");
    appendText(note, "span", "guest-note-type", type.title);
    appendText(note, "p", "guest-note-message", postcard.message || "Stopped by to celebrate Wally.");
    const signature = appendText(note, "div", "guest-note-author", "— " + postcard.name);
    const date = new Date(postcard.createdAt);
    const time = appendText(signature, "time", "", Number.isNaN(date.getTime())
      ? "" : date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }));
    time.dateTime = postcard.createdAt;
    return note;
  }

  function renderBook(result) {
    field("guest-total").textContent = String(result.count);
    field("guest-count-label").textContent = result.count === 1 ? "entry collected" : "entries collected";
    bookState.textContent = result.unlocked
      ? "The birthday book is open! Read the lovely notes below."
      : "Every signature and postcard is sealed with love until December 29.";
    wall.hidden = !result.unlocked;
    if (!result.unlocked) {
      visibleMessages = "";
      wallGrid.replaceChildren();
      return;
    }

    emptyMessage.hidden = result.messages.length !== 0;
    const fingerprint = result.messages.map(postcard => postcard.id).join("|");
    if (fingerprint === visibleMessages) return;
    visibleMessages = fingerprint;
    const fragment = document.createDocumentFragment();
    result.messages.forEach(postcard => fragment.append(makeNote(postcard)));
    wallGrid.replaceChildren(fragment);
  }

  async function refreshBook() {
    if (submitting || refreshing) return;
    refreshing = true;
    const startRevision = revision;
    try {
      const result = await requestBook();
      if (revision === startRevision) renderBook(result);
    } catch {
      if (revision === startRevision) bookState.textContent = "The shared book is temporarily unavailable. You can still download your postcard.";
    } finally {
      refreshing = false;
    }
  }

  function createRequestId() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (submitting) return;

    const name = nameInput.value.trim();
    const message = messageInput.value.trim();
    const kind = form.elements.kind.value;
    if (!name || (!message && kind !== "guest")) {
      status("Please add your name and a little message for Wally.", "error");
      (name ? messageInput : nameInput).focus();
      return;
    }

    submitting = true;
    revision++;
    submitButton.disabled = true;
    submitButton.textContent = kind === "guest" ? "Signing the guestbook…" : "Sending your postcard…";
    status("");
    try {
      const input = { name, kind, message };
      if (!pendingPostcard || pendingPostcard.name !== name ||
          pendingPostcard.message !== message || pendingPostcard.kind !== kind) {
        pendingPostcard = { ...input, requestId: createRequestId() };
      }

      const result = await requestBook({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pendingPostcard)
      });

      if (!result.saved) throw new Error("We couldn’t confirm your postcard was saved. Please try again.");
      renderBook(result);
      pendingPostcard = null;

      // Preserve any new draft the guest typed while the first message was sending.
      if (nameInput.value.trim() === name && messageInput.value.trim() === message &&
          form.elements.kind.value === kind) {
        form.reset();
        updateCharacterCount();
      }
      const entry = kind === "guest" ? "signature" : "postcard";
      status(result.unlocked
        ? `Your ${entry} has been added to Wally’s birthday book. Thank you! ♡`
        : `Your ${entry} is safely sealed in Wally’s birthday book. She’ll see it on December 29! ♡`,
        "success");
      form.classList.remove("guest-sent");
      void form.offsetWidth;
      form.classList.add("guest-sent");
      if (typeof confetti === "function") confetti(70);
    } catch (error) {
      status(error.message || "Your postcard could not be saved. Please try again.", "error");
    } finally {
      submitting = false;
      submitButton.disabled = false;
      updateGuestKind();
    }
  });

  function wrapCardText(context, text, maxWidth) {
    const lines = [];
    for (const paragraph of text.split("\n")) {
      let line = "";
      for (const word of paragraph.split(/\s+/)) {
        const next = line ? line + " " + word : word;
        if (context.measureText(next).width <= maxWidth) {
          line = next;
        } else {
          if (line) lines.push(line);
          line = "";
          for (const character of word) {
            if (context.measureText(line + character).width > maxWidth) {
              lines.push(line);
              line = "";
            }
            line += character;
          }
        }
      }
      lines.push(line);
    }
    return lines;
  }

  field("guest-download").addEventListener("click", () => {
    const name = nameInput.value.trim();
    const message = messageInput.value.trim() ||
      (form.elements.kind.value === "guest" ? "Happy birthday, Wally! Here’s to your beautiful new chapter." : "");
    if (!name || !message) {
      status("Add your name and message to create your keepsake card.", "error");
      (name ? messageInput : nameInput).focus();
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const context = canvas.getContext("2d");
    if (!context) {
      status("Your browser couldn’t create the postcard image.", "error");
      return;
    }

    context.fillStyle = "#f9efe6";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#a83f54";
    context.fillRect(0, 0, canvas.width, 16);
    context.strokeStyle = "#c59b78";
    context.lineWidth = 2;
    context.strokeRect(38, 38, 1004, 1274);
    context.strokeRect(52, 52, 976, 1246);
    context.textAlign = "center";
    context.fillStyle = "#a83f54";
    context.font = "64px Georgia, serif";
    context.fillText("♡", 540, 130);
    context.font = "bold 23px Arial, sans-serif";
    context.fillText("FOR WALIYAH · CHAPTER 34", 540, 184);
    context.fillStyle = "#352a2d";
    context.font = "italic 82px Georgia, serif";
    context.fillText("Dear Wally,", 540, 295);
    context.fillStyle = "#a83f54";
    context.font = "bold 22px Arial, sans-serif";
    context.fillText((labels[form.elements.kind.value] || labels.wish).title.toUpperCase(), 540, 355);

    let fontSize = 43;
    let lines;
    do {
      context.font = `${fontSize}px Georgia, serif`;
      lines = wrapCardText(context, message.replace(/\s+/g, " "), 860);
      if (lines.length * fontSize * 1.5 <= 625 || fontSize === 25) break;
      fontSize--;
    } while (fontSize >= 25);

    context.fillStyle = "#493d45";
    const lineHeight = fontSize * 1.5;
    const startY = 410 + (625 - lines.length * lineHeight) / 2 + lineHeight / 2;
    lines.forEach((line, index) => context.fillText(line, 540, startY + index * lineHeight));

    context.fillStyle = "#a83f54";
    context.font = "italic 34px Georgia, serif";
    wrapCardText(context, "With love, " + name, 830).slice(0, 2)
      .forEach((line, index) => context.fillText(line, 540, 1090 + index * 43));
    context.font = "22px Arial, sans-serif";
    context.fillStyle = "#77625f";
    context.fillText("29 DECEMBER 2026", 540, 1215);
    context.font = "42px Georgia, serif";
    context.fillText("✦", 540, 1260);

    canvas.toBlob(blob => {
      if (!blob) {
        status("Your browser couldn’t create the postcard image.", "error");
        return;
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "birthday-postcard-for-wally.png";
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      status("Your personalised birthday card is ready to share. ♡", "success");
    }, "image/png");
  });

  field("guest-refresh").addEventListener("click", refreshBook);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refreshBook();
  });
  setInterval(() => {
    if (!document.hidden) refreshBook();
  }, 30000);

  const share = field("guest-share");
  const shareStatus = field("guest-share-status");
  const shareUrl = field("guest-share-url");

  share.addEventListener("click", async () => {
    const url = new URL(window.location.href);
    url.hash = "guestbook";
    const title = "Celebrate Waliyah’s 34th birthday";
    const text = "Leave Wally a birthday postcard, dua or favourite memory.";
    shareUrl.hidden = true;
    shareStatus.textContent = "";

    if (navigator.share) {
      try {
        await navigator.share({ title, text, url: url.href });
        shareStatus.textContent = "Thank you for spreading a little love!";
        return;
      } catch (error) {
        if (error.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(url.href);
      shareStatus.textContent = "Celebration link copied!";
    } catch {
      shareUrl.value = url.href;
      shareUrl.hidden = false;
      shareUrl.focus();
      shareUrl.select();
      shareStatus.textContent = "Copy this link to share the birthday book.";
    }
  });

  updateGuestKind();
  refreshBook();
})();
