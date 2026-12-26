// Client-side export: no API key or server. Library files are loaded only on demand.
const byId = id => document.getElementById(id);
const editor = byId('text'), language = byId('lang'), voice = byId('exportVoice');
const mode = byId('exportMode');
const format = byId('format'), generate = byId('generate'), result = byId('exportResult');
const audio = byId('audioFile'), download = byId('download'), share = byId('share');
const exportStatus = byId('exportStatus');
const CDN = 'https://cdn.jsdelivr.net/npm/mespeak@2.0.2/';
const voicePaths = {'pt-BR':'pt','pt-PT':'pt-pt','en-US':'en/en-us','es-ES':'es','fr-FR':'fr','it-IT':'it','de-DE':'de'};
const neuralNote = 'A voz neural funciona em português brasileiro. O primeiro uso baixa o modelo (aprox. 60 MB), além das bibliotecas. Ajuste a velocidade; o tom é exclusivo da voz clássica. Sem limite fixo de caracteres.';
const classicNote = 'A voz clássica é mais leve e pode soar robótica. Aplica idioma, velocidade e tom selecionados. Sem limite fixo de caracteres.';
const note = () => mode.value==='neural' ? neuralNote : classicNote;
function syncMode() {
  const isBrazil = language.value === 'pt-BR';
  mode.options[0].disabled = !isBrazil;
  if (!isBrazil) mode.value = 'classic';
  const desired = mode.value === 'neural' ? [['faber','Faber · Brasil'],['jeff','Jeff · Brasil']] : [['f2','Feminina'],['m3','Masculina'],['none','Neutra']];
  const prev=voice.value;
  voice.replaceChildren(...desired.map(([v,l])=>new Option(l,v)));
  if(desired.some(([v])=>v===prev)) voice.value=prev;
}
let engine, enginePromise, currentFile, currentUrl, busy = false, cancelRequested = false, controller;

