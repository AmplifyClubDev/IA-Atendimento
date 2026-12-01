// Ponto de partida: lê a rota depois do "#" e desenha a página.
import { html, render, useState, useEffect } from '../vendor/preact-htm.js';
import { Layout, useDados } from './ui.js';
import { InicioPage } from './pages/Inicio.js';
import { AoVivoPage } from './pages/AoVivo.js';
import { DiaPage } from './pages/Dia.js';
import { MaquinaPage, piorEstado } from './pages/Maquina.js';
import { AtendimentoPage } from './pages/Atendimento.js';
import { RetencaoPage } from './pages/Retencao.js';
import { AgenciadosPage } from './pages/Agenciados.js';
import { ReguaPage } from './pages/Regua.js';

const PAGINAS = {
  '#/': InicioPage, '#/aovivo': AoVivoPage, '#/maquina': MaquinaPage, '#/atendimento': AtendimentoPage,
  '#/retencao': RetencaoPage, '#/regua': ReguaPage, '#/agenciados': AgenciadosPage,
};

function App() {
  const [rota, setRota] = useState(location.hash || '#/');
  useEffect(() => { const f = () => setRota(location.hash || '#/'); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const saude = useDados('/api/saude', 60);
  const dia = rota.match(/^#\/dia\/(\d{4}-\d{2}-\d{2})$/);
  const Pagina = dia ? DiaPage : PAGINAS[rota] || InicioPage;
  const ativa = dia ? '#/' : PAGINAS[rota] ? rota : '#/';
  return html`<${Layout} rota=${ativa} alerta=${piorEstado(saude.dados)}>
    <${Pagina} key=${rota} saude=${saude} dia=${dia ? dia[1] : null} />
  </${Layout}>`;
}

render(html`<${App} />`, document.getElementById('app'));
