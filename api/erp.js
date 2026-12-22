import {erpMiddleware} from '../server/erpProxy.js';
import {authorized} from '../server/session.js';
// Fail closed even if Vercel Deployment Protection is off.
export default function handler(req,res){
 return erpMiddleware(process.env,globalThis.fetch,r=>authorized(r,process.env))(req,res);
}
