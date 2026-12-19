(() => {
  'use strict';

  const DATA = window.MARINA_DATA;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isTouch = window.matchMedia('(pointer: coarse)').matches;

  const state = {
    route: 'home',
    busy: false,
    slide: 0,
    slideTimer: null,
    formatIdx: 0,
    storyIdx: 0,
    selectedIdeas: [],
    brief: {
      occasion: DATA.formats[0].title,
      service: 'Организация и ведение',
      date: '',
      guests: '',
      wishes: ''
    }
  };

  /* ---- Toast ---- */
  let toastId;
  const toast = (msg) => {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toastId);
    toastId = setTimeout(() => el.classList.remove('is-show'), 2600);
  };

  /* ---- Router + Double Curtain Transition ---- */
  const getRoute = () => {
    const k = (location.hash || '#/').replace(/^#\/?/, '').split('/')[0] || 'home';
    return DATA.routes[k] ? k : 'home';
  };

  const applyRoute = (r) => {
    state.route = r;
    document.title = DATA.routes[r].title;
    $$('.view').forEach((v) => v.classList.toggle('is-active', v.dataset.view === r));
    $$('[data-nav]').forEach((a) => {
      if (a.dataset.nav === r) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    updateChrome();
    window.scrollTo({ top: 0, behavior: 'instant' });
    observeReveals();
    if (r === 'home') startReel();
    else stopReel();
  };

  const go = (r, skip = false) => {
    if (!DATA.routes[r]) r = 'home';
    closeDrawer();
    if (r === state.route && !skip) {
      window.scrollTo({ top: 0, behavior: reduced.matches ? 'instant' : 'smooth' });
      return;
    }
    const targetHash = `#/${r === 'home' ? '' : r}`;
    if (location.hash !== targetHash) history.pushState(null, '', targetHash);
    if (skip || reduced.matches || state.busy) return applyRoute(r);

    state.busy = true;
    const veil = $('#veil');
    const gold = $('.veil-gold', veil);
    const onyx = $('.veil-onyx', veil);
    const title = $('#veil-title');
    title.textContent = DATA.routes[r].label;
    veil.classList.add('is-active');

    const ease = 'cubic-bezier(0.77, 0, 0.175, 1)';
    gold.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(0%)' }], { duration: 480, easing: ease, fill: 'forwards' });
    const inAnim = onyx.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(0%)' }], { duration: 540, delay: 65, easing: ease, fill: 'forwards' });
    title.animate([{ opacity: 0, transform: 'translateY(22px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 400, delay: 170, fill: 'forwards' });

    inAnim.onfinish = () => {
      applyRoute(r);
      title.animate([{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(-18px)' }], { duration: 250, fill: 'forwards' });
      onyx.animate([{ transform: 'translateY(0%)' }, { transform: 'translateY(-100%)' }], { duration: 560, delay: 100, easing: ease, fill: 'forwards' });
      const outAnim = gold.animate([{ transform: 'translateY(0%)' }, { transform: 'translateY(-100%)' }], { duration: 600, delay: 160, easing: ease, fill: 'forwards' });
      outAnim.onfinish = () => {
        veil.classList.remove('is-active');
        [gold, onyx, title].forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
        state.busy = false;
      };
    };
  };

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-nav]');
    if (!a) return;
    e.preventDefault();
    go(a.dataset.nav);
  });
  window.addEventListener('popstate', () => go(getRoute()));

  /* ---- Header, Drawer & Scroll-to-Top Ring ---- */
  const header = $('#header');
  const burger = $('#burger');
  const drawer = $('#drawer');
  const scrollBtn = $('#scroll-top');
  const scrollCircle = $('circle', scrollBtn);

  function updateChrome() {
    const light = DATA.routes[state.route].lightHeader;
    header.classList.toggle('is-light', light);
    header.classList.toggle('is-scrolled', !light && window.scrollY > 36);

    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const p = Math.min(1, Math.max(0, window.scrollY / max));
    scrollCircle.style.strokeDashoffset = String(145 * (1 - p));
    scrollBtn.classList.toggle('is-show', window.scrollY > 340);
  }

  function closeDrawer() {
    drawer.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
    if (!document.querySelector('dialog[open]')) document.body.classList.remove('is-locked');
  }
  burger.addEventListener('click', () => {
    const open = drawer.classList.toggle('is-open');
    burger.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('is-locked', open);
  });
  scrollBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  window.addEventListener('scroll', updateChrome, { passive: true });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrawer(); });

  /* ---- Reveal Observer ---- */
  let obs;
  function observeReveals() {
    if (obs) obs.disconnect();
    const active = $(`.view[data-view="${state.route}"]`);
    const els = $$('.reveal', active);
    if (reduced.matches) return els.forEach((el) => el.classList.add('is-in'));
    obs = new IntersectionObserver(
      (entries) => entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add('is-in');
          obs.unobserve(en.target);
        }
      }),
      { threshold: 0.12 }
    );
    els.forEach((el) => { el.classList.remove('is-in'); obs.observe(el); });
  }

  const slidesWrap = $('#hero-slides');
  const dotsWrap = $('#hero-dots');
  const slideEls = [];
  const dotEls = [];

  DATA.heroSlides.forEach((s, i) => {
    const div = document.createElement('div');
    div.className = 'hero__slide';
    div.innerHTML = `<img src="${s.image}" alt="${s.tag}">`;
    slidesWrap.append(div);
    slideEls.push(div);

    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'hero-dot';
    b.setAttribute('aria-label', `Кадр ${s.index}`);
    b.innerHTML = `<svg viewBox="0 0 42 42"><circle cx="21" cy="21" r="19"/><circle class="progress" cx="21" cy="21" r="19"/></svg>${s.index}`;
    b.addEventListener('click', () => setSlide(i));
    dotsWrap.append(b);
    dotEls.push(b);
  });

  function typeHeading(slide) {
    const title = $('#hero-title');
    title.setAttribute('aria-label', slide.titleTop + ' ' + slide.titleAccent);
    title.replaceChildren();
    let delay = 0;
    for (const [tag, text] of [['span',slide.titleTop],['em',slide.titleAccent]]) {
      const part = document.createElement(tag);
      part.setAttribute('aria-hidden','true');
      for (const char of text) {
        if (char === ' ') { part.append(' '); continue; }
        const letter = document.createElement('span');
        letter.textContent = char;
        letter.className = 'type-letter';
        letter.style.setProperty('--delay', delay + 'ms');
        part.append(letter);
        delay += char === ',' ? 170 : 66;
      }
      title.append(part);
      delay += 130;
    }
  }

  function setSlide(i) {
    state.slide = (i + DATA.heroSlides.length) % DATA.heroSlides.length;
    const s = DATA.heroSlides[state.slide];
    const next = DATA.heroSlides[(state.slide + 1) % DATA.heroSlides.length];

    slideEls.forEach((el, j) => el.classList.toggle('is-active', j === state.slide));
    dotEls.forEach((el, j) => {
      el.classList.remove('is-active');
      void el.offsetWidth;
      if (j === state.slide) el.classList.add('is-active');
    });

    $('#hero-eyebrow').textContent = s.eyebrow;
    typeHeading(s);
    $('#hero-desc').textContent = s.desc;
    $('#preview-img').src = next.image;
    $('#preview-tag').textContent = next.tag;
    $('#preview-next').textContent = `Кадр ${next.index} →`;


    if (state.route === 'home' && !reduced.matches) {
      stopReel();
      state.slideTimer = setTimeout(() => setSlide(state.slide + 1), 6000);
    }
  }
  function startReel() {
    stopReel();
    if (!reduced.matches) state.slideTimer = setTimeout(() => setSlide(state.slide + 1), 6000);
  }
  function stopReel() { clearTimeout(state.slideTimer); }
  $('#hero-preview').addEventListener('click', () => setSlide(state.slide + 1));

  /* Subtle 2.5D hero mouse parallax */
  if (!isTouch && !reduced.matches) {
    $('#hero').addEventListener('pointermove', (e) => {
      const rx = (e.clientX / window.innerWidth - 0.5) * -6;
      const ry = (e.clientY / window.innerHeight - 0.5) * -4;
      slidesWrap.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
    }, { passive: true });
  }

  /* ---- HOME: Bento Formats ---- */
  const bento = $('#bento-formats');
  DATA.formats.forEach((f, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bento-card reveal';
    btn.dataset.cursor = 'Открыть';
    btn.innerHTML = `
      <img src="${f.image}" alt="${f.title}" loading="lazy">
      <div class="bento-card__content">
        <span class="bento-card__num">${f.num} · ${f.subtitle}</span>
        <h3>${f.title}</h3>
        <p>${f.points[0]}</p>
      </div>
    `;
    btn.addEventListener('click', () => { chooseFormat(i); go('formats'); });
    bento.append(btn);
  });

  /* ---- HOME: Horizontal Filmstrip ---- */
  const strip = $('#filmstrip');
  DATA.filmstrip.forEach((item) => {
    const card = document.createElement('article');
    card.className = 'film-card';
    card.innerHTML = `
      <div class="film-card__img"><img src="${item.image}" alt="${item.title}" loading="lazy"></div>
      <span>${item.sub}</span>
      <strong>${item.title}</strong>
    `;
    strip.append(card);
  });

  /* ---- HOME: Process Grid ---- */
  const proc = $('#process-grid');
  DATA.process.forEach((p, i) => {
    const el = document.createElement('div');
    el.className = `process-card reveal d${i}`;
    el.innerHTML = `
      <div class="process-card__num">${p.step}</div>
      <div>
        <span class="label" style="margin-bottom:8px;">${p.meta}</span>
        <h3>${p.title}</h3>
        <p>${p.text}</p>
      </div>
    `;
    proc.append(el);
  });

  /* ---- FORMATS PAGE ---- */
  const fMedia = $('#formats-media');
  const fAcc = $('#formats-acc');
  function chooseFormat(idx) {
    state.formatIdx = idx;
    const f = DATA.formats[idx];
    fMedia.innerHTML = `<img src="${f.image}" alt="${f.title}">`;
    $$('.format-btn', fAcc).forEach((b, j) => {
      b.setAttribute('aria-expanded', String(j === idx));
      b.nextElementSibling.hidden = j !== idx;
    });
    state.brief.occasion = f.title;
    if (typeof syncBrief === 'function' && $('#occasion-pills').children.length) syncBrief();
  }
  DATA.formats.forEach((f, i) => {
    const row = document.createElement('div');
    row.className = 'format-row';
    row.innerHTML = `
      <button type="button" class="format-btn" aria-expanded="false">
        <span class="format-btn__title"><span>${f.num}</span>${f.title}</span>
        <span class="format-btn__plus">+</span>
      </button>
      <div class="format-panel" hidden>
        <p>${f.desc}</p>
        <ul>${f.points.map((pt) => `<li>${pt}</li>`).join('')}</ul>
        <button type="button" class="u-link" data-b="${i}">Выбрать и составить бриф ↗</button>
      </div>
    `;
    $('.format-btn', row).addEventListener('click', () => chooseFormat(i));
    $('[data-b]', row).addEventListener('click', () => { chooseFormat(i); go('brief'); });
    fAcc.append(row);
  });
  chooseFormat(0);

  /* ---- STORIES / PORTFOLIO PAGE & MODAL ---- */
  const sList = $('#stories-list');
  const sModal = $('#story-modal');
  function openStory(i) {
    state.storyIdx = (i + DATA.ideas.length) % DATA.ideas.length;
    const item = DATA.ideas[state.storyIdx];
    $('#sm-img').src = item.image;
    $('#sm-cat').textContent = `Идея ${item.num} · ${item.format}`;
    $('#sm-title').textContent = item.title;
    $('#sm-text').textContent = item.text;
    if (!sModal.open) { sModal.showModal(); document.body.classList.add('is-locked'); }
  }
  DATA.ideas.forEach((item, i) => {
    const c = document.createElement('article');
    c.className = 'story-card reveal';
    c.dataset.cursor = 'Читать';
    c.innerHTML = `
      <div class="story-card__media"><img src="${item.image}" alt="${item.title}" loading="lazy"></div>
      <div class="story-card__meta"><span>Идея ${item.num}</span><span>${item.format}</span></div>
      <h3>${item.title}</h3>
      <p>${item.text}</p>
    `;
    c.addEventListener('click', () => openStory(i));
    sList.append(c);
  });
  $('#sm-close').addEventListener('click', () => sModal.close());
  $('#sm-prev').addEventListener('click', () => openStory(state.storyIdx - 1));
  $('#sm-next').addEventListener('click', () => openStory(state.storyIdx + 1));
  sModal.addEventListener('close', () => { if (!drawer.classList.contains('is-open')) document.body.classList.remove('is-locked'); });
  $('#sm-take').addEventListener('click', () => {
    const item = DATA.ideas[state.storyIdx];
    if (!state.selectedIdeas.includes(item.title)) state.selectedIdeas.push(item.title);
    state.brief.occasion = item.format;
    if (!$('#b-wishes').value.includes(item.title)) {
      $('#b-wishes').value += ($('#b-wishes').value ? '\n' : '') + `Идея «${item.title}» — ${item.text}`;
      state.brief.wishes = $('#b-wishes').value;
    }
    saveBrief(); syncBrief(); sModal.close();
    toast(`Добавлено в бриф: ${item.title}`);
    go('brief');
  });

  /* ---- ABOUT FAQ ---- */
  const faq = $('#faq-items');
  DATA.faq.forEach((f, i) => {
    const d = document.createElement('details');
    if (i === 0) d.open = true;
    d.innerHTML = `<summary>${f.q}</summary><p>${f.a}</p>`;
    faq.append(d);
  });

  /* ---- VIDEO PAGE ---- */
  const vGrid = $('#video-grid');
  const vModal = $('#video-modal');
  const vFrame = $('#video-frame');
  DATA.videos.forEach((v, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `video-card reveal ${v.wide ? 'video-card--wide' : ''}`;
    b.dataset.cursor = 'Смотреть';
    b.innerHTML = `
      <img src="${v.thumb}" alt="${v.title}" loading="lazy">
      <span class="video-card__play">▷</span>
      <div class="video-card__meta"><strong>${v.title}</strong><span>${v.meta} · 0${i + 1}</span></div>
    `;
    b.addEventListener('click', () => {
      const url = `https://kinescope.io/embed/${v.id}`;
      $('#vm-link').href = url;
      if (navigator.onLine) {
        const f = document.createElement('iframe');
        f.src = `${url}?autoplay=0&muted=1`;
        f.allow = 'fullscreen; picture-in-picture; encrypted-media';
        f.allowFullscreen = true;
        if (!v.wide) f.className = 'is-short';
        vFrame.replaceChildren(f);
      } else {
        vFrame.innerHTML = '<div style="padding:48px;text-align:center;">Для просмотра подключитесь к интернету.</div>';
      }
      vModal.showModal();
      document.body.classList.add('is-locked');
    });
    vGrid.append(b);
  });
  $('#vm-close').addEventListener('click', () => vModal.close());
  vModal.addEventListener('close', () => { vFrame.replaceChildren(); document.body.classList.remove('is-locked'); });

  /* ---- BRIEF STUDIO ---- */
  const KEY = 'marina_v2_brief';
  const occPills = $('#occasion-pills');
  const srvPills = $('#service-pills');
  const services = ['Организация и ведение', 'Только ведение', 'Разработка сценария'];

  DATA.formats.forEach((f) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pill';
    b.textContent = f.title;
    b.addEventListener('click', () => { state.brief.occasion = f.title; saveBrief(); syncBrief(); });
    occPills.append(b);
  });
  services.forEach((s) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pill';
    b.textContent = s;
    b.addEventListener('click', () => { state.brief.service = s; saveBrief(); syncBrief(); });
    srvPills.append(b);
  });

  function saveBrief() {
    try { localStorage.setItem(KEY, JSON.stringify({ brief: state.brief, ideas: state.selectedIdeas })); } catch (_) {}
  }
  function loadBrief() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (d?.brief) state.brief = { ...state.brief, ...d.brief };
      if (Array.isArray(d?.ideas)) state.selectedIdeas = d.ideas;
    } catch (_) {}
    $('#b-date').value = state.brief.date || '';
    $('#b-guests').value = state.brief.guests || '';
    $('#b-wishes').value = state.brief.wishes || '';
    syncBrief();
  }
  function syncBrief() {
    $$('.pill', occPills).forEach((b) => b.classList.toggle('is-active', b.textContent === state.brief.occasion));
    $$('.pill', srvPills).forEach((b) => b.classList.toggle('is-active', b.textContent === state.brief.service));
    $('#c-occasion').textContent = state.brief.occasion || '—';
    $('#c-service').textContent = state.brief.service || '—';
    $('#c-date').textContent = state.brief.date || 'Пока не указано';
    $('#c-guests').textContent = state.brief.guests ? `${state.brief.guests} чел.` : 'Пока не указано';
    const box = $('#c-ideas-box');
    const chips = $('#c-ideas');
    box.hidden = !state.selectedIdeas.length;
    chips.innerHTML = state.selectedIdeas.map((t, i) => `<span class="chip">${t}<button type="button" data-rm="${i}">×</button></span>`).join('');
    $$('[data-rm]', chips).forEach((btn) => btn.addEventListener('click', () => {
      state.selectedIdeas.splice(Number(btn.dataset.rm), 1);
      saveBrief(); syncBrief();
    }));
  }
  const briefText = () => [
    'Бриф для знакомства · Марина Бенкляйн',
    `Повод: ${state.brief.occasion}`,
    `Помощь: ${state.brief.service}`,
    `Дата и город: ${state.brief.date || '—'}`,
    `Гостей: ${state.brief.guests || '—'}`,
    state.selectedIdeas.length ? `Идеи: ${state.selectedIdeas.join(', ')}` : '',
    state.brief.wishes ? `\nПожелания:\n${state.brief.wishes}` : ''
  ].filter(Boolean).join('\n');

  $('#brief-form').addEventListener('input', () => {
    state.brief.date = $('#b-date').value.trim();
    state.brief.guests = $('#b-guests').value.trim();
    state.brief.wishes = $('#b-wishes').value.trim();
    saveBrief(); syncBrief();
  });
  $('#brief-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const a = document.createElement('a');
    a.download = 'Marina-brief.txt';
    a.href = URL.createObjectURL(new Blob([briefText()], { type: 'text/plain;charset=utf-8' }));
    a.click();
    toast('Бриф скачан');
  });
  $('#b-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(briefText()); toast('Скопировано в буфер обмена'); }
    catch (_) { toast('Используйте кнопку «Скачать бриф»'); }
  });
  $('#b-reset').addEventListener('click', () => {
    state.selectedIdeas = [];
    state.brief = { occasion: DATA.formats[0].title, service: services[0], date: '', guests: '', wishes: '' };
    $('#brief-form').reset();
    saveBrief(); syncBrief(); toast('Форма очищена');
  });

  /* Interactive mirror ball */
  {
  const reduce=reduced
  let u=0,px=0,py=0
const globe=$('#globe'),gc=globe.getContext('2d'),facets=[],{sin,cos,PI,pow,abs}=Math
let yaw=0,tilt=0,hold=null,vel=0,previousFrame=0
function smooth(v,a,b){let r=Math.min(1,Math.max(0,(v-a)/(b-a)));return r*r*(3-2*r)}
let seed=43587
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
for(let row=0;row<34;row++){
 const phi=PI*((row+.5)/34-.5),n=Math.max(4,Math.round(cos(phi)*68))
 for(let i=0;i<n;i++){
 let theta=i*2*PI/n
 facets.push([theta,sin(phi),cos(phi),.044,.48*2*PI/n*cos(phi),random(),random(),random(),random()])
 }}
const colors=Array.from({length:512},(_,j)=>{
 let a=j/512
 return 'rgb('+[Math.min(255,30+a*355),Math.min(255,27+a*323),Math.min(255,30+a*300)].map(Math.floor)+')'
})
const shine=document.createElement('canvas');shine.width=shine.height=160
const g=shine.getContext('2d'),grad=g.createRadialGradient(80,80,0,80,80,80)
grad.addColorStop(0,'#fffff8');grad.addColorStop(.12,'#ffecb9aa');grad.addColorStop(.4,'#ffbc4933');grad.addColorStop(1,'#ffb22c00')
g.fillStyle=grad;g.fillRect(0,0,160,160)
g.fillStyle='#fffeeedd'
for(let i=0;i<4;i++){g.translate(80,80);g.rotate(PI/2);g.translate(-80,-80);g.beginPath();g.moveTo(77,80);g.lineTo(80,6);g.lineTo(83,80);g.fill()}
let hot=[],pointStart
const windowsPics=DATA.ideas.map(k=>{const img=new Image();img.src=k.image;img.onload=()=>{if(reduce.matches)draw()};return img})
function drawWindows(ctx,cx,cy,radius,turn,ct,st,e,m){
 const rect=globe.getBoundingClientRect(),arr=[]
 for(let i=0;i<10;i++){
 const a=turn+i*2*PI/10,b=i%2?.45:-.19,r=Math.sqrt(1-b*b)
 const nx=sin(a)*r,ny=b*ct-cos(a)*r*st,nz=b*st+cos(a)*r*ct
 if(nz<.42)continue
 const q=5/(5.1-nz),k=radius*q*(1+e*.72)
 arr.push({i:i%5,X:cx+nx*k,Y:cy+ny*k,Z:nz,size:k*(m?.39:.35),angle:Math.atan2(nx,Math.max(.4,nz))})
 }
 arr.sort((a,b)=>a.Z-b.Z)
 for(const {i,X,Y,Z,size,angle} of arr){
 const pic=windowsPics[i]
 if(!pic.naturalWidth)continue
 const alpha=smooth(Z,.42,.71)*(1-smooth(u,.20,.38))
 if(alpha<.05)continue
 ctx.save();ctx.translate(X,Y);ctx.rotate(angle*.16);ctx.scale(.36+.64*Z,1)
 ctx.globalAlpha=alpha;ctx.fillStyle='#fffbf6';ctx.shadowColor='#1307109a';ctx.shadowBlur=9
 const h=size*.5,cut=Math.min(pic.naturalWidth,pic.naturalHeight)
 ctx.fillRect(-h-1.6,-h-1.6,size+3.2,size+3.2);ctx.shadowBlur=0
 ctx.drawImage(pic,(pic.naturalWidth-cut)/2,(pic.naturalHeight-cut)*.34,cut,cut,-h,-h,size,size)
 const gloss=ctx.createLinearGradient(-h,-h,h,h);gloss.addColorStop(0,'#ffefe887');gloss.addColorStop(.5,'#fff0');gloss.addColorStop(1,'#36283142');ctx.fillStyle=gloss;ctx.fillRect(-h,-h,size,size);ctx.restore()
 if(alpha>.37)hot.push({i,X:X/1.5+rect.left,Y:Y/1.5+rect.top,r:Math.max(25,size*.4)})
 }
}
function targetAt(e){return hot.slice().reverse().find(p=>Math.abs(p.X-e.clientX)<p.r&&Math.abs(p.Y-e.clientY)<p.r)}
globe.addEventListener('pointermove',ev=>{globe.style.cursor=hold?'grabbing':targetAt(ev)?'zoom-in':'grab'})
globe.addEventListener('pointerup',ev=>{
 const pt=targetAt(ev)
 if(pt&&pointStart&&Math.hypot(ev.clientX-pointStart[0],ev.clientY-pointStart[1])<10)openStory(pt.i)
})

function ball(t){
 let w=globe.width,h=globe.height,m=globe.clientWidth<=900 && h>w*.85
 gc.clearRect(0,0,w,h)
 hot=[];if(u>.94)return
 const dt=Math.max(0,Math.min(.08,t-previousFrame));previousFrame=t
 if(!hold&&!reduce.matches){yaw+=vel*dt;vel*=Math.exp(-dt*5)}
 const e=smooth(u,.10,.65),flight=smooth(u,.34,.92),fade=1-smooth(u,.69,.94)
 const cx=w*((m?.5:.752)-(m?0:.18)*flight)+px*6,cy=h*(m?.296:.485)+h*.05*flight+sin(t*1.1)*h*.009
 const radius=Math.min(w*(m?.309:.193),h*(m?.162:.274))
 if(e<1){
  const light=gc.createRadialGradient(cx,cy,radius*.92,cx,cy,radius*1.52)
  light.addColorStop(0,'rgba(255,235,211,.45)')
  light.addColorStop(.24,'rgba(255,234,216,.22)')
  light.addColorStop(.6,'rgba(255,229,205,.065)')
  light.addColorStop(1,'rgba(255,238,222,0)')
  gc.globalAlpha=(1-e)*(.94+.06*sin(t*1.45))
  gc.fillStyle=light
  gc.fillRect(cx-radius*1.53,cy-radius*1.53,radius*3.06,radius*3.06)
  gc.globalAlpha=1
 }
 const protect=(wheelMode||touchMode)&&u>.1
 if(protect){
   gc.save()
   const bounds=globe.getBoundingClientRect()
   const path=new Path2D()
   path.rect(0,0,w,h)
   for(const el of $$('.hero__inner > :first-child,.hero__dots')){
     const b=el.getBoundingClientRect()
     path.rect((b.left-bounds.left-6)*1.5,(b.top-bounds.top-6)*1.5,(b.width+12)*1.5,(b.height+12)*1.5)
   }
   gc.clip(path,'evenodd')
 }
 const zoom=1+flight*1.45,dist=5.1-3.15*flight
 const turn=yaw+t*.11+u*3.4,angle=tilt+.15+py*.1+u*.4,ct=cos(angle),st=sin(angle)
 const all=[],sparks=[]
 for(let [a,b,r,H,W,k,l,f,d] of facets){
   let A=a+turn,X=sin(A),Z=cos(A),nx=X*r,ny=b*ct-Z*r*st,nz=b*st+Z*r*ct
   if(nz<.16&&e===0)continue
   const burst=e*(.46+1.55*k),s=1+burst+flight*1.6
   let x=nx*s+(l-.5)*flight*3,y=ny*s+(f-.5)*flight*3,z=nz*s+flight*(d-.3)*2
   if(z>dist-.36)continue
   let size=radius*zoom*5/(dist-z),xx=cx+x*size,yy=cy+y*size
   if(xx<-.18*w||xx>w*1.18||yy<-.15*h||yy>h*1.15)continue
   let q=e*(d-.5)*14,co=cos(q),si=sin(q)
   let ax=Z*co+nx*si,ay=X*st*co+ny*si,az=-X*ct*co+nz*si
   let bx=-X*b,by=r*ct+Z*b*st,bz=r*st-Z*b*ct
   let U=nx*co-Z*si,V=ny*co-X*st*si,T=nz*co+X*ct*si
   let dot=(U*x+V*y+T*(z-dist))/Math.hypot(x,y,z-dist)
   let L=abs(-2*dot*U+x/dist),M=-2*dot*V+y/dist,N=-2*dot*T-1
   let reflection=.065+.21*Math.max(0,-M)+.17*abs(sin(9*L+N*4))**12+.49*abs(cos(5*M+N*2))**28
   reflection+=.66*abs(cos(5*L+N*3))**38*Math.max(0,1-M*M)+.74*abs(dot)**30
   let key=Math.max(0,-U*.61-V*.49+T*.62)**24+Math.max(0,U*.81-V*.22+T*.54)**45
   let lum=reflection*(.51+.74*l)+key*1.3+.06*f
   if(lum>1.16&&d>.82&&nz>0)sparks.push([xx,yy,Math.min(1.7,lum-.6)*size*.33])
   let aa=1+e*.16
   all.push([z,xx,yy,(ax+x*az/(dist-z))*size*W*aa,(ay+y*az/(dist-z))*size*W*aa,(bx+x*bz/(dist-z))*size*H*aa,(by+y*bz/(dist-z))*size*H*aa,colors[Math.min(511,~~(lum*500))],fade*(1-.83*flight)*(m?1-smooth(yy/h,.39,.51):smooth(xx/w,.34,.53))*(.12+.88*smooth(yy/h,.09,.19))*(1-.9*smooth(yy/h,.66,.80))])
 }
 all.sort((a,b)=>a[0]-b[0])
 if(e<.27){gc.globalAlpha=1-e/.27;gc.fillStyle='#211f23';gc.beginPath();gc.arc(cx,cy,radius*.987,0,PI*2);gc.fill()}
 for(let [,x,y,a,b,c,d,col,alpha] of all){
 gc.globalAlpha=alpha;gc.beginPath();gc.moveTo(x-a-c,y-b-d);gc.lineTo(x+a-c,y+b-d);gc.lineTo(x+a+c,y+b+d);gc.lineTo(x-a+c,y-b+d);gc.closePath();gc.fillStyle=col;gc.fill()
 gc.lineWidth=.85;gc.strokeStyle='#fffefa72';gc.stroke()}
 gc.globalAlpha=fade*(1-flight)*.92;gc.globalCompositeOperation='lighter'
 for(let [x,y,r] of sparks)if(y<h*(m?.45:.74)&&y>h*.1&&(m||x>w*.43))gc.drawImage(shine,x-r/2,y-r/2,r,r)
 gc.globalCompositeOperation='source-over';gc.globalAlpha=1
 if(u<.39)drawWindows(gc,cx,cy,radius,turn,ct,st,e,m)
 if(protect)gc.restore()

}
globe.onpointerdown=e=>{pointStart=[e.clientX,e.clientY];hold=[e.clientX,e.clientY];globe.setPointerCapture(e.pointerId);vel=0}
globe.onpointermove=e=>{if(hold){let dx=e.clientX-hold[0];yaw+=dx*.013;vel=Math.max(-7,Math.min(7,dx*.42));tilt+=(e.clientY-hold[1])*.008;hold=[e.clientX,e.clientY];if(reduce.matches)draw()}}
globe.onlostpointercapture=()=>hold=null

const scene=$('.orb-scene'),hero=$('#hero')
function draw(){
 const t=reduce.matches?0:performance.now()/1000
 ball(t)
}
function resize(){
 if(!hero.offsetWidth)return
 for(const el of [globe]){
   el.width=el.clientWidth*1.5
   el.height=el.clientHeight*1.5
 }
 scene.style.setProperty('--pin',Math.min(0,innerHeight-hero.offsetHeight)+'px')
 draw()
}
new ResizeObserver(resize).observe(hero)
globe.addEventListener('pointermove',ev=>{
 px=ev.clientX/innerWidth-.5
 py=ev.clientY/innerHeight-.5
})
let visible=false
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting}).observe(hero)
function animate(){
 if(visible&&!reduce.matches&&u<1&&!document.querySelector('dialog[open]')&&!document.hidden)draw()
 requestAnimationFrame(animate)
}
animate()

