(() => {
  const buttons = document.querySelectorAll("#gifts [data-filter]");
  const cards = document.querySelectorAll("#gifts .wishlist-card");
  const count = document.getElementById("wishlist-count");

  const marketplaces = {
    uk: { domain: "www.amazon.co.uk", label: "Amazon UK" },
    us: { domain: "www.amazon.com", label: "Amazon US" },
    ca: { domain: "www.amazon.ca", label: "Amazon Canada" },
    de: { domain: "www.amazon.de", label: "Amazon Germany" }
  };
  const market = document.getElementById("wishlist-market");
  const links = document.querySelectorAll("#gifts .wishlist-shop");
  const originalSearches = Array.from(links, link => new URL(link.href).searchParams.get("k"));

  function changeMarketplace() {
    const selected = marketplaces[market.value];
    if (!selected) return;
    document.getElementById("market-label").textContent = selected.label.toUpperCase();
    links.forEach((link, index) => {
      const url = new URL(`https://${selected.domain}/s`);
      url.searchParams.set("k", originalSearches[index]);
      link.href = url.href;
      link.firstChild.textContent = `Find on ${selected.label} `;
    });
  }
  market.addEventListener("change", changeMarketplace);
  changeMarketplace();

  const previewDialog = document.getElementById("wishlist-preview-dialog");
  const previewImage = document.getElementById("wishlist-preview-image");
  const previewTitle = document.getElementById("wishlist-preview-title");
  const previewCaption = document.getElementById("wishlist-preview-caption");
  let activePreview;

  document.querySelectorAll(".wishlist-preview").forEach(button => {
    button.addEventListener("click", () => {
      const image = button.querySelector("img");
      activePreview = button;
      previewImage.src = image.currentSrc || image.src;
      previewImage.alt = image.alt;
      previewTitle.textContent = button.closest(".wishlist-card").querySelector("h3").textContent;
      previewCaption.textContent = button.querySelector(".wishlist-preview-kind").textContent;
      previewDialog.showModal();
    });
  });
  previewDialog.querySelector(".wishlist-preview-close").addEventListener("click", () => previewDialog.close());
  previewDialog.addEventListener("click", event => {
    if (event.target !== previewDialog) return;
    const rect = previewDialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
      previewDialog.close();
    }
  });
  previewDialog.addEventListener("close", () => activePreview?.focus());

  const budgetButtons = document.querySelectorAll("[data-budget]");
  const budgetCards = document.querySelectorAll("#nigeria-grid .wishlist-card");
  const budgetCount = document.getElementById("nigeria-count");
  budgetButtons.forEach(button => {
    button.addEventListener("click", () => {
      const limit = button.dataset.budget === "all" ? Infinity : Number(button.dataset.budget);
      budgetButtons.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
      let visible = 0;
      budgetCards.forEach(card => {
        card.hidden = Number(card.dataset.nairaPrice) > limit;
        if (!card.hidden) visible++;
      });
      budgetCount.textContent = `${visible} gift ${visible === 1 ? "idea" : "ideas"}`;
    });
  });

  buttons.forEach(button => {
    button.addEventListener("click", () => {
      const filter = button.dataset.filter;
      buttons.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
      let visible = 0;
      cards.forEach(card => {
        card.hidden = filter !== "all" && card.dataset.category !== filter;
        if (!card.hidden) visible++;
      });
      count.textContent = `${visible} gift ${visible === 1 ? "idea" : "ideas"}`;
    });
  });

  const suggestionForm = document.getElementById("gift-suggestion-form");
  const suggestionFields = document.getElementById("gift-suggestion-fields");
  const suggestionSubmit = document.getElementById("gift-suggestion-submit");
  const suggestionStatus = document.getElementById("gift-suggestion-status");
  let pendingSuggestion;
  let suggestionEndpoint;

  function setSuggestionStatus(message, state = "") {
    suggestionStatus.textContent = message;
    suggestionStatus.dataset.state = state;
  }

  async function findSuggestionEndpoint() {
    if (suggestionEndpoint) return suggestionEndpoint;
    for (const path of ["api/guestbook?view=suggestions", "guestbook.php?view=suggestions"]) {
      try {
        const response = await fetch(path, { cache: "no-store", credentials: "same-origin" });
        const result = await response.json();
        if (response.ok && result.suggestionsAvailable === true) {
          suggestionEndpoint = path;
          return path;
        }
      } catch {
        // The other route may be available on this hosting platform.
      }
    }
    throw new Error("Gift suggestions are temporarily unavailable. Please try again.");
  }

  suggestionForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (suggestionFields.disabled) return;
    const input = Object.fromEntries([...new FormData(suggestionForm)].map(([key, value]) => [key, value.trim()]));
    if (!input.name || !input.gift) {
      setSuggestionStatus("Please add your name and gift idea.", "error");
      return;
    }
    const fingerprint = JSON.stringify(input);
    if (!pendingSuggestion || pendingSuggestion.fingerprint !== fingerprint) {
      const requestId = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("");
      pendingSuggestion = { fingerprint, payload: { ...input, requestId } };
    }
    suggestionFields.disabled = true;
    suggestionSubmit.textContent = "Sending your idea…";
    setSuggestionStatus("");
    try {
      const endpoint = await findSuggestionEndpoint();
      const response = await fetch(endpoint, {
        method: "POST", cache: "no-store", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pendingSuggestion.payload)
      });
      const result = await response.json();
      if (!response.ok || result.saved !== true) throw new Error(result.error || "We couldn't confirm your suggestion was saved. Please try again.");
      pendingSuggestion = null;
      suggestionForm.reset();
      setSuggestionStatus("Your little gift idea has been sent to the organizer. Thank you! ♡", "success");
    } catch (error) {
      setSuggestionStatus(error.message || "Your suggestion could not be saved. Please try again.", "error");
    } finally {
      suggestionFields.disabled = false;
      suggestionSubmit.textContent = "Send my gift idea ↗";
    }
  });
})();
