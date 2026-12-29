from backfill import *
if __name__=='__main__':
    with open('coverage.csv') as f:
        ids=[int(r['id']) for r in csv.DictReader(f) if r['status']=='partial']
    rows=[r for r in reports() if r['id'] in ids]
    seen=set(jobs(catalog()))
    todo=[t for t in jobs(rows) if t not in seen]
    print(len(todo),flush=True)
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(fetch,todo))
