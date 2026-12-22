// Los textos de «Leer» escritos a mano que guarda el servidor: 50 temas en tres niveles. Se encuentran por lo que la persona escriba, y no gastan IA.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Level, Reading } from "./reading.ts";
import { READINGS } from "./readings.ts";

/** Otras maneras de pedir cada tema: «netflix» es películas y series. */
const ABOUT = new Map(`fútbol: partido gol mundial selección estadio hincha futbolista|viajes: viajar vacaciones maleta aeropuerto hotel avión turismo|comida: cocinar cocina receta restaurante almuerzo cena hambre comer|trabajo: oficina jefe reunión primer día compañero trabajar empleo|entrevista de trabajo: hoja de vida contratar empleo currículum|música: canción concierto guitarra cantar cantante bailar baile banda|amor: cita novia novio pareja ex enamorado romance corazón|familia: mamá papá abuela abuelo hermano primo tío suegra|perros: perro mascota cachorro|gatos: gato mascota|celular y redes: teléfono instagram whatsapp tiktok facebook internet contraseña mensaje tecnología|inteligencia artificial: chatgpt robot tecnología futuro computador asistente programación
películas y series: película cine serie netflix televisión actor hollywood|terror: miedo fantasma casa embrujada susto suspenso|el espacio: luna planeta estrella astronauta universo galaxia nasa cohete|la playa: mar sol arena olas nadar piscina|navidad y fiestas: diciembre año nuevo regalo halloween papá noel|cumpleaños: fiesta torta sorpresa|gimnasio y deporte: gym ejercicio deporte correr pesas dieta entrenar|dormir y soñar: sueño insomnio cama despertador siesta|médico y salud: doctor doctora dentista hospital enfermo enfermedad gripa enfermera|compras y ropa: comprar compra tienda zapato descuento supermercado moda|dinero: plata ahorrar banco lotería deuda precio
colegio y universidad: escuela estudiar examen profesor profesora clase tarea estudiante|aprender inglés: inglés idioma pronunciación acento traducir lengua|el clima: tiempo lluvia sol frío calor tormenta paraguas|bus, metro y taxi: transporte trancón chofer tráfico uber|carros: carro auto manejar conducir licencia mecánico carretera|vecinos: apartamento edificio ruido ruidoso ascensor portero|bodas: matrimonio invitado luna de miel casarse|amigos: amistad mejor amigo amiga|videojuegos: jugar juego consola play gamer|libros: leer lectura biblioteca novela escritor|café: tinto cafetería taza desayuno|fotos y recuerdos: fotografía selfi cámara álbum infancia niñez
naturaleza y camping: montaña selva acampar río bosque animal|historia y dinosaurios: invento antiguo museo pirata|ciencia y curiosidades: científico cerebro cuerpo dato curioso experimento|superhéroes: héroe poder volar villano marvel|robos y misterios: ladrón detective crimen criminal policía pista|niños y bebés: hijo hija juguete embarazo|la casa y la mudanza: hogar mudarse arreglar limpiar limpieza mueble llave|negocios propios: emprender emprendimiento empresa cliente vender ventas socio|Colombia: colombiano bogotá medellín cali costeño extranjero arepa|Nueva York y Estados Unidos: gringo turista migrante usa|hábitos y metas: rutina motivación madrugar productividad éxito
signos y suerte: signo horóscopo astrología zodiaco destino superstición|el fin del mundo: zombi apocalipsis sobrevivir desastre|discusiones y disculpas: pelea pelear perdón discutir discusión enojo|mentiras y secretos: mentira mentir excusa secreto chisme verdad`.split(/[|\n]/).map((l) => l.split(": ") as [string, string]));

type Text = { theme: string; topic: string; level: Level; /** Lo que alguien escribiría para llegar a él */ tags: string[]; reading: Reading };
export const library = { file: join(process.cwd(), "data", "lecturas.json") };
let saved: { file: string; texts: Promise<Text[]> } | undefined;
function open(): Promise<Text[]> {
  if (saved?.file !== library.file) {
    // Los 12 que vienen con la página, detrás
    const own = READINGS.map(({ topic, level, reading }): Text => ({ theme: "", topic, level, tags: [], reading }));
    saved = { file: library.file, texts: readFile(/* turbopackIgnore: true */ library.file, "utf8").then((t) => [...(JSON.parse(t) as Text[]), ...own], () => own) };
  }
  return saved.texts;
}

const SMALL = new Set("el la los las un una unos unas lo de del al a en con por para y o u e que mi mis tu tus su sus nuestro nuestra sobre algo cosa cosas tema texto historia cuento quiero me gusta gustan".split(" "));
/** «Mis primeros Días de trabajo» → primer, dia, trabajo: sin tildes, en singular y sin lo que no dice nada. */
const keys = (s: string) => (s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => !SMALL.has(w)).map((w) => w.replace(/(?<=[aeiou])s$|(?<=[^aeious])es$/, "").replace(/(?<=\w{3})[aoe]$/, ""));

/** Los que hablan de eso, el que mejor va primero. Tiene que estar todo lo que se pidió: «un taxi en la luna» no es un texto cualquiera de taxis. */
export async function find(topic: string, level: Level): Promise<Reading[]> {
  const want = keys(topic);
  if (!want.length) return [];
  return (await open()).flatMap((t) => {
    if (t.level !== level) return [];
    const theme = keys(t.theme), own = keys(t.topic), all = new Set([...theme, ...own, ...t.tags.flatMap(keys)]);
    if (!want.every((w) => all.has(w))) {
      // Si no habla justo de eso, sirve uno del mismo tema: para «mundial», otro de fútbol
      const about = new Set(keys(ABOUT.get(t.theme) ?? ""));
      return want.every((w) => all.has(w) || about.has(w)) ? [{ reading: t.reading, rank: -1 }] : [];
    }
    const whole = (k: string[]) => k.length === want.length && k.every((w) => want.includes(w));
    return [{ reading: t.reading, rank: whole(own) ? 3 : whole(theme) ? 2 : want.some((w) => theme.includes(w)) ? 1 : 0 }];
  }).sort((a, b) => b.rank - a.rank).map((x) => x.reading);
}
export type Shelf = { theme: string; topic: string; level: Level; title: string; title_es: string }[];
/** Lo que hay, para elegir. */
export const shelf = async (): Promise<Shelf> => (await open()).filter((t) => t.theme).map(({ theme, topic, level, reading: { title, title_es } }) => ({ theme, topic, level, title, title_es }));
