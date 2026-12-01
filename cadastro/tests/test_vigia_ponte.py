"""Vigia das pontes: avisos de queda, renovação sozinha e login (25/11/2026)."""


def test_ready_sem_prova_nao_promete_recuperacao_com_ou_sem_intervencao():
    from vigia_ponte import VigiaPonte
    for intervencao in (False, True):
        alertas = []
        estados = iter(["browser_closed", "browser_closed", "ready"])
        vigia = VigiaPonte("t" * 40, lambda assunto, texto, **visual: alertas.append((assunto, texto, visual)),
                           nome="Pré-validação", painel="https://cadastro/operacao",
                           ler=lambda token: {"status": next(estados)}, ler_precisa=lambda: intervencao)
        for agora in (1000, 1300, 1600):
            vigia.checar(agora=agora)
        assunto, texto, visual = alertas[-1]
        assert "voltou ao estado pronto" in assunto
        assert visual["titulo"] == "Ponte voltou ao estado pronto"
        assert "renovou sozinha" not in assunto + visual["titulo"]
        assert "atendimento normalizado" not in assunto + visual["titulo"]
        assert "não comprova" in texto
        if intervencao:
            passos = " ".join(alertas[0][2]["passos"])
            assert "diagnóstico" in passos
            assert "1 minuto" not in passos
            assert "abre direto" not in passos


def _vigia(respostas, precisa=None, **kw):
    from vigia_ponte import VigiaPonte
    respostas, alertas = iter(respostas), []
    vigia = VigiaPonte("t" * 40, lambda assunto, texto, **visual: alertas.append((assunto, visual.get("botao"))),
                       nome="Pré-validação", painel="https://cadastro/operacao", ler=lambda token: {"status": next(respostas)},
                       ler_precisa=lambda: precisa, **kw)
    return vigia, alertas


def test_vigia_avisa_quando_a_ponte_pede_login_e_quando_volta():
    vigia, alertas = _vigia(["ready", "human_login_required", "human_login_required", "human_login_required", "busy",
                             "ready", "ready"], precisa=True)
    resultados = [vigia.checar(agora=1000 + 300 * i) for i in range(7)]
    assert resultados == ["ok", "caida", "alertado", "caida", "caida", "ok", "ok"]  # "busy" com login pendente segue caída
    assert alertas[0][0].startswith("🔴 Ponte do TikTok (Pré-validação) pediu login")
    assert alertas[0][1] == ("Abrir painel de login", "https://cadastro/operacao")
    assert alertas[1][0] == "✅ Ponte do TikTok (Pré-validação) voltou ao estado pronto" and len(alertas) == 2


def test_vigia_so_informa_quando_a_ponte_renova_sozinha():
    """25/11/2026: a ponte caiu e voltou sozinha: um aviso só, sem botão."""
    vigia, alertas = _vigia(["ready", "login_required", "login_required", "login_required", "ready"], precisa=False)
    resultados = [vigia.checar(agora=1000 + 300 * i) for i in range(5)]
    assert resultados == ["ok", "caida", "renovando", "renovando", "ok"]
    assert len(alertas) == 1 and alertas[0][1] is None
    assert alertas[0][0] == "🔄 Ponte do TikTok (Pré-validação) voltou ao estado pronto"


def test_vigia_nao_avisa_oscilacao_de_uma_leitura():
    vigia, alertas = _vigia(["ready", "login_required", "ready"], precisa=False)
    assert [vigia.checar(agora=1000 + 300 * i) for i in range(3)] == ["ok", "caida", "ok"]
    assert alertas == []


def test_vigia_manda_o_botao_se_nao_voltar_em_45_min():
    vigia, alertas = _vigia(["login_required"] * 10 + ["ready"], precisa=None)
    resultados = [vigia.checar(agora=1000 + 300 * i) for i in range(11)]
    assert resultados[:9] == ["caida"] + ["renovando"] * 8
    assert resultados[9:] == ["alertado", "ok"]
    assert alertas[0][0].startswith("🔴 Ponte do TikTok (Pré-validação) não voltou sozinha")
    assert alertas[0][1] == ("Abrir painel de login", "https://cadastro/operacao")
    assert alertas[1][0] == "✅ Ponte do TikTok (Pré-validação) voltou ao estado pronto" and len(alertas) == 2


def test_le_precisa_login_do_health_publico():
    import threading
    from http.server import BaseHTTPRequestHandler, HTTPServer
    from pontes import ler_precisa_login
    corpos = iter([b'{"ok":true,"precisa_login":true}', b'{"ok":true}', b'nao e json'])

    class H(BaseHTTPRequestHandler):
        def do_GET(self):
            corpo = next(corpos)
            self.send_response(200)
            self.end_headers()
            self.wfile.write(corpo)

        def log_message(self, *a):
            pass
    servidor = HTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=servidor.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{servidor.server_address[1]}"
    try:
        assert [ler_precisa_login(base, timeout=5) for _ in range(3)] == [True, None, None]
    finally:
        servidor.shutdown()


def test_vigia_avisa_ponte_em_preparing_parada_no_login():
    """25/11: a Partner Bridge ficou em "preparing" na tela de login e o vigia não avisava."""
    vigia, alertas = _vigia(["preparing", "preparing", "preparing", "ready"], precisa=True)
    resultados = [vigia.checar(agora=1000 + 300 * i) for i in range(4)]
    assert resultados == ["caida", "alertado", "caida", "ok"]
    assert alertas[0][0] == "🔴 Ponte do TikTok (Pré-validação) com falha — indeterminada"
    assert alertas[0][1] == ("Abrir diagnóstico da ponte", "https://cadastro/operacao")
    assert alertas[1][0] == "✅ Ponte do TikTok (Pré-validação) voltou ao estado pronto"


def test_vigia_nao_alarma_preparing_sem_pedido_de_login():
    vigia, alertas = _vigia(["preparing", "preparing", "busy", "ready"], precisa=False)
    assert [vigia.checar(agora=1000 + 300 * i) for i in range(4)] == ["instavel", "instavel", "instavel", "ok"]
    assert alertas == []
