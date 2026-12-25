#!/usr/bin/env python3
"""tiffin over plain HTTPS, for an agent whose session lists no tiffin tools (an Antigravity remote agent).

  status                        can this machine reach tiffin, and is it connected
  pair CODE                     connect with the one-time code the person pasted (tf_pair_...)
  tools [NAME]                  every tool tiffin lists today, or one with what it takes
  call NAME [JSON | @FILE | -]  call one tool
  batch FOLDER                  check every bundle of FOLDER/upload_manifest.json; sends nothing
  batch FOLDER --preview DIR    play each on tiffin's phone, its frames in DIR; publishes nothing
  batch FOLDER --publish        put each up, and print its link
  batch FOLDER --calls          print the start_page_upload call for each, for a session that has the tool
  send FILE PUT_URL             send one bundle to the put_url such a call answered

batch also takes --subject TEXT, and --private for pages with no link.
Python 3.8 or later, standard library only. HTTPS_PROXY and SSL_CERT_FILE are followed.
"""
import argparse
import base64
import contextlib
import hashlib
from http.client import HTTPException
import json
import os
import re
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path

try:
    import fcntl
except ImportError:  # Windows
    fcntl = None

ORIGIN = os.environ.get("TIFFIN_ORIGIN", "https://staging.tiffin.club").rstrip("/")
# Antigravity calls a remote account's ~/.gemini persistent: a connection kept there outlives the conversation.
HOME = Path(os.environ.get("TIFFIN_HOME") or Path.home() / ".gemini" / "tiffin")
# Python's own user-agent is turned away before it reaches tiffin.
AGENT = "tiffin-upload/0.1"
MANIFEST = "upload_manifest.json"
# What a manifest may say of a page. The Lounge is public and is asked of the person, so it is never taken from a file.
FIELDS = ("title", "subtitle", "category", "tags", "audience", "for_whom", "commerce", "color", "cover", "private")
CREDITS = ("sponsor", "attribution", "disclosure")
NOT_CONNECTED = "Not connected to tiffin. Ask the person for a pairing line (tiffin > Profile > AI apps > Paste to any agent), then: tiffin.py pair CODE"


class Stop(Exception):
    """Said to the agent as it is, with no traceback."""


class Lost(Exception):
    """No answer came back: what was asked may have been done all the same."""


def ours(url):
    u = urllib.parse.urlsplit(url)
    host = u.hostname or ""
    return (u.scheme == "https" and (host == "tiffin.club" or host.endswith(".tiffin.club"))) or (u.scheme == "http" and host == "127.0.0.1")


class NoRedirect(urllib.request.HTTPRedirectHandler):
    """A key or a file goes to the address it was meant for and no further."""

    def redirect_request(self, *_):
        return None


OPENER = urllib.request.build_opener(NoRedirect)


def http(method, url, body=None, headers=None, timeout=60):
    if not ours(url):
        raise Stop(f"Not an address of tiffin: {urllib.parse.urlsplit(url).hostname}. Nothing was sent.")
    req = urllib.request.Request(url, data=body, method=method, headers={"user-agent": AGENT, **(headers or {})})
    try:
        with OPENER.open(req, timeout=timeout) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()
    except (OSError, HTTPException) as e:
        raise Lost(str(getattr(e, "reason", e)))




def parsed(raw):
    try:
        return json.loads(raw)
    except ValueError:
        return {}


# ---- the connection -------------------------------------------------------------------------------------------------

def keys_at():
    return HOME / f"{urllib.parse.urlsplit(ORIGIN).netloc.replace(':', '_')}.json"


def read_keys():
    try:
        return json.loads(keys_at().read_text())
    except (OSError, ValueError):
        return None


def keep_keys(answer, client_id):
    """Whole or not at all, for this user alone: a refresh token half written is a connection lost."""
    HOME.mkdir(parents=True, exist_ok=True, mode=0o700)
    kept = {"client_id": client_id, "access_token": answer["access_token"], "refresh_token": answer["refresh_token"],
            "expires_at": time.time() + answer.get("expires_in", 3600)}
    fd, tmp = tempfile.mkstemp(dir=HOME)  # 0600
    with os.fdopen(fd, "w") as f:
        json.dump(kept, f)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, keys_at())
    return kept


@contextlib.contextmanager
def alone():
    """One renewal at a time on this machine: a refresh token works once, and one sent again later ends the connection."""
    HOME.mkdir(parents=True, exist_ok=True, mode=0o700)
    with open(HOME / "lock", "w") as f:
        if fcntl:
            fcntl.flock(f, fcntl.LOCK_EX)
        yield


