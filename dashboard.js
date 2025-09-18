// dashboard.js - renders dashboard and handles encrypted entries
document.addEventListener('DOMContentLoaded', ()=>{
  if (typeof firebase === 'undefined') { console.error('Firebase SDK missing'); return; }
  const root = document.getElementById('app-root');
  root.innerHTML = `
    <section id="app">
      <div class="app-header">
        <div>
          <h2>Vault</h2>
          <p class="muted">Manage your encrypted passwords</p>
        </div>
        <div class="actions">
          <button class="btn ghost" id="export-btn">Export</button>
          <button class="btn" id="signout-btn">Sign out</button>
        </div>
      </div>
      <div class="card">
        <label>Master password (required to unlock)<input id="master-unlock" type="password" placeholder="master password" /></label>
        <div class="row"><button class="btn primary" id="unlock-btn">Unlock</button></div>
      </div>
      <div id="vault-ui" class="hidden">
        <div class="card add-entry">
          <div class="row">
            <input id="entry-title" placeholder="Title (e.g. Gmail)" />
            <input id="entry-username" placeholder="Username or email" />
          </div>
          <div class="row">
            <input id="entry-password" placeholder="Password" />
            <button class="btn" id="generate-btn">Generate</button>
            <button class="btn primary" id="add-entry">Add</button>
          </div>
        </div>
        <h3 class="section-title">Saved entries</h3>
        <div id="entries" class="entries-grid"></div>
      </div>
    </section>
  `;

  const signoutBtn = document.getElementById('signout-btn');
  const unlockBtn = document.getElementById('unlock-btn');
  const exportBtn = document.getElementById('export-btn');
  const vaultUi = document.getElementById('vault-ui');
  const masterInput = document.getElementById('master-unlock');

  let currentKey = null; let db = firebase.firestore();

  signoutBtn.addEventListener('click', ()=>{ firebase.auth().signOut(); location.href='login.html'; });

  unlockBtn.addEventListener('click', async ()=>{
    const master = masterInput.value;
    if(!master) return alert('Enter master password');
    const uid = firebase.auth().currentUser.uid;
    const doc = await db.doc(`users/${uid}`).get();
    if(!doc.exists) return alert('Missing user metadata');
    const {salt} = doc.data();
    try{
      currentKey = await Crypto.deriveKey(master, salt);
      vaultUi.classList.remove('hidden');
      masterInput.value='';
      await loadEntries(uid);
    }catch(e){ alert('Cannot derive key: '+e.message); }
  });

  exportBtn.addEventListener('click', async ()=>{
    const user = firebase.auth().currentUser; if(!user) return alert('Not signed in');
    const snap = await db.collection('users').doc(user.uid).collection('entries').get();
    const data = snap.docs.map(d=>({id:d.id,payload:d.data().payload}));
    const blob = new Blob([JSON.stringify({user:user.uid,entries:data},null,2)],{type:'application/json'});
    const url = URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=`vault-${user.uid}.json`; a.click(); URL.revokeObjectURL(url);
  });

  // generate / add handlers delegated after vault shows
  root.addEventListener('click', async (ev)=>{
    if(ev.target.id==='generate-btn'){
      document.getElementById('entry-password').value = generatePassword(16);
    }
    if(ev.target.id==='add-entry'){
      if(!currentKey) return alert('Unlock vault first');
      const title = document.getElementById('entry-title').value.trim();
      const username = document.getElementById('entry-username').value;
      const password = document.getElementById('entry-password').value;
      if(!title||!password) return alert('Title and password required');
      const payload = {title,username,password,createdAt:new Date().toISOString()};
      const encrypted = await Crypto.encryptJSON(payload, currentKey);
      await db.collection('users').doc(firebase.auth().currentUser.uid).collection('entries').add({payload:encrypted});
      document.getElementById('entry-title').value=''; document.getElementById('entry-username').value=''; document.getElementById('entry-password').value='';
      await loadEntries(firebase.auth().currentUser.uid);
    }
  });

  async function loadEntries(uid){
    const entriesDiv = document.getElementById('entries'); entriesDiv.innerHTML='Loading...';
    const snap = await db.collection('users').doc(uid).collection('entries').get(); entriesDiv.innerHTML='';
    if(snap.empty){ entriesDiv.innerHTML='<em>No entries</em>'; return; }
    for(const doc of snap.docs){
      const data = doc.data(); const container=document.createElement('div'); container.className='entry';
      let decrypted = null; try{ decrypted = await Crypto.decryptJSON(data.payload, currentKey); }catch(e){ decrypted={title:'<cannot-decrypt>',username:'',password:'',error:e.message}; }
      const title = document.createElement('h4'); title.textContent = decrypted.title || '<no title>';
      const username = document.createElement('div'); username.className='meta'; username.textContent = decrypted.username || '';
      const pass = document.createElement('input'); pass.readOnly=true; pass.value = decrypted.password || '';
      pass.style.background='transparent'; pass.style.border='none'; pass.style.color='inherit';
      const copyBtn = document.createElement('button'); copyBtn.className='copy'; copyBtn.textContent='Copy'; copyBtn.addEventListener('click', ()=>{ copyToClipboard(pass.value); copyBtn.textContent='Copied'; setTimeout(()=>copyBtn.textContent='Copy',1200); });
      const editBtn = document.createElement('button'); editBtn.className='btn'; editBtn.textContent='Edit';
      const del = document.createElement('button'); del.className='btn ghost'; del.textContent='Delete';
      del.addEventListener('click', async ()=>{ if(confirm('Delete this entry?')){ await doc.ref.delete(); await loadEntries(uid); }});
      const row = document.createElement('div'); row.style.display='flex'; row.style.gap='8px'; row.appendChild(pass); row.appendChild(copyBtn); row.appendChild(editBtn); row.appendChild(del);
      
      // Edit flow
      editBtn.addEventListener('click', ()=>{
        // replace container content with editable fields
        container.innerHTML = '';
        const tIn = document.createElement('input'); tIn.value = decrypted.title || '';
        const uIn = document.createElement('input'); uIn.value = decrypted.username || '';
        const pIn = document.createElement('input'); pIn.value = decrypted.password || '';
        tIn.style.marginBottom='8px'; uIn.style.marginBottom='8px'; pIn.style.marginBottom='8px';
        const save = document.createElement('button'); save.className='btn primary'; save.textContent='Save';
        const cancel = document.createElement('button'); cancel.className='btn ghost'; cancel.textContent='Cancel';
        container.appendChild(tIn); container.appendChild(uIn); container.appendChild(pIn);
        const ctrl = document.createElement('div'); ctrl.style.display='flex'; ctrl.style.gap='8px'; ctrl.appendChild(save); ctrl.appendChild(cancel);
        container.appendChild(ctrl);

        cancel.addEventListener('click', async ()=>{ await loadEntries(uid); });

        save.addEventListener('click', async ()=>{
          const newTitle = tIn.value.trim(); const newUser = uIn.value; const newPass = pIn.value;
          if(!newTitle||!newPass) return alert('Title and password required');
          const payload = {title:newTitle, username:newUser, password:newPass, updatedAt:new Date().toISOString()};
          try{
            const encrypted = await Crypto.encryptJSON(payload, currentKey);
            await doc.ref.update({payload: encrypted});
            await loadEntries(uid);
          }catch(e){ alert('Update failed: '+e.message); }
        });
      });
      container.appendChild(title); container.appendChild(username); container.appendChild(row);
      if(decrypted.error) container.appendChild(document.createElement('div')).textContent='Decrypt error: '+decrypted.error;
      entriesDiv.appendChild(container);
    }
  }

  // utilities
  function generatePassword(len=16){ const set='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+-=[]{}|;:,.<>?'; let out=''; const r=crypto.getRandomValues(new Uint32Array(len)); for(let i=0;i<len;i++) out+=set[r[i]%set.length]; return out; }
  function copyToClipboard(t){ try{ navigator.clipboard.writeText(t);}catch(e){ const ta=document.createElement('textarea'); ta.value=t; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); } }

  // redirect to login if not signed in
  firebase.auth().onAuthStateChanged(user=>{ if(!user) location.href='login.html'; });

});
