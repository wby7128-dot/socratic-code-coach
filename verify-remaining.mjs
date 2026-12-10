// Place this file in the updated Qisi project root. Run: node verify-remaining.mjs
// All upstream model calls are mocked. No real credentials or model fees.
import { SocraticEngine } from './engine.js';
import { analyzeCodeForSocratic } from './analyzer.js';
import { onRequestPost } from './functions/api/chat.js';
import fs from 'node:fs';
import vm from 'node:vm';
const results=[];
const check=(name,expectation,fn)=>{try{const {ok,...observed}=fn();results.push({name,expectation,ok,...observed})}catch(e){results.push({name,expectation,ok:false,error:e.name+': '+e.message})}};
check('wrong-answers-containing-keywords','Contradictory answers must not advance or pass',()=>{const e=new SocraticEngine();let out=e.reply('怎么判断回文字符串？');const flow=[out.step];for(const answer of ['不要把第一个和最后一个比较，应该只看中间','反转完全没有必要，随便返回 True 就行','不需要去掉空格也不需要小写，直接认为都对']){out=e.reply(answer);flow.push(out.step)}return {ok:!out.passed&&flow.every(n=>n===1),flow,passed:out.passed}});
check('valid-one-character-answer','Correct factorial base-case fill 1 must be accepted',()=>{const e=new SocraticEngine();e.reply('怎么写阶乘？');e.reply('初始值应该是1');e.reply('result *= i');const out=e.reply('1');return {ok:out.passed===true,step:out.step,passed:out.passed}});
check('correct-answer-containing-help-keyword','A correct explanation containing 不会 must be graded',()=>{const e=new SocraticEngine();e.reply('怎么写斐波那契递归？');const out=e.reply('递归不会停止，会一直调用直到栈溢出');return {ok:out.step===2,step:out.step,evidenceAccepted:out.evidenceAccepted}});
check('code-submission-routing','Completed code must answer the current topic, not restart a new viva',()=>{const e=new SocraticEngine();e.reply('怎么判断回文字符串？');e.reply('最后一个');const out=e.reply('```python\ndef is_palindrome(s):\n    return s == s[::-1]\n```');return {ok:e.mode==='topic_ladder'&&out.step===3,mode:e.mode,step:out.step}});
check('parameterized-sql','Parameterized DB-API %s query must not be flagged as string injection',()=>{const r=analyzeCodeForSocratic('def lookup(cursor, username):\n    cursor.execute("SELECT * FROM users WHERE username = %s", (username,))\n    return cursor.fetchone()');return {ok:!r.findings?.some(f=>f.id==='sql_injection'),findings:r.findings?.map(f=>f.id)||[]}});
check('non-terminating-division-guard','Printing a warning without returning must not suppress division risk',()=>{const r=analyzeCodeForSocratic('def avg(nums):\n    total = 1\n    if not nums:\n        print("empty")\n    return total / len(nums)');return {ok:!!r.findings?.some(f=>f.id==='zero_division'),findings:r.findings?.map(f=>f.id)||[]}});
check('repeated-cloud-fallback','A later fallback must sync a newer cloud step even if local engine was used before',()=>{const e=new SocraticEngine();e.restoreContextIfIdle({originalQuestion:'怎么判断回文字符串？',step:1});e.reply('最后一个');e.restoreContextIfIdle({originalQuestion:'怎么判断回文字符串？',step:3});return {ok:e.step===3,step:e.step}});
const originalFetch=globalThis.fetch;let calls=0;
globalThis.fetch=async()=>{calls++;return new Response('data: [DONE]\n\n',{headers:{'Content-Type':'text/event-stream'}})};
try{
 let response,error;try{response=await onRequestPost({request:new Request('https://review.invalid/api/chat',{method:'POST',headers:{'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.11'},body:'null'}),env:{DASHSCOPE_API_KEY:'review-placeholder-not-real'}})}catch(e){error=e.name}
 results.push({name:'null-request-body',expectation:'Return HTTP 400 without throwing or contacting upstream',ok:response?.status===400,status:response?.status,thrown:error,upstreamCalls:calls});
}finally{globalThis.fetch=originalFetch}
check('inconsistent-cloud-state','step=1, passed=true must be rejected as invalid metadata',()=>{const source=fs.readFileSync('app.js','utf8');const start=source.indexOf('export function parseSocraticPayload(');const end=source.indexOf('/* ==================== 渲染消息',start);if(start<0||end<0)throw Error('Parser changed; update test adapter');const parse=vm.runInNewContext(source.slice(start,end).replace('export function','function')+';parseSocraticPayload');const r=parse('text<!--SOCRATIC:'+JSON.stringify({step:1,passed:true,stageLabel:'test',followups:[]})+'-->');return {ok:!r.meta||r.meta.passed===false,meta:r.meta}});
console.log(JSON.stringify(results,null,2));
const failed=results.filter(r=>!r.ok).length;
console.log(`Remaining checks: ${results.length}; passed: ${results.length-failed}; failed: ${failed}`);
if(failed)process.exitCode=1;