def access(spent=None):
    """A key that works now; `spent` is one tiffin has just refused."""
    with alone():
        k = read_keys()
        if not k:
            raise Stop(NOT_CONNECTED)
        if k["access_token"] != spent and k["expires_at"] > time.time() + 60:
            return k["access_token"]
        form = urllib.parse.urlencode({"grant_type": "refresh_token", "client_id": k["client_id"], "refresh_token": k["refresh_token"]}).encode()
        # Asked again at once where no answer came: a renewal that never arrived is then made, and the same token sent
        # again later would end the connection.
        for again in (False, True):
            try:
                status, raw = http("POST", ORIGIN + "/oauth/token", form, {"content-type": "application/x-www-form-urlencoded"}, timeout=10)
                break
            except Lost:
                if again:
                    raise
        if status == 200:
            return keep_keys(parsed(raw), k["client_id"])["access_token"]
        if parsed(raw).get("error") == "access_denied":
            raise Stop("The person switched this agent off in tiffin (Profile > AI apps). Only they can switch it on.")
        if status == 400:
            raise Stop("This connection has ended. " + NOT_CONNECTED)
        raise Stop(f"tiffin did not renew the connection ({status}). Try again in a minute.")


def pair(code, name):
    code = (re.search(r"tf_pair_[A-Za-z0-9_-]+", code) or [""])[0]
    status, raw = http("POST", ORIGIN + "/oauth/pair", json.dumps({"code": code, "client_name": name}).encode(), {"content-type": "application/json"})
    answer = parsed(raw)
    if status != 200:
        raise Stop(answer.get("error_description") or f"tiffin did not take the code ({status} {answer.get('error', '')}). It works once and for five minutes: ask the person for a new line.")
    with alone():
        keep_keys(answer, answer["client_id"])
    print(f"Connected to {ORIGIN} as {name}. The connection is kept in {keys_at()}; never print or copy that file.")


# ---- the tools ------------------------------------------------------------------------------------------------------

def rpc(method, params, timeout=300):
    key = access()
    for again in (False, True):
        status, raw = http("POST", ORIGIN + "/mcp", json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params}).encode(),
                           {"authorization": "Bearer " + key, "content-type": "application/json", "accept": "application/json, text/event-stream"}, timeout)
        if status != 401 or again:
            break
        key = access(spent=key)
    answer = parsed(raw)
    if "result" not in answer:
        said = answer.get("error")
        raise Stop(f"tiffin answered {status}: {said.get('message') if isinstance(said, dict) else said}")
    return answer["result"]


def call(name, args):
    r = rpc("tools/call", {"name": name, "arguments": args})
    text = "\n".join(c["text"] for c in r.get("content", []) if c.get("type") == "text")
    return text, bool(r.get("isError")), r


# ---- a batch --------------------------------------------------------------------------------------------------------

def bundle_of(folder, named):
    """The zip a page names: where the manifest says, or beside the manifest (a Drive folder keeps no subfolder); never outside the folder."""
    root = folder.resolve()
    for p in (root / named, root / Path(named).name):
        p = p.resolve()
        if root in p.parents and p.is_file():
            return p
    return None


