// app.js - glue for the demo password manager
// This file assumes Firebase SDKs are loaded separately (web v9 or v8).

(function(){
  // Lightweight check for firebase v8 global
  if (typeof firebase === 'undefined') {
    console.warn('Firebase SDK not found. Add Firebase scripts to index.html or use CDN.');
  }

  // UI refs
  const signupEmail = document.getElementById('signup-email');
  const signupPassword = document.getElementById('signup-password');
  const signupMaster = document.getElementById('signup-master');
  const signupBtn = document.getElementById('signup-btn');

  const loginEmail = document.getElementById('login-email');
  const loginPassword = document.getElementById('login-password');
  const loginMaster = document.getElementById('login-master');
  const loginBtn = document.getElementById('login-btn');

  const logoutBtn = document.getElementById('logout-btn');
  const logoutAppBtn = document.getElementById('logout-app-btn');
  const signoutDiv = document.getElementById('signout');
  const authSection = document.getElementById('auth');
  const appSection = document.getElementById('app');

  const titleInput = document.getElementById('entry-title');
  const userInput = document.getElementById('entry-username');
  const passInput = document.getElementById('entry-password');
  const addBtn = document.getElementById('add-entry');
  const generateBtn = document.getElementById('generate-btn');
  const exportBtn = document.getElementById('export-btn');
  const entriesDiv = document.getElementById('entries');

  let currentKey = null;
  let db = null;

  function showApp(show){
    appSection.classList.toggle('hidden', !show);
    signoutDiv.classList.toggle('hidden', !show);
    authSection.classList.toggle('hidden', show);
  }

  // Use firebase auth state listener
  if (typeof firebase !== 'undefined') {
    firebase.auth().onAuthStateChanged(async user => {
      if (user) {
        // user signed in
        db = firebase.firestore();
        showApp(true);
        // load entries
        await loadEntries(user.uid);
      } else {
        currentKey = null;
        showApp(false);
        entriesDiv.innerHTML = '';
      }
    });
  }

  signupBtn.addEventListener('click', async ()=>{
    const email = signupEmail.value.trim();
    const pwd = signupPassword.value;
    const master = signupMaster.value;
    if(!email || !pwd || !master){ alert('Provide email, password and master password'); return; }

    // create user
    try{
      const res = await firebase.auth().createUserWithEmailAndPassword(email,pwd);
      const uid = res.user.uid;
      // create salt for this user and store in Firestore
      const salt = Crypto.makeSalt();
      await firebase.firestore().doc(`users/${uid}`).set({salt});
      alert('Signup successful. Now login.');
      signupEmail.value=''; signupPassword.value=''; signupMaster.value='';
    }catch(e){ alert('Signup failed: '+e.message); }
  });

  loginBtn.addEventListener('click', async ()=>{
    const email = loginEmail.value.trim();
    const pwd = loginPassword.value;
    const master = loginMaster.value;
    if(!email || !pwd || !master){ alert('Provide email, password and master password'); return; }
    try{
      const res = await firebase.auth().signInWithEmailAndPassword(email,pwd);
      const uid = res.user.uid;
      // fetch salt
      const doc = await firebase.firestore().doc(`users/${uid}`).get();
      if(!doc.exists) throw new Error('User metadata missing');
      const {salt} = doc.data();
      currentKey = await Crypto.deriveKey(master, salt);
      // cached only in memory
      await loadEntries(uid);
      loginEmail.value=''; loginPassword.value=''; loginMaster.value='';
    }catch(e){ alert('Login failed: '+e.message); }
  });

  logoutBtn.addEventListener('click', ()=>{
    firebase.auth().signOut();
  });

  if (logoutAppBtn) logoutAppBtn.addEventListener('click', ()=>{ firebase.auth().signOut(); });

  addBtn.addEventListener('click', async ()=>{
    if(!currentKey) return alert('Missing master key. Login again with master password.');
    const title = titleInput.value.trim();
    const username = userInput.value;
    const password = passInput.value;
    if(!title||!password) return alert('Title and password required');
    const payload = {title, username, password, createdAt: new Date().toISOString()};
    const encrypted = await Crypto.encryptJSON(payload, currentKey);
    const uid = firebase.auth().currentUser.uid;
    await db.collection('users').doc(uid).collection('entries').add({payload: encrypted});
    titleInput.value=''; userInput.value=''; passInput.value='';
    await loadEntries(uid);
  });

  // generate password
  if (generateBtn) generateBtn.addEventListener('click', ()=>{
    passInput.value = generatePassword(16);
  });

  // export vault (download encrypted JSON)
  if (exportBtn) exportBtn.addEventListener('click', async ()=>{
    if(!firebase.auth().currentUser) return alert('Not signed in');
    const uid = firebase.auth().currentUser.uid;
    const snap = await db.collection('users').doc(uid).collection('entries').get();
    const data = snap.docs.map(d=>({id:d.id,payload:d.data().payload}));
    const blob = new Blob([JSON.stringify({user:uid,entries:data},null,2)],{type:'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `vault-${uid}.json`; a.click(); URL.revokeObjectURL(url);
  });

  async function loadEntries(uid){
    entriesDiv.innerHTML='Loading...';
    const snap = await db.collection('users').doc(uid).collection('entries').orderBy('payload', 'asc').get();
    entriesDiv.innerHTML='';
    if(snap.empty){ entriesDiv.innerHTML='<em>No entries</em>'; return; }
    for(const doc of snap.docs){
      const data = doc.data();
      const container = document.createElement('div'); container.className='entry';
      let decrypted = null;
      try{
        decrypted = await Crypto.decryptJSON(data.payload, currentKey);
      }catch(e){ decrypted = {title:'<cannot-decrypt>', username:'', password:'', error:e.message}; }
      const title = document.createElement('h4'); title.textContent = decrypted.title || '<no title>';
      const username = document.createElement('div'); username.className='meta'; username.textContent = decrypted.username || '';
      const passRow = document.createElement('div'); passRow.style.display='flex'; passRow.style.gap='8px';
      const pass = document.createElement('input'); pass.readOnly=true; pass.value = decrypted.password || '';
      pass.style.background='transparent'; pass.style.border='none'; pass.style.color='inherit';
      const copyBtn = document.createElement('button'); copyBtn.className='copy'; copyBtn.textContent='Copy';
      copyBtn.addEventListener('click', ()=>{ copyToClipboard(pass.value); copyBtn.textContent='Copied'; setTimeout(()=>copyBtn.textContent='Copy',1200); });
      const del = document.createElement('button'); del.className='btn ghost'; del.textContent='Delete';
      del.addEventListener('click', async ()=>{ if(confirm('Delete this entry?')){ await doc.ref.delete(); await loadEntries(uid); }});
      passRow.appendChild(pass); passRow.appendChild(copyBtn); passRow.appendChild(del);
      container.appendChild(title); container.appendChild(username); container.appendChild(passRow);
      if(decrypted.error) container.appendChild(document.createElement('div')).textContent='Decrypt error: '+decrypted.error;
      entriesDiv.appendChild(container);
    }
  }

  // small utilities
  function generatePassword(len=16){
    const set = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+-=[]{}|;:,.<>?';
    let out=''; const r = crypto.getRandomValues(new Uint32Array(len));
    for(let i=0;i<len;i++) out += set[r[i] % set.length];
    return out;
  }

  function copyToClipboard(text){
    try{ navigator.clipboard.writeText(text); }catch(e){ const ta=document.createElement('textarea'); ta.value=text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
  }

})();
