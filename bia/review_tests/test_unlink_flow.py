from pathlib import Path
import sys
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parent / 'apoio'))
from test_regressao41 import eligible, say, settle
import unlink_flow
unlink_flow.install()

class UnlinkFlowTests(unittest.TestCase):
    def failed(self, code='16004005'):
        asked=say('Pode mandar',eligible('@synthetic')['state'])
        effect=next(e for e in asked['effects'] if e['operation']=='invite')
        return settle(asked['state'],effect,'failed',confirmed=False,reason='invitation_rejected',
                      evidence={'upstream_code':code,'http_status':422,'post_attempted':True,'create_accepted':False})
    def test_exact_rejection_sends_template_without_new_invite(self):
        result=self.failed()
        self.assertEqual(result['reply'],unlink_flow.NOTICE)
        self.assertEqual(result['state']['cycle']['unlink_recovery']['stage'],'template')
        self.assertFalse(result['effects'])
    def test_other_errors_do_not_trigger_template(self):
        for code in ['16004004','16004005x',None]:
            self.assertNotEqual(self.failed(code)['reply'],unlink_flow.NOTICE)
    def test_response_then_two_buttons_and_wait(self):
        result=say('Oi',self.failed()['state'])
        self.assertEqual(result['buttons'],unlink_flow.BUTTONS)
        waiting=say('Ainda não',result['state'])
        self.assertFalse(waiting['effects'])
        self.assertIn('aguardar',waiting['reply'])
    def test_unlink_confirmation_only_reads_preserves_receipt(self):
        failed=self.failed(); choice=say('Oi',failed['state'])
        result=say('Já me desvinculei',choice['state'])
        self.assertTrue(result['effects'])
        self.assertTrue(all(e['operation']!='invite' for e in result['effects']))
        self.assertNotEqual(result['state']['cycle']['id'],failed['state']['cycle']['id'])
        archived=result['state']['closed_cycles'][-1]
        self.assertEqual(archived['real_operations']['invite'],failed['state']['cycle']['real_operations']['invite'])
    def test_no_send_on_repeated_settlement(self):
        result=self.failed(); state=result['state']
        effect=next(e for e in state['effects'].values() if e['operation']=='invite')
        repeated=settle(state,effect,'failed',confirmed=False,reason='invitation_rejected',
            evidence={'upstream_code':'16004005','http_status':422,'post_attempted':True,'create_accepted':False})
        self.assertFalse(repeated['reply'])
    def test_template_transport_preserves_fence_and_payload(self):
        from transport import ChatwootTransport
        from test_real_journey import GATE
        from unittest.mock import patch
        event={'provider':'chatwoot','account_id':'1','inbox_id':'3','conversation_id':'123',
               'sender_phone':GATE['phone'],'message_id':'777','text':'Oi','message_type':'incoming',
               'private':False}
        calls=[]
        def http(**kwargs):
            calls.append(kwargs)
            return {'id':123}
        adapter=ChatwootTransport('https://chat.example.com','test-token',GATE,http=http)
        with patch('transport.allow_inbound',return_value=True), patch.object(ChatwootTransport,'_read_target',return_value=True):
            blocked=adapter.send_reply(event,unlink_flow.NOTICE,[],'test:unlink',before_write=lambda:False)
            self.assertEqual(blocked['status'],'failed');self.assertFalse(calls)
            sent=adapter.send_reply(event,unlink_flow.NOTICE,[],'test:unlink',before_write=lambda:True)
            self.assertEqual(sent['status'],'accepted')
        self.assertEqual(len(calls),1)
        self.assertEqual(calls[0]['json_body']['template_params']['name'],'desvincular_conta')
        self.assertIs(adapter.http,http)
    def test_fresh_checks_do_not_reuse_old_invite_authorization(self):
        choice=say('Oi',self.failed()['state'])
        restarted=say('Já me desvinculei',choice['state'])
        precheck=next(e for e in restarted['effects'] if e['operation']=='precheck')
        checked=settle(restarted['state'],precheck,'eligible')
        self.assertFalse(any(e['operation']=='invite' for e in checked['effects']))
        self.assertNotIn('invite_consent',checked['state']['cycle'])

if __name__=='__main__': unittest.main()
