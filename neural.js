// Piper neural speech synthesis, entirely in the browser.
// ONNX Runtime Web and phonemizer are version-pinned, loaded only on demand.
const ORT_BASE = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';
const PHONEMIZER_BASE = 'https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/';
const PHONEMIZER_MODULE = 'https://cdn.jsdelivr.net/npm/@mintplex-labs/piper-tts-web@1.0.5/dist/piper-o91UDS6e.js/+esm';
const MODEL_BASES = {faber:'https://huggingface.co/diffusionstudio/piper-voices/resolve/840e38a7e26d813bd6221b78cfbaefa3585b3f71/',jeff:'https://huggingface.co/rhasspy/piper-voices/resolve/6992629d6fdfcf57cbf19cae34e747a532a390f6/'};
export const models = {
  faber: 'pt/pt_BR/faber/medium/pt_BR-faber-medium.onnx',
  jeff: 'pt/pt_BR/jeff/medium/pt_BR-jeff-medium.onnx'
};
let runtime, active, phonemizer, phonemeIds, phonemeError;
const cacheName = 'voz-piper-v1';
const abortIfNeeded = signal => signal?.throwIfAborted();

async function getBytes(url, signal, progress, label) {
  abortIfNeeded(signal);
  let cache;
  try { cache = await globalThis.caches?.open(cacheName); } catch {}
  let response;
  try { response = await cache?.match(url); } catch {}
  if (response) { progress?.(label+' · usando arquivos já baixados'); return response.arrayBuffer(); }
  response = await fetch(url, {signal, mode:'cors'});
  if (!response.ok) throw new Error('Falha ao obter '+label+' ('+response.status+').');
  const total = Number(response.headers.get('content-length')) || 0;
  const reader = response.body?.getReader();
  let blob;
  if (reader) {
    const parts=[]; let loaded=0, previous=-1;
    while (true) {
      abortIfNeeded(signal);
      const {done,value} = await reader.read();
      if (done) break;
      parts.push(value); loaded+=value.byteLength;
      const mb=Math.floor(loaded/1048576);
      if (mb!==previous) {
        previous=mb;
        progress?.(label+' · '+(total ? Math.min(100,Math.round(loaded/total*100))+'%' : mb+' MB'));
      }
    }
    blob=new Blob(parts);
  } else blob=await response.blob();
  abortIfNeeded(signal);
  if (!blob.size) throw new Error('Download vazio.');
  try { await cache?.put(url,new Response(blob)); } catch {}
  return blob.arrayBuffer();
}
async function prepareRuntime(signal, progress) {
  if (runtime && phonemizer) return runtime;
  progress?.('Preparando o motor de voz neural…');
  const ort = await import(ORT_BASE+'ort.wasm.min.mjs');
  ort.env.wasm.numThreads=1; // no cross-origin-isolation requirement
  ort.env.wasm.wasmPaths=ORT_BASE;
  abortIfNeeded(signal);
  const {createPiperPhonemize} = await import(PHONEMIZER_MODULE);
  const data=await getBytes(PHONEMIZER_BASE+'piper_phonemize.data',signal,progress,'Baixando o dicionário de voz');
  const wasm=await getBytes(PHONEMIZER_BASE+'piper_phonemize.wasm',signal,progress,'Baixando o sintetizador');
  abortIfNeeded(signal);
  phonemizer=await createPiperPhonemize({
    print(line){try{const obj=JSON.parse(line);if(Array.isArray(obj.phoneme_ids))phonemeIds=obj.phoneme_ids;}catch{}},
    printErr(line){phonemeError=line;},
    locateFile(file){return PHONEMIZER_BASE+file.split('/').at(-1);},
    wasmBinary:new Uint8Array(wasm),
    getPreloadedPackage(){return data;}
  });
  runtime=ort;
  return runtime;
}

export async function prepareNeural(modelId, signal, progress) {
  if (!Object.hasOwn(models,modelId)) throw new Error('Voz neural desconhecida.');
  abortIfNeeded(signal);
  if (active?.id===modelId) return active;
  const ort=await prepareRuntime(signal,progress);
  const base=MODEL_BASES[modelId]+models[modelId];
  progress?.('Carregando a configuração da voz…');
  const config=JSON.parse(new TextDecoder().decode(await getBytes(base+'.json',signal,progress,'Configuração da voz')));
  const model=await getBytes(base,signal,progress,'Baixando modelo neural (aprox. 60 MB)');
  abortIfNeeded(signal);
  if (active) { await active.session.release(); active=null; }
  progress?.('Inicializando a voz neural no dispositivo…');
  const session=await ort.InferenceSession.create(new Uint8Array(model),{executionProviders:['wasm']});
  active={id:modelId,config,session,ort};
  abortIfNeeded(signal);
  return active;
}

export async function synthesizeNeural(model, text, speed, signal) {
  abortIfNeeded(signal);
  const {config,session,ort}=model;
  phonemeIds=null; phonemeError=null;
  phonemizer.callMain(['-l',config.espeak.voice,'--input',JSON.stringify([{text:text.trim()}]),'--espeak_data','/espeak-ng-data']);
  if (!phonemeIds?.length) throw new Error(phonemeError || 'Não foi possível interpretar este trecho.');
  const ids=BigInt64Array.from(phonemeIds,BigInt);
  const inference=config.inference;
  const rateFactor=Math.max(.5,Math.min(2,Number(speed)||1));
  const feeds={
    input:new ort.Tensor('int64',ids,[1,ids.length]),
    input_lengths:new ort.Tensor('int64',BigInt64Array.of(BigInt(ids.length)),[1]),
    scales:new ort.Tensor('float32',Float32Array.of(inference.noise_scale,inference.length_scale/rateFactor,inference.noise_w),[3])
  };
  if (session.inputNames.includes('sid')) feeds.sid=new ort.Tensor('int64',BigInt64Array.of(0n),[1]);
  const result=await session.run(feeds);
  abortIfNeeded(signal);
  const samples=result.output?.data;
  if (!samples?.length) throw new Error('O modelo não retornou áudio.');
  const pcm=new Uint8Array(samples.length*2), view=new DataView(pcm.buffer);
  for(let i=0;i<samples.length;i++){
    const value=Math.max(-1,Math.min(1,samples[i]));
    view.setInt16(i*2,value<0?Math.round(value*32768):Math.round(value*32767),true);
  }
  return {rate:config.audio.sample_rate,data:pcm};
}
