document.querySelectorAll('[role=tab]').forEach((tab, i, all) => (tab.onclick = () => all.forEach((t, j) => {
  t.setAttribute('aria-selected', i === j);
  document.querySelectorAll('[role=tabpanel]')[j].hidden = i !== j;
})));
document.querySelectorAll('.copy').forEach((b) => (b.onclick = async () => {
  try { await navigator.clipboard.writeText(b.previousElementSibling.textContent); b.textContent = 'Copied'; } catch { b.textContent = 'Select the text to copy'; }
  setTimeout(() => (b.textContent = 'Copy'), 1800);
}));
document.documentElement.classList.add('js');
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.15 });
document.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el));
