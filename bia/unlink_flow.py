"""Scoped 16004005 recovery. Reuses durable outbox and existing invite guards."""
from copy import deepcopy, copy
from datetime import timedelta
import engine

TEMPLATE = 'desvincular_conta'
NOTICE = ('Oii! 💙\n\nSeu perfil está vinculado a outra agência no *TikTok Shop*. '
          '\n\nComo o TikTok não permite ser vinculado por mais de uma agencia, é preciso solicitar a desvinculação da atual.'
          '\n\nVeja o vídeo de como fazer isso!😉')
QUESTION = ('Para se agenciar com a Amplify, você precisa primeiro se desvincular da outra agência no TikTok Shop. '
            'Confira as condições do seu vínculo atual.\n\nVocê já concluiu a desvinculação?')
BUTTONS = ['Já me desvinculei', 'Ainda não']

def rejected(record):
    evidence = record.get('evidence') or {}
    return (record.get('status') == 'failed' and evidence.get('upstream_code') == '16004005'
            and evidence.get('http_status') == 422 and evidence.get('post_attempted') is True
            and evidence.get('create_accepted') is False)

def install():
    import real_journey as journey
    import transport
    if getattr(journey, '_unlink_flow_installed', False):
        return
    original_resolve = journey.resolve_tiktok_result
    original_handle = journey.handle_real
    original_send = transport.ChatwootTransport.send_reply

    def resolve(session, effect_id, result, **options):
        resolved = original_resolve(session, effect_id, result, **options)
        if resolved.get('ignored'):
            return resolved
        state = resolved['state']; cycle = state.get('cycle') or {}
        effect = state.get('effects', {}).get(effect_id) or {}
        record = (cycle.get('real_operations') or {}).get('invite') or {}
        if (effect.get('operation') != 'invite' or effect.get('cycle_id') != cycle.get('id')
                or record.get('job_id') != effect_id or record.get('creator') != effect.get('creator')
                or not rejected(record) or cycle.get('unlink_recovery')):
            return resolved
        at = engine._clock(options.get('now'))
        cycle['phase'] = 'blocked'
        cycle['unlink_recovery'] = {'version': 1, 'stage': 'template', 'effect_id': effect_id,
                                    'creator': record['creator'], 'at': engine._stamp(at)}
        # Original resolver has already settled/persisted the authoritative receipt.
        return journey._finish(state, at, reply=NOTICE, buttons=[], exact=True)

    def handle(session, text, assistant_callback=None, **options):
        cycle = session.get('cycle') or {}
        pending = cycle.get('unlink_recovery') or {}
        normal = engine._normal(text).strip().rstrip('.!')
        # Respect opt-out, reset, registered creators and the existing pause handler.
        if (not pending or session.get('opt_out') or cycle.get('opt_out')
                or session.get('cadastro_situacao') == 'confirmado'
                or normal in {'parar', 'pausar', 'encerrar', 'encerrar atendimento', 'resetar', '/resetar',
                              'quero parar', 'nao quero continuar', 'reiniciar atendimento'}):
            return original_handle(session, text, assistant_callback, **options)
        state = engine._state(session); cycle = state['cycle']; pending = cycle['unlink_recovery']
        at = engine._clock(options.get('now'))
        cycle.update(status='open', last_inbound_at=engine._stamp(at), expires_at=engine._stamp(at+timedelta(hours=24)))
        engine._history(state, 'inbound', text, at)
        if pending['stage'] == 'template':
            pending['stage'] = 'choice'
            return journey._finish(state, at, reply=QUESTION, buttons=BUTTONS, exact=True)
        if normal not in {'ja me desvinculei', 'ja desvinculei', 'desvinculei',
                          'nao estou mais agenciado', 'nao estou mais agenciada'}:
            return journey._finish(state, at, reply=('Tudo bem. Vou aguardar. Quando concluir a desvinculação, '
                'toque em *Já me desvinculei* para eu conferir novamente.' if normal in {'ainda nao', 'nao'}
                else QUESTION), buttons=BUTTONS, exact=True)
        # A declaration is not provider proof. Archive the full rejected cycle;
        # fresh reads and the original reconciliation/consent guards remain mandatory.
        facts = deepcopy(cycle.get('facts') or {})
        facts['possui_agencia_declarada'] = False
        facts.pop('consentimento_convite', None)
        previous_id = cycle['id']
        cycle.update(status='closed', reason='unlink_declared_recheck', closed_at=engine._stamp(at))
        fresh = engine._open(state, at)
        fresh.update(mode='real', phase='checking', facts=facts, unlink_previous_cycle=previous_id,
                     qualification_rollout=True, relationship_check_in_form=False)
        fresh['bia_validation'] = {'version': 1, 'stage': 'complete', 'updated_at': engine._stamp(at)}
        jobs = journey._initial_checks(state, at)
        return journey._finish(state, at, reply='Obrigada por avisar! Vou conferir seu perfil e o vínculo novamente antes de seguir.',
                               buttons=[], effects=jobs, exact=True)

    def send(self, event, text, buttons, idempotency_key, **options):
        if text != NOTICE:
            return original_send(self, event, text, buttons, idempotency_key, **options)
        # Keep recipient, scope, human-control, outbox and before-write checks.
        # Use an isolated adapter copy; never mutate the shared HTTP transport.
        adapter = copy(self)
        http = self.http
        def template_http(**request):
            if request.get('method') == 'POST' and request.get('url', '').endswith('/messages'):
                payload = request.get('json_body') or {}
                payload['template_params'] = {'name': TEMPLATE, 'category': 'MARKETING',
                                              'language': 'pt_BR', 'processed_params': {}}
                request['json_body'] = payload
            return http(**request)
        adapter.http = template_http
        return original_send(adapter, event, text, buttons, idempotency_key, **options)

    journey.resolve_tiktok_result = resolve
    journey.handle_real = handle
    transport.ChatwootTransport.send_reply = send
    journey._unlink_flow_installed = True