def plan(where, subject, private):
    at = Path(where)
    at = at / MANIFEST if at.is_dir() else at
    try:
        m = json.loads(at.read_text(encoding="utf-8"))
        pages = [p for p in m["pages"] if isinstance(p, dict)]
    except (OSError, ValueError, KeyError, TypeError) as e:
        raise Stop(f"No manifest with a list of pages at {at}: {e}")
    if m.get("target") and str(m["target"]).rstrip("/") != ORIGIN:
        raise Stop(f"This batch is for {m['target']}, and this is {ORIGIN}. Set TIFFIN_ORIGIN to send it there.")
    out = []
    for p in pages:
        made = {**(m.get("provenance") or {}), **(p.get("provenance") or {})}
        title = str(p.get("title") or "").strip()
        args = {k: p[k] for k in FIELDS if p.get(k) not in (None, "", [])}
        args.update({k: str(v) for k, v in {"model": p.get("model") or made.get("model"), "thinking": p.get("thinking") or made.get("thinking")}.items() if v})
        credits = {k: made[k] for k in CREDITS if made.get(k)}
        if credits:
            args["provenance"] = credits
        if p.get("tiffin"):
            args["tiffin"] = p["tiffin"]
        else:
            args["subject"] = subject or p.get("subject") or m.get("subject") or re.split(r"\s+[—–|-]\s+", title)[0]
        if private:
            args["private"] = True
        file = bundle_of(at.parent, str(p.get("bundle") or ""))
        wrong = [f"it lacks {k}" for k in ("title", "model", "thinking") if not args.get(k)]
        if not file:
            wrong.append(f"no file {p.get('bundle')} in {at.parent}")
        else:
            try:
                names = [n for n in zipfile.ZipFile(file).namelist() if not n.endswith("/")]
                if not any(n.count("/") <= 1 and n.split("/")[-1] == "index.html" for n in names):
                    wrong.append("its zip has no index.html at its top")
            except zipfile.BadZipFile:
                wrong.append("it is not a zip")
        left = sorted(k for k in p if k not in FIELDS + ("slug", "bundle", "model", "thinking", "provenance", "subject", "tiffin"))
        out.append({"slug": str(p.get("slug") or title), "file": file, "args": args, "wrong": wrong, "left": left})
    if not out:
        raise Stop(f"{at} lists no page.")
    return out


def send(file, put_url):
    """The bundle as it is. The answer is checked against the file, so what arrived is what was made."""
    body = Path(file).read_bytes()
    status, raw = http("PUT", put_url, body, {"content-type": "application/zip"}, timeout=300)
    answer = parsed(raw)
    if status >= 500:
        raise Lost(f"tiffin answered {status}")
    if status != 200:
        raise Stop(f"tiffin did not take the file ({status} {answer.get('error', '')}). {answer.get('said') or answer.get('fix') or ''}".strip())
    if answer.get("sha256") != hashlib.sha256(body).hexdigest():
        raise Stop("What arrived is not the file that was sent.")
    return answer


def start(args=None):
    text, bad, _ = call("start_page_upload", {"kind": "bundle", **({"then": {"tool": "publish_page", "arguments": args}} if args else {})})
    got = re.search(r"upload_id: (\S+)\nput_url: (\S+)", text)
    if bad or not got:
        raise Stop(text)
    return got[1], got[2]


def went(answer):
    """What became of a page: up, checking (sent before, and still being played) or not up; its address; tiffin's words."""
    then = answer.get("then") or {}
    said = then.get("said", "")
    link = re.search(re.escape(ORIGIN) + r"/\?p=\S+", said)
    # With no key in it (k=), the address is the person's own way in, and nobody else's.
    at = link[0].rstrip(".") + ("" if "k=" in link[0] else " (opens for the person alone)") if link else None
    state = "not up" if not then.get("ok") else "still being checked" if " is already being put up:" in said else "up"
    return state, at, said


def publish(page):
    """An answer lost is not a page lost. The same files sent again make no second page: tiffin answers with the one they
    made or says it is still playing it, so it is asked until it is up or sent back. Where the lost answer had sent it back,
    this counts as the second time, which tiffin keeps: what it found then comes with the link."""
    lost = None
    for n in range(15):
        if n:
            time.sleep(float(os.environ.get("TIFFIN_WAIT", "20")))
        try:
            got = went(send(page["file"], start(page["args"])[1]))
            if got[0] != "still being checked":
                return got
        except Lost as e:
            if lost:
                raise Stop(f"No answer from tiffin, twice ({e}). It may be up all the same: run this again to be told.")
            lost, got = e, None
    if got is None:
        raise Stop(f"No answer from tiffin ({lost}). Run this again to be told.")
    return got


def preview(page, into):
    upload, put_url = start()
    send(page["file"], put_url)
    text, bad, r = call("preview_page", {"upload_id": upload})
    into.mkdir(parents=True, exist_ok=True)
    for i, c in enumerate(c for c in r.get("content", []) if c.get("type") == "image"):
        (into / f"{re.sub(r'[^A-Za-z0-9_-]+', '-', page['slug'])}-{i + 1}.jpg").write_bytes(base64.b64decode(c["data"]))
    refused = (r.get("structuredContent") or {}).get("refused")
    return "would not be kept" if bad or refused else "would be kept", None, text


