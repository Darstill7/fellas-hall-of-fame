const copy=document.getElementById('copy'),share=document.getElementById('share');
const url=document.querySelector('link[rel="canonical"]')?.href||location.href;
const title=document.querySelector('meta[property="og:title"]')?.content||document.title;
async function copyLink(){try{await navigator.clipboard.writeText(url);copy.textContent='Copied'}catch{window.prompt('Copy this link',url)}}
copy?.addEventListener('click',copyLink);
share?.addEventListener('click',async()=>{if(navigator.share){try{await navigator.share({title,url})}catch(e){if(e.name!=='AbortError')await copyLink()}}else await copyLink()});
