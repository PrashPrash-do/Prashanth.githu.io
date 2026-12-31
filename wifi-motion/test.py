from motion import read, events
e = events(read(open("sample.csv")))
assert len(e) == 2 and all(p >= 0.5 for _, _, p in e)
assert read(["entity_id,state,last_changed", "a,unavailable,2027-01-01T00:00:00Z"]) == []
print("Motion tests passed.")