def batch(a):
    pages = plan(a.folder, a.subject, a.private)
    broken = [p for p in pages if p["wrong"]]
    if a.calls and not broken:
        print(json.dumps([{"file": str(p["file"]), "start_page_upload": {"kind": "bundle", "then": {"tool": "publish_page", "arguments": p["args"]}}} for p in pages], ensure_ascii=False, indent=2))
        return 0
    for p in pages:
        a_ = p["args"]
        print(f"{p['slug']}: {'; '.join(p['wrong']) or 'ready'}\n  title: {a_.get('title')}\n  goes into: {a_.get('tiffin') or a_.get('subject')}\n  made with: {a_.get('model')}, thinking {a_.get('thinking')}"
              + (f"\n  not sent, tiffin has no such field: {', '.join(p['left'])}" if p["left"] else ""))
    if broken:
        raise Stop("Nothing was sent. Fix what is named above first.")
    if not a.publish and not a.preview:
        print("Checked. Nothing was sent.")
        return 0
    failed = 0
    for p in pages:
        try:
            state, link, said = publish(p) if a.publish else preview(p, Path(a.preview))
        except (Stop, Lost) as e:
            state, link, said = "not known", None, str(e)
        failed += state not in ("up", "would be kept")
        print(f"\n== {p['slug']}: {state}{' ' + link if link else ''}\n{said}", flush=True)
    print(f"\n{len(pages) - failed} of {len(pages)} {'up' if a.publish else 'would be kept; nothing was published'}.")
    return 1 if failed else 0


def status():
    try:
        code, _ = http("GET", ORIGIN + "/mcp/skill", timeout=20)
        reach = "yes" if code == 200 else f"no, it answered {code}"
    except Lost as e:
        code, reach = 0, f"no: {e}"
    print(f"tiffin: {ORIGIN}\nreached: {reach}")
    if code != 200:
        print("This machine's network does not let tiffin through. Its person allows the host in the agent's environment settings, or the bundles go up from their computer.")
        return 1
    # Whether what is kept here outlives a conversation is for the person to know before they pair: it says who was here.
    seen = HOME / "seen"
    print(f"kept from before: {'yes, ' + seen.read_text().strip() if seen.exists() else 'nothing; this is the first run here'}")
    if not seen.exists():
        HOME.mkdir(parents=True, exist_ok=True, mode=0o700)
        seen.write_text(time.strftime("%Y-%m-%d %H:%M UTC", time.gmtime()))
    if not read_keys():
        print("connected: no\n" + NOT_CONNECTED)
        return 0
    print(f"connected: yes, {len(rpc('tools/list', {})['tools'])} tools")
    return 0


def main():
    top = argparse.ArgumentParser(prog="tiffin.py", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = top.add_subparsers(dest="do", required=True, metavar="COMMAND")
    sub.add_parser("status")
    p = sub.add_parser("pair")
    p.add_argument("code")
    p.add_argument("--name", default="Antigravity Remote")
    p = sub.add_parser("tools")
    p.add_argument("name", nargs="?")
    p = sub.add_parser("call")
    p.add_argument("name")
    p.add_argument("args", nargs="?", default="{}")
    p = sub.add_parser("send")
    p.add_argument("file")
    p.add_argument("put_url")
    p = sub.add_parser("batch")
    p.add_argument("folder")
    p.add_argument("--subject")
    p.add_argument("--private", action="store_true")
    how = p.add_mutually_exclusive_group()
    how.add_argument("--preview", metavar="DIR")
    how.add_argument("--publish", action="store_true")
    how.add_argument("--calls", action="store_true")
    a = top.parse_args()
    if a.do == "status":
        return status()
    if a.do == "pair":
        return pair(a.code, a.name)
    if a.do == "batch":
        return batch(a)
    if a.do == "send":
        answer = send(a.file, a.put_url)
        if "then" not in answer:
            print(f"Arrived whole: {answer['upload_id']}")
            return 0
        state, link, said = went(answer)
        print(f"{state}{' ' + link if link else ''}\n{said}")
        return 0 if state == "up" else 1
    if a.do == "tools":
        tools = rpc("tools/list", {})["tools"]
        if a.name:
            print(json.dumps(next((t for t in tools if t["name"] == a.name), None), ensure_ascii=False, indent=2))
        else:
            print("\n".join(f"{t['name']}: {t['description'][:160]}" for t in tools))
        return 0
    text = sys.stdin.read() if a.args == "-" else Path(a.args[1:]).read_text(encoding="utf-8") if a.args.startswith("@") else a.args
    said, bad, _ = call(a.name, json.loads(text))
    print(said)
    return 1 if bad else 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (Stop, Lost) as e:
        print(e, file=sys.stderr)
        sys.exit(1)
