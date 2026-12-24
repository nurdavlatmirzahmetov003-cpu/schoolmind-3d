from typing import Literal
from fastapi import APIRouter
from pydantic import BaseModel, Field
from app.services import lab03_wifi, lab_cases, lab_device_case, lab_mail_case, lab_sessions_case, lab_social, labs

router=APIRouter(prefix='/api/labs')


@router.get('')
def catalog():
    return labs.catalog()


@router.get('/{lab_id}')
def detail(lab_id:str):
    return labs.detail(lab_id)


class Start(BaseModel):
    workbench:bool=False


@router.post('/{lab_id}/start')
def start(lab_id:str,body:Start|None=None):
    return labs.start(lab_id,workbench=bool(body and body.workbench))


class ScenarioAction(BaseModel):
    action: Literal['answer', 'decline', 'hangup', 'read', 'sender', 'link', 'verify', 'block', 'report']
    session_id: str | None = Field(default=None, pattern=r'^[a-f0-9]{32}$')


@router.post('/{lab_id}/scenario')
def scenario(lab_id: str, body: ScenarioAction):
    return lab_social.perform(lab_id, body.action, body.session_id)

class CaseAction(BaseModel):
    action: str = Field(max_length=20)
    session_id: str | None = Field(default=None, pattern=r'^[a-f0-9]{32}$')


class DeviceCaseAction(BaseModel):
    action: Literal['pin_alert', 'pin_entry', 'clear', 'compare', 'inspect', 'verify', 'revoke', 'finish']
    value: str = Field(default='', max_length=30)
    reason: str = Field(default='', max_length=240)


@router.get('/password-forge/cases/device')
def device_case():
    return lab_device_case.get_case()


@router.post('/password-forge/cases/device')
def device_case_action(body: DeviceCaseAction):
    return lab_device_case.perform(body.action, body.value, body.reason)


class MailCaseAction(BaseModel):
    action: Literal['read', 'star', 'archive', 'trash', 'headers', 'destination', 'scan', 'pin', 'verify', 'report']
    message_id: str = Field(pattern=r'^CQ-[0-9]{4}$')
    value: str = Field(default='', max_length=32)
    reason: str = Field(default='', max_length=1000)


@router.get('/password-forge/cases/mail')
def mail_case():
    return lab_mail_case.get_case()


@router.post('/password-forge/cases/mail')
def mail_case_action(body: MailCaseAction):
    return lab_mail_case.perform(body.action, body.message_id, body.value, body.reason)


class MailComposeAction(BaseModel):
    action: Literal['save', 'send', 'discard']
    recipient: str = Field(default='', max_length=20)
    subject: str = Field(default='', max_length=120)
    body: str = Field(default='', max_length=1000)


@router.post('/password-forge/cases/mail/outbox')
def mail_compose_action(body: MailComposeAction):
    return lab_mail_case.compose(body.action, body.recipient, body.subject, body.body)


class SessionCaseAction(BaseModel):
    action: Literal['inspect', 'inspect_mfa', 'pin_session', 'pin_mfa', 'advance',
                    'enroll', 'verify', 'backup', 'save_backup', 'revoke']
    value: str = Field(default='', max_length=30)
    note: str = Field(default='', max_length=250)
    actions: list[Literal['revoke', 'enable']] = Field(default_factory=list, max_length=2)


@router.get('/password-forge/cases/sessions')
def sessions_case():
    return lab_sessions_case.get_case()


@router.post('/password-forge/cases/sessions')
def sessions_case_action(body: SessionCaseAction):
    return lab_sessions_case.perform(body.action, body.value, body.note, body.actions)


class WifiCaseAction(BaseModel):
    action: Literal['scan', 'inspect', 'compare', 'pin', 'finish']
    value: str = Field(default='', max_length=32)
    note: str = Field(default='', max_length=250)


@router.get('/network-bastion/cases/wifi')
def wifi_case():
    return lab03_wifi.get_case()


@router.post('/network-bastion/cases/wifi')
def wifi_case_action(body: WifiCaseAction):
    return lab03_wifi.perform(body.action, body.value, body.note)


@router.post('/{lab_id}/cases/{case_id}')
def case_action(lab_id: str, case_id: Literal['bank', 'call', 'telegram'], body: CaseAction):
    return lab_cases.perform(lab_id, case_id, body.action, body.session_id)


class Tool(BaseModel):
    operation:Literal['open_mail','headers','read_file','browse','analyze_url','inspect_attachment','quarantine','block_domain']
    value:str=Field(min_length=1,max_length=2000)


@router.post('/{lab_id}/tool')
def tool(lab_id:str,body:Tool):
    return labs.tool(lab_id,body.operation,body.value)


class Hint(BaseModel):
    challenge:Literal['headers','trace','containment']


@router.post('/{lab_id}/hint')
def hint(lab_id:str,body:Hint):
    return labs.hint(lab_id,body.challenge)


class Findings(BaseModel):
    challenge:Literal['headers','trace','containment']
    findings:dict[str,str]=Field(max_length=6)
    session_id:str|None=Field(default=None,pattern=r'^[a-f0-9]{32}$')


@router.post('/{lab_id}/submit')
def submit(lab_id:str,body:Findings):
    if any(len(value)>5000 for value in body.findings.values()):
        from fastapi import HTTPException
        raise HTTPException(422,'Есеп мәтіні тым ұзын.')
    return labs.submit(lab_id,body.challenge,body.findings,body.session_id)


@router.get('/{lab_id}/leaderboard')
def leaderboard(lab_id:str):
    return labs.leaderboard(lab_id)
