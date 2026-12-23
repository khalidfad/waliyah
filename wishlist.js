(() => {
  const buttons = document.querySelectorAll("[data-filter]");
  const cards = document.querySelectorAll(".wishlist-card");
  const count = document.getElementById("wishlist-count");

  const marketplaces = {
    uk: { domain: "www.amazon.co.uk", label: "Amazon UK" },
    us: { domain: "www.amazon.com", label: "Amazon US" },
    ca: { domain: "www.amazon.ca", label: "Amazon Canada" },
    de: { domain: "www.amazon.de", label: "Amazon Germany" }
  };
  const market = document.getElementById("wishlist-market");
  const links = document.querySelectorAll(".wishlist-shop");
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
})();
