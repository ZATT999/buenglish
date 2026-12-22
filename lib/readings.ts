// Textos de «Leer» escritos a mano: hay algo bueno desde el primer segundo, sin IA y sin internet. También le sirven a la IA de muestra.
import type { Level, Reading, Stanza } from "./reading.ts";

type Written = { topic: string; level: Level; reading: Reading };
/** Cada renglón es «inglés | español», y cada estrofa termina en «= lo mismo en inglés más sencillo». */
function write(topic: string, level: Level, title: string, title_es: string, body: string): Written {
  const stanzas = body.trim().split(/\n\s*\n/).map((s): Stanza => {
    const rows = s.trim().split(/\s*\n\s*/), plain = rows.pop()!.slice(2);
    return { plain, lines: rows.map((r) => { const [en, es] = r.split(" | "); return { en, es }; }) };
  });
  return { topic, level, reading: { title, title_es, stanzas } };
}

export const READINGS: Written[] = [
  // ---------- Fácil ----------
  write("Perder el celular", "facil", "Where's My Phone?", "¿Dónde está mi celular?", `
    Last night I lost my phone. | Anoche se me perdió el celular.
    I looked in my bag. | Busqué en mi bolso.
    I looked in the bathroom. | Busqué en el baño.
    I even looked in the fridge. | Busqué hasta en la nevera.
    = I couldn't find my phone anywhere in the house.

    Then I looked under the bed. | Después miré debajo de la cama.
    It was dark down there, | Estaba oscuro allá abajo,
    so I turned on a light | así que prendí una luz
    and looked again. Nothing. | y volví a mirar. Nada.
    = It was hard to see anything, and I still couldn't find it.

    My sister came into the room. | Mi hermana entró al cuarto.
    “What are you doing on the floor?” | «¿Qué haces en el piso?»
    “I'm looking for my phone,” I said. | «Estoy buscando mi celular», le dije.
    She didn't say a word. | Ella no dijo ni una palabra.
    = She wanted to know why I was down there, so I told her.

    She just pointed at my hand. | Solo señaló mi mano.
    The light was coming from my phone. | La luz salía de mi celular.
    Now she tells this story | Ahora cuenta esta historia
    at every family dinner. | en cada cena familiar.
    = My phone was with me the whole time, so everybody laughs at me.`),

  write("Mi gato", "facil", "The Cat with a Secret", "El gato con un secreto", `
    My cat is getting fat. | Mi gato está engordando.
    I don't understand why. | No entiendo por qué.
    I give him a little food | Le doy un poquito de comida
    in the morning and at night. | en la mañana y en la noche.
    = He doesn't eat much at home, but he's bigger every week.

    So I wrote a short note | Entonces escribí una notita
    and put it around his neck. | y se la puse en el cuello.
    “Does this cat eat at your house?” | «¿Este gato come en tu casa?»
    Then I let him out. | Luego lo dejé salir.
    = I used him to ask my neighbors a question.

    That night he came home | Esa noche volvió a casa
    with a new note. | con una nota nueva.
    “Yes, every morning,” it said. | «Sí, todas las mañanas», decía.
    “We call him Paul.” | «Le decimos Paul».
    = Another family gives him breakfast, and he has a different name there.

    I looked at Paul. | Yo miré a Paul.
    Paul looked at the door. | Paul miró la puerta.
    I work all day for one house. | Yo trabajo todo el día para tener una casa.
    My cat has two. | Mi gato tiene dos.
    = He doesn't have a job, but he has more homes than I do.`),

  write("Una primera cita", "facil", "The Wrong Table", "La mesa equivocada", `
    It was a first date, | Era una primera cita,
    and I was ten minutes late. | y llegué diez minutos tarde.
    She was alone by the window, | Ella estaba sola junto a la ventana,
    so I said sorry and sat down. | así que pedí perdón y me senté.
    = I was going to meet a woman for the first time, but I got there after her.

    We talked about music. | Hablamos de música.
    We talked about our moms. | Hablamos de nuestras mamás.
    She laughed at all my jokes, | Se rio de todos mis chistes,
    even the bad ones. | hasta de los malos.
    = It was easy to be with her, and she thought I was funny.

    After an hour, she said, | Después de una hora, me dijo:
    “Can I ask you something, Daniel?” | «¿Te puedo preguntar algo, Daniel?»
    I put down my coffee. | Dejé el café en la mesa.
    My name isn't Daniel. | Yo no me llamo Daniel.
    = She was waiting for another man, not for me.

    I was at the wrong table. | Yo estaba en la mesa equivocada.
    That was five years ago. | Eso fue hace cinco años.
    Now we have a house and a dog. | Ahora tenemos una casa y un perro.
    The dog's name is Daniel. | El perro se llama Daniel.
    = I made a mistake that day, and now that woman is my family.`),

  write("Películas de terror", "facil", "Who's There?", "¿Quién anda ahí?", `
    In scary movies, | En las películas de terror,
    somebody always hears a noise. | alguien siempre oye un ruido.
    It's dark, and they're alone. | Está oscuro y no hay nadie más.
    And what do they do? | ¿Y qué hace?
    = A person is at home at night, and something strange happens.

    They go and look! | ¡Va a mirar!
    They say, “Hello? Who's there?” | Dice: «¿Hola? ¿Quién anda ahí?»
    Nobody ever answers, “It's me, | Nadie contesta nunca: «Soy yo,
    the bad guy. I'm in the kitchen.” | el malo. Estoy en la cocina».
    = It's a silly question, because bad people never tell you where they are.

    I'm not like that. | Yo no soy así.
    If there's a noise in my kitchen, | Si hay un ruido en mi cocina,
    it isn't my kitchen anymore. | ya no es mi cocina.
    The ghost can have it. | Que se la quede el fantasma.
    = When I'm afraid, I stay far away.

    Last night I heard a noise. | Anoche oí un ruido.
    I stayed in bed and closed my eyes. | Me quedé en la cama y cerré los ojos.
    This morning, my cake was gone. | Esta mañana, mi torta ya no estaba.
    My brother says ghosts love cake. | Mi hermano dice que a los fantasmas les encanta la torta.
    = Somebody ate it while I was hiding, and I think I know who.`),

  // ---------- Medio ----------
  write("Aprender con series", "medio", "My Big Moment", "Mi gran momento", `
    I learned English from a hospital show. | Aprendí inglés con una serie de médicos.
    I couldn't order a sandwich, | No podía pedir un sándwich,
    but I could say, “We're losing him!” | pero podía decir: «¡Lo estamos perdiendo!»
    with a perfect accent. | con un acento perfecto.
    = I could talk like a doctor, but I couldn't buy lunch.

    My teacher said it wasn't very useful. | Mi profesora decía que eso no servía de mucho.
    “Just wait,” I told her. | «Espera y verás», le dije.
    “My moment will come.” | «Ya llegará mi momento».
    = She didn't like that kind of English, but I was sure I would need it someday.

    Then, last summer in New York, | Y el verano pasado, en Nueva York,
    a man went down in front of me. | un hombre se fue al piso delante de mí.
    I dropped everything and ran to him. | Solté todo y corrí hacia él.
    “Stand back!” I yelled. “Give him some air!” | «¡Atrás!», grité. «¡Denle aire!»
    = I thought he was sick, so I tried to help, just like on the show.

    Everybody stood back. | Todos se hicieron para atrás.
    It was beautiful. | Fue hermoso.
    Then the man looked up at me | Entonces el hombre me miró desde abajo
    and finished tying his shoe. | y terminó de amarrarse el zapato.
    = There was nothing wrong with him, and I looked very silly.`),

  write("Llegar tarde", "medio", "On My Way", "Ya voy en camino", `
    When my cousin says, “I'm on my way,” | Cuando mi primo dice: «Ya voy en camino»,
    he's still in the shower. | todavía está en la ducha.
    When he says, “I'm right around the corner,” | Cuando dice: «Estoy a la vuelta de la esquina»,
    he's looking for his shoes. | está buscando los zapatos.
    = He always tells us he's close, but he hasn't left home yet.

    So we came up with a plan. | Entonces se nos ocurrió un plan.
    If the party starts at eight, | Si la fiesta empieza a las ocho,
    we tell him it starts at six. | le decimos que empieza a las seis.
    It works every time. | Funciona siempre.
    = We give him the wrong time so he gets there with everybody else.

    Last Sunday, for once in my life, | El domingo pasado, por una vez en la vida,
    I showed up right on time. | llegué justo a tiempo.
    There was nobody there | No había nadie
    except my grandma. | aparte de mi abuela.
    = I wasn't late that day, but the house was almost empty.

    “Oh, honey,” she said, “you're early. | «Ay, mi amor», me dijo, «llegaste temprano.
    Didn't anybody tell you? | ¿Nadie te contó?
    We do the same thing to you.” | A ti te hacemos lo mismo».
    = My family lies to me about the time, too, because I'm just like my cousin.`),

  write("Noche de fútbol", "medio", "Lights Out", "Se fue la luz", `
    It was the last minute of the game, | Era el último minuto del partido,
    and our team got a penalty kick. | y a nuestro equipo le dieron un penalti.
    There were eleven of us on one couch, | Éramos once en un solo sofá,
    and nobody was breathing. | y nadie respiraba.
    = We were about to win or lose, so we were all very nervous.

    The player took three steps back. | El jugador dio tres pasos atrás.
    He looked at the ball. | Miró el balón.
    He started running, | Empezó a correr,
    and the lights went out. | y se fue la luz.
    = Just before the kick, the whole house went dark.

    We sat there in the dark | Nos quedamos ahí, a oscuras,
    until the whole street screamed. | hasta que gritó la calle entera.
    So we screamed, too, and we hugged, | Entonces gritamos también, nos abrazamos,
    and my uncle cried like a baby. | y mi tío lloró como un bebé.
    = We heard the neighbors, so we thought it was a goal.

    Then the power came back on. | Después volvió la luz.
    The player had missed. | El jugador había fallado.
    The neighbors weren't screaming about a goal. | Los vecinos no gritaban por un gol.
    They were screaming about the lights. | Gritaban por la luz.
    = We didn't win; people were just angry because they had no electricity.`),

  write("Canciones pegajosas", "medio", "Stuck in My Head", "No me la saco de la cabeza", `
    I've had the same song in my head | Tengo la misma canción en la cabeza
    since Monday morning. | desde el lunes en la mañana.
    I don't even like it. | Ni siquiera me gusta.
    It's from a soap commercial. | Es de un comercial de jabón.
    = I can't stop hearing some music that I hate.

    So I looked it up. | Entonces lo busqué en internet.
    It happens to almost everybody, | Le pasa a casi todo el mundo,
    and scientists found something that helps: | y unos científicos encontraron algo que ayuda:
    a piece of gum. | un chicle.
    = Lots of people have this problem, and there's an easy way to fix it.

    When a song plays in your head, | Cuando una canción suena en tu cabeza,
    your mouth is secretly singing along. | tu boca la está cantando en secreto.
    If your mouth is busy, | Si tu boca está ocupada,
    the song gives up. | la canción se rinde.
    = You can't chew and sing at the same time, so the music stops.

    I bought some gum, and it worked. | Compré chicle, y funcionó.
    The soap song finally went away. | La canción del jabón por fin se fue.
    Now there's a new one in my head: | Ahora tengo una nueva en la cabeza:
    the song from the gum commercial. | la canción del comercial de chicles.
    = I got rid of the first one, but another one took its place.`),

  // ---------- Difícil ----------
  write("Aplaudir en aviones", "dificil", "A Round of Applause", "Un aplauso, por favor", `
    Every time a plane lands back home, | Cada vez que un avión aterriza en mi país,
    somebody starts clapping, | alguien empieza a aplaudir,
    and within seconds, everyone joins in, | y en segundos se une todo el mundo,
    as if landing had been optional. | como si aterrizar hubiera sido opcional.
    = People in my country celebrate when a plane arrives, even though that's normal.

    I used to roll my eyes. | Antes yo ponía los ojos en blanco.
    Nobody claps for their dentist. | Nadie aplaude a su dentista.
    Nobody gives the bus driver a standing ovation | Nadie ovaciona de pie al conductor del bus
    for getting us through rush hour in one piece. | por sacarnos sanos y salvos de la hora pico.
    = It seemed silly to me, because we don't do that for other people who help us.

    Then one day it hit me: | Hasta que un día caí en cuenta:
    maybe we've had it backwards all along. | tal vez siempre lo hemos entendido al revés.
    Maybe the clapping isn't the weird part. | Tal vez lo raro no es aplaudir.
    = I realized the strange thing is that we don't clap more often.

    So last Friday, as I got off the bus, | Así que el viernes pasado, al bajarme del bus,
    I turned around and clapped. | me di vuelta y aplaudí.
    The driver looked at me, dead serious, | El conductor me miró, serísimo,
    and took a bow. | e hizo una reverencia.
    = I thanked him that way, and he answered like an actor on a stage.`),

  write("Cuervos rencorosos", "dificil", "Never Cross a Crow", "Nunca te metas con un cuervo", `
    Crows can hold a grudge for years, | Los cuervos pueden guardar rencor durante años,
    and they never forget a face. | y nunca olvidan una cara.
    A group of scientists found that out | Un grupo de científicos lo descubrió
    the hard way. | por las malas.
    = These birds remember the people who bother them, and some scientists learned it from experience.

    They put on caveman masks, | Se pusieron máscaras de cavernícola,
    caught a few crows, and let them go. | atraparon unos cuantos cuervos y los soltaron.
    No harm done, or so they thought. | No pasó nada, o eso creían.
    = They covered their faces, took some birds, and set them free without hurting them.

    But whenever someone wore that mask again, | Pero cada vez que alguien volvía a usar esa máscara,
    the birds went nuts. | los pájaros se enloquecían.
    Years later, even crows that had never been caught | Años después, hasta cuervos que nunca habían sido atrapados
    were screaming at it. Word had gotten around. | le gritaban. Se había corrido la voz.
    = The angry birds taught the others that this face was dangerous.

    So now, when a crow looks my way, | Así que ahora, cuando un cuervo me mira,
    I smile, say good morning, | sonrío, le doy los buenos días
    and hand over part of my sandwich. | y le entrego parte de mi sándwich.
    I have a reputation to protect. | Tengo una reputación que cuidar.
    = I'm always nice to them, because I don't want them to say bad things about me.`),

  write("Basura lunar", "dificil", "What We Left Up There", "Lo que dejamos allá arriba", `
    The first people to walk on the moon | Los primeros que caminaron en la luna
    were like any other tourists: | fueron como cualquier otro turista:
    they left a mess behind. | dejaron un desorden a su paso.
    Golf balls, old boots, bags of trash. | Pelotas de golf, botas viejas, bolsas de basura.
    = The astronauts didn't clean up before they went home.

    One of them left something else: | Uno de ellos dejó algo más:
    a photo of his whole family, | una foto de toda su familia,
    wrapped in plastic, | envuelta en plástico,
    face up in the dust. | boca arriba en el polvo.
    = He also left a picture of the people he loved.

    There's no wind up there, | No hay viento allá arriba,
    so his footprints haven't gone anywhere. | así que sus huellas no se han ido a ninguna parte.
    They'll probably outlast us all. | Seguramente durarán más que todos nosotros.
    = Nothing moves the dust, so you could still see where he walked.

    By now, the sun has probably erased their faces. | A estas alturas, el sol ya debe de haber borrado sus caras.
    But on the back, it says who they are | Pero atrás dice quiénes son
    and what planet they're from, | y de qué planeta vienen,
    just in case anyone drops by. | por si acaso alguien pasa por ahí.
    = The picture is probably white now, but the words are there for any visitor.`),

  write("Audios eternos", "dificil", "Long Story Short", "Para no alargarte el cuento", `
    My best friend doesn't text. | Mi mejor amiga no escribe mensajes.
    She sends podcasts: | Manda podcasts:
    seven minutes long, no warning, | de siete minutos, sin avisar,
    usually while I'm in a meeting. | casi siempre cuando estoy en una reunión.
    = She records her voice for a long time and sends it to me when I'm busy.

    There's an intro, a plot twist, | Hay una introducción, un giro inesperado,
    some guy I've never heard of, | un tipo del que nunca he oído hablar
    and a long break in the middle | y una pausa larga en la mitad
    while she orders her coffee. | mientras pide su café.
    = Her messages are like a show, with a surprise, strangers, and even a pause.

    Then she says, “Long story short,” | Luego dice: «Para no alargarte el cuento»,
    which is a flat-out lie. | lo cual es una mentira descarada.
    Nothing about it has ever been short. | Nada de eso ha sido corto jamás.
    = She promises to finish soon, but she never does.

    I complain about it all the time. | Me quejo de eso todo el tiempo.
    But last month she lost her voice, | Pero el mes pasado se quedó sin voz,
    and by the second day of silence, | y al segundo día de silencio,
    I was listening to old episodes. | yo estaba oyendo episodios viejos.
    = I say I don't like her messages, but when they stopped, I missed them.`),
];

/** Para sugerir cuando no se le ocurre ninguno. */
export const TOPICS = [
  "El café de la mañana", "Viajar sin plata", "Fantasmas", "La comida de mi abuela", "Vivir en Marte", "Superhéroes cansados", "El gimnasio en enero", "Un robo casi perfecto",
  "Vecinos ruidosos", "Videojuegos", "El primer día de trabajo", "Una isla desierta", "Pizza con piña", "Sueños raros", "Robots en la casa", "Un viaje en el tiempo",
  "El fin del mundo", "Dormir hasta tarde", "El mar de noche", "Escribirle a mi ex", "Dinosaurios", "Un taxi en Nueva York", "Perros inteligentes", "Chismes de oficina",
];
