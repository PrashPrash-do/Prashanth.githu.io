from analyze import summarise
r = summarise(open("sample.json"))
assert (r["failed"], r["accepted"], len(r["commands"]), len(r["downloads"])) == (7, 1, 6, 1)
assert "T1105 Ingress Tool Transfer" in dict(r["techniques"])
assert summarise(["not json", "[]", "{}"])["failed"] == 0
print("Honeypot tests passed.")
