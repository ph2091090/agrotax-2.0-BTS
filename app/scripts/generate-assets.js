const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const raiz = path.resolve(__dirname, '..');
const fonte = path.join(raiz, 'assets/icons/agrotaxicon.png');
const tabelaCrc = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) c = tabelaCrc[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function bloco(tipo, dados) {
  const cabecalho = Buffer.alloc(8);
  cabecalho.writeUInt32BE(dados.length, 0);
  cabecalho.write(tipo, 4, 4, 'ascii');
  const corpo = Buffer.concat([cabecalho.subarray(4), dados]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(corpo), 0);
  return Buffer.concat([cabecalho, dados, crc]);
}

function png(largura, altura, pixel) {
  const linha = largura * 4;
  const bruto = Buffer.alloc((linha + 1) * altura);
  for (let y = 0; y < altura; y++) {
    const inicio = y * (linha + 1);
    bruto[inicio] = 0;
    for (let x = 0; x < largura; x++) {
      const c = pixel(x, y, largura, altura);
      const p = inicio + 1 + x * 4;
      bruto[p] = c[0]; bruto[p + 1] = c[1]; bruto[p + 2] = c[2]; bruto[p + 3] = c[3];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largura, 0);
  ihdr.writeUInt32BE(altura, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    bloco('IHDR', ihdr),
    bloco('IDAT', zlib.deflateSync(bruto, { level: 9 })),
    bloco('IEND', Buffer.alloc(0)),
  ]);
}

function pngDeImagem(imagem) {
  const { largura, altura, dados } = imagem;
  const linha = largura * 4;
  const bruto = Buffer.alloc((linha + 1) * altura);
  for (let y = 0; y < altura; y++) {
    const inicio = y * (linha + 1);
    bruto[inicio] = 0;
    dados.copy(bruto, inicio + 1, y * linha, y * linha + linha);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largura, 0);
  ihdr.writeUInt32BE(altura, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    bloco('IHDR', ihdr),
    bloco('IDAT', zlib.deflateSync(bruto, { level: 9 })),
    bloco('IEND', Buffer.alloc(0)),
  ]);
}

function lerPng(arquivo) {
  const buffer = fs.readFileSync(arquivo);
  const assinatura = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < assinatura.length; i++) {
    if (buffer[i] !== assinatura[i]) throw new Error('PNG inválido: ' + arquivo);
  }
  let pos = 8;
  let largura = 0, altura = 0, profundidade = 0, tipoCor = 0, entrelacado = 0;
  const idat = [];
  while (pos + 8 <= buffer.length) {
    const comprimento = buffer.readUInt32BE(pos);
    const tipo = buffer.toString('ascii', pos + 4, pos + 8);
    const dados = buffer.subarray(pos + 8, pos + 8 + comprimento);
    pos += 12 + comprimento;
    if (tipo === 'IHDR') {
      largura = dados.readUInt32BE(0);
      altura = dados.readUInt32BE(4);
      profundidade = dados[8];
      tipoCor = dados[9];
      entrelacado = dados[12];
    } else if (tipo === 'IDAT') {
      idat.push(dados);
    } else if (tipo === 'IEND') {
      break;
    }
  }
  if (profundidade !== 8 || entrelacado !== 0 || (tipoCor !== 6 && tipoCor !== 2)) {
    throw new Error('Formato PNG não suportado: profundidade=' + profundidade + ' tipoCor=' + tipoCor + ' entrelacado=' + entrelacado);
  }
  const canais = tipoCor === 6 ? 4 : 3;
  const bruto = zlib.inflateSync(Buffer.concat(idat));
  const passo = largura * canais;
  const dados = Buffer.alloc(largura * altura * 4);
  const anterior = Buffer.alloc(passo);
  let rp = 0;
  for (let y = 0; y < altura; y++) {
    const filtro = bruto[rp++];
    const linha = bruto.subarray(rp, rp + passo);
    rp += passo;
    const atual = Buffer.alloc(passo);
    for (let i = 0; i < passo; i++) {
      const a = i >= canais ? atual[i - canais] : 0;
      const b = anterior[i];
      const c = i >= canais ? anterior[i - canais] : 0;
      let v = linha[i];
      if (filtro === 1) v = (v + a) & 255;
      else if (filtro === 2) v = (v + b) & 255;
      else if (filtro === 3) v = (v + ((a + b) >> 1)) & 255;
      else if (filtro === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v = (v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255;
      } else if (filtro !== 0) {
        throw new Error('Filtro PNG desconhecido: ' + filtro);
      }
      atual[i] = v;
    }
    for (let x = 0; x < largura; x++) {
      const origem = x * canais;
      const destino = (y * largura + x) * 4;
      dados[destino] = atual[origem];
      dados[destino + 1] = atual[origem + 1];
      dados[destino + 2] = atual[origem + 2];
      dados[destino + 3] = canais === 4 ? atual[origem + 3] : 255;
    }
    anterior.set(atual);
  }
  return { largura, altura, dados };
}

