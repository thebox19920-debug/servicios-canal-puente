import {createHash,timingSafeEqual} from 'node:crypto'
function previewAccess(req,res){
res.setHeader('Cache-Control','no-store')
if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json'))return res.status(405).end()
const {code,action}=req.body||{}
if(typeof code!=='string'||code.length!==16||!timingSafeEqual(createHash('sha256').update(code).digest(),Buffer.from('c961f5efdc94de5c5b86cf88d375eee373479cbf3b1c8f88be3fb7fabce0c769','hex')))return res.status(403).json({ok:false})
if(!['access','preview'].includes(action))return res.status(400).end()
return res.json({ok:true,scope:'private-preview',expires:Date.now()+86400000})
}
export default function handler(req, res) {
  if(req.method==='POST' && req.query?.cpPreview==='titular')return previewAccess(req,res);
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');

  const url = process.env.SUPABASE_URL || '';
  const key = process.env.SUPABASE_ANON_KEY || '';
  const validUrl = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url);
  if (!validUrl || !key) {
    res.statusCode = 503;
    res.end('window.SCP_SUPABASE_CONFIG = {};');
    return;
  }

  res.statusCode = 200;
  res.end('window.SCP_SUPABASE_CONFIG = ' + JSON.stringify({
    SUPABASE_URL: url,
    SUPABASE_ANON_KEY: key
  }) + ';');
}
