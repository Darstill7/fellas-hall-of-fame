// Archived edition: scores rendered from canonical commit e2d46f67f2c2d98db65b6525891fa54305679f09; share controls only.
document.getElementById('copy').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);document.getElementById('copy').textContent='Copied'}catch{prompt('Copy link',location.href)}};
document.getElementById('share').onclick=async()=>{if(navigator.share){try{await navigator.share({title:'The Tuesday Hangover: Six Yards from a Felony',url:location.href})}catch{}}else document.getElementById('copy').click()};
