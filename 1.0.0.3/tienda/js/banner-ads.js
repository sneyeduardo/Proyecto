document.addEventListener('DOMContentLoaded', () => {
  const root = document.getElementById('cgAdsCarousel');
  if (!root) return;

  const slides = Array.from(root.querySelectorAll('.cg-ads-slide'));
  if (slides.length <= 1) return;

  let idx = 0;
  let timer = null;

  const show = (nextIdx) => {
    idx = (nextIdx + slides.length) % slides.length;
    slides.forEach((s, i) => {
      s.hidden = i !== idx;
      s.classList.toggle('is-active', i === idx);
    });
    clearTimeout(timer);
    const ms = Number(slides[idx].dataset.duration) || 6000;
    timer = setTimeout(() => show(idx + 1), ms);
  };

  document.getElementById('cgAdsPrev')?.addEventListener('click', () => show(idx - 1));
  document.getElementById('cgAdsNext')?.addEventListener('click', () => show(idx + 1));

  show(0);
});