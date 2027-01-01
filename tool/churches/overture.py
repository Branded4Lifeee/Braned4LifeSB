"""Reads the churches of the United States out of Overture Maps' places, for
build_churches.py (notes/CHURCHES.md). Needs pyarrow; takes about five minutes.

  python3 tool/churches/overture.py 2026-12-16.0 us.jsonl
"""
import collections, json, re, sys
import pyarrow.fs as fs, pyarrow.parquet as pq
from concurrent.futures import ThreadPoolExecutor
s=fs.S3FileSystem(anonymous=True,region='us-west-2')
p='overturemaps-us-west-2/release/'+sys.argv[1]+'/theme=places/type=place/'
C=['id','confidence','websites','phones','socials','addresses','names.primary','sources','operating_status','basic_category','taxonomy','bbox']
W=re.compile(r'church|christian|religio|worship|cathed|parish|mission|ministry')
out=open(sys.argv[2],'w'); cats=collections.Counter(); n=0
def one(path):
  m=pq.ParquetFile(s.open_input_file(path)); md=m.metadata
  ix={md.row_group(0).column(i).path_in_schema:i for i in range(md.num_columns)}
  got=[];groups=[]
  for g in range(m.num_row_groups):
    r=md.row_group(g); st=lambda c:r.column(ix[c]).statistics
    if st('bbox.ymax').max<18 or st('bbox.ymin').min>72 or st('bbox.xmin').min>-66 : continue
    groups.append(g)
  for g in groups:
    for a in range(4):
      try: t=m.read_row_group(g,columns=C); break
      except Exception as e: print('again',path[-60:],g,e,flush=True); m=pq.ParquetFile(s.open_input_file(path))
    b=t.column('basic_category').to_pylist(); x=t.column('taxonomy').to_pylist()
    keep=[i for i in range(t.num_rows) if W.search(' '.join(filter(None,[b[i],(x[i] or {}).get('primary'),*((x[i] or {}).get('alternates') or [])])))]
    for o in t.take(keep).to_pylist():
      ad=(o['addresses'] or [{}])[0]
      if ad.get('country') not in (None,'US',''): continue
      got.append(o)
  return path,len(groups),got
with ThreadPoolExecutor(5) as ex:
  for path,g,got in ex.map(one,[x.path for x in s.get_file_info(fs.FileSelector(p))]):
    for o in got: out.write(json.dumps(o,ensure_ascii=False,default=str)+'\n'); cats[o['basic_category']]+=1
    print(path[-60:-40],g,len(got),flush=True)
out.close(); print(cats.most_common(20))
