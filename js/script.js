(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const esperar = (s) => new Promise((ok) => setTimeout(ok, s * 1000));
  const menosMovimento = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sortear = (min, max) => min + Math.random() * (max - min);

  /* ---------- Textos ---------- */
  document.querySelectorAll('[data-texto]').forEach((el) => {
    el.textContent = el.dataset.texto.split('.').reduce((obj, chave) => obj[chave], TEXTOS);
  });

  /* ---------- Troca de telas ---------- */
  function mostrar(tela, foco) {
    document.body.dataset.tela = tela;
    document.querySelectorAll('.tela').forEach((s) => {
      const ativa = s.id === 'tela-' + tela;
      s.classList.toggle('ativa', ativa);
      s.inert = !ativa;
      if (ativa) s.scrollTop = 0;
    });
    if (foco) setTimeout(() => $(foco).focus({ preventScroll: true }), 60);
  }

  /* ---------- Colaboradores ---------- */
  const normalizar = (texto) => String(texto ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  let lista = null;
  async function carregarLista() {
    if (lista) return lista;
    const resposta = await fetch(`${CONFIG.arquivoColaboradores}?v=${Date.now()}`, { cache: 'no-store' });
    if (!resposta.ok) throw new Error(`${CONFIG.arquivoColaboradores}: HTTP ${resposta.status}`);
    const dados = JSON.parse((await resposta.text()).replace(/^\uFEFF/, ''));
    if (!Array.isArray(dados)) throw new Error('O arquivo de colaboradores precisa ser uma lista: [ {...}, {...} ]');
    lista = dados.filter((p) => p && normalizar(p.nome));
    return lista;
  }

  /*
   * 1º nome ou apelido idêntico; 2º nome incompleto ("Ana" ou "Ana Souza" acham "Ana Exemplo Souza");
   * 3º nome completo digitado por quem foi cadastrado só com o primeiro nome.
   */
  function procurar(pessoas, digitado) {
    const alvo = normalizar(digitado);
    if (!alvo) return [];
    const nomes = (p) => [p.nome, ...[].concat(p.apelidos ?? [])].map(normalizar).filter(Boolean);

    const iguais = pessoas.filter((p) => nomes(p).includes(alvo));
    if (iguais.length) return iguais;

    const partes = alvo.split(' ');
    const parciais = pessoas.filter((p) => {
      const cadastro = normalizar(p.nome).split(' ');
      return cadastro[0] === partes[0] && partes.every((parte) => cadastro.includes(parte));
    });
    if (parciais.length) return parciais;

    return pessoas.filter((p) => normalizar(p.nome) === partes[0]);
  }

  /* ---------- Abertura ---------- */
  let etapaAbertura = 0;
  const abertura = $('tela-abertura');

  async function abrirEnvelope() {
    if (etapaAbertura) return;
    etapaAbertura = 1;
    $('envelope').disabled = true;
    if (CONFIG.musica.iniciarLigada) alternarMusica(true);
    abertura.classList.add('abrindo');
    animarAnel();
    await esperar(CONFIG.abertura.cartao);
    if (etapaAbertura !== 1) return;
    if (CONFIG.abertura.usarVideo && !menosMovimento && await tocarAbertura()) {
      if (etapaAbertura === 1) terminarAbertura(true);
      return;
    }
    if (etapaAbertura !== 1) return;
    abertura.classList.add('mostra-familia');
    await esperar(CONFIG.abertura.familia);
    if (etapaAbertura === 1) terminarAbertura();
  }

  /* Vídeo da abertura: escolhe a versão em pé ou deitada conforme a tela */
  const cena = $('video-abertura');
  function prepararAbertura() {
    const v = CONFIG.abertura.video || {};
    const caminho = innerWidth / innerHeight >= 0.8 ? v.horizontal || v.vertical : v.vertical || v.horizontal;
    if (!CONFIG.abertura.usarVideo || menosMovimento || !caminho) return;
    cena.src = caminho;
    cena.preload = 'auto';
    cena.load();
  }
  function tocarAbertura() {
    if (!cena.getAttribute('src') || cena.error) return Promise.resolve(false);
    return new Promise((fim) => {
      let limite = 0;
      const encerrar = (ok) => {
        clearTimeout(limite);
        cena.onplaying = cena.onended = cena.onerror = cena.ontimeupdate = null;
        if (!ok) { cena.pause(); abertura.classList.remove('mostra-video'); }
        fim(ok);
      };
      const vigiar = (s) => { clearTimeout(limite); limite = setTimeout(() => encerrar(false), s * 1000); };
      cena.onplaying = () => abertura.classList.add('mostra-video');
      cena.ontimeupdate = () => vigiar(5);   // se travar no meio, segue sem o vídeo
      cena.onended = () => encerrar(true);
      cena.onerror = () => encerrar(false);
      vigiar(4);
      cena.muted = true;
      cena.play().catch(() => encerrar(false));
    });
  }

  function terminarAbertura(daCarta) {
    if (etapaAbertura === 2) return;
    etapaAbertura = 2;
    document.body.classList.toggle('da-carta', daCarta === true);
    if (daCarta !== true) cena.pause();
    mostrar('identificacao', 'titulo-id');
  }

  /* ---------- Busca ---------- */
  function tocarVideo() {
    prepararVideo();
    const video = $('video-kobyte');
    const pausouMusica = CONFIG.video.comSom && audio && !audio.paused;
    if (pausouMusica) audio.pause();
    return new Promise((fim) => {
      let comecou = false;
      const encerrar = (ok) => { clearTimeout(limite); if (pausouMusica) audio.play().catch(() => {}); video.onended = video.onerror = video.onplaying = null; fim(ok); };
      const limite = setTimeout(() => { if (!comecou) encerrar(false); }, CONFIG.video.esperaMaxima * 1000);
      video.onplaying = () => {
        comecou = true;
        video.hidden = false;
        $('busca-reserva').hidden = true;
        iniciarFrases(Number.isFinite(video.duration) ? video.duration : CONFIG.video.duracaoReserva);
      };
      video.onended = () => encerrar(true);
      video.onerror = () => encerrar(false);
      video.currentTime = 0;
      video.muted = !CONFIG.video.comSom;
      video.play().catch(() => {
        if (video.error) return encerrar(false);
        video.muted = true;
        video.play().catch(() => encerrar(false));
      });
    });
  }

  let relogioFrases = 0;
  function iniciarFrases(duracao) {
    clearInterval(relogioFrases);
    const frase = $('busca-frase');
    const luzes = [...$('cordao').children];
    const inicio = performance.now();
    let atual = -1;
    const passo = () => {
      const p = Math.min(1, (performance.now() - inicio) / (duracao * 1000));
      const n = Math.min(TEXTOS.busca.length - 1, Math.floor(p * TEXTOS.busca.length));
      if (n !== atual) {
        atual = n;
        frase.textContent = TEXTOS.busca[n];
        frase.classList.remove('troca'); void frase.offsetWidth; frase.classList.add('troca');
      }
      luzes.forEach((luz, i) => luz.classList.toggle('acesa', (i + 1) / luzes.length <= p + 0.04));
      if (p === 1) clearInterval(relogioFrases);
    };
    passo();
    relogioFrases = setInterval(passo, 120);
  }

  let videoDisponivel = null;
  function prepararVideo() {
    const video = $('video-kobyte');
    if (video.getAttribute('src')) return;
    video.onerror = () => { videoDisponivel = false; };
    video.src = CONFIG.video.caminho;
    video.preload = 'auto';
    video.load();
  }

  async function animacaoDeBusca() {
    $('video-kobyte').hidden = true;
    $('busca-reserva').hidden = false;
    $('busca-frase').textContent = TEXTOS.busca[0];
    clearInterval(relogioFrases);
    [...$('cordao').children].forEach((luz) => luz.classList.remove('acesa'));

    if (videoDisponivel !== false) {
      if (await tocarVideo()) return;
      $('video-kobyte').pause();
      $('video-kobyte').hidden = true;
      $('busca-reserva').hidden = false;
    }
    iniciarFrases(CONFIG.video.duracaoReserva);
    await esperar(CONFIG.video.duracaoReserva + 0.3);
  }

  let buscando = false;
  async function buscar(nome, escolhida) {
    if (buscando) return;
    buscando = true;
    try {

      // Tela especial: nomes em minúsculas e sem acento
      if (!escolhida && ['carlos', 'carlos eduardo'].includes(normalizar(nome))) {
        $('voltar-alerta').onclick = () => { limparFormulario(false); mostrar('identificacao', 'nome'); };
        document.activeElement?.blur();
        mostrar('busca');
        await animacaoDeBusca();
        mostrar('alerta', 'titulo-alerta');
        return;
      }

      const pessoas = escolhida ? [] : await carregarLista().catch((erro) => { console.error(erro); return null; });
      const achados = escolhida ? [escolhida] : pessoas && procurar(pessoas, nome);

      if (achados && achados.length > 1) { oferecerOpcoes(achados); return; }

      document.activeElement?.blur();
      mostrar('busca');
      await animacaoDeBusca();

      if (!achados) naoEncontrado(TEXTOS.semConexao, '');
      else if (!achados.length) naoEncontrado(TEXTOS.naoEncontrado, nome);
      else await revelar(achados[0]);
    } finally {
      buscando = false;
    }
  }

  function oferecerOpcoes(pessoas) {
    $('aviso-nome').textContent = TEXTOS.identificacao.variosNomes;
    $('opcoes').replaceChildren(...pessoas.map((pessoa) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = pessoa.nome;
      b.addEventListener('click', () => buscar(pessoa.nome, pessoa));
      return b;
    }));
    $('opcoes').hidden = false;
  }

  function limparFormulario(manterNome) {
    if (!manterNome) $('nome').value = '';
    $('aviso-nome').textContent = '';
    $('opcoes').hidden = true;
  }

  /* ---------- Resultado ---------- */
  function carregarFoto(caminho) {
    const img = $('msg-foto');
    return new Promise((fim) => {
      img.onload = () => {
        $('foto').classList.toggle('foto--deitada', img.naturalWidth > img.naturalHeight * 1.15);
        fim();
      };
      img.onerror = () => {
        if (img.dataset.padrao) return fim();
        img.dataset.padrao = '1';
        img.src = CONFIG.fotoPadrao;
      };
      delete img.dataset.padrao;
      if (!caminho) img.dataset.padrao = '1';
      img.src = caminho || CONFIG.fotoPadrao;
    });
  }

  async function revelar(pessoa) {
    const nome = pessoa.chamarDe || pessoa.nome;
    $('msg-pessoa').textContent = nome + ',';
    $('msg-pessoa').classList.toggle('nome-longo', nome.length > 11);
    $('msg-chamada').textContent = TEXTOS.mensagem.chamada;
    $('msg-texto').textContent = (pessoa.mensagem || TEXTOS.mensagem.padrao).replaceAll('{nome}', nome);
    $('msg-foto').alt = `Foto de ${nome}`;
    await Promise.race([carregarFoto(pessoa.foto), esperar(5)]);

    const tela = $('tela-mensagem');
    tela.classList.remove('aberto', 'revelado');
    mostrar('mensagem');
    await esperar(menosMovimento ? 0.2 : 1.9);
    tela.classList.add('aberto');
    if (!menosMovimento) Neve.explodir();
    await esperar(menosMovimento ? 0 : 0.75);
    tela.classList.add('revelado');
    $('msg-nome').focus({ preventScroll: true });
  }

  function naoEncontrado(textos, nome) {
    $('titulo-ops').textContent = textos.titulo;
    $('ops-piada').textContent = textos.piada;
    $('ops-convite').textContent = textos.convite;
    $('ops-procurado').textContent = nome ? TEXTOS.naoEncontrado.procurado.replace('{nome}', nome) : '';
    mostrar('nao-encontrado', 'titulo-ops');
  }

  /* ---------- Neve, brilhos e confete ---------- */
  const Neve = (() => {
    const tela = $('neve'), ctx = tela.getContext('2d');
    let L = 0, A = 0, flocos = [], confete = [], antes = 0;
    const novoFloco = (y) => {
      const z = Math.random();
      return { x: Math.random() * L, y: y ?? -10, r: 0.7 + z * z * 3, v: 14 + z * 34, f: Math.random() * 7, a: 0.25 + z * 0.6, ouro: Math.random() < 0.14 };
    };
    function ajustar() {
      const d = Math.min(devicePixelRatio || 1, 2);
      L = innerWidth; A = innerHeight;
      tela.width = L * d; tela.height = A * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      const total = Math.round(Math.min(130, 40 + (L * A) / 13000));
      flocos = Array.from({ length: total }, () => novoFloco(Math.random() * A));
    }
    function quadro(agora) {
      const dt = Math.min(0.05, (agora - antes) / 1000); antes = agora;
      ctx.clearRect(0, 0, L, A);
      for (const p of flocos) {
        p.y += p.v * dt; p.f += dt; p.x += Math.sin(p.f) * 9 * dt;
        if (p.y > A + 8) Object.assign(p, novoFloco());
        ctx.globalAlpha = p.ouro ? p.a * (0.55 + 0.45 * Math.sin(p.f * 3)) : p.a;
        ctx.fillStyle = p.ouro ? '#ffd98c' : '#f4fbfc';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
      }
      confete = confete.filter((c) => (c.vida -= dt) > 0);
      for (const c of confete) {
        c.vy += 420 * dt; c.vx *= 0.985; c.vy *= 0.985; c.x += c.vx * dt; c.y += c.vy * dt; c.g += c.vg * dt;
        ctx.save(); ctx.globalAlpha = Math.min(1, c.vida); ctx.translate(c.x, c.y); ctx.rotate(c.g);
        ctx.scale(1, Math.cos(c.g * 1.7)); ctx.fillStyle = c.cor; ctx.fillRect(-c.t / 2, -c.t / 3, c.t, c.t * 0.66); ctx.restore();
      }
      ctx.globalAlpha = 1;
      requestAnimationFrame(quadro);
    }
    function explodir() {
      const cores = ['#f6dfa4', '#d9ab53', '#eaf3f4', '#3fa3b5'];
      confete = Array.from({ length: 90 }, () => {
        const ang = sortear(-2.5, -0.64), v = sortear(260, 760);
        return { x: L / 2, y: A * 0.56, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, t: sortear(4, 10), g: sortear(0, 6), vg: sortear(-6, 6), vida: sortear(1.8, 3.4), cor: cores[Math.floor(Math.random() * 4)] };
      });
    }
    let largura = 0;
    addEventListener('resize', () => { if (innerWidth !== largura || innerHeight > A) { largura = innerWidth; ajustar(); } });
    largura = innerWidth; ajustar();
    if (!menosMovimento) requestAnimationFrame(quadro);
    return { explodir };
  })();

  /* Anel de poeira dourada ao redor do título da abertura */
  function animarAnel() {
    const tela = $('anel'), ctx = tela.getContext('2d'), T = 640, C = T / 2, raio = T * 0.41;
    tela.width = tela.height = T;
    const po = Array.from({ length: 330 }, () => ({ a: Math.random() * Math.PI * 2, d: (Math.random() + Math.random() - 1) * 34, r: sortear(0.7, 2.6), f: Math.random() * 7 }));
    const inicio = performance.now();
    const quadro = (agora) => {
      const t = (agora - inicio) / 1000;
      ctx.clearRect(0, 0, T, T);
      const cabeca = -Math.PI / 2 + Math.max(0, t - 0.8) * 2.3;
      const andado = cabeca + Math.PI / 2;
      for (let i = 0; i < 46; i++) {
        const a = cabeca - i * 0.022;
        if (a < -Math.PI / 2) break;
        ctx.globalAlpha = (1 - i / 46) ** 2; ctx.fillStyle = '#ffe9bd';
        ctx.beginPath(); ctx.arc(C + Math.cos(a) * raio, C + Math.sin(a) * raio, 3.6 * (1 - i / 50), 0, 7); ctx.fill();
      }
      for (const p of po) {
        if (p.a > andado) continue;
        const a = p.a - Math.PI / 2, atraso = (andado - p.a) % (Math.PI * 2);
        ctx.globalAlpha = (0.35 + 0.65 * Math.exp(-atraso)) * (0.6 + 0.4 * Math.sin(t * 3 + p.f));
        ctx.fillStyle = '#ffdf9e';
        ctx.beginPath(); ctx.arc(C + Math.cos(a) * (raio + p.d), C + Math.sin(a) * (raio + p.d), p.r, 0, 7); ctx.fill();
      }
      if (etapaAbertura === 1 && !menosMovimento) requestAnimationFrame(quadro);
    };
    requestAnimationFrame(quadro);
  }

  /* Pontos de luz sobre as lâmpadas das imagens (posições em %) */
  const LUZES_ARVORE = [[9.8,36.3,46],[22.2,47.0,34],[8.0,86.7,34],[41.8,60.6,46],[14.5,52.7,34],[13.1,80.9,34],[46.7,85.1,26],[20.0,31.2,46],[8.5,25.2,26],[8.7,11.4,46],[27.8,53.6,34],[1.6,17.8,26],[25.6,75.5,34],[32.2,80.1,34],[38.9,53.9,34],[26.7,67.7,46],[32.7,42.1,34],[4.4,67.1,46],[22.5,36.9,26],[2.9,53.4,26],[22.2,24.3,34],[41.8,77.6,34],[43.8,67.3,34],[5.3,41.8,34],[12.0,59.1,46],[34.9,88.2,46]];
  const LEDS_RACK = [[72.4,13.73],[75.2,13.73],[78.0,13.73],[66.0,21.07],[68.0,21.07],[70.0,21.07],[72.0,21.07],[77.6,22.13],[77.6,20.0],[72.4,26.53],[75.2,26.53],[78.0,26.53],[66.0,50.4],[68.0,50.4],[70.0,50.4],[72.0,50.4],[77.6,51.47],[77.6,49.33],[72.4,55.87],[75.2,55.87],[78.0,55.87],[72.4,80.4],[75.2,80.4],[78.0,80.4],[66.0,87.73],[68.0,87.73],[70.0,87.73],[72.0,87.73],[77.6,88.8],[77.6,86.67]];
  document.querySelectorAll('.arvore').forEach((arvore) => {
    LUZES_ARVORE.forEach(([x, y, t]) => {
      const luz = document.createElement('i');
      luz.className = 'cintila';
      luz.style.cssText = `left:${x}%;top:${y}%;--t:${t}px;animation-delay:${-sortear(0, 5).toFixed(2)}s;animation-duration:${sortear(2.6, 5).toFixed(2)}s`;
      arvore.append(luz);
    });
  });
  LEDS_RACK.forEach(([x, y], i) => {
    const led = document.createElement('i');
    led.style.cssText = `left:${x}%;top:${y}%;--cor:${['#7dffb0', '#ffd27a', '#8fe9ff'][i % 3]};animation-delay:${-sortear(0, 2).toFixed(2)}s;animation-duration:${sortear(0.5, 1.7).toFixed(2)}s`;
    $('leds').append(led);
  });
  $('cordao').append(...Array.from({ length: 12 }, () => document.createElement('i')));

  /* ---------- Música ---------- */
  let audio = null;
  function alternarMusica(ligar) {
    audio ??= Object.assign(new Audio(CONFIG.musica.caminho), { loop: true, volume: CONFIG.musica.volume });
    const marcar = (tocando) => {
      $('musica').setAttribute('aria-pressed', tocando);
      $('musica').setAttribute('aria-label', tocando ? 'Pausar música' : 'Tocar música');
    };
    if (ligar) audio.play().then(() => marcar(true)).catch(() => marcar(false));
    else { audio.pause(); marcar(false); }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && audio && !audio.paused) alternarMusica(false); });

  /* ---------- Eventos ---------- */
  $('envelope').addEventListener('click', () => {
    const pagina = document.documentElement;
    const telaCheia = pagina.requestFullscreen || pagina.webkitRequestFullscreen;
    if (telaCheia && matchMedia('(pointer: coarse)').matches) {
      Promise.resolve(telaCheia.call(pagina, { navigationUI: 'hide' })).catch(() => {});
    }
    abrirEnvelope();
  });
  $('pular').addEventListener('click', () => terminarAbertura());
  $('musica').addEventListener('click', () => alternarMusica($('musica').getAttribute('aria-pressed') !== 'true'));
  $('nome').addEventListener('input', () => limparFormulario(true));
  $('form-nome').addEventListener('submit', (e) => {
    e.preventDefault();
    const nome = $('nome').value.trim();
    if (!normalizar(nome)) {
      $('aviso-nome').textContent = TEXTOS.identificacao.nomeVazio;
      $('nome').focus();
      return;
    }
    buscar(nome);
  });
  $('tentar').addEventListener('click', () => { limparFormulario(false); mostrar('identificacao', 'nome'); });
  $('recomecar').addEventListener('click', () => { limparFormulario(false); mostrar('identificacao', 'titulo-id'); });

  /* ---------- Início ---------- */
  // Link individual opcional: index.html?nome=Pedro já traz o campo preenchido
  $('nome').value = (new URLSearchParams(location.search).get('nome') || '').slice(0, 60);
  carregarLista().catch((erro) => console.error('Não foi possível ler a lista de colaboradores.', erro));
  if (!previa()) {
    mostrar('abertura');
    // Um vídeo por vez: primeiro o da abertura, depois o do Kobyte
    addEventListener('load', () => { prepararAbertura(); setTimeout(prepararVideo, 5000); });
    if (CONFIG.abertura.abrirSozinho > 0) setTimeout(abrirEnvelope, CONFIG.abertura.abrirSozinho * 1000);
  }

  /* Atalho do painel, só neste computador: ?previa=1&nome=Pedro mostra a mensagem direto */
  function previa() {
    if (!new URLSearchParams(location.search).has('previa') || !['localhost', '127.0.0.1'].includes(location.hostname)) return false;
    etapaAbertura = 2;
    prepararVideo();
    carregarLista().then((pessoas) => {
      const alvo = normalizar($('nome').value);
      const pessoa = pessoas.find((p) => normalizar(p.nome) === alvo);
      if (pessoa) revelar(pessoa); else mostrar('identificacao');
    });
    return true;
  }
})();
