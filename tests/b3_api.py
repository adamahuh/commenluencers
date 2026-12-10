"""B3 checks against the real Supabase REST API, using only the public key (exactly what a browser can do).
Creates comments with nickname 'zz_test'; the caller deletes them afterwards."""
import json, sys, time, urllib.request, urllib.error, uuid

BASE = "https://pjuypnsqgpgalbzvhqdm.supabase.co/rest/v1"
KEY = "sb_publishable_JPwzVCuAkoxU6W7GNSQ2nw_rTQBhbHG"
results = []

def call(method, path, body=None):
    req = urllib.request.Request(BASE + path, method=method, data=None if body is None else json.dumps(body).encode(),
                                 headers={"apikey": KEY, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            raw = r.read().decode()
            return r.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, raw

def check(name, ok, detail=""):
    results.append(ok)
    print(("PASS " if ok else "FAIL ") + name + (f"  — {detail}" if detail else ""))

def msg(r):
    return r.get("message", "") if isinstance(r, dict) else str(r)

A, B, C, D = (uuid.uuid4().hex + uuid.uuid4().hex for _ in range(4))

s, items = call("GET", "/items?select=id,kind,title,provider,media_id,sensitivity,sort&order=sort")
check("12 approved items readable (6 videos, 6 questions)", s == 200 and len(items) == 12 and sum(i["kind"] == "video" for i in items) == 6, f"HTTP {s}, {len(items) if isinstance(items, list) else items}")
check("Shia is marked mild", any(i["title"].startswith("Shia") and i["sensitivity"] == "mild" for i in items))
q = next(i for i in items if i["sort"] == 110)
v = next(i for i in items if i["sort"] == 10)

s, cards = call("GET", f"/comment_cards?item_id=eq.{q['id']}&select=nickname,body,fire,lol")
check("host answer seeded on the start-up question", s == 200 and cards and cards[0]["nickname"] == "host" and cards[0]["body"] == "spotlight commentors across the world", str(cards)[:120])

s, cid = call("POST", "/rpc/post_comment", {"p_item": v["id"], "p_key": A, "p_nickname": "zz_test", "p_body": "the cat has more rhythm than my standups"})
check("visitor A can comment without signing up", s == 200 and isinstance(cid, str), f"HTTP {s} {cid}")
s, r = call("POST", "/rpc/post_comment", {"p_item": v["id"], "p_key": A, "p_nickname": "zz_test", "p_body": "again"})
check("rate limit: second comment within 10s refused", s >= 400 and "10 seconds" in msg(r), f"HTTP {s} {msg(r)}")

s, mid = call("POST", "/rpc/post_comment", {"p_item": v["id"], "p_key": B, "p_nickname": "zz_test", "p_body": "this is fucking art"})
s2, mc = call("GET", f"/comment_cards?id=eq.{mid}&select=body,masked")
check("swear is masked, comment kept", s == 200 and mc and mc[0]["body"] == "this is *** art" and mc[0]["masked"] is True, str(mc))
s, r = call("POST", "/rpc/post_comment", {"p_item": v["id"], "p_key": C, "p_nickname": "zz_test", "p_body": "what a retard"})
check("slur is blocked", s >= 400 and "room rules" in msg(r), f"HTTP {s} {msg(r)}")
s, r = call("POST", "/rpc/post_comment", {"p_item": v["id"], "p_key": C, "p_nickname": "shithead", "p_body": "hi"})
check("rude nickname refused", s >= 400 and "nickname" in msg(r).lower(), f"HTTP {s} {msg(r)}")
s, r = call("POST", "/rpc/post_comment", {"p_item": v["id"], "p_key": C, "p_nickname": "zz_test", "p_body": "x" * 281})
check("281-char comment refused", s >= 400 and "280" in msg(r), f"HTTP {s} {msg(r)}")
s, r = call("POST", "/rpc/post_comment", {"p_item": v["id"], "p_key": "short", "p_nickname": "zz_test", "p_body": "hi"})
check("missing/short visitor key refused", s >= 400, f"HTTP {s} {msg(r)}")

s, r = call("POST", "/rpc/toggle_reaction", {"p_comment": cid, "p_key": A, "p_kind": "fire"})
check("self-react blocked", s >= 400 and "own comment" in msg(r), f"HTTP {s} {msg(r)}")
s, r = call("POST", "/rpc/toggle_reaction", {"p_comment": cid, "p_key": B, "p_kind": "fire"})
check("B fires A's comment", s == 200 and r[0]["fire"] == 1 and r[0]["reacted"] is True, str(r))
s, r = call("POST", "/rpc/toggle_reaction", {"p_comment": cid, "p_key": C, "p_kind": "lol"})
check("C lols A's comment", s == 200 and r[0]["lol"] == 1, str(r))
s, r = call("POST", "/rpc/toggle_reaction", {"p_comment": cid, "p_key": B, "p_kind": "fire"})
check("B toggles fire off", s == 200 and r[0]["fire"] == 0 and r[0]["reacted"] is False, str(r))
call("POST", "/rpc/toggle_reaction", {"p_comment": cid, "p_key": B, "p_kind": "fire"})
s, r = call("GET", f"/comment_cards?id=eq.{cid}&select=fire,lol")
check("counts visible publicly", s == 200 and r == [{"fire": 1, "lol": 1}], str(r))
s, r = call("POST", "/rpc/my_reactions", {"p_item": v["id"], "p_key": B})
check("my_reactions shows B's fire", s == 200 and {"comment_id": cid, "kind": "fire"} in r, str(r))
s, r = call("POST", "/rpc/my_comments", {"p_item": v["id"], "p_key": A})
check("my_comments shows A's own comment", s == 200 and {"comment_id": cid} in r, str(r))

s, r = call("POST", "/rpc/report_comment", {"p_comment": cid, "p_key": A})
check("can't report own comment", s >= 400, f"HTTP {s} {msg(r)}")
s, r1 = call("POST", "/rpc/report_comment", {"p_comment": mid, "p_key": A})
s, r1b = call("POST", "/rpc/report_comment", {"p_comment": mid, "p_key": A})
check("one report stays ok; repeat report by same visitor doesn't count", r1 == "ok" and r1b == "ok", f"{r1} {r1b}")
s, r2 = call("POST", "/rpc/report_comment", {"p_comment": mid, "p_key": C})
check("2 reports blur", r2 == "blurred", str(r2))
for k in (D, uuid.uuid4().hex * 2, uuid.uuid4().hex * 2):
    s, r5 = call("POST", "/rpc/report_comment", {"p_comment": mid, "p_key": k})
check("5 reports hide", r5 == "hidden", str(r5))
s, r = call("GET", f"/comment_cards?id=eq.{mid}")
check("hidden comment no longer readable", s == 200 and r == [], str(r))

s, r = call("GET", "/item_comments?select=visitor_hash&limit=1")
check("visitor hashes not readable", s >= 400, f"HTTP {s}")
s, r = call("GET", "/item_reactions?select=visitor_hash&limit=1")
check("reaction hashes not readable", s >= 400, f"HTTP {s}")
s, r = call("GET", "/item_reports?select=*&limit=1")
check("reports table not readable", s >= 400, f"HTTP {s}")
s, r = call("POST", "/item_comments", {"item_id": v["id"], "visitor_hash": "x", "nickname": "zz_test", "body": "direct"})
check("direct insert into comments refused", s >= 400, f"HTTP {s}")
s, r = call("POST", "/rpc/_moderate", {"p": "hi"})
check("internal helper not callable", s >= 400, f"HTTP {s}")

print(f"\n{sum(results)}/{len(results)} passed")
sys.exit(0 if all(results) else 1)
