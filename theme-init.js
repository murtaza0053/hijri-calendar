/* Applies the saved theme + light/dark mode before first paint (shared by all pages). */
(function(){var g=function(k,d){try{var v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}};
var th=g("theme",null);if(!th){th=g("seenVer",null)==null?"gold":"maroon";try{localStorage.setItem("theme",JSON.stringify(th))}catch(e){}}  /* brand-new install → Golden; existing users keep Maroon */
var md=g("mode","light"),r=document.documentElement;r.setAttribute("data-theme",th);if(g("ui","classic")==="modern")r.classList.add("ui-modern");if(g("lang","en")==="ld"){r.classList.add("ld");r.lang="gu-Arab";}  /* Lisan ud-Dawat: right-to-left text, same layout (themes.css html.ld) */
var dk=md==="dark"||(md==="auto"&&matchMedia("(prefers-color-scheme: dark)").matches);r.classList.toggle("dark",dk);
if(!dk&&/^(rose|sky|lavender)$/.test(th)){var m=document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');if(m)m.content="default";}})();
