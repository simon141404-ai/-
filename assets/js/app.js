(()=>{"use strict";
const data=window.PORISOR_ARTICLES||[],state={cat:"সব লেখা",q:"",active:null},$=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s));
const bn=s=>String(s).replace(/\d/g,d=>"০১২৩৪৫৬৭৮৯"[+d]);
const safe=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function render(){
 let rows=data.filter(a=>(state.cat==="সব লেখা"||a.category===state.cat)&&(!state.q||[a.title,a.category,a.excerpt,...a.body].join(" ").toLowerCase().includes(state.q)));
 $("#count").textContent=bn(String(rows.length).padStart(2,"0"));$("#empty").hidden=!!rows.length;$("#cards").hidden=!rows.length;
 $("#cards").innerHTML=rows.map((a,i)=>'<article class="card"><div class="card-art '+safe(a.theme)+'"><small>'+bn(i+1)+' / PORISOR</small><span>'+safe(a.glyph)+'</span></div><div class="card-body"><label class="category">'+safe(a.category)+'</label><h3>'+safe(a.title)+'</h3><p>'+safe(a.excerpt)+'</p><div class="card-foot"><span>'+safe(a.time)+' · '+safe(a.date)+'</span><button class="read" data-open="'+safe(a.id)+'">পড়ুন ↗</button></div></div></article>').join("");
}
function selectCat(cat){state.cat=cat;$$("[data-cat]").forEach(b=>b.classList.toggle(b.classList.contains("chip")?"selected":"active",b.dataset.cat===cat));render();}
function openArticle(id,update=true){
 let a=data.find(x=>x.id===id);if(!a)return;state.active=a;
 $("#reader-content").innerHTML='<label class="category">'+safe(a.category)+'</label><h1>'+safe(a.title)+'</h1><div class="meta">পরিসর ডেস্ক　·　'+safe(a.date)+'　·　'+safe(a.time)+' পাঠ</div>'+a.body.map(p=>'<p>'+safe(p)+'</p>').join("");
 $("#reader").classList.add("open");$("#reader").setAttribute("aria-hidden","false");document.body.style.overflow="hidden";if(update)history.pushState({id},"","#read="+encodeURIComponent(id));
}
function closeArticle(update=true){$("#reader").classList.remove("open");$("#reader").setAttribute("aria-hidden","true");document.body.style.overflow="";state.active=null;if(update&&location.hash.startsWith("#read="))history.pushState({},"",location.pathname+location.search);}
$("#search-toggle").onclick=()=>{let s=$("#search-wrap");s.hidden=!s.hidden;if(!s.hidden)$("#search").focus();};
$("#search").oninput=e=>{state.q=e.target.value.trim().toLowerCase();render();};
$("#clear-search").onclick=()=>{$("#search").value="";state.q="";render();};
$("#theme-toggle").onclick=()=>{let t=document.documentElement.dataset.theme==="dark"?"light":"dark";document.documentElement.dataset.theme=t;try{localStorage.setItem("porisor-theme",t)}catch(e){}};
$("#menu-toggle").onclick=()=>$("#nav").classList.toggle("open");
document.addEventListener("click",e=>{let c=e.target.closest("[data-cat]");if(c){selectCat(c.dataset.cat);$("#nav").classList.remove("open");return;}let f=e.target.closest("[data-footcat]");if(f){selectCat(f.dataset.footcat);return;}let o=e.target.closest("[data-open]");if(o)openArticle(o.dataset.open);});
$("#reset").onclick=()=>{state.q="";$("#search").value="";selectCat("সব লেখা");};
$("#close-reader").onclick=()=>closeArticle();
$("#reader").onclick=e=>{if(e.target.id==="reader")closeArticle();};
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeArticle();});
window.addEventListener("popstate",()=>{if(location.hash.startsWith("#read="))openArticle(decodeURIComponent(location.hash.slice(6)),false);else closeArticle(false);});
$("#popular-list").innerHTML=data.filter(a=>a.popular).slice(0,3).map((a,i)=>'<div class="popular-item"><span>'+bn(i+1)+'</span><div><button data-open="'+safe(a.id)+'">'+safe(a.title)+'</button><small>'+safe(a.category)+' · '+safe(a.time)+'</small></div></div>').join("");
$("#year").textContent=bn(new Date().getFullYear());
try{let t=localStorage.getItem("porisor-theme");if(t)document.documentElement.dataset.theme=t;else if(matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.dataset.theme="dark";}catch(e){}
render();if(location.hash.startsWith("#read="))openArticle(decodeURIComponent(location.hash.slice(6)),false);
})();