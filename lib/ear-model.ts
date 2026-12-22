// El oído: qué modelo escucha la grabación, cómo se lee lo que devuelve y con cuánta seguridad se marca un error.
//
// Es wav2vec2-base recortado a sus 5 primeras capas (oyen el sonido; las 7 siguientes adivinan la palabra y «corrigen» el acento) más una capa lineal
// propia con los sonidos del inglés y ocho del español. Sale de onnx-community/wav2vec2-ljspeech-gruut-ONNX (Apache-2.0); la capa propia se ajustó
// con LibriSpeech y Multilingual LibriSpeech (CC BY 4.0). La tabla de pesos se ajustó con las anotaciones de L2-ARCTIC (CC BY-NC 4.0: uso no comercial).
//
// Medido con cuatro hispanohablantes, cada uno fuera del ajuste: de lo marcado «mal», 8 de cada 10 sonidos y casi 9 de cada 10 palabras tenían un error
// anotado; a un nativo se le marca «mal» cerca del 1 % de las palabras. A cambio calla mucho: ve 1 de cada 3 errores; de los de «ɪ», 1 de cada 6, y casi ninguno de «ə» u «oʊ».

export const EAR_MODEL = {
  url: "/models/oido-q4f16.onnx",
  bytes: 38340493,
  secondsPerFrame: 0.02,
  /** Una columna por sonido: primero el silencio, luego los del inglés y al final los del español. */
  vocab: "_ iː ɪ ɛ eɪ æ ʌ ə ɑː ɔː oʊ ʊ uː aɪ aʊ ɔɪ ɜː ɚ p b t d k ɡ tʃ dʒ f v θ ð s z ʃ ʒ h m n ŋ l ɹ w j ɾ es:a es:e es:i es:o es:u es:x es:r es:ɾ".split(" "),
};

/** 16 kHz, un canal → media 0 y varianza 1, como espera el modelo. */
export function normalize(samples: Float32Array): Float32Array {
  const mean = samples.reduce((s, v) => s + v, 0) / samples.length, power = samples.reduce((s, v) => s + (v - mean) ** 2, 0) / samples.length, scale = 1 / Math.sqrt(power + 1e-7);
  return samples.map((v) => (v - mean) * scale);
}

export const LIMITS = {
  /** Riesgo desde el que un sonido está «mal» o «regular». Medido con personas que no se usaron al ajustar. */
  bad: 0.75, doubt: 0.5,
  /** Fuerza de una vocal añadida («eschool», «ask-ed»). */
  added: 8, addedDoubt: 4,
  /** Sonidos de un solo cuadro + voz sobrante: por encima, lo que se dijo no es este texto. */
  strange: 0.65,
  /** Duda media por cuadro con voz: hasta `clear` es normal; desde `noisy` no se puede evaluar. */
  clear: 0.38, noisy: 0.75,
  /** Costes de la alineación: otro sonido cualquiera, voz sobrante por cuadro y saltarse una palabra. */
  other: 5, noise: 1.2, skip: 6,
};

/** Variantes de escritura de un mismo sonido. */
export const SAME: Record<string, string> = { "ɜːɹ": "ɜː", "ɜ": "ɜː", "ɝ": "ɜː", "ɝɹ": "ɜː", "ɚɹ": "ɚ", "ɑ": "ɑː", "ɒ": "ɔː", "ɔ": "ɔː", "o": "ɔː", "e": "ɛ", "a": "æ", "u": "uː", "əʊ": "oʊ", "ɛə": "eə", "eː": "eə", "ɛː": "eə" };

/** Columnas que valen como el sonido esperado, cuando no es solo la suya: lo que un nativo también dice ahí. */
export const ACCEPT: Record<string, string> = { "i": "iː,ɪ", "ʌ": "ʌ,ə", "ə": "ə,ʌ,ɪ,ʊ,ɚ", "ɑː": "ɑː,ɔː", "ɔː": "ɔː,ɑː", "ɜː": "ɜː,ɚ", "ɚ": "ɚ,ɜː,ə", "ɪə": "ɪ,iː", "eə": "ɛ,eɪ", "ʊə": "ʊ,uː,ɔː", "ɾ": "ɾ,t,d", t: "t,ɾ", d: "d,ɾ", x: "h,es:x,k" };

