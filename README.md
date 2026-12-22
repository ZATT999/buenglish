# Buenglish

**El inglés como suena, en español.** Una caja para todo: escribe una palabra, una frase o un texto, en inglés o en español, y te dice qué significa, cómo suena y qué tal lo pronuncias. Y textos sobre el tema que quieras para leer, hablar y escuchar.

El nombre une **buen** y ***English***. Es solo para inglés y español: en toda la página lo inglés va en blanco y lo español en ámbar.

- **Una palabra o una frase corta en inglés** abre su ficha: significados por contexto, pronunciación escrita y hablada (EE. UU. y Reino Unido), frases típicas, otras maneras de decirlo y para qué sirve cada forma (*runs*, *ran*, *running*).
- **En español** abre otra ficha: qué significa aquí y cada manera de decirlo en inglés según el caso, con su sonido y ejemplos. Lo que en Colombia se usa distinto (*me da pena*, *qué más*, *vaina*) está escrito a mano.
- **Un texto** se ve en grande con la pronunciación debajo de cada palabra. La IA explica qué quiere decir cada frase en ese contexto y otras formas de decirla.
- **Leer, hablar y escuchar**: escribes un tema y sale un texto en renglones cortos, como la letra de una canción. Puedes leerlo, con cómo suena y qué significa cada palabra; decirlo en voz alta mientras las palabras se encienden según las dices, y repetir la que quede en rojo; o escucharlo con una guía que habla mitad en español y mitad en inglés, y a la que le puedes preguntar. Hay 150 textos escritos a mano; de cualquier otro tema, los escribe la IA.
- **Practicar** te graba, te marca qué palabras salieron bien y cuáles no, y te dice qué hacer con la boca. La grabación se revisa en tu propio equipo.

### Qué tanto acierta «Practicar»

Medido con 600 frases de cuatro hispanohablantes, comparado con lo que marcaron expertos: de las palabras que señala como malas, el 88 % tenía un error de verdad, y a hablantes nativos les marca por error alrededor de 1 de cada 100. Es prudente a propósito: detecta más o menos uno de cada tres errores. Oye bien la «th», la «z», la «j» de *job* y la «e» que se agrega en *school*; casi no nota la vocal débil (*about*) ni la «i» corta (*sit*). Funciona mejor frase por frase y sin ruido de fondo.

## Usarlo en tu computador

Necesitas [Node.js](https://nodejs.org) 22 o más nuevo.

```bash
npm install
cp .env.example .env.local   # y pon ahí tu clave de Groq
npm run dev                  # http://localhost:3000
```

## Subirlo a Vercel

```bash
npx vercel login
npx vercel                                                   # crea el proyecto
npx vercel env add GROQ_API_KEY --environment production     # pega la clave cuando la pida
npx vercel --prod                                            # publica
```

También puedes subir la carpeta a un repositorio de GitHub, importarlo en [vercel.com/new](https://vercel.com/new) y poner la variable en *Settings → Environment Variables*. Cabe en el plan gratuito.

## La IA (gratis, con Groq)

Crea la clave en [console.groq.com/keys](https://console.groq.com/keys). Sin ella todo lo demás funciona igual.

| Variable | Para qué |
| --- | --- |
| `GROQ_API_KEY` | Activa las explicaciones y «lo que entendería un nativo». |
| `ACCESS_CODE` | Opcional. Un código que la página pide antes de usar la IA. Sin él, cualquiera que tenga el enlace puede gastar tu cuota del día. |

El plan gratuito permite [100 peticiones al día y 10 por minuto con cada modelo](https://console.groq.com/docs/rate-limits); la página usa tres y pasa de uno a otro. Cada palabra gasta una petición, y cada seis frases de un texto, otra. También cada texto sobre un tema que no esté ya escrito, y cada pregunta a la guía; si se la haces hablando, una más para entenderte. Lo ya explicado queda guardado y no se vuelve a pedir; solo lo que contesta el tercer modelo, el que menos sabe, se renueva al día siguiente.

Para que no invente, la IA recibe los significados del diccionario junto con la palabra, y la página descarta lo que la deja sin traducir y las expresiones que no están en la frase. Aun así puede equivocarse.

La clave solo vive en el servidor: nunca llega al navegador.

## De dónde sale cada cosa

- Significados y grabaciones: [Wiktionary](https://en.wiktionary.org) y [Wikcionario](https://es.wiktionary.org) (CC BY-SA 4.0), a través de [freedictionaryapi.com](https://freedictionaryapi.com) y [kaikki.org](https://kaikki.org).
- Frases traducidas: [Tatoeba](https://tatoeba.org) (CC BY 2.0 FR). Frecuencia: [FrequencyWords](https://github.com/hermitdave/FrequencyWords) (CC BY-SA 4.0) y [Datamuse](https://www.datamuse.com/api/).
- Voz natural: [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0). Se descarga una vez (92 MB) y corre en el navegador. La guía habla español con otra voz del mismo modelo, `ef_dora` (0,5 MB más).
- Los textos de la biblioteca traen su voz ya grabada en `public/audio`, con ese mismo modelo: el celular solo la reproduce. Al cambiar un texto o cómo se pronuncia, `node scripts/grabar.ts` graba lo que falte (necesita `ffmpeg`); una prueba avisa si se olvida.
- Revisor de pronunciación (`public/models/oido-q4f16.onnx`, 38 MB): hecho para este proyecto a partir de [wav2vec2](https://huggingface.co/onnx-community/wav2vec2-ljspeech-gruut-ONNX) (Apache 2.0), con LibriSpeech y Multilingual LibriSpeech (CC BY 4.0). Sus umbrales se ajustaron con [L2-ARCTIC](https://psi.engr.tamu.edu/l2-arctic-corpus/), que solo permite uso no comercial: si algún día cobras por la página, hay que volver a ajustarlos con otros datos.
- Pronunciación de frases: [espeak-ng](https://github.com/espeak-ng/espeak-ng), incluido en el paquete `phonemizer`. Es GPL 3.0: tenlo en cuenta si algún día distribuyes la página como producto cerrado.
- Estrellas: Yale Bright Star Catalogue, 5.ª edición (dominio público). Iconos: [Lucide](https://lucide.dev) (ISC).

## Para cambiarlo

```bash
npm run check   # tipos
npm test        # pruebas, sin conexión
npm run build
```

`lib/` tiene la lógica (datos, pronunciación, voz, IA), `components/` las pantallas, `app/api/` las rutas y `data/` las frases guardadas. Lo que se corrige a mano:

| Qué | Dónde |
| --- | --- |
| La traducción de una palabra inglesa | `BY_HAND`, en `lib/dictionary.ts` |
| Las que se escriben igual y suenan distinto (*content*, *lead*) | `TWINS`, en `lib/dictionary.ts` |
| Expresiones de Colombia | `lib/colombia.ts` |
| Qué se dice de cada forma (*fucking*, *used to*) | `lib/forms.ts` |
| Los textos que vienen con la página | `lib/readings.ts` |
