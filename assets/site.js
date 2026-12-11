document.querySelectorAll(".menu-toggle").forEach(button=>{button.addEventListener("click",()=>{const nav=document.querySelector(".main-nav");const open=nav.classList.toggle("open");button.setAttribute("aria-expanded",String(open));button.setAttribute("aria-label",open?"메뉴 닫기":"메뉴 열기");});});

async function loadPublicData(){
  const base = location.pathname.includes("/program/") ? "../" : "./";
  const formatDate = value => {
    if(!value) return "";
    const d = new Date(value+"T00:00:00");
    return Number.isNaN(d.getTime()) ? value : new Intl.DateTimeFormat("ko-KR",{month:"2-digit",day:"2-digit"}).format(d);
  };
  try {
    const [noticeResponse,playlistResponse] = await Promise.all([
      fetch(base+"data/notices.json",{cache:"no-store"}),
      fetch(base+"data/playlist.json",{cache:"no-store"})
    ]);
    if(!noticeResponse.ok || !playlistResponse.ok) return;
    const notices=(await noticeResponse.json()).items||[];
    const tracks=(await playlistResponse.json()).items||[];
    const noticePreview=document.querySelector("[data-notice-preview]");
    if(noticePreview){
      noticePreview.innerHTML=notices.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3).map(n=>'<li><a href="'+base+'program/notices.html"><span>'+escapeHTML(n.title)+'</span><time>'+formatDate(n.date)+'</time></a></li>').join("")||'<li class="empty-data">등록된 공지사항이 없습니다.</li>';
    }
    const playlistPreview=document.querySelector("[data-playlist-preview]");
    if(playlistPreview){
      playlistPreview.innerHTML=tracks.slice().sort((a,b)=>b.date.localeCompare(a.date)||a.order-b.order).slice(0,3).map((t,i)=>'<li><span class="track-number">'+String(i+1).padStart(2,"0")+'</span><div><strong>'+escapeHTML(t.composer)+'</strong><small>'+escapeHTML(t.title)+'</small></div><em>'+escapeHTML(t.catalog||"")+'</em></li>').join("")||'<li class="empty-data">등록된 선곡이 없습니다.</li>';
    }
    const noticeList=document.querySelector("[data-notice-list]");
    if(noticeList) noticeList.innerHTML=notices.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(n=>'<article class="public-list-item"><time>'+formatDate(n.date)+'</time><div><h3>'+escapeHTML(n.title)+'</h3><p>'+escapeHTML(n.body||"").replace(/\n/g,"<br>")+'</p></div></article>').join("")||'<p class="empty-data">등록된 공지사항이 없습니다.</p>';
    const trackList=document.querySelector("[data-playlist-list]");
    if(trackList) trackList.innerHTML=tracks.slice().sort((a,b)=>b.date.localeCompare(a.date)||a.order-b.order).map(t=>'<article class="public-list-item"><time>'+formatDate(t.date)+'</time><div><h3>'+escapeHTML(t.composer)+' — '+escapeHTML(t.title)+'</h3><p>'+escapeHTML([t.catalog,t.performer].filter(Boolean).join(" · "))+'</p></div></article>').join("")||'<p class="empty-data">등록된 선곡표가 없습니다.</p>';
  } catch(e){ console.error("SMBS 공개 데이터 로드 실패",e); }
}
function escapeHTML(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
loadPublicData();