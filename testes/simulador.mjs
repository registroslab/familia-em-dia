// Roda o Código.gs fora do Google, com planilha e serviços simulados e dados fictícios.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PASTA_GAS = path.join(RAIZ, 'apps-script');
export const DADOS = path.join(RAIZ, 'testes', 'dados.json');

/** mudou(tipo, linha, coluna): avisado a cada gravação, para os testes conferirem o que foi tocado. */
function novaAba(linhas = [], mudou = () => { }) {
  return {
    v: linhas.map(l => l.slice()),
    getLastRow() { let k = this.v.length; while (k && !this.v[k - 1].some(x => x !== '')) k--; return k; },
    getLastColumn() { return Math.max(0, ...this.v.slice(0, 1).map(r => r.length)); },
    getMaxRows: () => 1e6, getMaxColumns: () => 99, setFrozenRows() { },
    deleteRow(n) { mudou('apagar', n); this.v.splice(n - 1, 1); },
    getRange(r, c, h = 1, w = 1) {
      const s = this;
      return {
        getDisplayValues: () => Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => String((s.v[r - 1 + i] || [])[c - 1 + j] ?? ''))),
        setNumberFormat() { return this; },
        setValue(x) { mudou('celula', r, c); s.v[r - 1][c - 1] = x; return this; },
        setValues(x) {
          if (x.length !== h || x.some(l => l.length !== w)) throw new Error('setValues: tamanho diferente do intervalo');
          x.forEach((l, i) => { mudou('linha', r + i); s.v[r - 1 + i] = Array.from(l); }); return this;
        },
        clearContent() { for (let i = 0; i < h; i++) s.v[r - 1 + i] = []; return this; }
      };
    }
  };
}

/** dono: quem está olhando é o dono da planilha? props: Propriedades do script. gatilhos: [{ id, funcao }] já agendados. */
export function criarServidor({ dono = true, props = {}, gatilhos = [] } = {}) {
  const dados = JSON.parse(fs.readFileSync(DADOS, 'utf8'));
  const gravou = [], registros = [], relogio = { alterada: 1000 }, cache = {};
  // falhas de propósito: pararApos = quantas gravações dão certo antes de cair; semDrive = o Drive não responde
  const falhas = { pararApos: Infinity, semDrive: false };
  const criarAba = (nome, linhas) => novaAba(linhas, (tipo, linha, col) => { if (gravou.length >= falhas.pararApos) throw new Error('INTERROMPIDO'); relogio.alterada++; gravou.push([nome, tipo, linha, col].filter(x => x !== undefined).join(' ')); });
  const abas = Object.fromEntries(dados.map(x => [x.aba, criarAba(x.aba, x.linhas)]));
  const p = { EU_ID: 'P00001', CODIGO_LEITURA: 'codigo-de-leitura', CODIGO_EDICAO: 'codigo-de-edicao', LIVROS: 'Livro Azul | Livro Verde', ...props };
  // Drive e gatilhos de mentira, para a cópia semanal
  const noDrive = { planilha: { lixo: false } };
  const novoArquivo = o => { const id = 'arq' + Object.keys(noDrive).length; noDrive[id] = { lixo: false, ...o }; return id; };
  const arquivo = id => {
    if (!noDrive[id]) throw new Error('não existe');
    return {
      getId: () => id, isTrashed: () => noDrive[id].lixo, setTrashed(v) { noDrive[id].lixo = v; },
      makeCopy: (nome, pasta) => arquivo(novoArquivo({ nome, pasta: pasta.getId() })),
      getLastUpdated: () => { if (falhas.semDrive) throw new Error('Drive indisponível'); return new Date(relogio.alterada); }
    };
  };
  const novoGatilho = funcao => { const g = { timeBased: () => g, onWeekDay: () => g, atHour: () => g, after: () => g, create() { gatilhos.push({ id: String(900 + gatilhos.length), funcao }); } }; return g; };
  const trava = { tryLock: () => true, releaseLock() { } };
  const contexto = vm.createContext({
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getId: () => 'planilha', getSheetByName: n => abas[n] || null, insertSheet: n => (abas[n] = criarAba(n)), toast() { } }), flush() { } },
    LockService: { getDocumentLock: () => trava, getScriptLock: () => trava },
    Session: { getActiveUser: () => ({ getEmail: () => (dono ? 'dono@exemplo.com' : '') }), getEffectiveUser: () => ({ getEmail: () => 'dono@exemplo.com' }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => p[k] || null, setProperty(k, v) { p[k] = v; }, setProperties(o) { Object.assign(p, o); } }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put(k, v) { cache[k] = v; } }) },
    DriveApp: { getFileById: arquivo, getFolderById: arquivo, createFolder: nome => arquivo(novoArquivo({ nome, ehPasta: true })) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: texto => ({ texto, setMimeType() { return this; } }) },
    ScriptApp: { getProjectTriggers: () => gatilhos.map(g => ({ getUniqueId: () => g.id, getHandlerFunction: () => g.funcao })), deleteTrigger(t) { gatilhos.splice(gatilhos.findIndex(g => g.id === t.getUniqueId()), 1); }, WeekDay: { SUNDAY: 'domingo' }, newTrigger: novoGatilho },
    Utilities: {
      sleep() { }, formatDate: () => '01/01/2026 10:00:00', getUuid: () => crypto.randomUUID(), DigestAlgorithm: { SHA_256: 'sha256' },
      computeDigest: (_, s) => Array.from(new Int8Array(crypto.createHash('sha256').update(s).digest()))
    },
    Logger: { log(x) { registros.push(String(x)); } }, console
  });
  const arquivos = fs.readdirSync(PASTA_GAS).filter(f => /\.(gs|js)$/.test(f)).sort();
  arquivos.forEach(f => vm.runInContext(fs.readFileSync(path.join(PASTA_GAS, f), 'utf8'), contexto, { filename: f }));
  /** Pedido como o do aplicativo, com número próprio se não vier um. Aceita objeto ou texto cru. */
  const api = pedido => JSON.parse(contexto.doPost({ postData: { contents: typeof pedido === 'string' ? pedido : JSON.stringify({ pedido: crypto.randomUUID(), ...pedido }) } }).texto);
  return { chamar: (fn, ...args) => contexto[fn](...args), api, abas, gravou, registros, relogio, falhas, props: p, arquivos: noDrive, gatilhos };
}
