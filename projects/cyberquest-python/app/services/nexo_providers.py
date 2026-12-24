"""Optional model providers. Only an explicitly configured local model is used."""
from dataclasses import dataclass, field
import os
from typing import Protocol

import httpx


@dataclass(frozen=True)
class ProviderSettings:
    kind: str
    model: str
    api_key: str = field(repr=False)


def settings():
    return ProviderSettings(
        os.getenv('CYBERQUEST_NEXO_PROVIDER', 'ollama').strip().lower(),
        os.getenv('CYBERQUEST_NEXO_MODEL', '').strip(),
        os.getenv('CYBERQUEST_NEXO_API_KEY', '').strip(),
    )


class AIProvider(Protocol):
    def reply(self, messages: list[dict[str, str]]) -> str: ...


@dataclass(frozen=True)
class OllamaProvider:
    model: str

    def reply(self, messages):
        with httpx.Client(timeout=httpx.Timeout(50, connect=2), trust_env=False) as client:
            response = client.post('http://127.0.0.1:11434/api/chat',
                                   json={'model': self.model, 'messages': messages, 'stream': False,
                                         'options': {'num_predict': 450}})
            response.raise_for_status()
            return response.json()['message']['content'].strip()[:5000]


def configured_provider() -> AIProvider | None:
    config = settings()
    if config.kind == 'ollama' and config.model:
        return OllamaProvider(config.model)
    return None
