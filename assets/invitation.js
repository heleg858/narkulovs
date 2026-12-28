"use strict";

(() => {
  const get = id => document.getElementById(id);
  const player = get('track');
  const sound = document.querySelector('.play');
  const audioState = playing => {
    sound.setAttribute('aria-pressed',String(playing));
    sound.title = playing ? 'Выключить музыку' : 'Включить музыку';
    sound.setAttribute('aria-label',sound.title);
  };
  player.addEventListener('playing',()=>audioState(true));
  player.addEventListener('pause',()=>audioState(false));
  sound.addEventListener('click',async ()=>{
    get('audio-error').hidden=true;
    if (!player.paused) { player.pause(); return; }
    try { await player.play(); }
    catch (e) {
      if(e.name !== 'AbortError') { audioState(false); get('audio-error').hidden=false; }
    }
  });

  // При переносе в другую папку ссылка внутри события меняется вместе с сайтом.
  if (/^https?:$/.test(location.protocol)) {
    const url = new URL('./',location.href).href;
    const event = [
      'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Timur and Tori//Wedding//RU','CALSCALE:GREGORIAN',
      'BEGIN:VEVENT','UID:timur-i-tori-20270814@'+location.hostname,'DTSTAMP:20261229T000000Z',
      'DTSTART;VALUE=DATE:20270814','DTEND;VALUE=DATE:20270815','SUMMARY:Свадьба Тимура и Тори',
      'DESCRIPTION:Место и время сбора гостей появятся на сайте ближе к свадьбе.\\n'+url,
      'URL:'+url,'TRANSP:OPAQUE','BEGIN:VALARM','TRIGGER:-P7D','ACTION:DISPLAY',
      'DESCRIPTION:Проверьте место и время встречи на сайте свадьбы Тимура и Тори.',
      'END:VALARM','END:VEVENT','END:VCALENDAR',''
    ];
    const encoder = new TextEncoder();
    const fold = line => {
      let out='',part='';
      for(const ch of line) {
        if(encoder.encode(part+ch).length>74) {out+=part+'\r\n';part=' ';}
        part+=ch;
      }
      return out+part;
    };
    const blob = new Blob([event.map(fold).join('\r\n')], {type:'text/calendar;charset=utf-8'});
    get('calendar-link').href = URL.createObjectURL(blob);
  }

  const endpoint = String(window.WEDDING_RSVP || '').trim();
  const validEndpoint = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint);
  const form = get('rsvp-form'), fields = form.elements;
  const heading = get('guest-heading'), originalHeading=heading.innerHTML;
  const storageName = 'timur-tori-2027:' + new URL('./',location.href).pathname + ':' + endpoint;
  const getCount = id => Number(get(id).value);
  let onFile=false, key='', pending=false;
  function showError(text) {
    get('form-error').textContent=text;
    get('form-error').hidden=!text;
  }
  function adjustCounters() {
    document.querySelectorAll('[data-step]').forEach(button=>{
      const n = Number(button.parentElement.querySelector('output').value)+Number(button.dataset.step);
      button.disabled = n<1 || n>12;
    });
  }
  function refresh() {
    const coming=fields.answer.value==='yes';
    document.querySelectorAll('[data-if-coming]').forEach(node=>{
      node.hidden=!coming;
      const group=node.querySelector('fieldset');
      if(group) group.disabled=!coming;
    });
    const children=coming && fields.withChildren.value==='yes';
    get('child-row').hidden=!children;
    const allergies=coming && fields.hasAllergies.value==='yes';
    get('foods-row').hidden=!allergies;
    fields.ingredients.disabled=!allergies;
    fields.ingredients.required=allergies && !onFile;
    get('foods-kept').hidden=!onFile || !!fields.ingredients.value.trim();
    fields.note.placeholder= fields.answer.value==='no' ? 'Пара слов для Тимура и Тори' :
      coming && (getCount('adults')>1 || children) ? 'Имена остальных гостей и пожелания к меню' : 'Пожелания к меню или вопрос для нас';
    adjustCounters();
  }
  function moveToReply() {
    get('answer').focus({preventScroll:true});
    get('answer').scrollIntoView({block:'start'});
  }
  function displayAnswer(item, scroll) {
    key=item.key;
    fields.guest.value=item.guest;
    fields.email.value=item.email || '';
    fields.answer.value=item.attendance;
    fields.withChildren.value=item.attendance==='yes'?(item.childrenCount?'yes':'no'):'';
    fields.hasAllergies.value=item.attendance==='yes'?(item.foodsOnFile?'yes':'no'):'';
    onFile=!!item.foodsOnFile;
    fields.ingredients.value='';
    get('adults').value=String(item.adults || 1);
    get('children').value=String(item.childrenCount || 1);
    fields.note.value=item.note || '';
    refresh();
    form.hidden=true;
    heading.innerHTML='Спасибо <em>за ответ!</em>';
    get('receipt').textContent=item.guest+', ваш ответ сохранён.';
    get('reply-text').textContent=({
      yes:'Будем ждать встречи! Загляните сюда ближе к свадьбе за адресом и временем сбора.',
      maybe:'Когда определитесь, вернитесь к анкете в этом браузере, чтобы изменить ответ.',
      no:'Будем скучать! Если планы изменятся, вы сможете обновить ответ здесь.'
    })[item.attendance];
    get('thanks').hidden=false;
    if(scroll) moveToReply();
  }
  function edit(fresh) {
    if(fresh) {
      key=''; onFile=false; form.reset();
      get('adults').value='1'; get('children').value='1';
    }
    get('thanks').hidden=true;
    form.hidden=false;
    heading.innerHTML=originalHeading;
    showError('');
    refresh();
    moveToReply();
  }
  get('edit').addEventListener('click',()=>edit(false));
  get('new').addEventListener('click',()=>edit(true));
  form.addEventListener('input',()=>{showError('');refresh();});
  form.addEventListener('change',refresh);
  form.querySelectorAll('[data-step]').forEach(button=>{
    button.addEventListener('click',()=>{
      const output=button.parentElement.querySelector('output');
      output.value=String(Math.max(1,Math.min(12,Number(output.value)+Number(button.dataset.step))));
      refresh();
    });
  });
  const uuid=()=>crypto.randomUUID ? crypto.randomUUID() :
    'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,token=>{
      const n=crypto.getRandomValues(new Uint8Array(1))[0]&15;
      return (token==='x'?n:(n&3)|8).toString(16);
    });

  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if(pending)return;
    showError('');
    if(!validEndpoint) {
      showError('Приём анкет пока не подключён. Ваш ответ не отправлен.');
      return;
    }
    const guest=fields.guest.value.trim(), email=fields.email.value.trim();
    const attendance=fields.answer.value, coming=attendance==='yes';
    if(!guest){showError('Напишите, пожалуйста, как вас зовут.');fields.guest.focus();return;}
    if(email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
      showError('Проверьте адрес электронной почты или оставьте поле пустым.');fields.email.focus();return;
    }
    const adults=coming?getCount('adults'):0;
    const childrenCount=coming && fields.withChildren.value==='yes' ? getCount('children') : 0;
    const hasAllergies=coming && fields.hasAllergies.value==='yes';
    const foods=fields.ingredients.value.trim();
    if(hasAllergies && !foods && !onFile) {
      showError('Укажите, какие продукты нужно исключить.');fields.ingredients.focus();return;
    }
    if(!key)key=uuid();
    const answer={key,guest,email,attendance,adults,childrenCount,foodsOnFile:hasAllergies,note:fields.note.value.trim()};
    const data={...answer,requestId:uuid(),website:fields.website.value,foodAllergies:hasAllergies?(foods || undefined):''};
    pending=true;
    form.setAttribute('aria-busy','true');
    const active=Array.from(form.querySelectorAll('input,button,textarea')).filter(c=>!c.disabled);
    active.forEach(c=>c.disabled=true);
    get('send').querySelector('span').textContent='Сохраняем…';
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),35000);
    let ok=false;
    try {
      const response=await fetch(endpoint,{
        method:'POST',credentials:'omit',redirect:'follow',referrerPolicy:'no-referrer',
        headers:{'Content-Type':'text/plain;charset=UTF-8'},
        body:JSON.stringify(data),signal:controller.signal
      });
      if(!response.ok)throw new Error();
      const result=await response.json();
      if(result.ok!==true || result.requestId!==data.requestId)throw new Error();
      ok=true;
      // Список продуктов хранится только в самой таблице.
      try{localStorage.setItem(storageName,JSON.stringify(answer));}catch{}
    } catch {
      showError('Не удалось подтвердить запись ответа. Попробуйте ещё раз или свяжитесь с Тимуром и Тори.');
    } finally {
      clearTimeout(timer);
      pending=false;
      active.forEach(c=>c.disabled=false);
      form.removeAttribute('aria-busy');
      get('send').querySelector('span').textContent='Отправить ответ';
      if(ok) displayAnswer(answer,true);
    }
  });

  get('send').disabled=false;
  refresh();
  try{
    const saved=JSON.parse(localStorage.getItem(storageName)||'null');
    if(saved && typeof saved.guest==='string' && typeof saved.key==='string' && ['yes','no','maybe'].includes(saved.attendance))displayAnswer(saved,false);
  }catch{}
})();
