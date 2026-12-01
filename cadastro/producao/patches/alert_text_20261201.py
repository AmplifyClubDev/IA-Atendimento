"""Text-only alert correction; preserves bridge logic and unrelated image patches."""
import ast
import hashlib
import os
from pathlib import Path
import tempfile

RECOVERY = '''    def _voltou(self, agora):
        if not (self.botao_enviado or self.falhas >= self.confirmacoes):
            return
        fora = _duracao(agora - self.caida_desde)
        evidencia = self._evidencia() if hasattr(self, '_evidencia') else ''
        self.alertar(f"✅ Ponte do TikTok ({self.nome}) voltou ao estado pronto",
                     f"A ponte {self.nome} voltou ao estado pronto às {_hora(agora)}.\\n\\n"
                     f"Tempo desde a primeira falha observada: {fora}. "
                     "Isso não comprova novo login, reconexão automática nem atendimento normalizado; "
                     "a conclusão do atendimento exige verificação de ponta a ponta.\\n" + evidencia,
                     titulo="Ponte voltou ao estado pronto", selo="PONTE PRONTA", cor="#1f9d55")
'''

REPLACEMENTS = {
    'Clique no botão abaixo: a tela de login do TikTok abre direto.':
        'Abra o painel abaixo e confira o diagnóstico da ponte.',
    'Pronto: a ponte se ativa sozinha em até 1 minuto e você recebe outro aviso quando ela voltar.':
        'Acompanhe o estado no painel; estado pronto não comprova atendimento ponta a ponta.',
    'Faça o login no TikTok Shop Partner Center. Se houver opção “manter conectado”, marque.':
        'Refaça o login somente se o painel confirmar necessidade de autenticação ou verificação humana.',
    'pediu login — faça o login para liberar os leads':
        'pediu intervenção — confira autenticação e diagnóstico',
    'O TikTok encerrou a sessão da ponte ': 'Foi observada necessidade de intervenção na ponte ',
    ' e a reconexão ': '. Não há comprovação de logout nem de falha da reconexão ',
    'automática não resolveu: o TikTok está pedindo login (e-mail e senha).':
        'automática. Confira no painel se há pedido de login ou verificação humana.',
    'sem sucesso. Abra o painel para ver o que o TikTok está pedindo.':
        'sem estado pronto. Abra o painel e confira o diagnóstico antes de refazer login.',
    'Enquanto o login não for refeito': 'Enquanto a ponte não estiver pronta',
    'Abrir painel de login': 'Abrir diagnóstico da ponte',
}

def patch(path):
    original = path.read_text()
    tree = ast.parse(original)
    cls = next(n for n in tree.body if isinstance(n, ast.ClassDef) and n.name == 'VigiaPonte')
    method = next(n for n in cls.body if isinstance(n, ast.FunctionDef) and n.name == '_voltou')
    lines = original.splitlines(keepends=True)
    updated = ''.join(lines[:method.lineno - 1]) + RECOVERY + ''.join(lines[method.end_lineno:])
    for old, new in REPLACEMENTS.items():
        updated = updated.replace(old, new)
    compile(updated, str(path), 'exec')
    assert 'titulo="Ponte voltou ao estado pronto"' in updated
    assert 'renovou sozinha — nada a fazer' not in updated
    assert 'em até 1 minuto' not in updated
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as file:
        temporary = Path(file.name)
        file.write(updated.encode())
        file.flush()
        os.fsync(file.fileno())
    os.chmod(temporary, path.stat().st_mode & 511)
    os.replace(temporary, path)
    print('[alert-text-20261201] applied before=' + hashlib.sha256(original.encode()).hexdigest()
          + ' after=' + hashlib.sha256(updated.encode()).hexdigest(), flush=True)

if __name__ == '__main__':
    patch(Path('/app/vigia_ponte.py'))
