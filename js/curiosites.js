// Vignettes et bouton « Copier » de la rubrique « Animations »
{
document.querySelectorAll('[data-carte]').forEach(cv => new ResizeObserver(() => Gravure.dessine(cv, cv.dataset.carte, { a: 1.2, k: (W, H) => H * .46 })).observe(cv));
document.querySelectorAll('[data-copie]').forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.parentNode.querySelector('code').textContent); b.textContent = 'Copié'; } catch { b.textContent = 'Sélectionne le texte'; } setTimeout(() => b.textContent = 'Copier', 2000); });
}
