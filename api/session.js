import {sessionHandler} from '../server/session.js';
export default function handler(req,res){return sessionHandler(process.env)(req,res);}
