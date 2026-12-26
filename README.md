# voz. — Conversor de texto em áudio

Aplicação web responsiva de texto para fala, com geração local de arquivos MP3 e WAV, vozes neurais brasileiras e opção clássica. Projeto de portfólio front-end.

## Funcionalidades

- Leitura pela Web Speech API, com seleção de idioma, voz, velocidade, tom, pausa e retomada.
- Exportação neural em português brasileiro com Piper TTS (vozes Faber e Jeff).
- Exportação clássica multilíngue com meSpeak: feminina, masculina e neutra.
- MP3 e WAV, reprodução do arquivo, download e compartilhamento em dispositivos compatíveis.
- Sem limite fixo de caracteres: a síntese trabalha em trechos reunidos num único arquivo.
- Progresso de geração, cancelamento e cache de modelos quando disponível.
- Sem backend, assinatura ou chave de API paga.

## Arquitetura

HTML5, CSS3, JavaScript, Web Speech API, WebAssembly, ONNX Runtime Web, HTML Audio, Blob API e Web Share API.

- `index.html`: interface.
- `style.css`: estilos e layout responsivo.
- `app.js`: leitura pelo navegador.
- `export.js`: interface de exportação, processamento em partes, codificação MP3 e WAV, download.
- `neural.js`: carregamento de modelos Piper ONNX, geração de fonemas e inferência local.

Ao selecionar neural, o texto é convertido em fonemas no próprio dispositivo; os fonemas são processados por um modelo Piper, e os trechos de áudio PCM são codificados em um único arquivo. O aplicativo baixa as dependências e modelos por URLs versionadas somente quando necessário.

## Executar localmente

1. Extraia o ZIP e abra a pasta no VS Code.
2. Use a extensão Live Server ou execute `python -m http.server 8000` na pasta.
3. Abra `http://localhost:8000`, digite um texto, selecione a tecnologia e clique em **Gerar áudio**.

## Publicar no GitHub Pages

Crie um repositório e envie os cinco arquivos de código e este README na raiz. Em **Settings > Pages**, selecione a publicação a partir de uma branch, escolha `main` e a pasta `/ (root)`, e salve.

## Limitações

- A tecnologia neural é uma voz sintetizada por IA, mais natural, não uma gravação humana.
- A exportação neural oferece apenas português brasileiro nesta versão. Para outros idiomas, selecione a tecnologia clássica.
- O primeiro uso de cada modelo neural baixa aproximadamente 60 MB, além dos arquivos do motor e do dicionário de voz. O cache depende do navegador.
- A velocidade é ajustável nas duas tecnologias; o controle de tom é exclusivo da tecnologia clássica e da leitura do navegador.
- Não existe cobrança por caractere ou limite fixo de texto. Memória, processamento, armazenamento e limites de arquivos do dispositivo continuam aplicáveis. WAV padrão tem limite próximo de 4 GB; MP3 é mais compacto.
- É necessária internet para baixar dependências/modelos não armazenados no cache. Aplicativos externos/CDNs podem alterar sua disponibilidade.
- Os modelos Piper Faber e Jeff, exportação MP3/WAV e o modo clássico foram validados em testes de código usando as bibliotecas e modelos reais. O funcionamento deve ser verificado em cada navegador/dispositivo.

## Bibliotecas e modelos externos

- [Piper](https://github.com/OHF-Voice/piper1-gpl) — motor neural de texto para fala.
- [Faber](https://huggingface.co/diffusionstudio/piper-voices/tree/840e38a7e26d813bd6221b78cfbaefa3585b3f71/pt/pt_BR/faber/medium) e [Jeff](https://huggingface.co/rhasspy/piper-voices/tree/6992629d6fdfcf57cbf19cae34e747a532a390f6/pt/pt_BR/jeff/medium), ambos com datasets CC0 conforme as fichas dos modelos.
- [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.20.1 (MIT).
- [Piper WASM](https://github.com/diffusionstudio/piper-wasm) 1.0.0 e [piper-tts-web](https://www.npmjs.com/package/@mintplex-labs/piper-tts-web) 1.0.5 (fonemização).
- [meSpeak.js](https://www.masswerk.at/mespeak/) — Norbert Landsteiner, GNU GPL v3; pacote mespeak 2.0.2.
- [LAME / lamejs](https://github.com/zhuker/lamejs) — pacote @breezystack/lamejs 1.2.7.

As dependências e os pesos são carregados sob demanda e não são incluídos no ZIP. Consulte as licenças dos componentes externos antes de redistribuir ou modificar. A escolha de licença para o código próprio fica a cargo de quem publicar o repositório.