// Regresión logística por sonido esperado: «sesgo peso_si_no_se_oyó cambio=columnas*peso…». Cada peso multiplica la ventaja de ese cambio sobre lo esperado.
// Los cambios con peso 0 solo ayudan a alinear. La «ɹ» va a mano: la erre española casi no se anotó como error, pero ningún nativo la dice; por eso llega a «regular» y nunca a «mal».
const TABLE: Record<string, string> = {
  "iː": "-2.65 0.12 ɪ=ɪ*0.31 ɛ=ɛ,eɪ,es:e*0.08",
  "i": "-1.99 0.10 ɛ=ɛ,eɪ,es:e*0.37",
  "ɪ": "1.02 0.15 iː=iː,es:i*0.23 ɛ=ɛ,es:e*0.06 aɪ=aɪ*0.19",
  "ɛ": "-0.64 0.09 eɪ=eɪ*0.10 a=ɑː,ʌ,es:a*0.33 iː=iː,ɪ,es:i*0.05 æ=æ*0.26",
  "eɪ": "-1.47 0.00 ɛ=ɛ,es:e*0.17 aɪ=aɪ*0.15 a=æ,ɑː,es:a*0.11 iː=iː,ɪ,es:i*0.00",
  "æ": "0.45 0.04 a=ɑː,ʌ,es:a*0.43 ɛ=ɛ,es:e*0.00 eɪ=eɪ*0.23",
  "ʌ": "0.78 0.00 a=ɑː,es:a*0.00 o=ɔː,oʊ,es:o*0.22 u=ʊ,uː,es:u*0.07 ɛ=ɛ,es:e*0.00 æ=æ*0.13 iː=iː,es:i*0.16",
  "ə": "0.23 0.03 ɛ=ɛ,eɪ,es:e*0.06 a=ɑː,æ,es:a*0.02 o=ɔː,oʊ,es:o*0.13 iː=iː,es:i*0.27 u=uː,es:u*0.00",
  "ɑː": "-0.68 0.13 oʊ=oʊ,es:o*0.24 a=es:a*0.00 ʌ=ʌ,ə*0.00 æ=æ*0.01",
  "ɔː": "-0.60 0.01 oʊ=oʊ,es:o*0.17 aʊ=aʊ*0.29 u=uː,ʊ,es:u*0.08 ʌ=ʌ,ə*0.00",
  "oʊ": "-0.80 0.00 o=ɔː,es:o*0.15 a=ɑː,ʌ,es:a*0.00 u=uː,ʊ,es:u*0.00 aʊ=aʊ*0.18",
  "ʊ": "-1.84 0.00 uː=uː,es:u*0.06 o=ɔː,oʊ,es:o*0.12 ʌ=ʌ,ə*0.00",
  "uː": "-3.09 0.00 o=ɔː,oʊ,es:o*0.06 ʊ=ʊ*0.01 ʌ=ʌ,ə*0.18",
  "aɪ": "-2.78 0.09 i=ɪ,iː,es:i*0.00 a=ɑː,ʌ,æ,es:a*0.38 eɪ=eɪ,ɛ*0.00",
  "aʊ": "-2.19 0.00 o=ɔː,oʊ,es:o*0.00 a=ɑː,ʌ,æ,es:a*0.26",
  "ɔɪ": "-3.87 0.00 o=ɔː,oʊ,es:o*0.48 aɪ=aɪ*0.00",
  "ɜː": "-0.91 0.00 ɛ=ɛ,es:e*0.02 o=ɔː,oʊ,es:o*0.09 i=ɪ,iː,es:i*0.18 u=uː,ʊ,es:u*0.11 a=ɑː,es:a*0.00",
  "ɚ": "-2.04 0.07 ɛ=ɛ,es:e*0.27 o=ɔː,oʊ,es:o*0.00 a=ɑː,es:a*0.00 u=uː,ʊ,es:u*0.02",
  "p": "-0.60 0.07 b=b*0.33 f=f*0.15",
  "b": "-1.57 0.06 p=p*0.31 v=v*0.19",
  "t": "0.25 0.21 d=d*0.31 θ=θ*0.11 tʃ=tʃ*0.15",
  "d": "-0.72 0.21 t=t*0.27 ð=ð*0.00",
  "k": "-2.07 0.14 ɡ=ɡ*0.25",
  "ɡ": "-1.20 0.13 k=k*0.35 x=h,es:x*0.05",
  "tʃ": "-2.28 0.00 ʃ=ʃ*0.24 t=t*0.12 dʒ=dʒ*0.02",
  "dʒ": "0.96 0.00 tʃ=tʃ*0.22 j=j*0.07 ʒ=ʒ*0.17 ʃ=ʃ*0.00 d=d*0.00 x=h,es:x*0.00 ɡ=ɡ*0.00",
  "f": "-2.40 0.00 v=v*0.27 p=p*0.22",
  "v": "1.08 0.06 b=b*0.25 f=f*0.21 w=w*0.07",
  "θ": "0.15 0.00 t=t*0.28 s=s*0.03 f=f*0.02 d=d*0.00 ð=ð*0.03",
  "ð": "0.19 0.00 d=d,ɾ*0.14 θ=θ*0.00 z=z*0.00 t=t*0.00 s=s*0.00",
  "s": "-0.37 0.04 z=z*0.40 θ=θ*0.09 ʃ=ʃ*0.25 x=h,es:x*0.14",
  "z": "2.00 0.07 s=s*0.37 θ=θ*0.17",
  "ʃ": "-1.24 0.00 tʃ=tʃ*0.26 s=s*0.34",
  "ʒ": "0.50 0.00 ʃ=ʃ*0.41 dʒ=dʒ*0.00 s=s,z*0.01 j=j*0.00",
  "h": "-1.15 0.14 x=es:x*0.33 ɡ=ɡ,k*0.00",
  "m": "-3.14 0.10 n=n*0.44 ŋ=ŋ*0.05",
  "n": "0.56 0.25 ŋ=ŋ*0.32 m=m*0.21",
  "ŋ": "-2.08 0.04 n=n*0.33",
  "l": "-2.27 0.20 ɹ=ɹ,ɾ,es:ɾ*0.14",
  "ɹ": "-0.60 0.00 r=es:r,es:ɾ,ɾ*0.20 w=w*0.00 l=l*0.00",
  "w": "-2.54 0.06 ɡ=ɡ*0.13 v=v,b*0.29",
  "j": "-0.85 0.14 dʒ=dʒ*0.26",
  "ɾ": "-2.00 0.08 ɹ=ɹ*0.10",
  "ɪə": "-9.00 0.00 ɛ=ɛ*0.00",
  "eə": "-9.00 0.00 a=ɑː,es:a*0.00",
};
export type Judge = { bias: number; gone: number; rivals: [heard: string, cols: string, weight: number][] };
export const JUDGE: Record<string, Judge> = Object.fromEntries(
  Object.entries(TABLE).map(([sound, row]) => {
    const [bias, gone, ...rivals] = row.split(" ");
    return [sound, { bias: +bias, gone: +gone, rivals: rivals.map((r) => { const [heard, cols, weight] = r.split(/[=*]/); return [heard, cols, +weight] as Judge["rivals"][number]; }) }];
  }),
);

