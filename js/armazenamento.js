// Guarda os dados no próprio navegador (localStorage). Nada sai do aparelho.
import { limpaDados } from './nucleo.js?v=4693c19396';

const CHAVE = 'meus-gastos-v1';

export function carregar() {
  try {
    return limpaDados(JSON.parse(localStorage.getItem(CHAVE)));
  } catch {
    return limpaDados(null);
  }
}

export function salvar(dados) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(dados));
    return true;
  } catch {
    return false;
  }
}