// Each seam uses the two materials and typography of the navigation curtain.
const curtain=document.createElement('div')
curtain.className='scroll-curtain'
curtain.setAttribute('aria-hidden','true')
curtain.innerHTML='<div class="veil-gold"></div><div class="veil-onyx"></div><span class="veil-title"></span>'
document.body.append(curtain)
// Touch and wheel particles share the same animation loop.
let wheelMode=false, touchMode=false, lastY=scrollY, travel=0, frame=0, lastTime=0, until=0
const glass=document.createElement('div')
glass.className='edge-glass'
glass.hidden=true
glass.setAttribute('aria-hidden','true')
document.body.append(glass)
const pieces=Array.from({length:36},(_,i)=>{
 const node=document.createElement('i')
 glass.append(node)
 return {node,right:i%2,phase:(Math.floor(i/2)+random()*.8)/12,
   size:.38+.62*random(),speed:.68+random()*.63,angle:random()*PI*2}
})
function stopGlass(){
 cancelAnimationFrame(frame)
 frame=0
 glass.hidden=true
}
function fall(now){
 frame=0
 if((!wheelMode&&!touchMode)||reduce.matches||state.busy||document.body.classList.contains('is-locked')||now>=until){
   stopGlass();return
 }
 const dt=Math.min(.05,(now-lastTime)/1000)
 lastTime=now
 const H=innerHeight,W=document.documentElement.clientWidth
 const edge=Math.min(84,Math.max(20,W*.05))
 const fade=smooth(until-now,0,touchMode?1050:660)
 const avoid=touchMode
   ? '.view.is-active :is(.marquee,.cta-banner,.container > :not(.bento,.statement),.statement :is(.label,h2,p,a),.hero__inner,.hero,.filmstrip-head),.scroll-top.is-show,.footer'
   : '.view.is-active :is(.marquee,.filmstrip,.cta-banner,.container > *,.hero__inner),.scroll-top.is-show,.footer'
 const skip=$$(avoid).map(el=>el.getBoundingClientRect())
 const top=header.getBoundingClientRect().bottom
 const start=state.route==='home'?smooth(u,.31,.76):1
 glass.hidden=false
 glass.classList.toggle('touch-glass',touchMode)
 glass.style.opacity=fade*start
 for(const [i,p] of pieces.entries()){
   if(i>=24&&!touchMode){p.node.style.opacity=0;continue}
   p.phase=(p.phase+dt*(touchMode?.137:.175)*p.speed)%1
   const y=((p.phase+travel*p.speed)%1)*(H+60)-30
   const a=p.angle+y*.009
   const d=edge*(.5+.19*sin(a*1.35+p.angle))
   const inside=touchMode && (i>=24||i%4<2)
   const x=inside ? W*(.12+.76*((i*.618)%1)+.055*sin(a*.8)) : p.right?W-d:d
   const size=touchMode ? (inside?10+10*p.size:Math.min(edge*.65,16)*(.55+.45*p.size)) : Math.min(19,edge*.39)*p.size
   let clear=Math.min(y-top,H-y)
   for(const box of skip){
     const margin=touchMode?size*.72:size
     if(!box.width||box.right<x-margin||box.left>x+margin)continue
     clear=Math.min(clear,Math.max(box.top-y,y-box.bottom))
   }
   const alpha=(touchMode?smooth(clear,size*.74+1,size+10):smooth(clear,size+3,size+32))*(.48+.42*abs(cos(a)))*(inside?.8:1)
   p.node.style.opacity=alpha
   if(alpha)p.node.style.transform='translate3d('+x+'px,'+y+'px,0) rotate('+a+'rad) scale('+(size/20)+') rotateY('+(touchMode?1.12*sin(a*1.7):a*1.7)+'rad)'
 }
 frame=requestAnimationFrame(fall)
}
function onWheel(ev){
 if(ev.ctrlKey||!ev.deltaY||abs(ev.deltaY)<abs(ev.deltaX)||reduce.matches)return
 touchMode=false
 wheelMode=true
 curtain.hidden=true
}
function resetMode(ev){
 touchMode=ev.type==="touchstart"||ev.pointerType==="touch"
 wheelMode=false
 if(touchMode)return
 stopGlass()
 lastY=scrollY
}
window.addEventListener('wheel',onWheel,{passive:true,capture:true})
window.addEventListener('touchstart',resetMode,{passive:true,capture:true})
window.addEventListener('keydown',resetMode,true)
window.addEventListener('pointerdown',resetMode,true)
window.addEventListener('scroll',()=>{
 const delta=scrollY-lastY
 lastY=scrollY
 if((!wheelMode&&!touchMode)||!delta||state.busy||reduce.matches)return
 travel+=Math.min(.12,abs(delta)*.35/innerHeight)
 until=performance.now()+(touchMode?2550:1200)
 if(!frame){
   lastTime=performance.now()
   frame=requestAnimationFrame(fall)
 }
},{passive:true})
const boundaries=$$('.view').map(view=>({
 view, sections:$$(':scope > section:not(.masthead)',view).map(section=>({
  section,label:$('.label',section)?.textContent.trim()||DATA.routes[view.dataset.view].label
 }))
}))
function syncScroll(){
 const current=boundaries.find(item=>item.view.classList.contains('is-active'))
 if(reduce.matches||!current){
  curtain.hidden=true
  u=0;draw();return
 }
 const H=innerHeight
 if(current.view.dataset.view==='home'){
  const last=u
  u=Math.max(0,Math.min(1,(H-scene.getBoundingClientRect().bottom)/(H*.72)+1))
  if(u===1&&last!==1)draw()
  hero.style.setProperty('--hero-fade',1-smooth(u,.42,1)*.48)
 }
 if(wheelMode){curtain.hidden=true;return}
 const nearest=current.sections.map(({section,label})=>({y:section.getBoundingClientRect().top,label})).find(({y})=>y>0&&y<H)
 curtain.hidden=!nearest
 if(!nearest)return
 const {y,label}=nearest,progress=1-y/H
 const depth=sin(PI*progress)**2
 curtain.style.transform='translate3d(0,'+y+'px,0)'
 curtain.style.setProperty('--depth',depth)
 curtain.style.setProperty('--shift',((progress-.5)*12)+'vh')
 if(curtain.lastChild.textContent!==label)curtain.lastChild.textContent=label
}
let pending=false,restTimer
function queueSync(){
 clearTimeout(restTimer)
 curtain.classList.remove('rest')
 restTimer=setTimeout(()=>curtain.classList.add('rest'),340)
 if(pending)return
 pending=true
 requestAnimationFrame(()=>{pending=false;syncScroll()})
}
window.addEventListener('scroll',queueSync,{passive:true})
window.addEventListener('resize',queueSync)
reduce.addEventListener('change',queueSync)
new ResizeObserver(queueSync).observe($('main'))
queueSync()

  }
  /* ---- Boot ---- */
  loadBrief();
  setSlide(0);
  applyRoute(getRoute());
})();
