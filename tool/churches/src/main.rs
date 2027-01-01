use std::{collections::{BTreeMap,HashMap},io::Write,process::Command,sync::{Arc,Condvar,Mutex,mpsc,atomic::{AtomicU64,Ordering::SeqCst}},thread};
const U:&str="https://osm-pds.s3.amazonaws.com/2026/planet-261228.osm.pbf";
const TOTAL:u64=96674982752; const CH:u64=32<<20;
fn get(a:u64,b:u64)->Vec<u8>{ for k in 0..12{ let o=Command::new("curl").args(["-sS","-f","--max-time","240","-r",&format!("{}-{}",a,b-1),U]).output().unwrap(); if o.stdout.len() as u64==b-a {return o.stdout} eprintln!("retry {k} {a}: {}",String::from_utf8_lossy(&o.stderr).trim()); thread::sleep(std::time::Duration::from_secs(2+k)); } panic!("download failed at {a}") }
#[derive(Clone,Copy)] struct P<'a>{b:&'a[u8],i:usize}
impl<'a> P<'a>{ fn new(b:&'a[u8])->Self{P{b,i:0}} fn more(&self)->bool{self.i<self.b.len()}
 #[inline] fn v(&mut self)->u64{let mut r=0u64;let mut s=0;loop{let c=self.b[self.i];self.i+=1;r|=((c&127) as u64)<<s;if c<128{return r}s+=7}}
 #[inline] fn z(&mut self)->i64{let n=self.v();(n>>1) as i64^-((n&1) as i64)}
 fn by(&mut self)->&'a[u8]{let n=self.v() as usize;let r=&self.b[self.i..self.i+n];self.i+=n;r}
 /// next field: (number, varint value, bytes)
 fn f(&mut self)->(u64,u64,&'a[u8]){let t=self.v();match t&7{0=>{let v=self.v();(t>>3,v,&[])},2=>{let b=self.by();(t>>3,0,b)},1=>{self.i+=8;(t>>3,0,&[])},5=>{self.i+=4;(t>>3,0,&[])},_=>panic!("wire")}}}
fn inflate(blob:&[u8])->Vec<u8>{let mut p=P::new(blob);let(mut n,mut z,mut raw)=(0usize,None,None);while p.more(){let(f,v,b)=p.f();match f{1=>raw=Some(b),2=>n=v as usize,3=>z=Some(b),7=>panic!("zstd"),_=>{}}}
 if let Some(r)=raw{return r.to_vec()} let mut o=vec![0;n];libdeflater::Decompressor::new().zlib_decompress(z.unwrap(),&mut o).unwrap();o}
/// Offset of the first blob at or after the start of b
fn sync(b:&[u8])->Option<usize>{let m=memchr::memmem::find(b,b"\x0a\x07OSMData\x18")?;Some(m-4)}
fn head(b:&[u8])->Option<(usize,usize)>{if b.len()<4{return None}let h=u32::from_be_bytes(b[..4].try_into().unwrap()) as usize;if b.len()<4+h{return None}let mut p=P::new(&b[4..4+h]);let mut s=0;while p.more(){let(f,v,_)=p.f();if f==3{s=v as usize}}Some((4+h,s))}
struct Blk<'a>{st:Vec<&'a[u8]>,groups:Vec<&'a[u8]>,g:i64,la:i64,lo:i64}
fn blk(d:&[u8])->Blk{let mut b=Blk{st:vec![],groups:vec![],g:100,la:0,lo:0};let mut p=P::new(d);while p.more(){let(f,v,x)=p.f();match f{1=>{let mut q=P::new(x);while q.more(){b.st.push(q.f().2)}},2=>b.groups.push(x),17=>b.g=v as i64,19=>b.la=v as i64,20=>b.lo=v as i64,_=>{}}}b}
fn kind(d:&[u8])->(u8,i64){let b=blk(d);let mut p=P::new(b.groups[0]);let(f,_,x)=p.f();if f==2{let mut q=P::new(x);while q.more(){let(f,_,y)=q.f();if f==1{return(0,P::new(y).z())}}}let mut q=P::new(x);while q.more(){let(g,v,_)=q.f();if g==1{return(if f==3{1}else{2},v as i64)}}(9,0)}
fn wanted(t:&BTreeMap<String,String>)->bool{ t.get("amenity").map_or(false,|a|a.contains("place_of_worship")) }
fn probe(a:u64)->(u8,i64){let b=get(a,(a+(40<<20)).min(TOTAL));let s=sync(&b).unwrap();let(h,n)=head(&b[s..]).unwrap();kind(&inflate(&b[s+h..s+h+n]))}
fn bound(k:u8)->u64{let(mut lo,mut hi)=(0u64,TOTAL-(41<<20));while hi-lo>(64<<20){let m=(lo+hi)/2;if probe(m).0>=k{hi=m}else{lo=m}}lo}
/// Every blob whose start lies in from..to, decoded on all cores
fn stream(from:u64,to:u64,work:impl Fn(u64,&[u8])+Send+Sync+'static){
 let (next,done)=(Arc::new(AtomicU64::new(0)),Arc::new((Mutex::new((0u64,HashMap::<u64,Vec<u8>>::new())),Condvar::new())));
 let end=(to+(40<<20)).min(TOTAL);let n=(end-from).div_ceil(CH);
 for _ in 0..12{let(next,done)=(next.clone(),done.clone());thread::spawn(move||loop{let k=next.fetch_add(1,SeqCst);if k>=n{break}
  {let mut g=done.0.lock().unwrap();while k>g.0+40{g=done.1.wait(g).unwrap()}}
  let a=from+k*CH;let d=get(a,(a+CH).min(end));done.0.lock().unwrap().1.insert(k,d);done.1.notify_all();});}
 let(tx,rx)=mpsc::sync_channel::<(u64,Vec<u8>)>(400);let rx=Arc::new(Mutex::new(rx));let work=Arc::new(work);
 let hs:Vec<_>=(0..4).map(|_|{let(rx,work)=(rx.clone(),work.clone());thread::spawn(move||loop{let m=rx.lock().unwrap().recv();match m{Ok((o,b))=>{let d=inflate(&b);work(o,&d)},Err(_)=>break}})}).collect();
 let mut buf:Vec<u8>=vec![];let mut base=from;let mut first=true;let t0=std::time::Instant::now();
 'o:for k in 0..n{let d={let mut g=done.0.lock().unwrap();loop{if let Some(d)=g.1.remove(&k){g.0=k+1;done.1.notify_all();break d}g=done.1.wait(g).unwrap()}};
  buf.extend_from_slice(&d);let mut i=0;if first{i=sync(&buf).unwrap();first=false}
  while let Some((h,s))=head(&buf[i..]){if buf.len()<i+h+s{break}let off=base+i as u64;if off>=to{break 'o}tx.send((off,buf[i+h..i+h+s].to_vec())).unwrap();i+=h+s}
  buf.drain(..i);base+=i as u64;
  if k%100==0{eprintln!("{:.1} GB of {:.1}, {:.0}s",(k*CH)as f64/1e9,(to-from)as f64/1e9,t0.elapsed().as_secs_f64())}}
 drop(tx);for h in hs{h.join().unwrap()}}
fn s(b:&[u8])->String{String::from_utf8_lossy(b).into_owned()}
fn main(){
 let a:Vec<String>=std::env::args().collect();
 let out=|n:&str|Arc::new(Mutex::new(std::io::BufWriter::new(std::fs::File::create(n).unwrap())));
 match a[1].as_str(){
 "bounds"=>println!("ways {} relations {}",bound(1),bound(2)),
 // ways and relations, from a byte to a byte
 "upper"=>{let(f,t)=(a[2].parse().unwrap(),a[3].parse().unwrap());let w=out("upper.jsonl");let ix=out("index.tsv");let(w2,ix2)=(w.clone(),ix.clone());
  stream(f,t,move|off,d|{let(k,id)=kind(d);writeln!(ix2.lock().unwrap(),"{off}\t{k}\t{id}").unwrap();if k==0||memchr::memmem::find(d,b"place_of_worship").is_none(){return}
   let b=blk(d);for g in &b.groups{let mut p=P::new(g);while p.more(){let(f,_,x)=p.f();if f!=3&&f!=4{continue}
    let(mut id,mut ks,mut vs,mut rf,mut ty)=(0,&[][..],&[][..],&[][..],&[][..]);let mut q=P::new(x);while q.more(){let(n,v,y)=q.f();match n{1=>id=v,2=>ks=y,3=>vs=y,8 if f==3=>rf=y,9 if f==4=>rf=y,10 if f==4=>ty=y,_=>{}}}
    let mut t=BTreeMap::new();let(mut k,mut v)=(P::new(ks),P::new(vs));while k.more(){t.insert(s(b.st[k.v()as usize]),s(b.st[v.v()as usize]));}
    if !wanted(&t){continue}let mut r=vec![];let mut c=0;let mut q=P::new(rf);while q.more(){c+=q.z();r.push(c)}
    let tys:Vec<u8>=ty.to_vec();
    // A way: two corners across from each other. A relation: its first way.
    let j=if f==3{let m=r.len();if m==0{continue}serde_json::json!({"k":"w","i":id,"n":[r[0],r[m/2]],"t":t})}else{match tys.iter().position(|x|*x==1){Some(z)=>serde_json::json!({"k":"r","i":id,"w":r[z],"t":t}),None=>match tys.iter().position(|x|*x==0){Some(z)=>serde_json::json!({"k":"r","i":id,"n":[r[z]],"t":t}),None=>continue}}};
    writeln!(w2.lock().unwrap(),"{j}").unwrap();}}});w.lock().unwrap().flush().unwrap();ix.lock().unwrap().flush().unwrap();}
 // the first two corners of the ways asked for (ids in a file), by the index
 "ways"=>{let mut ids:Vec<i64>=std::fs::read_to_string(&a[2]).unwrap().lines().map(|x|x.parse().unwrap()).collect();ids.sort();
  let mut ix:Vec<(u64,i64)>=std::fs::read_to_string("index.tsv").unwrap().lines().filter_map(|l|{let p:Vec<&str>=l.split('\t').collect();(p[1]=="1").then(||(p[0].parse().unwrap(),p[2].parse().unwrap()))}).collect();ix.sort();
  let mut by:BTreeMap<u64,Vec<i64>>=BTreeMap::new();for i in ids{let k=ix.partition_point(|x|x.1<=i);if k>0{by.entry(ix[k-1].0).or_default().push(i)}}
  eprintln!("{} blocks",by.len());let q=Arc::new(Mutex::new(by.into_iter().collect::<Vec<_>>()));let w=out("ways.tsv");
  let hs:Vec<_>=(0..12).map(|_|{let(q,w)=(q.clone(),w.clone());thread::spawn(move||loop{let Some((o,want))=q.lock().unwrap().pop() else{break};let mut b=get(o,o+(1<<19));let(h,n)=head(&b).unwrap();if b.len()<h+n{b=get(o,o+(h+n)as u64)}let d=inflate(&b[h..h+n]);
   for g in blk(&d).groups{let mut p=P::new(g);while p.more(){let(f,_,x)=p.f();if f!=3{continue}let mut q=P::new(x);let(mut id,mut rf)=(0i64,&[][..]);while q.more(){let(n,v,y)=q.f();if n==1{id=v as i64}if n==8{rf=y}}
    if want.contains(&id){let mut r=vec![];let mut c=0;let mut q=P::new(rf);while q.more(){c+=q.z();r.push(c)}if r.len()>0{writeln!(w.lock().unwrap(),"{id}\t{}\t{}",r[0],r[r.len()/2]).unwrap()}}}}})}).collect();for h in hs{h.join().unwrap()}w.lock().unwrap().flush().unwrap();}
 // nodes: the churches and towns among them, and where the nodes asked for lie
 "nodes"=>{let(f,t)=(a[2].parse().unwrap(),a[3].parse().unwrap());let mut ids:Vec<i64>=std::fs::read_to_string(&a[4]).unwrap().lines().map(|x|x.parse().unwrap()).collect();ids.sort();ids.dedup();
  let(w,c)=(out("nodes.jsonl"),out("coords.tsv"));let(w2,c2)=(w.clone(),c.clone());
  stream(f,t,move|_,d|{let b=blk(d);let pw=memchr::memmem::find(d,b"place_of_worship").is_some();let pl=b.st.iter().any(|x|*x==b"place");
   for g in &b.groups{let mut p=P::new(g);while p.more(){let(f,_,x)=p.f();if f==1{eprintln!("plain node");continue}if f!=2{continue}
    let(mut i,mut la,mut lo,mut kv)=(&[][..],&[][..],&[][..],&[][..]);let mut q=P::new(x);while q.more(){let(n,_,y)=q.f();match n{1=>i=y,8=>la=y,9=>lo=y,10=>kv=y,_=>{}}}
    let mut v=Vec::with_capacity(8000);let mut c=0;let mut q=P::new(i);while q.more(){c+=q.z();v.push(c)}
    let(from,to)=(ids.partition_point(|x|*x<v[0]),ids.partition_point(|x|*x<=*v.last().unwrap()));
    if from==to&&!pw&&!pl{continue}
    let(mut a1,mut o1)=(0,0);let(mut qa,mut qo)=(P::new(la),P::new(lo));let ll:Vec<(f64,f64)>=v.iter().map(|_|{a1+=qa.z();o1+=qo.z();((b.la+b.g*a1)as f64/1e9,(b.lo+b.g*o1)as f64/1e9)}).collect();
    let mut txt=String::new();for w in &ids[from..to]{if let Ok(k)=v.binary_search(w){txt+=&format!("{w}\t{:.5}\t{:.5}\n",ll[k].0,ll[k].1)}}
    c2.lock().unwrap().write_all(txt.as_bytes()).unwrap();
    if (pw||pl)&&kv.len()>0{let mut q=P::new(kv);let mut n=0;while q.more(){let mut pairs=vec![];loop{let k=q.v() as usize;if k==0{break}pairs.push((k,q.v() as usize));if !q.more(){break}}
      if pairs.iter().any(|(k,_)|b.st[*k]==b"amenity"||b.st[*k]==b"place"){let t:BTreeMap<String,String>=pairs.iter().map(|(k,v)|(s(b.st[*k]),s(b.st[*v]))).collect();
       let town=matches!(t.get("place").map(|x|x.as_str()),Some("city"|"town"|"village"|"hamlet"|"suburb"|"borough"));
       if wanted(&t)||town{writeln!(w2.lock().unwrap(),"{}",serde_json::json!({"k":if wanted(&t){"n"}else{"p"},"i":v[n],"a":[ll[n].0,ll[n].1],"t":t})).unwrap()}}
      n+=1}}}}});w.lock().unwrap().flush().unwrap();c.lock().unwrap().flush().unwrap();}
 _=>panic!()}}
