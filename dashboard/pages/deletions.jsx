import React from 'react';
import Link from 'next/link';
import {currentOwner,services} from '../server/auth.mjs';

export async function getServerSideProps({req,res,query}){
 res.setHeader('Cache-Control','private, no-store');
 const ownerId=await currentOwner(req);if(!ownerId)return {redirect:{destination:'/sign-in',permanent:false}};
 if(query.after!==undefined&&(typeof query.after!=='string'||!/^[a-f0-9-]{36}$/.test(query.after)))return {notFound:true};
 const rows=await (await services()).lifecycleJobs.find({ownerId,scope:'project',...(query.after?{_id:{$gt:query.after}}:{})}).sort({_id:1}).limit(21).toArray();
 return {props:{items:rows.slice(0,20).map(r=>({id:r._id,state:r.state,createdAt:r.createdAt.toISOString()})),after:rows.length>20?rows[19]._id:null}};
}
export default function Deletions({items,after}){
 return <><Link href="/dashboard">Back to My videos</Link><h1>Deletion status</h1><p>Access is removed as soon as deletion is accepted. Files are removed after running work stops. Storage failures retry automatically while the cleanup service is running.</p><button type="button" onClick={()=>window.location.reload()}>Refresh status</button>
 {items.length?<ul>{items.map(item=><li key={item.id}><strong>{item.state==='completed'?'Cleanup completed':item.state==='retrying'?'Cleanup will retry':'Waiting for cleanup'}</strong> · Requested <time dateTime={item.createdAt}>{item.createdAt.slice(0,16).replace('T',' ')} UTC</time><p>Request {item.id}</p></li>)}</ul>:<p>No project deletion requests.</p>}
 {after&&<Link href={'/deletions?after='+encodeURIComponent(after)}>More requests</Link>}
 <p>Instagram posts already published are not removed by deleting a project.</p></>;
}
