# voz. — Conversor de texto em áudio

Aplicação web responsiva que transforma textos em narrações e permite exportar arquivos MP3 e WAV para salvar e compartilhar. Projeto de portfólio de desenvolvimento front-end.

## Funcionalidades

- Leitura pela Web Speech API, com seleção de idioma, voz, velocidade, tom, pausa e retomada.
- Contagem de caracteres e palavras e estimativa de tempo de leitura.
- Exportação de MP3 e WAV sem limite fixo de caracteres: o texto é processado em trechos e reunido em um único arquivo.
- Progresso de geração e possibilidade de cancelamento.
- Player para ouvir o arquivo antes de baixar e compartilhamento nativo quando disponível.
- Layout adaptado a computadores e celulares.

## Tecnologias e execução

HTML5, CSS3, JavaScript, Web Speech API, HTML Audio, Blob API e Web Share API. A exportação carrega meSpeak e LAME por CDN, sem chave de API ou backend.

1. Abra a pasta do projeto no VS Code.
2. Utilize a extensão Live Server para servir `index.html` ou execute `python -m http.server 8000` (requer Python) e abra `http://localhost:8000`.
3. Digite ou cole um texto, selecione as configurações e clique em **Ouvir texto** ou **Gerar áudio**.

## Arquivos

- `index.html`: interface.
- `style.css`: estilos e adaptação responsiva.
- `app.js`: leitura pelo navegador e controles.
- `export.js`: segmentação do texto, síntese, codificação, progressão, cancelamento, download e compartilhamento.

## Publicação no GitHub Pages

Crie um repositório e envie os quatro arquivos de código mais este README na raiz. Em **Settings > Pages**, escolha a publicação a partir de uma branch, selecione `main` e a pasta `/ (root)` e salve. O GitHub exibirá a URL quando a publicação estiver disponível.

## Limitações e testes

- A voz exportável é sintética e difere das vozes nativas do navegador.
- O primeiro uso precisa de internet para carregar as bibliotecas.
- Não há um limite fixo de caracteres; textos muito extensos dependem da memória, tempo de processamento e limites de arquivo do dispositivo. WAV padrão tem limite próximo de 4 GB; para arquivos muito grandes, use MP3.
- O compartilhamento direto depende do sistema, navegador e HTTPS; o download é a alternativa.
- A geração em português foi validada com 5.880 caracteres gerando MP3 e WAV de aproximadamente quatro minutos; o teste também verificou o cancelamento. A experiência real em cada navegador deve ser testada.

## Bibliotecas externas

- [meSpeak.js](https://www.masswerk.at/mespeak/) — Norbert Landsteiner, GNU GPL v3; pacote mespeak 2.0.2 via jsDelivr.
- [LAME / lamejs](https://github.com/zhuker/lamejs) — codificador MP3; pacote @breezystack/lamejs 1.2.7 via jsDelivr.

Consulte as respectivas licenças antes de redistribuir ou modificar bibliotecas externas. A escolha da licença para o código próprio fica a cargo de quem publicar o repositório.
