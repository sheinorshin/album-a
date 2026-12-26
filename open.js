/* Opens the locked pages with the key that stands after # in the address. The key never leaves the device: a browser does not send that part. */
(async () => {
  const AZ = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', enc = new TextEncoder(), S = crypto.subtle, net = window.fetch.bind(window), base = new URL('.', location.href.split('#')[0]).href;
  addEventListener('hashchange', () => location.reload());
  const need = () => { document.getElementById('need').hidden = false; };
  const text = (location.hash.match(/[0-9A-Za-z]{43}/) || [])[0]; if (!text || !S) return need();                  // a dot or a bracket stuck to the end of the link does no harm
  let n = 0n; for (const c of text) n = n*62n+BigInt(AZ.indexOf(c)); if (n >> 256n) return need();
  const raw = Uint8Array.from(n.toString(16).padStart(64, '0').match(/../g), h => parseInt(h, 16)), H = {name: 'HMAC', hash: 'SHA-256'};
  const root = await S.importKey('raw', raw, H, false, ['sign']), sub = m => S.sign('HMAC', root, enc.encode('album-lock/1/'+m));
  const aes = await S.importKey('raw', await sub('data'), 'AES-GCM', false, ['decrypt']), names = await S.importKey('raw', await sub('name'), H, false, ['sign']);
  const nameOf = async f => [...new Uint8Array(await S.sign('HMAC', names, enc.encode(f))).subarray(0, 10)].map(b => b.toString(16).padStart(2, '0')).join('');
  const get = async u => { for (let i = 0; ; i++) { try { const r = await net(u, {cache: 'no-cache'}); if (r.ok) return await r.arrayBuffer(); if (r.status === 404 || i > 3) throw Object.assign(Error(u), {gone: true}); } catch (e) { if (e.gone || i > 5) throw e; } await new Promise(k => setTimeout(k, 500*2**i)); } };   // a weak connection gets a few more tries
  const unseal = async (f, u) => { const b = await get(u); return S.decrypt({name: 'AES-GCM', iv: new Uint8Array(b, 0, 12), additionalData: enc.encode(f)}, aes, new Uint8Array(b, 12)); };
  let list; try { list = JSON.parse(new TextDecoder().decode(await unseal('.list', 'x/0.bin'))).files; } catch (e) { return e.name === 'OperationError' ? need() : void setTimeout(() => location.reload(), 5000); }
  const TYPE = {html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', wav: 'audio/wav', mp3: 'audio/mpeg', m4a: 'audio/mp4', mp4: 'video/mp4', glb: 'model/gltf-binary', woff2: 'font/woff2', txt: 'text/plain'};
  const local = u => { u = new URL(u, base).href.split(/[?#]/)[0]; const f = u.startsWith(base) && decodeURIComponent(u.slice(base.length)); return f && Object.hasOwn(list, f) ? f : null; };
  const open = async f => new Response(await unseal(f, `x/${await nameOf(f)}.bin`), {headers: {'content-type': TYPE[f.split('.').pop().toLowerCase()] || 'application/octet-stream'}});
  window.fetch = (u, o) => { const f = local(typeof u === 'string' || u instanceof URL ? u : u.url); return f ? open(f) : net(u, o); };      // the page asks for its files as usual, locked ones open on the way
  const words = f => open(f).then(r => r.text()), blob = f => open(f).then(r => r.blob()).then(b => URL.createObjectURL(b));

  /* the real page takes the place of this one */
  const page = new DOMParser().parseFromString(await words('index.html'), 'text/html'), scripts = [...page.querySelectorAll('script')], bodies = scripts.map(s => { const f = s.getAttribute('src') && local(s.getAttribute('src')); return f ? words(f) : null; });
  scripts.forEach(s => s.remove()); page.querySelectorAll('meta[http-equiv],title,meta[charset],meta[name=viewport]').forEach(m => m.localName !== 'title' && m.remove());
  await Promise.all([...page.querySelectorAll('link[rel=stylesheet]')].map(async l => { const f = local(l.getAttribute('href')); if (f) { const s = page.createElement('style'); s.textContent = await words(f); l.replaceWith(s); } }));
  await Promise.all([...page.querySelectorAll('[src],[poster]')].map(async e => { for (const a of ['src', 'poster']) { const f = e.hasAttribute(a) && local(e.getAttribute(a)); if (f) e.setAttribute(a, await blob(f)); } }));
  for (const a of page.documentElement.attributes) document.documentElement.setAttribute(a.name, a.value); document.title = page.title; page.querySelector('title')?.remove();
  document.head.append(...page.head.childNodes); document.getElementById('shell').remove(); document.body.replaceWith(document.adoptNode(page.body));
  for (let i = 0; i < scripts.length; i++) { const s = document.createElement('script'), o = scripts[i]; for (const a of o.attributes) if (!/^(src|defer|async)$/.test(a.name)) s.setAttribute(a.name, a.value); if (bodies[i]) s.textContent = await bodies[i]; else if (o.src) { s.src = o.getAttribute('src'); s.async = false; } else s.textContent = o.textContent; document.body.append(s); if (s.src) await new Promise(k => s.onload = s.onerror = k); }
})();
