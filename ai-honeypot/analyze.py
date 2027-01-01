"""Summarise a Cowrie honeypot log (cowrie.json). Usage: python analyze.py cowrie.json"""
import json, re, sys
from collections import Counter

# Pattern -> MITRE ATT&CK technique. A starting list, not a complete one.
RULES = [
    (r"\b(uname|lscpu|nproc|free)\b|/proc/cpuinfo", "T1082 System Information Discovery"),
    (r"\b(whoami|id|who)\b", "T1033 System Owner/User Discovery"),
    (r"/etc/passwd", "T1087.001 Local Account Discovery"),
    (r"\b(wget|curl|tftp|scp)\b", "T1105 Ingress Tool Transfer"),
    (r"\bchmod\b", "T1222.002 File Permissions Modification"),
    (r"\bcrontab\b|/etc/cron", "T1053.003 Scheduled Task: Cron"),
    (r"authorized_keys", "T1098.004 SSH Authorized Keys"),
    (r"history -c|unset HISTFILE|\.bash_history", "T1070.003 Clear Command History"),
]

def summarise(lines):
    ips, logins, commands, downloads, techniques = Counter(), Counter(), [], [], Counter()
    failed = accepted = 0
    for line in lines:
        try:
            e = json.loads(line)
            kind = e["eventid"]
        except (ValueError, KeyError, TypeError):
            continue
        if kind == "cowrie.session.connect":
            ips[e.get("src_ip")] += 1
        elif kind.startswith("cowrie.login."):
            logins[f"{e.get('username')} / {e.get('password')}"] += 1
            failed += kind.endswith("failed")
            accepted += kind.endswith("success")
        elif kind == "cowrie.command.input":
            text = str(e.get("input", ""))
            commands.append(text)
            techniques.update(name for pattern, name in RULES if re.search(pattern, text))
        elif kind == "cowrie.session.file_download":
            downloads.append(str(e.get("url") or e.get("shasum")))
    if failed >= 5:
        techniques["T1110 Brute Force"] += failed
    return {"attackers": ips.most_common(10), "logins": logins.most_common(10), "failed": failed,
            "accepted": accepted, "commands": commands, "downloads": downloads, "techniques": techniques.most_common()}

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    with open(sys.argv[1], encoding="utf-8", errors="replace") as f:
        # ascii() keeps attacker text from sending control codes to your terminal
        for key, value in summarise(f).items():
            print(f"{key}: {ascii(value)}")
