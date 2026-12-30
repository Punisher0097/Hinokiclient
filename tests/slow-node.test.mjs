// Two answers of a node that does not know the block yet, then a good one.
import test from 'node:test';import assert from 'node:assert';import http from 'node:http';
let n=0,always=false;const s=http.createServer((q,r)=>{let b='';q.on('data',d=>b+=d).on('end',()=>{const {method}=JSON.parse(b);let result;if(method==='getGenesisHash')result='5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d';else{n++;result={value:{err:always||n<3?'BlockhashNotFound':null,logs:[],unitsConsumed:5}}}r.end(JSON.stringify({jsonrpc:'2.0',id:1,result}))})});
await new Promise(r=>s.listen(0,r));process.env.SOLANA_MAINNET_RPC_URL=`http://127.0.0.1:${s.address().port}`;
const {simulate}=await import('../lib/rpc.ts');
test('waits for a slow node',async()=>{const r=await simulate('mainnet',new Uint8Array(3));assert.equal(r.ok,true);assert.equal(n,3)});
test('still says too old in the end',async()=>{always=true;n=0;const r=await simulate('mainnet',new Uint8Array(3));assert.match(r.why,/too old/);assert.equal(n,5);s.close()});
