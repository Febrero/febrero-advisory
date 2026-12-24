(() => {
  'use strict';
  const root = document.documentElement;
  const find = (selector) => document.querySelector(selector);
  const all = (selector) => [...document.querySelectorAll(selector)];
  const publicSite = 'https://febreroai.com/';

  // The directory, case studies and clips stay on the homepage until a visitor chooses a link.
  all('dialog:not(#daniela)').forEach(dialog => {
    const close = find('#close-template').content.firstElementChild.cloneNode(true);
    dialog.prepend(close);
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });

    const video = dialog.querySelector('video');
    if (!video) return;
    const share = find('#share-template').content.firstElementChild.cloneNode(true);
    video.after(share);
    const url = new URL(video.dataset.original || video.getAttribute('src'), publicSite).href;
    const status = share.querySelector('.result');
    share.querySelector('a').href = 'https://wa.me/?text=' + encodeURIComponent(url);
    share.querySelector('button').addEventListener('click', async () => {
      try {
        if (navigator.share) {
          await navigator.share({ title: dialog.querySelector('h2').textContent, url });
        } else {
          await navigator.clipboard.writeText(url);
          status.textContent = root.lang === 'pt' ? 'Link copiado' : 'Link copied';
        }
      } catch (error) {
        if (error.name !== 'AbortError') status.textContent = url;
      }
    });
    dialog.addEventListener('close', () => {
      video.pause();
      status.textContent = '';
    });
  });
  all('[data-open]').forEach(button => button.addEventListener('click', () => {
    const dialog = document.getElementById(button.dataset.open);
    dialog.showModal();
    dialog.scrollTop = 0;
    if (dialog.id === 'bond') dialog.querySelector('video').play().catch(() => {});
  }));

  const menu = find('.menu');
  const nav = find('nav');
  function showMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('open', open);
  }
  menu.addEventListener('click', () => showMenu(!nav.classList.contains('open')));
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) showMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      showMenu(false);
      menu.focus();
    } else if (event.key === 'Tab' && event.target === menu && !event.shiftKey && nav.classList.contains('open')) {
      event.preventDefault();
      nav.querySelector('a').focus();
    }
  });
  document.addEventListener('focusin', event => {
    if (!nav.contains(event.target) && !menu.contains(event.target)) showMenu(false);
  });
  matchMedia('(max-width: 820px)').addEventListener('change', () => showMenu(false));

  (function languageRoutes() {
  const lang = document.documentElement.lang;
  const url = new URL(location.href);
  const old = url.hash.match(/^#(top|work|about|contact|approach|perspective|research|sectors|lang)-(pt|en)$/);
  const requested = old?.[2] || url.searchParams.get('lang');
  if (requested === 'pt' || requested === 'en') {
    url.searchParams.delete('lang');
    url.pathname = requested === 'en' ? '/en/' : '/';
    if (old) {
      const aliases = { approach: 'services', perspective: 'about', research: 'about', sectors: 'work', lang: 'top' };
      url.hash = aliases[old[1]] || old[1];
    }
    if (requested !== lang) {
      if (location.hash === '#daniela') history.replaceState(null, '', location.pathname + location.search);
      location.replace(url.href);
      return;
    }
    history.replaceState(null, '', url.href);
    if (old) document.getElementById(url.hash.slice(1))?.scrollIntoView({behavior: 'instant'});
  }
  document.querySelectorAll('.language a').forEach(link => {
    link.addEventListener('click', () => {
      const section = [...document.querySelectorAll('main section')].find(item => item.getBoundingClientRect().bottom > innerHeight * 0.35);
      link.hash = section?.id || '';
      link.search = url.search;
    });
  });
})();

  // Two overlapping ribbons behind the play button.
  const wave = find('.wave');
  for (const direction of [1, -1]) {
    const group = document.createElementNS(wave.namespaceURI, 'g');
    for (let i = -5; i <= 5; i++) {
      const path = document.createElementNS(wave.namespaceURI, 'path');
      const h = (35 + i * 4) * direction;
      path.setAttribute('d', 'M0 58 Q42 ' + (58 + h) + ' 81 58 T166 58 T250 58 T326 58 T424 58 T500 58');
      path.setAttribute('opacity', .68 - Math.abs(i) * .095);
      group.appendChild(path);
    }
    wave.appendChild(group);
  }
})();
