// The few GitHub API calls the editor needs. The key is sent to api.github.com only.
const GH={
  key:'',
  async call(method,path,body,raw){
    const r=await fetch(`https://api.github.com/repos/${CONFIG.owner}/${CONFIG.repo}${path}`,{method,cache:'no-store',
      headers:{Authorization:'Bearer '+this.key,Accept:raw?'application/vnd.github.raw+json':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...(body?{'Content-Type':'application/json'}:{})},
      body:body&&JSON.stringify(body)});
    if(!r.ok){const e=new Error('GitHub '+r.status);e.status=r.status;throw e}
    return raw?r.text():r.json();
  },
  async canPush(){return !!(await this.call('GET','')).permissions?.push},
  // The card files at a commit (default: the newest one on the branch).
  async list(commit){
    const sha=commit||(await this.call('GET','/git/ref/heads/'+CONFIG.branch)).object.sha;
    const all=await this.call('GET',`/contents/${CONFIG.folder}?ref=${sha}`);
    return{sha,files:all.filter(f=>f.type==='file'&&f.name.endsWith('.yaml'))};
  },
  read(blob){return this.call('GET','/git/blobs/'+blob,null,true)},
  // One commit holding every changed file; text null removes a file. Returns null if the branch moved meanwhile.
  async commit(parent,files,message){
    const from=(await this.call('GET','/git/commits/'+parent)).tree.sha;
    const drop=new Set(files.filter(f=>f.text!==null).map(f=>f.name));
    const tree=files.filter(f=>f.text!==null||!drop.has(f.name)).map(f=>({path:CONFIG.folder+'/'+f.name,mode:'100644',type:'blob',...(f.text===null?{sha:null}:{content:f.text})}));
    const t=await this.call('POST','/git/trees',{base_tree:from,tree});
    const c=await this.call('POST','/git/commits',{message,tree:t.sha,parents:[parent]});
    try{await this.call('PATCH','/git/refs/heads/'+CONFIG.branch,{sha:c.sha,force:false})}
    catch(e){if(e.status===422||e.status===409)return null;throw e}
    return c.sha;
  }
};
