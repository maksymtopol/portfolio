export function initWorkLightbox() {
  const cards = document.querySelectorAll('.work__card[data-full]');
  if (!cards.length) return;

  const overlay = document.createElement('div');
  overlay.className = 'lightbox';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.innerHTML = `
    <button
      class="lightbox__close"
      type="button"
      aria-label="Close"
      data-i18n-attr="aria-label:lightbox.close"
    >×</button>
    <div class="lightbox__scroll">
      <img class="lightbox__image" alt="" />
      <div class="lightbox__end">
        <p class="lightbox__end-text" data-i18n="lightbox.endText">
          want to click through it yourself?
        </p>
        <a
          class="lightbox__live"
          href="#"
          target="_blank"
          rel="noopener noreferrer"
          data-i18n="lightbox.live"
          >open the live site →</a
        >
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const image = overlay.querySelector('.lightbox__image');
  const scroll = overlay.querySelector('.lightbox__scroll');
  const end = overlay.querySelector('.lightbox__end');
  const live = overlay.querySelector('.lightbox__live');

  const open = (src, alt, liveUrl) => {
    image.src = src;
    image.alt = alt;
    if (liveUrl) {
      live.href = liveUrl;
      end.hidden = false;
    } else {
      end.hidden = true;
    }
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('lightbox-open');
    scroll.scrollTop = 0;
  };

  const close = () => {
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('lightbox-open');
  };

  cards.forEach((card) => {
    card.addEventListener('click', (event) => {
      event.preventDefault();
      const name = card.querySelector('.work__name');
      open(
        card.getAttribute('data-full'),
        name ? name.textContent.trim() : '',
        card.getAttribute('data-live')
      );
    });
  });

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay || event.target.closest('.lightbox__close')) {
      close();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && overlay.classList.contains('is-open')) {
      close();
    }
  });
}
