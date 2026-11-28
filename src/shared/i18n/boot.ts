/** Inline script for <head>: sets lang/dir from the device choice (or the last known venue language) before the first paint, so there is no flash of the wrong direction. */
export const LANG_BOOT = "try{var l=localStorage.getItem('cafe-lang')||localStorage.getItem('cafe-venue-lang');if(l==='en'||l==='ar'){var d=document.documentElement;d.lang=l;d.dir=l==='en'?'ltr':'rtl';}}catch(e){}";
