"""Encrypt the lesson content for /courses/ with one key per course (AES-256-GCM).

Each course has its own key, derived from one secret (the COURSE_KEY script property in Apps Script):
    key(slug) = HMAC-SHA256(COURSE_KEY, "khatwa-course:" + slug)        ("catalog" for the course list)
A student only receives the keys of the courses they were given in the dashboard, after Apps Script has checked
their own password, so a student of one course cannot open another course's files.

The plain content (data/*.json + img/<slug>/*.webp, made by convert-courses.py) must NOT be committed:
keep it outside the repo and run, from the repo root:

  COURSE_KEY='the-secret' python3 scripts/encrypt-courses.py PLAIN_DIR courses

This rewrites courses/lock.json, courses/data/*.enc and courses/img/**/*.enc. Content updates reuse the same
COURSE_KEY. Changing COURSE_KEY = run again with the new one, commit, and update the script property at the same
time (students stay signed in; their devices fetch the new keys on the next visit).
Needs: pip install cryptography
"""
import sys, os, json, base64, hmac, hashlib, secrets, shutil
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

CHECK = b"khatwa-code-lessons"


def course_key(secret, slug):
    return hmac.new(secret.encode(), ("khatwa-course:" + slug).encode(), hashlib.sha256).digest()


def slug_of(rel):
    parts = rel.replace(os.sep, "/").split("/")
    if parts[0] == "data":
        return os.path.splitext(parts[1])[0]   # data/<slug>.json, data/catalog.json
    if parts[0] == "img":
        return parts[1]                        # img/<slug>/<n>.webp
    raise SystemExit(f"don't know which course {rel} belongs to")


def main():
    src, out = sys.argv[1], sys.argv[2]
    secret = os.environ.get("COURSE_KEY", "")
    if len(secret) < 32:
        raise SystemExit("set COURSE_KEY (32+ characters, the same value as the Apps Script property)")

    def enc(slug, data):
        iv = secrets.token_bytes(12)
        return iv + AESGCM(course_key(secret, slug)).encrypt(iv, data, None)

    for sub in ("data", "img"):
        shutil.rmtree(os.path.join(out, sub), ignore_errors=True)
    n, slugs = 0, set()
    for root, _, files in os.walk(src):
        for f in sorted(files):
            if not f.endswith((".json", ".webp")):
                continue
            rel = os.path.relpath(os.path.join(root, f), src)
            slug = slug_of(rel)
            slugs.add(slug)
            dst = os.path.join(out, os.path.splitext(rel)[0] + ".enc")
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            with open(os.path.join(root, f), "rb") as fh, open(dst, "wb") as oh:
                oh.write(enc(slug, fh.read()))
            n += 1
    # lets the viewer tell "wrong COURSE_KEY in Apps Script" apart from other errors
    lock = {"v": 2, "check": {s: base64.b64encode(enc(s, CHECK)).decode() for s in sorted(slugs)}}
    with open(os.path.join(out, "lock.json"), "w") as fh:
        json.dump(lock, fh)
    print(f"encrypted {n} files for {len(slugs)} keys into {out}")


main()
