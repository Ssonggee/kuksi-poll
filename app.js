/* 공통: 문항 목록, 저장소(Firebase 또는 데모) */
const NUM = ["①","②","③","④","⑤"];
const SYSKEY = {"순환기계":"circ","호흡기계":"resp","신경계":"neuro"};
const QUESTIONS = (() => {
  const total = {}, seen = {}, out = [];
  SETS.forEach(([s]) => total[s] = (total[s] || 0) + 1);
  SETS.forEach(([s, t]) => {
    seen[s] = (seen[s] || 0) + 1;
    ["기출", "응용"].forEach(kind => out.push({ sys: s, key: SYSKEY[s] || "circ", no: `${seen[s]}/${total[s]}`, topic: t, kind,
      label: `${s} ${seen[s]}/${total[s]} - ${t}`, id: "q" + out.length }));
  });
  return out;
})();

function clientId() {
  let id = null;
  try { id = localStorage.getItem("pollClient"); } catch (_) {}
  if (!id) { id = "c" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); try { localStorage.setItem("pollClient", id); } catch (_) {} }
  return id;
}

function makeStore() {
  const cfg = window.FIREBASE_CONFIG || {};
  if (cfg.databaseURL && window.firebase) {
    firebase.initializeApp(cfg);
    const root = firebase.database().ref("poll");
    return {
      demo: false,
      onState: cb => root.child("state").on("value", s => cb(s.val() || {})),
      setState: obj => root.child("state").update(obj),
      onVotes: cb => root.child("votes").on("value", s => cb(s.val() || {})),
      vote: (qid, id, n) => root.child("votes/" + qid + "/" + id).set(n),
      clear: qid => root.child("votes/" + qid).remove(),
      clearAll: () => root.child("votes").remove(),
      onConn: cb => firebase.database().ref(".info/connected").on("value", s => cb(!!s.val()))
    };
  }
  /* 데모 모드: 같은 브라우저의 탭끼리만 연동 */
  const KEY = "pollDemoData", subs = [];
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) { return {}; } };
  const bc = ("BroadcastChannel" in window) ? new BroadcastChannel("pollDemo") : null;
  const emit = () => { const d = read(); subs.forEach(f => f(d)); };
  const write = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (_) {} if (bc) bc.postMessage(1); emit(); };
  if (bc) bc.onmessage = emit;
  window.addEventListener("storage", emit);
  return {
    demo: true,
    onState: cb => { subs.push(d => cb(d.state || {})); cb(read().state || {}); },
    setState: obj => { const d = read(); d.state = Object.assign(d.state || {}, obj); write(d); },
    onVotes: cb => { subs.push(d => cb(d.votes || {})); cb(read().votes || {}); },
    vote: (qid, id, n) => { const d = read(); d.votes = d.votes || {}; (d.votes[qid] = d.votes[qid] || {})[id] = n; write(d); },
    clear: qid => { const d = read(); if (d.votes) delete d.votes[qid]; write(d); },
    clearAll: () => { const d = read(); d.votes = {}; write(d); },
    onConn: cb => cb(true)
  };
}
function tally(v) { const c = [0,0,0,0,0]; Object.values(v || {}).forEach(n => { if (n >= 1 && n <= 5) c[n-1]++; }); return c; }
function barsHTML(c, mine) {
  const tot = c.reduce((a,b) => a+b, 0), max = Math.max(1, ...c);
  return c.map((n, i) => `<div class="row${mine === i+1 ? " mine" : ""}${n === max && n > 0 ? " max" : ""}"><span class="n">${NUM[i]}</span><span class="track"><i style="width:${n/max*100}%"></i></span><span class="v">${n}명<small>${tot ? Math.round(n/tot*100) : 0}%</small></span></div>`).join("");
}
