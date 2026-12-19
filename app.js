// Barra de llamada en celular: solo cuando el botón principal salió de la pantalla
const cta = document.getElementById('cta-hero');
const cierre = document.querySelector('.cierre');
const barra = document.getElementById('barra');
if (cta && cierre && barra && 'IntersectionObserver' in window) {
  const enPantalla = new Map([[cta, true], [cierre, false]]);
  const observador = new IntersectionObserver((entradas) => {
    entradas.forEach((e) => enPantalla.set(e.target, e.isIntersecting));
    barra.classList.toggle('visible', ![...enPantalla.values()].some(Boolean));
  });
  enPantalla.forEach((_, el) => observador.observe(el));
}

// Copiar el número: útil en computadora, donde no siempre se puede llamar
const copiar = document.querySelector('[data-copiar]');
const aviso = document.querySelector('.aviso');
if (copiar && navigator.clipboard) {
  copiar.hidden = false;
  copiar.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(copiar.dataset.copiar);
      aviso.textContent = 'Número copiado.';
    } catch {
      aviso.textContent = 'No se pudo copiar. El número es 33 4790 1796.';
    }
  });
}
