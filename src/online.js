const gridFiles=new Map();
async function studioLoadGrid(value){
    if(!value.trim().startsWith('@grid:'))return value;
    const [,path,hash,start,length]=value.trim().split(':');
    if(!gridFiles.has(hash)){
        gridFiles.set(hash,(async()=>{
            const response=await fetch(path+'?v='+hash.slice(0,12));
            if(!response.ok)throw Error('Grid unavailable. Try again online or use the standalone edition.');
            const bytes=await response.arrayBuffer();
            const digest=await crypto.subtle.digest('SHA-256',bytes);
            if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!==hash)
                throw Error('Grid version mismatch. Refresh the page.');
            return new TextDecoder().decode(bytes);
        })().catch(e=>{gridFiles.delete(hash);throw e}));
    }
    return (await gridFiles.get(hash)).slice(+start,+start+Number(length));
}
