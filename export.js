// Client-side export: no API key or server. Library files are loaded only on demand.
const byId = id => document.getElementById(id);
const editor = byId('text'), language = byId('lang'), voice = byId('exportVoice');
const format = byId('format'), generate = byId('generate'), result = byId('exportResult');
const audio = byId('audioFile'), download = byId('download'), share = byId('share');
const exportStatus = byId('exportStatus');
const CDN = 'https://cdn.jsdelivr.net/npm/mespeak@2.0.2/';
const voicePaths = {'pt-BR':'pt','pt-PT':'pt-pt','en-US':'en/en-us','es-ES':'es','fr-FR':'fr','it-IT':'it','de-DE':'de'};
const note = 'A voz do arquivo é sintética e pode soar diferente da leitura acima. O idioma, a velocidade e o tom selecionados são aplicados à exportação. Até 5.000 caracteres por arquivo.';
let engine, enginePromise, currentFile, currentUrl, busy = false;

function updateButton() {
  generate.disabled = busy || !editor.value.trim() || editor.value.trim().length > 5000;
  if (!busy && editor.value.trim().length > 5000) exportStatus.textContent = 'Para salvar, divida seu texto em partes de até 5.000 caracteres.';
  else if (!busy && !currentFile) exportStatus.textContent = note;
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
async function encodeMP3(wav) {
  const { Mp3Encoder, WavHeader } = await import('https://cdn.jsdelivr.net/npm/@breezystack/lamejs@1.2.7/+esm');
  const view = new DataView(wav), header = WavHeader.readHeader(view);
  if (!header || header.channels !== 1 || header.dataLen < 2 || header.dataOffset + header.dataLen > wav.byteLength) throw new Error('Formato de áudio inválido.');
  const pcm = new Int16Array(header.dataLen / 2);
  for (let i = 0; i < pcm.length; i++) pcm[i] = view.getInt16(header.dataOffset + i * 2, true);
  const encoder = new Mp3Encoder(1, header.sampleRate, 96), parts = [];
  for (let i = 0; i < pcm.length; i += 1152) {
    const encoded = encoder.encodeBuffer(pcm.subarray(i, i + 1152));
    if (encoded.length) parts.push(new Uint8Array(encoded));
    if (i % (1152 * 150) === 0) await yieldUI();
  }
  const flush = encoder.flush();
  if (flush.length) parts.push(new Uint8Array(flush));
  return new Blob(parts, {type:'audio/mpeg'});
}
generate.addEventListener('click', async () => {
  if (busy || !editor.value.trim() || editor.value.trim().length > 5000) return;
  dispose();
  busy = true; updateButton();
  const input = editor.value.trim(), languageId = language.value, variant = voice.value, extension = format.value;
  const speed = Math.round(175 * Number(byId('rate').value)), pitch = Math.round(50 * Number(byId('pitch').value));
  generate.textContent = 'Gerando…';
  try {
    status('Carregando as bibliotecas de voz. No primeiro uso, pode levar alguns segundos…');
    const tts = await loadEngine();
    const voiceData = await getJSON(CDN + 'voices/' + voicePaths[languageId] + '.json');
    tts.loadVoice(voiceData);
    if (!tts.isVoiceLoaded(voiceData.voice_id)) throw new Error('Voz não carregada.');
    status('Convertendo texto em áudio…');
    await yieldUI();
    const options = {rawdata:true, speed, pitch, voice:voiceData.voice_id};
    if (variant !== 'none') options.variant = variant;
    let wav = tts.speak(input, options);
    if (!(wav instanceof ArrayBuffer) || wav.byteLength <= 44 || new DataView(wav).getUint32(0) !== 0x52494646) throw new Error('Não foi possível sintetizar este texto.');
    let blob;
    if (extension === 'mp3') { status('Codificando o arquivo MP3…'); blob = await encodeMP3(wav); }
    else blob = new Blob([wav], {type:'audio/wav'});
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
    console.error('Exportação:',error);
    status('Não foi possível gerar o arquivo. Verifique sua conexão, tente um texto menor ou selecione WAV.');
  } finally {
    busy = false; generate.textContent = 'Gerar áudio'; generate.disabled = !editor.value.trim() || editor.value.trim().length > 5000;
  }
});
share.addEventListener('click', async () => {
  if (!currentFile) return;
  try { await navigator.share({files:[currentFile],title:'Áudio gerado no voz.'}); }
  catch(error) { if (error.name !== 'AbortError') status('Não foi possível compartilhar diretamente. Baixe o arquivo e envie pelo aplicativo desejado.'); }
});
for (const id of ['text','lang','exportVoice','format','rate','pitch']) {
  const el=byId(id); el.addEventListener(id==='text'||id==='rate'||id==='pitch'?'input':'change',()=>{if(!busy){dispose();status(note);updateButton();}});
}
for(const id of ['clear','example','reset']) byId(id).addEventListener('click',()=>{if(!busy){dispose();status(note);updateButton();}});
window.addEventListener('pagehide',()=>{if(currentUrl)URL.revokeObjectURL(currentUrl);});
updateButton();
