// crypto.js - small Web Crypto helpers
const Crypto = (function(){
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  function bufToBase64(buf){
    return btoa(String.fromCharCode(...new Uint8Array(buf)));
  }
  function base64ToBuf(b64){
    const str = atob(b64);
    const arr = new Uint8Array(str.length);
    for(let i=0;i<str.length;i++) arr[i]=str.charCodeAt(i);
    return arr.buffer;
  }

  async function deriveKey(masterPassword, saltBase64){
    const salt = base64ToBuf(saltBase64);
    const keyMaterial = await window.crypto.subtle.importKey(
      'raw', enc.encode(masterPassword), {name:'PBKDF2'}, false, ['deriveKey']
    );
    const key = await window.crypto.subtle.deriveKey(
      {name:'PBKDF2', salt, iterations:200_000, hash:'SHA-256'},
      keyMaterial,
      {name:'AES-GCM', length:256},
      false,
      ['encrypt','decrypt']
    );
    return key;
  }

  async function encryptJSON(obj, key){
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const data = enc.encode(JSON.stringify(obj));
    const ct = await window.crypto.subtle.encrypt({name:'AES-GCM', iv}, key, data);
    return {iv: bufToBase64(iv), ct: bufToBase64(ct)};
  }

  async function decryptJSON(payload, key){
    const iv = base64ToBuf(payload.iv);
    const ct = base64ToBuf(payload.ct);
    const pt = await window.crypto.subtle.decrypt({name:'AES-GCM', iv:new Uint8Array(iv)}, key, ct);
    return JSON.parse(dec.decode(pt));
  }

  function makeSalt(){
    return bufToBase64(window.crypto.getRandomValues(new Uint8Array(16)));
  }

  return {deriveKey, encryptJSON, decryptJSON, makeSalt};
})();