function redimensionar(origem, lado) {
  const { largura, altura, dados } = origem;
  const saida = Buffer.alloc(lado * lado * 4);
  for (let ty = 0; ty < lado; ty++) {
    const y0 = Math.floor((ty * altura) / lado);
    const y1 = Math.max(y0 + 1, Math.floor(((ty + 1) * altura) / lado));
    for (let tx = 0; tx < lado; tx++) {
      const x0 = Math.floor((tx * largura) / lado);
      const x1 = Math.max(x0 + 1, Math.floor(((tx + 1) * largura) / lado));
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let y = y0; y < y1 && y < altura; y++) {
        for (let x = x0; x < x1 && x < largura; x++) {
          const p = (y * largura + x) * 4;
          const alfa = dados[p + 3] / 255;
          r += dados[p] * alfa;
          g += dados[p + 1] * alfa;
          b += dados[p + 2] * alfa;
          a += alfa;
          n++;
        }
      }
      const o = (ty * lado + tx) * 4;
      if (a > 0) {
        saida[o] = Math.round(r / a);
        saida[o + 1] = Math.round(g / a);
        saida[o + 2] = Math.round(b / a);
      }
      saida[o + 3] = n ? Math.round((255 * a) / n) : 0;
    }
  }
  return { largura: lado, altura: lado, dados: saida };
}

const VERDE = [47, 143, 91];
const BRANCO = [255, 255, 255];

function arredondar(origem) {
  const { largura: t, altura, dados } = origem;
  const saida = Buffer.from(dados);
  const raio = t / 2 - 0.5;
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < t; x++) {
      const distancia = Math.hypot(x - t / 2 + 0.5, y - altura / 2 + 0.5);
      const cobertura = Math.max(0, Math.min(1, raio - distancia + 0.5));
      const p = (y * t + x) * 4;
      saida[p + 3] = Math.round(saida[p + 3] * cobertura);
    }
  }
  return { largura: t, altura, dados: saida };
}

function brotoBranco(origem) {
  const { largura, altura, dados } = origem;
  const saida = Buffer.alloc(largura * altura * 4);
  for (let i = 0; i < largura * altura; i++) {
    const p = i * 4;
    const alfaBase = dados[p + 3] / 255;
    const vermelho = Math.max(0, Math.min(1, (dados[p] - VERDE[0]) / (255 - VERDE[0])));
    const alfa = Math.round(255 * vermelho * alfaBase);
    if (alfa > 0) {
      saida[p] = BRANCO[0];
      saida[p + 1] = BRANCO[1];
      saida[p + 2] = BRANCO[2];
      saida[p + 3] = alfa;
    }
  }
  return { largura, altura, dados: saida };
}

function corSolida(lado, cor) {
  const dados = Buffer.alloc(lado * lado * 4);
  for (let i = 0; i < lado * lado; i++) {
    const p = i * 4;
    dados[p] = cor[0];
    dados[p + 1] = cor[1];
    dados[p + 2] = cor[2];
    dados[p + 3] = 255;
  }
  return { largura: lado, altura: lado, dados };
}

function dentroRetanguloArredondado(x, y, t, raio) {
  const rx = Math.min(Math.max(x, raio), t - raio);
  const ry = Math.min(Math.max(y, raio), t - raio);
  const dx = x - rx, dy = y - ry;
  return dx * dx + dy * dy <= raio * raio;
}

function dentroElipse(x, y, cx, cy, rx, ry, angulo) {
  const c = Math.cos(angulo), s = Math.sin(angulo);
  const dx = x - cx, dy = y - cy;
  const lx = dx * c + dy * s, ly = -dx * s + dy * c;
  return (lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) <= 1;
}

