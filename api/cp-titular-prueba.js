import {createHash,timingSafeEqual} from 'node:crypto'
export default function handler(req,res){
res.setHeader('Cache-Control','no-store')
if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json'))return res.status(405).end()
const {code,action}=req.body||{}
if(typeof code!=='string'||code.length!==16||!timingSafeEqual(createHash('sha256').update(code).digest(),Buffer.from('c961f5efdc94de5c5b86cf88d375eee373479cbf3b1c8f88be3fb7fabce0c769','hex')))return res.status(403).json({ok:false})
if(!['access','preview'].includes(action))return res.status(400).end()
return res.json({ok:true,scope:'private-preview',expires:Date.now()+86400000})
}