/** Cómo nombrar lo que se oyó, para quien lee en español. */
export const SPANISH: Record<string, string> = {
  "iː": "como la «i» del español", "ɪ": "como una «i» corta", "ɛ": "«e»", "eɪ": "«ei»", "aɪ": "«ai»", "aʊ": "«au»", "oʊ": "«ou»", a: "como la «a» del español", o: "como la «o» del español", u: "«u»", "uː": "«u»", "ʊ": "«u»", i: "«i»", "ʌ": "«a»", "æ": "como «ae»",
  s: "«s»", z: "«s» con zumbido", t: "«t»", d: "«d»", f: "«f»", v: "«v»", b: "«b»", p: "«p»", k: "«k»", "ɡ": "«g»", "θ": "como la «z» de España", "ð": "como la «d» de «cada»", "ʃ": "«sh»", "tʃ": "«ch»", "dʒ": "como una «y» fuerte", "ʒ": "como la «y» argentina", j: "«y»", x: "como la «j» del español", n: "«n»", m: "«m»", "ŋ": "«ng»", l: "«l»", "ɹ": "como una erre", r: "como la erre del español", w: "«u»",
};

/** Qué hacer para que suene bien, después de decir qué sonó. */
export const HOW: Record<string, string> = {
  "θ": "pon la lengua entre los dientes y sopla, sin voz", "ð": "pon la lengua entre los dientes y deja que vibre la garganta", z: "es una «s» con zumbido, como una abeja: toca tu garganta y nota que vibra", s: "solo aire, sin que vibre la garganta", "ʃ": "como cuando pides silencio, «shhh», sin tocar el paladar", "ʒ": "es «sh» con voz, como la «y» argentina",
  "tʃ": "toca el paladar y suelta, como en «chico»", "dʒ": "empieza tocando el paladar, como «d» + «y», con voz", v: "apoya los dientes de arriba en el labio de abajo y deja que vibre", f: "apoya los dientes en el labio de abajo y sopla, sin voz", b: "cierra los labios por completo y suelta con voz", p: "cierra los labios y suelta con un golpe de aire",
  t: "toca detrás de los dientes con la punta de la lengua y suelta con un golpe de aire", d: "toca detrás de los dientes con la punta de la lengua y suelta con voz", k: "lleva la lengua atrás y suelta con un golpe de aire", "ɡ": "lleva la lengua atrás y suelta con voz", h: "solo aire, como empañando un vidrio, sin raspar", m: "termina con los labios cerrados", n: "termina con la punta de la lengua detrás de los dientes", "ŋ": "termina con la lengua atrás, como la «n» de «tengo»",
  l: "apoya la punta de la lengua detrás de los dientes", "ɹ": "curva la lengua hacia atrás sin tocar nada: no vibra", w: "redondea los labios como para «u»", j: "es como la «i» de «hielo», sin golpe", "ɾ": "es un toque rápido, como la «r» de «cara»",
  "iː": "es larga y tensa, con los labios estirados", i: "es una «i» suave", "ɪ": "es más corta y floja, a medio camino entre «i» y «e»", "ɛ": "es una «e» abierta y corta", "eɪ": "empieza en «e» y termina en «i»", "æ": "abre la boca como para «a» e intenta decir «e»", "ʌ": "es una «a» corta y seca, con la boca poco abierta", "ə": "es una vocal floja: casi no se pronuncia", "ɑː": "es una «a» larga, con la boca bien abierta", "ɔː": "es una «o» abierta, con los labios redondeados",
  "oʊ": "empieza en «o» y cierra hacia «u»", "ʊ": "es una «u» corta y relajada, que tira hacia «o»", "uː": "es una «u» larga, con los labios redondeados", "aɪ": "di «ai» completo, como en «aire»", "aʊ": "di «au» completo, como en «auto»", "ɔɪ": "di «oi» completo, como en «oigo»", "ɜː": "deja la lengua en el medio y los labios relajados", "ɚ": "deja la lengua en el medio, floja, y dila corta", "ɪə": "es una «i» corta que se relaja hacia «a»", "eə": "es una «e» que se relaja hacia «a»", "ʊə": "es una «u» corta que se relaja hacia «a»",
};
