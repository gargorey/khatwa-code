"""Encrypt the lesson content for /courses/ with a password (AES-256-GCM, key from PBKDF2-SHA256).

The plain content (data/*.json + img/<slug>/*.webp, made by convert-courses.py) must NOT be committed:
keep it outside the repo and run, from the repo root:

  python3 scripts/encrypt-courses.py PLAIN_DIR courses 'the-password'

This rewrites courses/lock.json, courses/data/*.enc and courses/img/**/*.enc. Changing the password = run it
again with the new one and commit; students then need the new password (saved old ones stop working).
Needs: pip install cryptography
"""
import sys, os, json, base64, secrets, shutil
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes

ITER = 250_000
CHECK = b"khatwa-code-lessons"


def main():
    src, out, password = sys.argv[1], sys.argv[2], sys.argv[3]
    # Reuse the existing salt so devices that saved the key keep working when only the content changes.
    old = os.path.join(out, "lock.json")
    salt = base64.b64decode(json.load(open(old))["salt"]) if os.path.exists(old) else secrets.token_bytes(16)
    key = PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=ITER).derive(password.encode())
    aes = AESGCM(key)

    def enc(data):
        iv = secrets.token_bytes(12)
        return iv + aes.encrypt(iv, data, None)

    for sub in ("data", "img"):
        shutil.rmtree(os.path.join(out, sub), ignore_errors=True)
    n = 0
    for root, _, files in os.walk(src):
        for f in sorted(files):
            if not f.endswith((".json", ".webp")):
                continue
            rel = os.path.relpath(os.path.join(root, f), src)
            dst = os.path.join(out, os.path.splitext(rel)[0] + ".enc")
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            with open(os.path.join(root, f), "rb") as fh, open(dst, "wb") as oh:
                oh.write(enc(fh.read()))
            n += 1
    lock = {"v": 1, "iter": ITER, "salt": base64.b64encode(salt).decode(), "check": base64.b64encode(enc(CHECK)).decode()}
    with open(os.path.join(out, "lock.json"), "w") as fh:
        json.dump(lock, fh)
    print(f"encrypted {n} files into {out}")


main()
