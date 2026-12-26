// Interface KronosReel: cadastro local, fila, meta e receita. Sem chaves de API.
import { PLATAFORMAS, META_RECEITA_BRL_MES } from './lib/config.js';
import { alocarVozLivre, normalizarVozId } from './lib/voz.js';
import { validarCadastro } from './lib/dominio.js';
import { dataBRT, percentualMeta, segundosRestantes, receitaMensal } from './lib/meta.js';

const CHAVE_CADASTRO = 'kronos.cadastro.v1';
const CHAVE_RECEITA = 'kronos.receita_manual.v1';

// Armazenamento tolerante (Acode/WebView podem bloquear localStorage).
function lerStorage(chave, padrao) {
  try { const v = localStorage.getItem(chave); return v ? JSON.parse(v) : padrao; } catch { return padrao; }
}
function gravarStorage(chave, valor) {
  try { localStorage.setItem(chave, JSON.stringify(valor)); return true; } catch { return false; }
}

let cadastro = lerStorage(CHAVE_CADASTRO, { perfis: [], personagens: [], escalas: [] });
let receitaManual = lerStorage(CHAVE_RECEITA, []);

const $ = (sel) => document.querySelector(sel);
const novoId = (prefixo) => `${prefixo}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

function toast(msg, ok = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = `visivel${ok ? ' ok' : ''}`;
  clearTimeout(toast.fim);
  toast.fim = setTimeout(() => (t.className = ''), 3200);
}

function vozesEmUso(exceto = null) {
  const usadas = new Set();
  for (const p of cadastro.personagens) if (p.id !== exceto && p.voz_id) usadas.add(normalizarVozId(p.voz_id));
  for (const e of cadastro.escalas) if (e.id !== exceto && e.voz_id) usadas.add(normalizarVozId(e.voz_id));
  return usadas;
}

function salvarCadastro() {
  const erros = validarCadastro(cadastro);
  if (erros.length) { toast(erros[0]); return false; }
  if (!gravarStorage(CHAVE_CADASTRO, cadastro)) toast('Armazenamento indisponível: exporte o cadastro.');
  renderCadastro();
  return true;
}

function preencherSelects() {
  const opt = (v, t) => `<option value="${v}">${t}</option>`;
  $('#form-escala [name=personagem_id]').innerHTML = cadastro.personagens.map((p) => opt(p.id, p.nome)).join('');
  $('#form-escala [name=perfil_id]').innerHTML = cadastro.perfis.map((p) => opt(p.id, `${p.nome} (${p.plataforma})`)).join('');
}

function itemLista(texto, aoRemover) {
  const li = document.createElement('li');
  const span = document.createElement('span');
  span.textContent = texto;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'perigo';
  btn.textContent = 'Remover';
  btn.addEventListener('click', aoRemover);
  li.append(span, btn);
  return li;
}

function renderCadastro() {
  const nomePerfil = (id) => cadastro.perfis.find((p) => p.id === id)?.nome ?? '?';
  const nomePersonagem = (id) => cadastro.personagens.find((p) => p.id === id)?.nome ?? '?';

  const lp = $('#lista-perfis'); lp.innerHTML = '';
  cadastro.perfis.forEach((p) => lp.append(itemLista(`${p.nome} — ${p.plataforma}`, () => {
    cadastro.perfis = cadastro.perfis.filter((x) => x.id !== p.id);
    cadastro.escalas = cadastro.escalas.filter((e) => e.perfil_id !== p.id);
    salvarCadastro();
  })));

  const lpe = $('#lista-personagens'); lpe.innerHTML = '';
  cadastro.personagens.forEach((p) => lpe.append(itemLista(`${p.nome} — ${p.estilo_base}`, () => {
    cadastro.personagens = cadastro.personagens.filter((x) => x.id !== p.id);
    cadastro.escalas = cadastro.escalas.filter((e) => e.personagem_id !== p.id);
    salvarCadastro();
  })));

  const le = $('#lista-escalas'); le.innerHTML = '';
  cadastro.escalas.forEach((e) => le.append(itemLista(
    `${nomePersonagem(e.personagem_id)} em ${nomePerfil(e.perfil_id)} · ${e.voz_id ?? 'voz automática'}`,
    () => { cadastro.escalas = cadastro.escalas.filter((x) => x.id !== e.id); salvarCadastro(); },
  )));
  preencherSelects();
}

// ---- Formulários do cadastro ----
$('#form-perfil').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const d = Object.fromEntries(new FormData(ev.target));
  if (!PLATAFORMAS.includes(d.plataforma)) return toast('Plataforma não suportada');
  cadastro.perfis.push({ id: novoId('perfil'), nome: d.nome.trim(), plataforma: d.plataforma, estilo_visual: d.estilo_visual.trim(), playlist: (d.playlist || '').trim(), ativo: true });
  if (salvarCadastro()) { ev.target.reset(); toast('Perfil salvo', true); }
});

$('#form-personagem').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const d = Object.fromEntries(new FormData(ev.target));
  let voz = null;
  if (d.voz_id.trim()) {
    voz = normalizarVozId(d.voz_id);
    if (!voz) return toast('Voz inválida. Ex.: pt-BR-AntonioNeural|-6Hz|+4%');
    if (vozesEmUso().has(voz)) return toast('Esta voz já está em uso por outro personagem ou escala');
  }
  cadastro.personagens.push({ id: novoId('pers'), nome: d.nome.trim(), estilo_base: d.estilo_base.trim(), descricao_visual: (d.descricao_visual || '').trim(), voz_id: voz });
  if (salvarCadastro()) { ev.target.reset(); toast('Personagem salvo', true); }
});

$('#btn-sugerir-personagem').addEventListener('click', () => {
  $('#form-personagem [name=voz_id]').value = alocarVozLivre(vozesEmUso());
});

$('#form-escala').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const d = Object.fromEntries(new FormData(ev.target));
  if (!d.personagem_id || !d.perfil_id) return toast('Cadastre personagem e perfil primeiro');
  if (cadastro.escalas.some((e) => e.personagem_id === d.personagem_id && e.perfil_id === d.perfil_id)) {
    return toast('Este personagem já está nesse perfil');
  }
  let voz = null;
  if (d.voz_id.trim()) {
    voz = normalizarVozId(d.voz_id);
    if (!voz) return toast('Voz inválida. Ex.: pt-BR-FranciscaNeural|+2Hz|+0%');
    if (vozesEmUso().has(voz)) return toast('Esta voz já está em uso');
  }
  cadastro.escalas.push({ id: novoId('esc'), personagem_id: d.personagem_id, perfil_id: d.perfil_id, voz_id: voz });
  if (salvarCadastro()) { ev.target.reset(); toast('Escala adicionada', true); }
});

$('#btn-sugerir-escala').addEventListener('click', () => {
  $('#form-escala [name=voz_id]').value = alocarVozLivre(vozesEmUso());
});

$('#btn-exportar').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(cadastro, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'cadastro.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

$('#arquivo-importar').addEventListener('change', async (ev) => {
  const arquivo = ev.target.files[0];
  if (!arquivo) return;
  try {
    const dados = JSON.parse(await arquivo.text());
    const erros = validarCadastro(dados);
    if (erros.length) return toast(erros[0]);
    cadastro = { perfis: dados.perfis ?? [], personagens: dados.personagens ?? [], escalas: dados.escalas ?? [] };
    salvarCadastro();
    toast('Cadastro importado', true);
  } catch {
    toast('Arquivo inválido');
  } finally {
    ev.target.value = '';
  }
});

// ---- Fila (somente leitura de data/fila.json) ----
const BASE_DADOS_REMOTA = 'https://raw.githubusercontent.com/Project2011-KN/KronosReel/main/data/';

// Tenta a versão mais nova no GitHub; se falhar, usa a cópia local do app.
async function carregarJson(nome, padrao) {
  for (const url of [`${BASE_DADOS_REMOTA}${nome}?t=${Date.now()}`, `data/${nome}`]) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (res.ok) return await res.json();
    } catch { /* tenta a próxima fonte */ }
  }
  return padrao;
}

async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    toast('Copiado', true);
  } catch {
    toast('Não foi possível copiar');
  }
}

async function renderFila() {
  const fila = await carregarJson('fila.json', []);
  const box = $('#lista-fila');
  box.innerHTML = '';
  if (!fila.length) {
    box.innerHTML = '<div class="card"><p class="ajuda">Nenhum vídeo produzido ainda.</p></div>';
    return;
  }
  for (const v of fila) {
    const card = document.createElement('article');
    card.className = 'card video';
    const titulo = document.createElement('h2');
    titulo.textContent = v.titulo;
    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.textContent = `${v.plataforma} · ${v.perfil} · ${v.duracao_seg}s · ${v.status} · ${v.data_ref}`;
    const legenda = document.createElement('pre');
    legenda.textContent = `${v.legenda}\n\n${(v.hashtags ?? []).join(' ')}`;
    const arq = document.createElement('div');
    arq.className = 'ajuda';
    arq.textContent = `Arquivo: ${v.arquivo}`;
    const linha = document.createElement('div');
    linha.className = 'linha';
    const b1 = Object.assign(document.createElement('button'), { className: 'sec', type: 'button', textContent: 'Copiar legenda' });
    b1.addEventListener('click', () => copiar(legenda.textContent));
    const b2 = Object.assign(document.createElement('button'), { className: 'sec', type: 'button', textContent: 'Copiar hashtags' });
    b2.addEventListener('click', () => copiar((v.hashtags ?? []).join(' ')));
    linha.append(b1, b2);
    card.append(titulo, meta, legenda, arq, linha);
    box.append(card);
  }
}

// ---- Meta diária e receita ----
async function renderMeta() {
  const c = await carregarJson('controle.json', null);
  const seg = c?.segundos_acumulados ?? 0;
  const pct = percentualMeta(seg);
  $('#barra-meta').style.width = `${pct}%`;
  $('#texto-meta').textContent = c
    ? `${seg} de 7200 s (${pct}%) em ${c.data_ref}. Restam ${segundosRestantes(seg)} s. ${c.status === 'META_CONCLUIDA' ? 'Meta concluída.' : ''}`
    : 'Sem execuções registradas ainda.';
  $('#status-meta').textContent = `${pct}% da meta`;
}

async function renderReceita() {
  const reais = await carregarJson('receita.json', []);
  const todas = [...reais, ...receitaManual];
  const mes = dataBRT().slice(0, 7);
  const total = receitaMensal(todas, mes);
  $('#total-receita').textContent = `R$ ${total.toFixed(2)} em ${mes}`;
  $('#barra-receita').style.width = `${Math.min(100, (total / META_RECEITA_BRL_MES) * 100)}%`;
  $('#sem-receita').style.display = todas.length ? 'none' : '';

  const lr = $('#lista-receita'); lr.innerHTML = '';
  receitaManual.forEach((r, i) => lr.append(itemLista(
    `${r.data_ref} · R$ ${Number(r.valor_brl).toFixed(2)} · ${r.descricao || 'manual'}`,
    () => { receitaManual.splice(i, 1); gravarStorage(CHAVE_RECEITA, receitaManual); renderReceita(); },
  )));
}

$('#form-receita').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const d = Object.fromEntries(new FormData(ev.target));
  const valor = Number(d.valor_brl);
  if (!Number.isFinite(valor) || valor < 0) return toast('Valor inválido');
  receitaManual.push({ data_ref: d.data_ref, valor_brl: valor, origem: 'manual', descricao: (d.descricao || '').trim() });
  gravarStorage(CHAVE_RECEITA, receitaManual);
  ev.target.reset();
  toast('Lançamento registrado', true);
  renderReceita();
});

// ---- Navegação ----
const telas = {
  'tela-fila': renderFila,
  'tela-progresso': renderMeta,
  'tela-receita': renderReceita,
};
document.querySelectorAll('.menu-inferior button').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.tela').forEach((s) => s.classList.toggle('ativa', s.id === b.dataset.tela));
  document.querySelectorAll('.menu-inferior button').forEach((x) => x.classList.toggle('ativa', x === b));
  telas[b.dataset.tela]?.();
}));

renderCadastro();
renderMeta();
