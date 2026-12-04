"""Single automation process: Chatwoot, form, data, email. No dashboard."""
from config import load_settings
from gateway import Gateway
from smtp import SmtpSender
from server import create_app as create_server
from forms import register_forms


def create_app(settings=None):
    from recovery_release import verify_release
    release = verify_release()
    import unlink_flow
    unlink_flow.install()
    settings = load_settings() if settings is None else settings
    app = create_server(settings=settings)
    app.extensions['bia_recovery_release'] = release
    print('[bia-recovery] ' + __import__('json').dumps(release, sort_keys=True), flush=True)
    settings = app.extensions['v5_settings']
    app.extensions['v5_data_gateway'] = Gateway(settings)
    app.extensions['v5_real_executor'].retention_cleanup = app.extensions['v5_data_gateway'].cleanup_retention
    app.extensions['v5_email_sender'] = SmtpSender(settings)
    register_forms(app, settings, app.extensions['v5_repository'])
    from demo_real_bridge import install as install_demo_real
    install_demo_real(app, settings)
    if settings.get('form_public_url'):
        import json
        with app.app_context():
            relinked = app.extensions['v5_form_relink_existing']()
        print(json.dumps({'original_form_handoff': relinked}, sort_keys=True))
    # No thread exists in simulated mode or without the explicit opt-in flag.
    if settings.get('tiktok_mode') == 'real' and settings.get('real_worker_enabled') is True:
        import json
        executor = app.extensions['v5_real_executor']
        print(json.dumps({'real_tiktok_preflight': executor.probe_sessions()}, sort_keys=True))
        if executor.start():
            from recovery import recover_stalled
            try:
                recovery = recover_stalled(app)
            except Exception:
                recovery = {'status': 'unconfirmed'}
            print(json.dumps({'real_qualification_recovery': recovery}, sort_keys=True))
        try:
            from agenciados_sync import instalar as instalar_coleta_agenciados
            coleta = instalar_coleta_agenciados(app, settings)
        except Exception as error:
            # Opcional: a coleta de agenciados nunca impede a Bia de subir.
            coleta = 'falhou:' + type(error).__name__
        print(json.dumps({'agenciados_coleta': coleta}, sort_keys=True))
    return app
