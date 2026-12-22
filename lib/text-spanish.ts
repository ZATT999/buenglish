// ¿Esta frase está en español? Solo para no inventarle una pronunciación inglesa mientras responde la IA, que es quien lo dice de verdad.
const words = (s: string) => new Set(s.split(" "));
// Ni «me», ni «no», ni «he», ni «a»: son de los dos idiomas y no dicen nada
const EN = words("i the of and to is are was were it you your that this with for they she we my be have do does can will not but so if just what how there at from by or when who why where all like love in on him one get go i'm it's don't");
const ES = words(
  "el la los las del que qué y en un una es son se con por para mi mis su sus al lo le les nos como cómo pero más cuando cuándo algo alguien te tu tus tú yo ella usted ustedes está están esta este esto estoy eres soy si sí sin muy ya hay eso ese esa porque donde dónde quién " +
  "tengo tiene tienes tenemos quiero quiere quieres quisiera puedo puede puedes voy vas va vamos hace hago fue era ser estar hacer hoy ayer mañana ahora nunca siempre también gracias hola adiós bueno buena buenos buenas favor todo todos nada mucho mucha casa trabajo hambre " +
  "necesito necesita necesitas ayuda entiendo entiende entiendes importa gusta gustan gustó encanta encantan da das dame doy duele duelen pena tan tarde temprano creo crees digo dice dices dijo sabe sabes saber llega llego llegó llama llamo llamas queda quedé quedó deja dejó falta parece pasa pasó preocupes olvides cuesta " +
  "vengo viene vienes viven vive vivo como comer dormir ir salir hablar habla hablo ver veo cada día días año años vez veces gente amigo amiga amigos hermano hermana hijo hija mamá papá señor señora nosotros ellos ellas nuestro nuestra otro otra otros mismo misma aquí allí así entonces pues claro bien mal mejor peor menos " +
  "poco poca solo desde hasta entre sobre aunque mientras luego después antes cansado cansada contento listo lista feliz triste seguro segura perdón disculpa oye cuidado tranquilo nadie ninguno ningún dinero comida cabeza calle ciudad país cosa cosas hemos han tienen pueden estaba estaban eran estas esos esas digas mis",
);
/** Más de 0, español; menos, inglés; 0, no se sabe. */
function lean(s: string): number {
  if (/[¿¡ñ]/i.test(s)) return 9;
  let n = 0;
  for (const w of s.toLowerCase().replace(/’/g, "'").match(/\p{L}+(?:'\p{L}+)*/gu) ?? []) {
    if (EN.has(w)) n--;
    if (ES.has(w) || /[áíóú]|(ción|mente|\p{L}{2}[aei]mos|iendo|[aei]r(te|me|lo|la|le|los|las|les|nos))$/u.test(w)) n++;
  }
  return n;
}
/** `all`: las demás frases del texto, que deciden si esta sola no alcanza. */
export function looksSpanish(s: string, all: string[] = []): boolean {
  const n = lean(s);
  return n > 0 || (n === 0 && all.reduce((sum, x) => sum + Math.sign(lean(x)), 0) > 0);
}
