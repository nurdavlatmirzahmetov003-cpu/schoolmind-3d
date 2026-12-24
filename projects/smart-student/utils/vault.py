"""Деректер қорын шифрлау: AES-256-GCM (cryptography кітапханасы).

Әр құжат (профиль, бағалар, тапсырмалар, кесте, жетістіктер, баптаулар) SQLite-ке жазылар алдында
шифрланады. GCM режимі құпиялылықты да, деректің өзгертілмегенін де (аутентификация тегі) қамтамасыз етеді:
шифрланған жазбаны біреу өзгертсе немесе басқа студенттің жолына көшірсе, оқу кезінде қате шығады.

Кілт `data/vault.key` файлында сақталады (кездейсоқ 256 бит). Кілтсіз дерекқорды оқу мүмкін емес,
сондықтан кілт файлын дерекқордан бөлек резервтеңіз.
"""

import base64
import os
from pathlib import Path

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

PREFIX = "enc1:"          # шифрланған жазбаның белгісі + формат нұсқасы
KEY_FILE = "vault.key"
CIPHER_NAME = "AES-256-GCM"
NONCE_SIZE = 12


class VaultError(Exception):
    """Кілт жоқ, кілт қате немесе жазба бүлінген."""


def key_path(data_dir):
    return Path(data_dir) / KEY_FILE


def key_exists(data_dir):
    return key_path(data_dir).exists()


def load_key(data_dir, create=False):
    """Кілтті оқиды. create=True болса және файл жоқ болса, жаңа кездейсоқ кілт жасайды."""
    path = key_path(data_dir)
    if path.exists():
        try:
            key = base64.urlsafe_b64decode(path.read_text(encoding="ascii").strip())
        except (OSError, ValueError) as error:
            raise VaultError("Шифрлау кілті (data/vault.key) оқылмады.") from error
        if len(key) != 32:
            raise VaultError("Шифрлау кілтінің ұзындығы дұрыс емес (32 байт керек).")
        return key
    if not create:
        raise VaultError("Шифрлау кілті (data/vault.key) табылмады.")
    key = AESGCM.generate_key(bit_length=256)
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".tmp")
    temporary.write_text(base64.urlsafe_b64encode(key).decode("ascii"), encoding="ascii")
    os.replace(temporary, path)
    return key


def is_encrypted(text):
    return isinstance(text, str) and text.startswith(PREFIX)


def encrypt(key, plaintext, context):
    """context (user_id:kind) аутентификацияға қосылады: жазбаны басқа жолға ауыстыруға болмайды."""
    nonce = os.urandom(NONCE_SIZE)
    sealed = AESGCM(key).encrypt(nonce, plaintext.encode("utf-8"), context.encode("utf-8"))
    return PREFIX + base64.urlsafe_b64encode(nonce + sealed).decode("ascii")


def decrypt(key, token, context):
    try:
        raw = base64.urlsafe_b64decode(token[len(PREFIX):].encode("ascii"))
        return AESGCM(key).decrypt(raw[:NONCE_SIZE], raw[NONCE_SIZE:],
                                   context.encode("utf-8")).decode("utf-8")
    except (InvalidTag, ValueError) as error:
        raise VaultError("Жазба бүлінген немесе шифрлау кілті сәйкес емес.") from error


def encrypt_bytes(key, data, context):
    """Файлдарды (PDF, сурет) шифрлау: нәтиже = nonce + шифрмәтін + тег (BLOB ретінде сақталады)."""
    nonce = os.urandom(NONCE_SIZE)
    return nonce + AESGCM(key).encrypt(nonce, bytes(data), context.encode("utf-8"))


def decrypt_bytes(key, blob, context):
    try:
        blob = bytes(blob)
        return AESGCM(key).decrypt(blob[:NONCE_SIZE], blob[NONCE_SIZE:], context.encode("utf-8"))
    except (InvalidTag, ValueError) as error:
        raise VaultError("Файл бүлінген немесе шифрлау кілті сәйкес емес.") from error