function broto(x, y, t, escala = 1) {
  const cx = t / 2;
  const cy = t * 0.52;
  const espessura = t * 0.026 * escala;
  const haste = Math.abs(x - cx) <= espessura && y >= cy - t * 0.12 && y <= t * 0.74;
  const folhaEsq = dentroElipse(x, y, cx - t * 0.105, cy + t * 0.02, t * 0.135 * escala, t * 0.062 * escala, -0.55);
  const folhaDir = dentroElipse(x, y, cx + t * 0.105, cy - t * 0.055, t * 0.135 * escala, t * 0.062 * escala, 0.55);
  return haste || folhaEsq || folhaDir;
}

function splash(t) {
  return png(t, t, (x, y) => {
    const raio = Math.min(t * 0.12, 180);
    const dentro = dentroRetanguloArredondado(x - t * 0.36, y - t * 0.34, t * 0.28, raio);
    if (dentro && broto(x - t * 0.36, y - t * 0.34, t * 0.28)) return [...BRANCO, 255];
    return [...VERDE, 255];
  });
}

function ico(tamanhos) {
  const cabecalho = Buffer.alloc(6);
  cabecalho.writeUInt16LE(0, 0);
  cabecalho.writeUInt16LE(1, 2);
  cabecalho.writeUInt16LE(tamanhos.length, 4);
  let offset = 6 + tamanhos.length * 16;
  const entradas = [];
  const imagens = [];
  for (const t of tamanhos) {
    const dados = pngDeImagem(redimensionar(origem, t));
    const entrada = Buffer.alloc(16);
    entrada[0] = t >= 256 ? 0 : t;
    entrada[1] = t >= 256 ? 0 : t;
    entrada[2] = 0; entrada[3] = 0;
    entrada.writeUInt16LE(1, 4);
    entrada.writeUInt16LE(32, 6);
    entrada.writeUInt32LE(dados.length, 8);
    entrada.writeUInt32LE(offset, 12);
    entradas.push(entrada);
    imagens.push(dados);
    offset += dados.length;
  }
  return Buffer.concat([cabecalho, ...entradas, ...imagens]);
}

function salvar(arquivo, dados) {
  const destino = path.join(raiz, arquivo);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, dados);
  console.log('  ' + arquivo + ' (' + Math.round(dados.length / 1024) + ' KB)');
}

const origem = lerPng(fonte);
const tamanhosIco = [16, 24, 32, 48, 64, 128, 256];

console.log('[agrotax] Gerando identidade visual a partir de assets/icons/agrotaxicon.png.');
salvar('assets/branding/agrotax-icon-1024.png', pngDeImagem(redimensionar(origem, 1024)));
salvar('assets/branding/agrotax-icon-512.png', pngDeImagem(redimensionar(origem, 512)));
salvar('assets/branding/agrotax-tray.png', pngDeImagem(redimensionar(origem, 32)));
salvar('assets/icons/agrotax.ico', ico(tamanhosIco));
salvar('assets/icons/agrotaxicon', ico(tamanhosIco));
for (const t of [16, 32, 48, 64, 128, 256, 512]) {
  salvar(`assets/linux/${t}x${t}.png`, pngDeImagem(redimensionar(origem, t)));
}
salvar('assets/splash/agrotax-splash.png', splash(1600));

const res = 'android/app/src/main/res';
const densidades = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
for (const [densidade, t] of Object.entries(densidades)) {
  salvar(`${res}/mipmap-${densidade}/ic_launcher.png`, pngDeImagem(redimensionar(origem, t)));
  salvar(`${res}/mipmap-${densidade}/ic_launcher_round.png`, pngDeImagem(arredondar(redimensionar(origem, t))));
}
const adaptativas = { mdpi: 108, hdpi: 162, xhdpi: 216, xxhdpi: 324, xxxhdpi: 432 };
for (const [densidade, t] of Object.entries(adaptativas)) {
  salvar(`${res}/mipmap-${densidade}/ic_launcher_foreground.png`, pngDeImagem(brotoBranco(redimensionar(origem, t))));
  salvar(`${res}/mipmap-${densidade}/ic_launcher_background.png`, pngDeImagem(corSolida(t, VERDE)));
}
salvar(`${res}/drawable/splash.png`, splash(2732));
salvar('shared/web/mobile/splash.png', splash(600));
console.log('[agrotax] Assets concluídos.');
