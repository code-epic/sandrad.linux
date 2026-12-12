/**
 * Sandra Wiki · loader SPA mínimo
 * - Carga páginas parciales en #content
 * - Maneja navegación por hash, estado activo y búsqueda
 * - Re-inicializa iconos Lucide tras cada carga
 */
document.addEventListener('DOMContentLoaded', () => {
  const contentEl = document.getElementById('content');
  const loaderEl = document.getElementById('loader');
  const navLinks = Array.from(document.querySelectorAll('.nav a[href^="#pages/"]'));
  const searchInput = document.getElementById('q');
  const clearSearchBtn = document.getElementById('clear-q');
  const currentLabel = document.getElementById('current-page-label');

  const DEFAULT_PAGE = 'pages/index.html';

  const setLoading = (isLoading) => {
    loaderEl.classList.toggle('hidden', !isLoading);
    loaderEl.setAttribute('aria-busy', String(isLoading));
  };

  const normalizePath = (hash) => {
    const raw = (hash || '').replace(/^#/, '').trim();
    if (!raw) return DEFAULT_PAGE;
    // Solo permitir páginas locales dentro de /pages/
    if (!raw.startsWith('pages/') || raw.includes('..')) return DEFAULT_PAGE;
    return raw;
  };

  const titleForPath = (path) => {
    const link = navLinks.find((a) => a.getAttribute('href') === `#${path}`);
    if (link) return link.textContent.trim();
    return path.split('/').pop().replace(/\.html$/, '').replace(/[-_]/g, ' ');
  };

  const updateActiveLink = (path) => {
    navLinks.forEach((link) => {
      const isActive = link.getAttribute('href') === `#${path}`;
      link.classList.toggle('active', isActive);
      if (isActive) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    if (currentLabel) currentLabel.textContent = titleForPath(path);
  };

  const enhanceCodeBlocks = (root) => {
    // Añade cabecera discreta a bloques de código que no la tengan
    root.querySelectorAll('.code-block').forEach((block) => {
      if (block.querySelector('.code-block-header')) return;
      // Detectar lenguaje por contenido simple
      const code = block.querySelector('code');
      const text = (code ? code.textContent : '').trim();
      let lang = 'código';
      if (/^\s*[{[]/.test(text)) lang = 'json';
      else if (/\b(func|package|import|go )\b/.test(text)) lang = 'go';
      else if (/\b(def |import |from )\b/.test(text)) lang = 'python';
      else if (/\b(const|let|function|=>|import )\b/.test(text)) lang = 'js';
      else if (/\b(<\?php|curl_setopt|CURLFile)\b/.test(text)) lang = 'php';
      else if (/\b(public class|System\.out|RestTemplate)\b/.test(text)) lang = 'java';
      else if (/<\/?[a-z]/i.test(text)) lang = 'html';
      else if (/^\s*(server|location|upstream)\b/m.test(text)) lang = 'nginx';
      else if (/^\s*(\[|#)\w/m.test(text) && /=/.test(text)) lang = 'ini';

      const header = document.createElement('div');
      header.className = 'code-block-header';
      header.innerHTML = `
        <div class="code-dots" aria-hidden="true"><span></span><span></span><span></span></div>
        <span class="code-lang">${lang}</span>
      `;
      // envolver pre existente: insertamos header antes del pre
      const pre = block.querySelector('pre');
      if (pre) block.insertBefore(header, pre);
      else block.prepend(header);
    });
  };

  const loadContent = async (path) => {
    const safePath = normalizePath(`#${path}`);
    setLoading(true);
    contentEl.innerHTML = '';
    contentEl.classList.remove('fade-in');

    try {
      const response = await fetch(safePath, { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status} al cargar ${safePath}`);
      const html = await response.text();

      // Parseo aislado: insertamos solo el body del fragmento
      const doc = new DOMParser().parseFromString(html, 'text/html');
      // Las páginas son fragmentos (sin <html> completo útil), pero por seguridad:
      const fragment = doc.body ? doc.body.innerHTML : html;
      contentEl.innerHTML = fragment;

      enhanceCodeBlocks(contentEl);

      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
      }

      // Reflow para reiniciar animación
      void contentEl.offsetWidth;
      contentEl.classList.add('fade-in');

      // Accesibilidad/UX: llevar el foco al inicio del contenido en móvil
      if (window.matchMedia('(max-width: 860px)').matches) {
        contentEl.scrollIntoView({ block: 'start', behavior: 'smooth' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (error) {
      console.error('Error cargando página:', error);
      contentEl.innerHTML = `
        <div class="callout warn" role="alert">
          <strong>No se pudo cargar el contenido.</strong>
          <p style="margin:0.5rem 0 0">La página <code>${safePath}</code> no está disponible. Verifica el enlace o recarga la wiki.</p>
        </div>`;
      if (window.lucide) window.lucide.createIcons();
    } finally {
      setLoading(false);
    }
  };

  const handleRouteChange = () => {
    const path = normalizePath(window.location.hash);
    // Normalizar hash si venía vacío o inválido
    if (window.location.hash !== `#${path}`) {
      window.location.replace(`#${path}`);
      return;
    }
    loadContent(path);
    updateActiveLink(path);
  };

  const applySearch = () => {
    const query = (searchInput.value || '').trim().toLowerCase();
    clearSearchBtn.classList.toggle('visible', query.length > 0);

    navLinks.forEach((link) => {
      const text = link.textContent.toLowerCase();
      const match = !query || text.includes(query);
      link.style.display = match ? '' : 'none';
    });

    // Abrir details cuando hay búsqueda para mostrar resultados
    if (query) {
      document.querySelectorAll('.nav details').forEach((d) => { d.open = true; });
    }
  };

  searchInput.addEventListener('input', applySearch);
  clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    applySearch();
    searchInput.focus();
  });

  // Permitir "/" para enfocar búsqueda
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== searchInput) {
      e.preventDefault();
      searchInput.focus();
    }
    if (e.key === 'Escape' && document.activeElement === searchInput) {
      searchInput.value = '';
      applySearch();
      searchInput.blur();
    }
  });

  window.addEventListener('hashchange', handleRouteChange);

  // Estado inicial
  applySearch();
  handleRouteChange();
});
