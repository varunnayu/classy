// auth.js - handles signup and login flows and redirection to dashboard
document.addEventListener('DOMContentLoaded', ()=>{
  if (typeof firebase === 'undefined') { console.error('Firebase SDK missing'); return; }
  const signupBtn = document.getElementById('signup-btn');
  const loginBtn = document.getElementById('login-btn');

  if (signupBtn) signupBtn.addEventListener('click', async ()=>{
    const email = document.getElementById('signup-email').value.trim();
    const pwd = document.getElementById('signup-password').value;
    const master = document.getElementById('signup-master').value;
    if(!email||!pwd||!master) return alert('Provide email, password and master password');
    try{
      const res = await firebase.auth().createUserWithEmailAndPassword(email,pwd);
      const uid = res.user.uid;
      const salt = Crypto.makeSalt();
      await firebase.firestore().doc(`users/${uid}`).set({salt});
      alert('Account created. Redirecting to login.');
      location.href='login.html';
    }catch(e){ alert('Signup failed: '+e.message); }
  });

  if (loginBtn) loginBtn.addEventListener('click', async ()=>{
    const email = document.getElementById('login-email').value.trim();
    const pwd = document.getElementById('login-password').value;
    const master = document.getElementById('login-master').value;
    if(!email||!pwd||!master) return alert('Provide email, password and master password');
    try{
      const res = await firebase.auth().signInWithEmailAndPassword(email,pwd);
      // store master in sessionStorage temporarily (encrypted? For demo we store a flag and ask for master on dashboard)
      sessionStorage.setItem('vault_master_hint','1');
      location.href = 'dashboard.html';
    }catch(e){ alert('Login failed: '+e.message); }
  });

});
