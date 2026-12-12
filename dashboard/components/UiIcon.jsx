import React from 'react';

const GLYPHS={
  play_circle:<><circle cx="12" cy="12" r="9"/><polygon points="10 8.5 16 12 10 15.5" fill="currentColor" stroke="none"/></>,
  south:<path d="M12 5v14m0 0-5-5m5 5 5-5"/>,
  north:<path d="M12 19V5m0 0-5 5m5-5 5 5"/>,
  edit_note:<><path d="M4 7h10M4 12h7M4 17h5M15.5 14.5l4-4 1.5 1.5-4 4-2 .5.5-2Z"/></>,
  arrow_forward:<path d="M5 12h14m0 0-5-5m5 5-5 5"/>,
  tune:<><path d="M4 7h6m4 0h6M10 4v6M4 17h9m4 0h3M13 14v6M4 12h3m4 0h9M7 9v6"/></>,
  schema:<><rect x="3" y="4" width="6" height="4" rx="1"/><rect x="15" y="10" width="6" height="4" rx="1"/><rect x="3" y="16" width="6" height="4" rx="1"/><path d="M9 6h3v12H9M12 12h3"/></>,
  timer:<><circle cx="12" cy="13" r="8"/><path d="M9 3h6M12 13l3-3"/></>,
  closed_caption:<><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10.5 10a2 2 0 1 0 0 4M16.5 10a2 2 0 1 0 0 4"/></>,
  photo_camera:<><path d="M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8Z"/><circle cx="12" cy="13" r="3.5"/></>,
  wb_sunny:<><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M4.9 4.9l2.1 2.1m10 10 2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/></>,
  trending_up:<path d="m3 17 6-6 4 4 8-8m0 0h-5m5 0v5"/>,
  cloud:<path d="M7 18h10a4 4 0 0 0 .7-7.9A5.5 5.5 0 0 0 7.2 8.7 4 4 0 0 0 7 18Z"/>,
  info:<><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></>,
  visibility:<><path d="M2 12s3.8-6 10-6 10 6 10 6-3.8 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.8"/></>,
  volume_off:<><path d="M11 5 6 9H3v6h3l5 4V5ZM16 9l5 6m0-6-5 6"/></>,
  fullscreen:<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>,
  video_library:<><rect x="3" y="5" width="14" height="14" rx="2"/><polygon points="8.5 9.5 13 12 8.5 14.5" fill="currentColor" stroke="none"/><path d="M21 8v10a2 2 0 0 1-2 2H8"/></>,
  calendar:<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
  person:<><circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></>,
  visibility_off:<><path d="M3 3l18 18M10.6 10.6a2.8 2.8 0 0 0 3.8 3.8"/><path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c6.2 0 10 7 10 7a16.8 16.8 0 0 1-4 4.8M6.6 6.6C4 8.3 2 12 2 12s3.8 6 10 6c1.5 0 2.9-.3 4.1-.9"/></>
};

export default function UiIcon({name,size=20,className,label}){
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden={label?undefined:true} role={label?'img':undefined} aria-label={label} className={className} style={{flex:'none',display:'inline-block',verticalAlign:'middle'}}>{GLYPHS[name]}</svg>;
}

