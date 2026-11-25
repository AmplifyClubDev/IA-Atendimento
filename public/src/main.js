// Ponto de partida: lê a rota depois do "#" e desenha a página.
import { html, render, useState, useEffect } from '../vendor/preact-htm.js';
import { Layout, useDados } from './ui.js';
import { InicioPage } from './pages/Inicio.js';
import { MaquinaPage, piorEstado } from './pages/Maquina.js';
import { AtendimentoPage } from './pages/Atendimento.js';
import { RetencaoPage } from './pages/Retencao.js';
import { AgenciadosPage } from './pages/Agenciados.js';

const PAGINAS = {
  '#/': InicioPage, '#/maquina': MaquinaPage, '#/atendimento': AtendimentoPage,
  '#/retencao': RetencaoPage, '#/agenciados': AgenciadosPage,
};

function App() {
  const [rota, setRota] = useState(location.hash || '#/');
  useEffect(() => { const f = () => setRota(location.hash || '#/'); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const saude = useDados('/api/saude', 60);
  const Pagina = PAGINAS[rota] || InicioPage;
  return html`<${Layout} rota=${PAGINAS[rota] ? rota : '#/'} alerta=${piorEstado(saude.dados)}><${Pagina} saude=${saude} /></${Layout}>`;
}

render(html`<${App} />`, document.getElementById('app'));