function updateButton() {
  generate.disabled = busy ? cancelRequested : !editor.value.trim();
  if (!busy && !currentFile) exportStatus.textContent = note();
}
function dispose() {
  if (currentUrl) { audio.pause(); audio.removeAttribute('src'); audio.load(); URL.revokeObjectURL(currentUrl); }
  currentFile = currentUrl = null;
  result.hidden = true;
  updateButton();
}
function status(message) { exportStatus.textContent = message; }
async function getJSON(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Não foi possível carregar a voz.');
  return response.json();
}
async function loadEngine() {
  if (engine) return engine;
  if (!enginePromise) {
    enginePromise = Promise.all([import(CDN + '+esm'), getJSON(CDN + 'src/mespeak_config.json')]).then(([module, config]) => {
      const instance = module.default;
      instance.loadConfig(config);
      if (!instance.isConfigLoaded()) throw new Error('Falha ao configurar o sintetizador.');
      engine = instance;
      return instance;
    }).catch(error => { enginePromise = null; throw error; });
  }
  return enginePromise;
}
const yieldUI = () => new Promise(resolve => setTimeout(resolve, 0));
// Segment at sentence or word boundaries, keeping the entire input.
// The per-segment size is an implementation detail, not a text limit.
function splitText(input, max = 750) {
  const chunks = [];
  let start = 0;
  while (start < input.length) {
    let end = Math.min(start + max, input.length);
    if (end < input.length) {
      const segment = input.slice(start, end);
      const sentence = Math.max(segment.lastIndexOf('. '), segment.lastIndexOf('! '), segment.lastIndexOf('? '), segment.lastIndexOf('\n'));
      const whitespace = Math.max(segment.lastIndexOf(' '), segment.lastIndexOf('\t'), segment.lastIndexOf('\n'));
      if (sentence >= max * .35) end = start + sentence + 1;
      else if (whitespace > 0) end = start + whitespace + 1;
      // Avoid splitting a Unicode surrogate pair.
      else if (/[\uD800-\uDBFF]/.test(input[end - 1])) end--;
    }
    const part = input.slice(start, end).trim();
    if (part) chunks.push(part);
    start = end;
  }
  return chunks;
}
function readPCM(wav) {
  if (!(wav instanceof ArrayBuffer) || wav.byteLength < 44) throw new Error('Áudio inválido.');
  const view = new DataView(wav);
  if (view.getUint32(0) !== 0x52494646 || view.getUint32(8) !== 0x57415645) throw new Error('Formato WAV inválido.');
  let rate, channels, bits, encoding, data;
  for (let p=12; p+8<=wav.byteLength;) {
    const id = view.getUint32(p), size = view.getUint32(p+4,true), at=p+8;
    if (at+size>wav.byteLength) throw new Error('Arquivo WAV incompleto.');
    if (id===0x666d7420 && size>=16) {
      encoding=view.getUint16(at,true); channels=view.getUint16(at+2,true);
      rate=view.getUint32(at+4,true); bits=view.getUint16(at+14,true);
    } else if (id===0x64617461) { data=new Uint8Array(wav,at,size); }
    p=at+size+(size%2);
  }
  if (encoding!==1 || channels!==1 || bits!==16 || !rate || !data || data.length<2 || data.length%2) throw new Error('Formato de áudio incompatível.');
  return {rate, data};
}
function wavHeader(rate, dataLength) {
  // Standard RIFF/WAV uses a 32-bit length. MP3 is preferable for very large files.
  if (dataLength > 0xffffffff - 36) throw new Error('O arquivo excedeu o tamanho máximo do formato WAV; selecione MP3.');
  const out=new ArrayBuffer(44), v=new DataView(out);
  v.setUint32(0,0x52494646); v.setUint32(4,36+dataLength,true); v.setUint32(8,0x57415645);
  v.setUint32(12,0x666d7420); v.setUint32(16,16,true); v.setUint16(20,1,true);
  v.setUint16(22,1,true); v.setUint32(24,rate,true); v.setUint32(28,rate*2,true);
  v.setUint16(32,2,true); v.setUint16(34,16,true); v.setUint32(36,0x64617461); v.setUint32(40,dataLength,true);
  return out;
}
function checkCancelled() { if (cancelRequested) throw new DOMException('Geração cancelada','AbortError'); }
async function synthesizeFile(synthesize, input, extension, chunkSize) {
  const chunks=splitText(input,chunkSize);
  const parts=[];
  let rate=0,totalBytes=0,encoder;
  const Mp3Encoder=extension==='mp3' ? (await import('https://cdn.jsdelivr.net/npm/@breezystack/lamejs@1.2.7/+esm')).Mp3Encoder : null;
  for (let i=0; i<chunks.length; i++) {
    checkCancelled();
    status('Gerando áudio: parte ' + (i+1).toLocaleString('pt-BR') + ' de ' + chunks.length.toLocaleString('pt-BR') + ' · ' + Math.round(i/chunks.length*100) + '%');
    await yieldUI(); checkCancelled();
    const {rate:sampleRate,data} = await synthesize(chunks[i]);
    checkCancelled();
    if (!rate) { rate=sampleRate; if (Mp3Encoder) encoder=new Mp3Encoder(1,rate,96); }
    if (rate!==sampleRate) throw new Error('Taxa de amostragem inconsistente.');
    if (encoder) {
      const view=new DataView(data.buffer,data.byteOffset,data.byteLength);
      for (let at=0; at<data.byteLength; at+=2304) {
        const pcm=new Int16Array(Math.min(1152,(data.byteLength-at)/2));
        for(let j=0;j<pcm.length;j++) pcm[j]=view.getInt16(at+j*2,true);
        const encoded=encoder.encodeBuffer(pcm);
        if(encoded.length) parts.push(new Uint8Array(encoded));
        if(at%(2304*150)===0) { await yieldUI(); checkCancelled(); }
      }
    } else { totalBytes+=data.byteLength; if(totalBytes>0xffffffff-36) throw new Error('O arquivo excedeu o tamanho máximo do formato WAV; selecione MP3.'); parts.push(data); }
  }
  checkCancelled();
  if (encoder) { const flush=encoder.flush(); if(flush.length) parts.push(new Uint8Array(flush)); return new Blob(parts,{type:'audio/mpeg'}); }
  return new Blob([wavHeader(rate,totalBytes),...parts],{type:'audio/wav'});
}
generate.addEventListener('click', async () => {
  if (busy) { cancelRequested = true; controller?.abort(); generate.disabled = true; generate.textContent = 'Cancelando…'; return; }
  if (!editor.value.trim()) return;
  dispose();
  busy = true; cancelRequested = false; controller=new AbortController(); updateButton();
  const input = editor.value.trim(), languageId = language.value, variant = voice.value, extension = format.value;
  const neural = mode.value === 'neural', speedFactor=Number(byId('rate').value);
  const speed = Math.round(175 * speedFactor), pitch = Math.round(50 * Number(byId('pitch').value));
  generate.textContent = 'Cancelar geração';
  try {
    status('Carregando as bibliotecas de voz. No primeiro uso, pode levar alguns segundos…');
    let synthesize;
    if (neural) {
      const {prepareNeural,synthesizeNeural}=await import('./neural.js');
      const model=await prepareNeural(variant,controller.signal,message=>{if(!cancelRequested)status(message)});
      checkCancelled();
      synthesize=chunk=>synthesizeNeural(model,chunk,speedFactor,controller.signal);
    } else {
      const tts = await loadEngine();
      const voiceData = await getJSON(CDN + 'voices/' + voicePaths[languageId] + '.json');
      tts.loadVoice(voiceData);
      if (!tts.isVoiceLoaded(voiceData.voice_id)) throw new Error('Voz não carregada.');
      const options = {rawdata:true, speed, pitch, voice:voiceData.voice_id};
      if (variant !== 'none') options.variant = variant;
      synthesize=chunk=>readPCM(tts.speak(chunk,options));
    }
    checkCancelled();
    const blob = await synthesizeFile(synthesize,input,extension,neural?230:750);
    if (blob.size < 44) throw new Error('O arquivo gerado está vazio.');
    currentFile = new File([blob], 'voz-' + new Date().toISOString().slice(0,10) + '.' + extension, {type:blob.type});
    currentUrl = URL.createObjectURL(currentFile);
    audio.src = currentUrl; download.href = currentUrl; download.download = currentFile.name;
    byId('fileName').textContent = currentFile.name;
    byId('fileSize').textContent = (blob.size/1024).toLocaleString('pt-BR',{maximumFractionDigits:1}) + ' KB';
    share.hidden = !(navigator.share && navigator.canShare && navigator.canShare({files:[currentFile]}));
    result.hidden = false;
    status('Áudio pronto! Ouça o arquivo e escolha baixar ou compartilhar.');
  } catch(error) {
    if (error.name === 'AbortError') status('Geração cancelada. Você pode tentar novamente.');
    else {
      console.error('Exportação:',error);
      status(error.message?.includes('tamanho máximo') ? error.message : neural ? 'Não foi possível carregar ou gerar a voz neural. Verifique a conexão e a memória disponível; se precisar, selecione a tecnologia clássica.' : 'Não foi possível gerar o arquivo. Verifique a conexão e a memória disponível no dispositivo ou tente MP3.');
    }
  } finally {
    busy = false; cancelRequested = false; controller=null; generate.textContent = 'Gerar áudio'; generate.disabled = !editor.value.trim();
  }
});
share.addEventListener('click', async () => {
  if (!currentFile) return;
  try { await navigator.share({files:[currentFile],title:'Áudio gerado no voz.'}); }
  catch(error) { if (error.name !== 'AbortError') status('Não foi possível compartilhar diretamente. Baixe o arquivo e envie pelo aplicativo desejado.'); }
});
for (const id of ['text','lang','exportMode','exportVoice','format','rate','pitch']) {
  const el=byId(id); el.addEventListener(id==='text'||id==='rate'||id==='pitch'?'input':'change',()=>{if(id==='lang'||id==='exportMode')syncMode();if(!busy){dispose();status(note());updateButton();}});
}
for(const id of ['clear','example','reset']) byId(id).addEventListener('click',()=>{if(id==='reset')syncMode();if(!busy){dispose();status(note());updateButton();}});
window.addEventListener('pagehide',()=>{if(currentUrl)URL.revokeObjectURL(currentUrl);});
syncMode();
updateButton();
