(() => {
  const PLATAFORMAS = ['tiktok', 'youtube_shorts'];
  const REGEX_VOZ = /^[^|]+\|[+-]?\d+Hz\|[+-]?\d+%$/;
  const STORAGE = { perfis: 'kronos_perfis', vozes: 'kronos_vozes' };

  function lerStorage(chave, padrao) {
    try { return JSON.parse(localStorage.getItem(chave)) ?? padrao; } catch { return padrao; }
  }
  function gravarStorage(chave, valor) {
    try { localStorage.setItem(chave, JSON.stringify(valor)); } catch { /* Acode sem storage */ }
  }
  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('visivel');
    setTimeout(() => t.classList.remove('visivel'), 3000);
  }

  let perfis = lerStorage(STORAGE.perfis, []);
  let vozes = lerStorage(STORAGE.vozes, []);

  function trocarTela(id) {
    document.querySelectorAll('.tela').forEach((s) => s.classList.toggle('ativa', s.id === id));
    document.querySelectorAll('.menu-inferior button').forEach((b) => b.classList.toggle('ativa', b.dataset.tela === id));
  }
  document.querySelectorAll('.menu-inferior button').forEach((b) =>
    b.addEventListener('click', () => trocarTela(b.dataset.tela)));

  function renderPerfis() {
    const ul = document.getElementById('lista-perfis');
    ul.innerHTML = '';
    perfis.forEach((p) => {
      const li = document.createElement('li');
      li.textContent = `${p.nome} — ${p.plataforma}`;
      ul.appendChild(li);
    });
  }

  document.getElementById('form-perfil').addEventListener('submit', (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    if (!PLATAFORMAS.includes(d.plataforma)) return toast('Plataforma não suportada');
    perfis.push({ nome: d.nome.trim(), plataforma: d.plataforma, estilo_visual: d.estilo_visual.trim(), playlist: (d.playlist || '').trim() });
    gravarStorage(STORAGE.perfis, perfis);
    e.target.reset();
    renderPerfis();
    toast('Perfil salvo');
  });

  document.getElementById('form-personagem').addEventListener('submit', (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    const voz = d.voz_id.trim();
    if (!REGEX_VOZ.test(voz)) return toast('Formato de voz inválido');
    if (vozes.includes(voz)) return toast('Esta voz já está em uso por outro personagem');
    vozes.push(voz);
    gravarStorage(STORAGE.vozes, vozes);
    e.target.reset();
    toast('Personagem salvo');
  });

  renderPerfis();
})();
