document.addEventListener('DOMContentLoaded', () => {
  const wrap = document.getElementById('cgUserChipWrap');
  const btn = document.getElementById('cgUserChipBtn');
  const menu = document.getElementById('cgUserDropdown');
  if (!wrap || !btn || !menu) return;

  const setOpen = (open) => {
    menu.hidden = !open;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  };

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    setOpen(menu.hidden);
  });

  document.addEventListener('click', (e) => {
    if (!wrap.contains(e.target)) setOpen(false);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setOpen(false);
  });
});