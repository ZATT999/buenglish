// Lo que en Colombia se dice con otro sentido, y lo de todos los días que las fuentes traducen como nadie habla. Ni el diccionario ni la IA lo saben bien: va escrito a mano.
import type { Register, Way } from "./types.ts";

/** Lo buscado, sin tildes ni signos; con tilde solo si sin ella es otra cosa («papá»). Varias maneras de escribir lo mismo van separadas por «|». Cada opción: inglés, cuándo, registro, a qué se refiere y ejemplos en español y en inglés. */
type Use = [en: string, when: string, register: Register, note: string, ...examples: [es: string, en: string][]];
const n: Register = "neutro", i: Register = "informal", j: Register = "jerga";
const USES: Record<string, Use[]> = {
  "pena": [
    ["embarrassed", "Vergüenza o timidez", n, "En inglés se dice cómo estás tú: «me da pena» es «I'm embarrassed».", ["Me da pena hablar en público.", "I'm embarrassed to speak in public."], ["No te dé pena preguntar.", "Don't be embarrassed to ask."]],
    ["sorry", "Para disculparte", n, "«Qué pena con usted» es «I'm so sorry»; nada que ver con «shame».", ["Qué pena la demora.", "I'm so sorry for the delay."]],
    ["shame", "Algo es una lástima", n, "Casi siempre con «a»: «it's a shame», «what a shame».", ["Es una pena que no puedas venir.", "It's a shame you can't come."]],
    ["sorrow", "Una tristeza honda", "formal", "Se oye sobre todo en canciones y en «drown your sorrows».", ["Quería ahogar sus penas.", "He wanted to drown his sorrows."]],
    ["sentence", "El castigo de un juez", "técnico", "La pena de muerte es «the death penalty».", ["Le dieron una pena de diez años.", "He got a ten-year sentence."]],
  ],
  "me da pena|que pena me da|dar pena": [
    ["I'm embarrassed", "Sientes vergüenza", n, "Con lo que te da pena detrás: «to» y la acción.", ["Me da pena preguntarle.", "I'm embarrassed to ask him."]],
    ["I'm shy", "Te cuesta hablar con alguien", n, "Habla de cómo eres; «embarrassed», de lo que sientes en ese momento.", ["No bailo porque me da pena.", "I don't dance because I'm shy."]],
    ["I feel bad", "Sientes que molestas", n, "Detrás va la acción terminada en «-ing».", ["Me da pena molestarte tan tarde.", "I feel bad bothering you so late."]],
    ["I feel sorry for", "Alguien te da lástima", n, "Detrás va la persona o el animal, nunca lo que pasó.", ["Me da pena ese perrito.", "I feel sorry for that little dog."]],
  ],
  "que pena|que pena con usted|que pena contigo": [
    ["I'm so sorry", "Te disculpas", n, "Es lo que un colombiano quiere decir casi siempre. «What a shame» no sirve para disculparse.", ["¡Qué pena la demora!", "I'm so sorry for the delay!"]],
    ["how embarrassing", "Pasaste una vergüenza", i, "Solo, como exclamación.", ["¡Qué pena! Se me olvidó tu nombre.", "How embarrassing! I forgot your name."]],
    ["what a shame", "Algo es una lástima", n, "Por una mala noticia pequeña.", ["¡Qué pena que te vayas!", "What a shame you're leaving!"]],
    ["sorry to bother you", "Interrumpes para pedir algo", n, "A un desconocido, también «excuse me».", ["Qué pena, ¿me regala la hora?", "Sorry to bother you, do you have the time?"]],
  ],
  "que mas|y que mas|que mas pues": [
    ["how's it going", "Saludas a alguien", i, "Se contesta «good» o «not bad», no con toda la historia.", ["¿Qué más, hermano?", "How's it going, man?"]],
    ["what's up", "Saludas a un amigo", i, "Se contesta «not much».", ["¿Qué más? ¿Todo bien?", "What's up? Everything good?"]],
    ["what else", "Pides que siga contando", n, "También para saber qué falta en una lista.", ["¿Y qué más te dijo?", "And what else did she tell you?"]],
    ["anything else", "Preguntas si falta algo", n, "Lo que dice quien atiende una tienda.", ["¿Qué más va a llevar?", "Would you like anything else?"]],
  ],
  "quiubo|que hubo|quihubo|quiubole|quiubo pues": [
    ["what's up", "Saludas a un amigo", i, "Se contesta «not much».", ["¿Quiubo, parce?", "What's up, man?"]],
    ["hey", "Solo para saludar", i, "No espera respuesta.", ["Quiubo, ¿ya llegaste?", "Hey, are you here yet?"]],
  ],
  "hacer el oso": [
    ["make a fool of yourself", "Haces el ridículo", i, "«Yourself» cambia con la persona: «I made a fool of myself».", ["Hice el oso en la fiesta.", "I made a fool of myself at the party."]],
    ["embarrass yourself", "Pasas una vergüenza", n, "Más suave.", ["No hagas el oso delante de todos.", "Don't embarrass yourself in front of everyone."]],
  ],
  "que oso": [
    ["how embarrassing", "Algo da vergüenza", i, "Solo, como exclamación.", ["¡Qué oso! Me caí en plena calle.", "How embarrassing! I fell in the middle of the street."]],
    ["so embarrassing", "Contando lo que pasó", i, "Con «it was» o «that's» delante.", ["Se me cayó todo. ¡Qué oso!", "I dropped everything. It was so embarrassing!"]],
  ],
  "vaina": [
    ["thing", "Una cosa cualquiera", n, "Cuando no sabes o no importa cómo se llama.", ["¿Qué es esa vaina?", "What's that thing?"]],
    ["stuff", "Varias cosas juntas", i, "No lleva «s»: «my stuff», nunca «my stuffs».", ["Recoge tus vainas.", "Pick up your stuff."]],
    ["pain", "Algo que molesta", i, "Con «a»: «what a pain», «it's such a pain».", ["¡Qué vaina tener que madrugar!", "It's such a pain to get up early!"]],
    ["pod", "La de una planta", n, "Donde vienen los frijoles o las arvejas.", ["Saca las arvejas de la vaina.", "Take the peas out of the pod."]],
  ],
  "que vaina": [
    ["what a pain", "Algo te molesta", i, "Por algo pesado, no por algo triste.", ["¡Qué vaina! Perdí el bus.", "What a pain! I missed the bus."]],
    ["too bad", "Algo es una lástima", i, "Se pone delante de lo que pasó.", ["¡Qué vaina que no ganaron!", "Too bad they didn't win!"]],
  ],
  "chevere|que chevere": [
    ["cool", "Algo te gusta", i, "Sirve para casi todo: ropa, planes, gente, ideas.", ["¡Qué chévere tu camisa!", "Your shirt is so cool!"]],
    ["great", "Algo salió muy bien", n, "De un plan o un rato: «we had a great time».", ["La pasamos chévere.", "We had a great time."]],
    ["nice", "Alguien es amable", n, "De una persona, «cool» dice que es interesante, y «nice», que trata bien.", ["Tu mamá es muy chévere.", "Your mom is really nice."]],
  ],
  "bacano|bacana|que bacano": [
    ["cool", "Algo o alguien te gusta", i, "Sirve para casi todo.", ["¡Qué bacano tu cuarto!", "Your room is so cool!"]],
    ["awesome", "Algo te encantó", i, "Más fuerte que «cool».", ["El concierto estuvo muy bacano.", "The concert was awesome."]],
  ],
  "parce|parcero|parcera": [
    ["dude", "Le hablas a un amigo", j, "Se le dice a cualquiera, también a una mujer, si hay confianza.", ["Parce, ¿dónde estás?", "Dude, where are you?"]],
    ["man", "Le hablas a un hombre", i, "Casi siempre al final.", ["Gracias, parce.", "Thanks, man."]],
    ["buddy", "Hablas de un amigo", i, "Para contar quién es. También para llamarlo: «hey, buddy».", ["Él es mi parcero.", "He's my buddy."]],
  ],
  "guayabo": [
    ["hangover", "El malestar por beber", n, "Con «have»: «I have a hangover».", ["Tengo un guayabo terrible.", "I have a terrible hangover."]],
    ["hungover", "Cómo amaneces", i, "Es cómo estás tú, con «be» o «wake up».", ["Amanecí con guayabo.", "I woke up hungover."]],
    ["guava tree", "El árbol", n, "El que da guayabas.", ["Sembramos un guayabo.", "We planted a guava tree."]],
  ],
  "pilas": [
    ["watch out", "Avisas de un peligro", n, "«Batteries» no sirve para avisar.", ["¡Pilas, que viene un carro!", "Watch out, there's a car coming!"]],
    ["be careful", "Pides que se cuide", n, "Más tranquilo que «watch out».", ["Pilas con el celular en el bus.", "Be careful with your phone on the bus."]],
    ["batteries", "Las de un control o un juguete", n, "La del celular también es «battery».", ["El control no tiene pilas.", "The remote doesn't have any batteries."]],
    ["sharp", "Alguien muy despierto", i, "Que entiende rápido.", ["Ese niño es muy pilas.", "That kid is really sharp."]],
  ],
  "enguayabado|enguayabada": [["hungover", "Mal por haber bebido", i, "Con «be»: «I'm hungover».", ["Estoy enguayabado.", "I'm hungover."]]],
  "tinto": [
    ["black coffee", "Café negro", n, "«Tinto» no se entiende fuera de Colombia.", ["¿Quieres un tinto?", "Do you want a black coffee?"]],
    ["red wine", "Vino, en otros países", n, "Nunca «ink wine»: el vino es «red».", ["Una copa de tinto, por favor.", "A glass of red wine, please."]],
  ],
  "camello": [
    ["work", "Trabajo", n, "Lo que haces o el lugar; no lleva «a».", ["Tengo mucho camello hoy.", "I have a lot of work today."]],
    ["job", "Un empleo", n, "El puesto por el que te pagan. Sí lleva «a».", ["Estoy buscando camello.", "I'm looking for a job."]],
    ["camel", "El animal", n, "El del desierto.", ["Montamos en camello en el desierto.", "We rode a camel in the desert."]],
  ],
  "camellar": [["work hard", "Trabajas duro", n, "Con «hard» detrás; «hardly work» es lo contrario.", ["Toca camellar para ahorrar.", "You have to work hard to save money."]]],
  "berraco|berraca|verraco|verraca": [
    ["badass", "Alguien admirable", j, "Valiente o muy bueno en lo suyo. Entre amigos, no en el trabajo.", ["Tu mamá es una berraca.", "Your mom is a badass."]],
    ["tough", "Algo muy difícil", n, "También de una persona que aguanta mucho.", ["Ese examen estuvo berraco.", "That test was tough."]],
    ["pissed off", "Muy enojado", "vulgar", "Fuerte. Para algo más suave, «mad».", ["Está berraco conmigo.", "He's pissed off at me."]],
  ],
  "juicioso|juiciosa": [
    ["hard-working", "Alguien aplicado", n, "En el estudio o en el trabajo.", ["Es muy juiciosa en el colegio.", "She's very hard-working at school."]],
    ["well-behaved", "Un niño que se porta bien", n, "También de una mascota.", ["Los niños estuvieron muy juiciosos.", "The kids were very well-behaved."]],
    ["good", "Le pides que se porte bien", n, "Lo que se le dice a un niño antes de irse.", ["Quédate juicioso, ya vuelvo.", "Be good, I'll be right back."]],
  ],
  "pereza": [
    ["don't feel like", "No tienes ganas", i, "Detrás va la acción terminada en «-ing».", ["Me da pereza cocinar.", "I don't feel like cooking."]],
    ["drag", "Algo aburrido o pesado", i, "Con «a»: «what a drag».", ["¡Qué pereza! Toca madrugar.", "What a drag! We have to get up early."]],
    ["laziness", "El defecto", n, "De alguien que siempre es así: «lazy».", ["La pereza es su peor defecto.", "Laziness is her worst flaw."]],
  ],
  "me da pereza|que pereza|dar pereza": [
    ["I don't feel like it", "No tienes ganas", i, "Si dices de qué, cambia «it» por la acción: «I don't feel like cooking».", ["¿Salimos? No, me da pereza.", "Should we go out? No, I don't feel like it."]],
    ["I can't be bothered", "No vale la pena el esfuerzo", i, "Más fuerte; se oye más en el Reino Unido.", ["Me da pereza discutir con él.", "I can't be bothered to argue with him."]],
    ["what a drag", "Algo aburrido o pesado", i, "Solo, como exclamación.", ["¡Qué pereza! Otra reunión.", "What a drag! Another meeting."]],
  ],
  "no tengo ganas|no tengo ganas de": [
    ["I don't feel like it", "No quieres hacerlo", n, "Si dices de qué, cambia «it» por la acción: «I don't feel like going».", ["Hoy no tengo ganas de salir.", "I don't feel like going out today."]],
    ["I'm not in the mood", "No estás de ánimo", n, "Con «for» detrás dices para qué.", ["No tengo ganas de fiesta.", "I'm not in the mood for a party."]],
  ],
  "papaya": [["papaya", "La fruta", n, "Se dice igual. «Dar papaya» es otra cosa: «let your guard down».", ["Quiero un jugo de papaya.", "I'd like a papaya juice."]]],
  "dar papaya|di papaya|diste papaya|dio papaya": [
    ["let your guard down", "Te descuidas", n, "Para aconsejar, con «don't» delante.", ["Di papaya y me robaron el celular.", "I let my guard down and my phone got stolen."]],
    ["ask for it", "Tú mismo te expones", i, "Que te roben o se burlen es casi culpa tuya.", ["Dejaste el carro sin seguro: diste papaya.", "You left the car unlocked. You were asking for it."]],
  ],
  "no dar papaya|no des papaya|no de papaya|no den papaya": [
    ["don't let your guard down", "Le dices que no se descuide", n, "El consejo de siempre antes de salir a la calle.", ["No des papaya en la calle.", "Don't let your guard down on the street."]],
    ["don't make yourself an easy target", "Le dices que no se exponga", n, "Con el celular en la mano, por ejemplo.", ["Guarda el celular, no des papaya.", "Put your phone away. Don't make yourself an easy target."]],
  ],
  "mamar gallo": [
    ["mess around", "Bromeas o pierdes el tiempo", i, "Con «stop» delante es un regaño.", ["Deja de mamar gallo.", "Stop messing around."]],
    ["pull someone's leg", "Le tomas el pelo a alguien", i, "Nada que ver con halar: «Are you pulling my leg?».", ["¿Me estás mamando gallo?", "Are you pulling my leg?"]],
  ],
  "tusa": [
    ["heartbroken", "Así estás por una ruptura", n, "Es cómo estás tú, con «be».", ["Está en plena tusa.", "She's heartbroken."]],
    ["heartbreak", "La tristeza misma", n, "Como nombre de lo que se siente.", ["Esa canción habla de una tusa.", "That song is about heartbreak."]],
  ],
  "entusado|entusada": [["heartbroken", "Triste por una ruptura", n, "Con «be»: «he's heartbroken».", ["Sigue entusado por ella.", "He's still heartbroken over her."]]],
  "trancon": [
    ["traffic jam", "Los carros detenidos", n, "«Traffic» solo es el tráfico, aunque se mueva.", ["Hay un trancón terrible.", "There's a terrible traffic jam."]],
    ["stuck in traffic", "Estás metido en él", n, "Lo que se dice por teléfono para avisar.", ["Voy tarde, estoy en un trancón.", "I'm running late, I'm stuck in traffic."]],
  ],
  "sapo|sapa": [
    ["snitch", "Alguien que acusa", j, "El que le cuenta al profesor o a la policía.", ["No seas sapo.", "Don't be a snitch."]],
    ["nosy", "Alguien metido en lo ajeno", i, "De quien pregunta lo que no le importa.", ["No seas sapa, es privado.", "Don't be nosy, it's private."]],
    ["toad", "El animal", n, "La rana es «frog».", ["Hay un sapo en el jardín.", "There's a toad in the garden."]],
  ],
  "que embarrada|embarrada": [
    ["what a bummer", "Algo salió mal", i, "Por una mala noticia pequeña.", ["¡Qué embarrada que no viniste!", "What a bummer you didn't come!"]],
    ["screw-up", "Un error grande", i, "Tuyo o de otro: «my screw-up».", ["Fue una embarrada mía.", "It was my screw-up."]],
  ],
  "mamera|que mamera|jartera|que jartera": [
    ["drag", "Algo aburrido o pesado", i, "Con «a»: «it's a drag».", ["Qué mamera ir hasta allá.", "It's such a drag to go all the way there."]],
    ["pain", "Algo que molesta", i, "Con «a»: «it's a pain».", ["Es una mamera hacer fila.", "It's a pain to wait in line."]],
  ],
  "provoca|te provoca|le provoca": [
    ["do you feel like", "Ofreces algo", i, "Detrás va la cosa, o la acción terminada en «-ing».", ["¿Te provoca un café?", "Do you feel like a coffee?"]],
    ["would you like", "Ofreces algo con cortesía", n, "Lo que se le dice a una visita.", ["¿Le provoca algo de tomar?", "Would you like something to drink?"]],
  ],
  "me provoca": [["I feel like", "Se te antoja algo", i, "Detrás va la cosa, o la acción terminada en «-ing».", ["Me provoca un helado.", "I feel like having ice cream."]]],
  "me regala|me regalas|regalame": [
    ["can I have", "Pides algo en un negocio", n, "«Give me a gift» sería pedir un regalo.", ["¿Me regala un agua, por favor?", "Can I have a water, please?"]],
    ["could you give me", "Pides algo con cortesía", n, "Para un dato o un favor pequeño.", ["¿Me regalas tu número?", "Could you give me your number?"]],
  ],
  "rumba": [
    ["party", "Una fiesta", n, "De una reunión en una casa o de una fiesta grande.", ["La rumba estuvo buenísima.", "The party was great."]],
    ["nightlife", "Los sitios para salir de noche", n, "De una ciudad.", ["La rumba de Cali es famosa.", "Cali's nightlife is famous."]],
    ["rumba", "El baile", n, "El de salón se llama igual.", ["Aprendí a bailar rumba.", "I learned to dance the rumba."]],
  ],
  "rumbear|ir de rumba": [["go out partying", "Sales de fiesta", i, "«To party» solo también sirve.", ["Anoche salimos a rumbear.", "We went out partying last night."]]],
  "plata": [
    ["money", "Dinero", n, "«Silver» no se usa para el dinero.", ["No tengo plata.", "I don't have any money."]],
    ["cash", "Dinero en la mano", n, "Billetes y monedas, no tarjeta.", ["¿Tienes plata en efectivo?", "Do you have any cash?"]],
    ["silver", "El metal", n, "También la medalla y el color.", ["Un anillo de plata.", "A silver ring."]],
  ],
  "parche": [
    ["crew", "Un grupo de amigos", j, "Los de siempre.", ["Voy con el parche.", "I'm going with my crew."]],
    ["plan", "Lo que se va a hacer", n, "Con «what's the».", ["¿Cuál es el parche hoy?", "What's the plan today?"]],
    ["patch", "Lo que tapa un hueco", n, "De tela, para el ojo o de un programa.", ["Le puse un parche al pantalón.", "I put a patch on my pants."]],
  ],
  "parchar": [["hang out", "Pasas el rato con amigos", i, "Sin hacer nada en especial.", ["Vamos a parchar en mi casa.", "Let's hang out at my place."]]],
  "amañarse|me amañe|amañado|amañada": [
    ["feel at home", "Te sientes a gusto en un lugar", n, "Como si fuera tu casa.", ["Ya me amañé aquí.", "I feel at home here now."]],
    ["settle in", "Te acostumbras", n, "Los primeros días en un sitio nuevo.", ["¿Ya te amañaste en la ciudad?", "Have you settled in yet?"]],
  ],
  "de una": [
    ["let's do it", "Aceptas un plan", i, "Con ganas.", ["¿Vamos a cine? ¡De una!", "Want to go to the movies? Let's do it!"]],
    ["right away", "Sin esperar", n, "Contando cuándo lo hiciste.", ["Le contesté de una.", "I answered him right away."]],
  ],
  "ahorita": [
    ["in a bit", "Dentro de un rato", i, "Con algo que vas a hacer después.", ["Ahorita lo hago.", "I'll do it in a bit."]],
    ["earlier", "Hace un rato", n, "Con el verbo en pasado.", ["Ahorita te llamaron.", "Someone called you earlier."]],
    ["right now", "En este momento", n, "Con «estoy» o «no puedo», igual que «ahora».", ["Ahorita estoy ocupado.", "I'm busy right now."]],
  ],
  "de pronto": [
    ["maybe", "Tal vez", n, "En Colombia es lo más común.", ["De pronto voy más tarde.", "Maybe I'll go later."]],
    ["suddenly", "De repente", n, "Algo pasa sin avisar.", ["De pronto empezó a llover.", "It suddenly started to rain."]],
  ],
  "que pecado": [["poor thing", "Alguien te da lástima", i, "De un niño o un animal; no tiene que ver con «sin».", ["¡Qué pecado! Está solito.", "Poor thing! He's all alone."]]],
  "esfero": [["pen", "Para escribir", n, "«Pencil» es el lápiz.", ["¿Me prestas un esfero?", "Can I borrow a pen?"]]],
  "pitillo": [
    ["straw", "Para tomar una bebida", n, "También es la paja.", ["¿Me da un pitillo?", "Can I get a straw?"]],
    ["cigarette", "Para fumar, en España", n, "Lo que aquí es un cigarrillo.", ["Se fumó un pitillo.", "He smoked a cigarette."]],
  ],
  "con gusto": [
    ["you're welcome", "Respondes a «gracias»", n, "Entre amigos, «no problem».", ["Gracias. Con gusto.", "Thank you. You're welcome."]],
    ["gladly", "Lo haces encantado", "formal", "En el habla diaria, «I'd be happy to».", ["Con gusto te ayudo.", "I'll gladly help you."]],
  ],
  "a la orden": [
    ["can I help you", "Atiendes a un cliente", n, "Lo que dice quien vende.", ["A la orden, ¿qué busca?", "Can I help you find something?"]],
    ["you're welcome", "Respondes a «gracias»", n, "Igual que «con gusto».", ["Muchas gracias. A la orden.", "Thanks a lot. You're welcome."]],
  ],
  "ponte las pilas|ponerse las pilas|poner las pilas": [
    ["get your act together", "Le dices que se organice", i, "Regaña un poco.", ["Ponte las pilas o pierdes el año.", "Get your act together or you'll have to repeat the year."]],
    ["step it up", "Le pides más esfuerzo", i, "Para animar a alguien o a un equipo.", ["Hay que ponerse las pilas.", "We need to step it up."]],
  ],
  "hacer una vaca|hacer vaca|hacer la vaca": [["chip in", "Juntan plata entre varios", i, "Cada uno pone una parte.", ["Hagamos una vaca para el regalo.", "Let's all chip in for the gift."]]],
  "echar los perros|echarle los perros": [["hit on", "Coqueteas con alguien", i, "Detrás va la persona. «Hit» solo es golpear.", ["Le está echando los perros.", "He's hitting on her."]]],
  "sacar la piedra|me saca la piedra|me saco la piedra": [
    ["piss off", "Hace enojar mucho", "vulgar", "La persona va en medio: «it pisses me off».", ["Me sacó la piedra.", "He really pissed me off."]],
    ["drive crazy", "Molesta mucho", i, "Más suave. La persona va en medio.", ["Ese ruido me saca la piedra.", "That noise drives me crazy."]],
  ],
  "tragado|tragada|estar tragado": [["crazy about", "Muy enamorado", i, "Detrás va la persona.", ["Estoy tragado de ella.", "I'm crazy about her."]]],
  "canson|cansona": [["annoying", "Alguien que molesta", n, "«Tired» es cansado.", ["No seas cansón.", "Don't be annoying."]]],
  "listo|listo pues": [
    ["okay", "Dices que sí o que entendiste", i, "Es el «listo» de todos los días; «ready» no sirve para eso.", ["¿Nos vemos a las ocho? Listo.", "See you at eight? Okay."]],
    ["done", "Terminaste algo", n, "Si todo quedó preparado, «all set».", ["¡Listo! Ya lo mandé.", "Done! I just sent it."]],
    ["ready", "Preparado para empezar", n, "Con «be»: «I'm ready».", ["¿Estás listo?", "Are you ready?"]],
    ["smart", "Alguien que piensa rápido", n, "De un niño también se dice «bright».", ["Tu hijo es muy listo.", "Your son is really smart."]],
  ],
  "afan": [
    ["rush", "Prisa", n, "Con «in a»: «I'm in a rush».", ["¿Cuál es el afán?", "What's the rush?"]],
    ["hurry", "Prisa por llegar o terminar", n, "Con «in a»: «he left in a hurry».", ["Salió con mucho afán.", "He left in a big hurry."]],
  ],
  "tengo afan|estoy de afan": [["I'm in a hurry", "Tienes prisa", n, "Con «be», no con «have». «Sin afán» es «no rush».", ["Tengo afán, te llamo después.", "I'm in a hurry. I'll call you later."]]],
  "tener afan|de afan|con afan": [["in a hurry", "Con prisa", n, "Con «be»: «she's in a hurry», no «she has hurry».", ["Siempre anda de afán.", "She's always in a hurry."]]],
  "me hace falta|me haces falta|te hace falta|hacer falta": [
    ["I miss", "Extrañas a alguien o algo", n, "Al revés que en español: primero tú y después lo que extrañas.", ["Me haces mucha falta.", "I miss you so much."]],
    ["I need", "Necesitas algo", n, "Primero tú y después lo que necesitas.", ["Me hace falta dormir más.", "I need to get more sleep."]],
    ["I'm missing", "Falta algo para completar", n, "No es extrañar: algo no está.", ["Me hace falta un zapato.", "I'm missing a shoe."]],
  ],
  "no hace falta": [
    ["you don't have to", "Le dices que no es necesario", n, "Detrás va la acción, sin más: «you don't have to come».", ["No hace falta que me lleves.", "You don't have to drive me."]],
    ["there's no need", "No es necesario", n, "Con «to» delante de la acción.", ["No hace falta gritar.", "There's no need to shout."]],
  ],
  "me da miedo|dar miedo": [
    ["I'm scared of", "Dices qué te asusta", n, "Detrás va la cosa, o la acción terminada en «-ing».", ["Me da miedo la oscuridad.", "I'm scared of the dark."]],
    ["it scares me", "Algo te asusta", n, "Cambia «it» por lo que te asusta.", ["Esa película me da miedo.", "That movie scares me."]],
  ],
  "me da rabia|dar rabia": [["it makes me mad", "Algo te enoja", i, "«Mad» aquí es enojado, no loco.", ["Me da rabia que llegue tarde.", "It makes me mad when he's late."]]],
  "me cae bien|me caes bien|caer bien": [
    ["I like", "Una persona te parece agradable", n, "Detrás va la persona. No suena a amor.", ["Tu hermana me cae bien.", "I like your sister."]],
    ["get along with", "Se entienden bien", n, "Cuando el gusto es de los dos lados.", ["Me la llevo bien con mi suegra.", "I get along with my mother-in-law."]],
  ],
  "me cae mal|me caes mal|caer mal": [
    ["I don't like", "Una persona te parece antipática", n, "Detrás va la persona. Más fuerte: «I can't stand him».", ["Tu jefe me cae mal.", "I don't like your boss."]],
    ["doesn't agree with me", "Una comida te sienta mal", n, "Primero va la comida.", ["La leche me cae mal.", "Milk doesn't agree with me."]],
  ],
  "que te vaya bien": [
    ["have a good day", "Te despides con cortesía", n, "De noche, «have a good night».", ["Gracias, que te vaya bien.", "Thanks, have a good day."]],
    ["good luck", "Va a hacer algo difícil", n, "Con «with» o «on» detrás dices en qué.", ["Que te vaya bien en el examen.", "Good luck on your test."]],
  ],
  "que rico": [
    ["this is so good", "Pruebas algo delicioso", i, "También «yum!».", ["¡Qué rico! ¿Quién lo hizo?", "This is so good! Who made it?"]],
    ["so nice", "Algo te alegra o se siente bien", n, "Con «it's» delante y la acción con «to».", ["¡Qué rico verte!", "It's so nice to see you!"]],
  ],
  "hagale|hagale pues|dale|dale pues": [
    ["go ahead", "Le das permiso o le dices que empiece", n, "«Do it» suena a orden.", ["¿Puedo abrirlo? Hágale.", "Can I open it? Go ahead."]],
    ["let's do it", "Aceptas un plan", i, "Más tranquilo: «sounds good».", ["¿Vamos mañana? ¡Dale!", "Should we go tomorrow? Let's do it!"]],
    ["go for it", "Animas a alguien", i, "Cuando duda si intentarlo.", ["¡Hágale, usted puede!", "Go for it! You can do it!"]],
  ],
  "siga|sigan|siga por favor|bien pueda": [
    ["come on in", "Invitas a pasar", n, "«Follow» es ir detrás de alguien.", ["Siga, está en su casa.", "Come on in, make yourself at home."]],
    ["go ahead", "Le das el turno a alguien", n, "En una fila o en una conversación.", ["Siga usted, yo espero.", "You go ahead, I'll wait."]],
  ],
  "la embarre": [["I messed up", "Cometiste un error", i, "Más fuerte: «I screwed up».", ["La embarré en el examen.", "I messed up on the test."]]],
  "embarrarla|la embarraste|la embarro": [["mess up", "Cometer un error", i, "El pasado es «messed up». Más fuerte: «screw up».", ["No la vayas a embarrar.", "Don't mess up."]]],
  "medias": [
    ["socks", "Las de los pies", n, "Una sola es «a sock».", ["No encuentro mis medias.", "I can't find my socks."]],
    ["pantyhose", "Las de nailon, hasta la cintura", n, "Si son gruesas, «tights».", ["Se me rompieron las medias.", "I ripped my pantyhose."]],
  ],
  "tenis": [
    ["sneakers", "Los zapatos", n, "Uno solo es «a sneaker».", ["Me compré unos tenis blancos.", "I bought some white sneakers."]],
    ["tennis", "El deporte", n, "Se dice «play tennis», sin «the».", ["Jugamos tenis los sábados.", "We play tennis on Saturdays."]],
  ],
  "papa": [
    ["potato", "La que se come", n, "Varias son «potatoes»; las fritas, «fries», y las de paquete, «chips».", ["Compra una libra de papas.", "Buy a pound of potatoes."]],
    ["dad", "«Papá», sin la tilde", n, "Los niños pequeños dicen «daddy».", ["Mi papá trabaja lejos.", "My dad works far away."]],
    ["pope", "El de Roma", n, "Con su nombre va en mayúscula: «Pope Francis».", ["El papa vino a Colombia.", "The pope came to Colombia."]],
  ],
  "papá": [["dad", "El padre de alguien", n, "Los niños pequeños dicen «daddy»; «father» suena serio.", ["Mi papá trabaja lejos.", "My dad works far away."]]],
  "carne": [
    ["meat", "La que se come, en general", n, "No lleva «a» ni «s».", ["No como carne.", "I don't eat meat."]],
    ["beef", "La de res", n, "La de cerdo es «pork».", ["¿Es de carne o de pollo?", "Is it beef or chicken?"]],
    ["steak", "La pieza que se asa", n, "En un restaurante, «how would you like it?» pregunta el término.", ["Quiero la carne bien asada.", "I'd like my steak well done."]],
  ],
  "carné|carnet": [["ID", "El documento con tu foto", n, "Se dicen las letras, una por una. También «ID card».", ["¿Me muestra su carné?", "Can I see your ID?"]]],
  "puente": [
    ["bridge", "El que cruza un río", n, "No sirve para los días libres.", ["Cruzamos el puente a pie.", "We walked across the bridge."]],
    ["long weekend", "El de un lunes festivo", n, "En el Reino Unido, «bank holiday weekend».", ["¿Qué vas a hacer en el puente?", "What are you doing over the long weekend?"]],
  ],
  "arepa": [["arepa", "Se dice igual", n, "A quien no la conoce se le explica: «it's a corn cake».", ["¿Quieres una arepa con queso?", "Do you want an arepa with cheese?"]]],
  "marica|marico": [
    ["dude", "Le hablas a un amigo", j, "Nunca lo traduzcas por el insulto: en inglés es de los más ofensivos.", ["¡Marica, ganamos!", "Dude, we won!"]],
    ["man", "Te quejas o te sorprendes", i, "Con «oh» delante, a cualquiera.", ["¡Ay, marica, se me olvidó!", "Oh man, I forgot!"]],
  ],
  "chimba|que chimba|una chimba": [["awesome", "Algo te encantó", j, "«Chimbo», en cambio, es falso o malo: «fake», «lousy».", ["¡Qué chimba de concierto!", "What an awesome concert!"]]],
  "chimbo": [
    ["fake", "Algo falso", i, "De un billete, una firma o una marca.", ["Ese billete es chimbo.", "That bill is fake."]],
    ["lousy", "Algo de mala calidad", i, "Delante de la cosa: «lousy service».", ["¡Qué servicio tan chimbo!", "What lousy service!"]],
  ],
  "paila": [
    ["too bad", "Ya no hay nada que hacer", j, "Más fuerte y grosero: «we're screwed».", ["Paila, ya cerraron.", "Too bad, they're already closed."]],
    ["frying pan", "Para cocinar", n, "También «pan», sola.", ["Calienta la paila.", "Heat up the frying pan."]],
  ],
  "sumerce|su merce": [["you", "Le hablas a alguien con cariño y respeto", n, "No hay una palabra especial. Con un desconocido se añade «sir» o «ma'am».", ["¿Qué necesita sumercé?", "What can I do for you, ma'am?"]]],
  "o sea|o sea que": [
    ["I mean", "Te explicas mejor", i, "También como relleno, al empezar la frase.", ["O sea, no es que no quiera.", "I mean, it's not that I don't want to."]],
    ["so", "Sacas una conclusión", n, "Al empezar, como «o sea que…».", ["¿O sea que no vienes?", "So you're not coming?"]],
  ],
  "te quiero|te quiero mucho": [
    ["I love you", "A tu pareja, a tu familia o a un amigo", n, "«I want you» es deseo. Entre amigos suena más ligero «love you», sin «I».", ["Te quiero mucho, mamá.", "I love you so much, Mom."]],
    ["I care about you", "Le dices que te importa", n, "Más suave: no suena a declaración de amor.", ["Te lo digo porque te quiero.", "I'm telling you because I care about you."]],
  ],
  "buenas tardes": [
    ["good afternoon", "Saludas después del mediodía", n, "Cuando empieza a oscurecer ya es «good evening».", ["Buenas tardes, ¿en qué le ayudo?", "Good afternoon, how can I help you?"]],
    ["good evening", "Saludas cuando ya oscurece", n, "En la calle basta con «hi».", ["Buenas tardes, tengo una reserva para las seis.", "Good evening, I have a reservation for six."]],
  ],
  "buenas noches": [
    ["good evening", "Saludas al llegar", n, "«Good night» no sirve para saludar.", ["Buenas noches, bienvenidos.", "Good evening, and welcome."]],
    ["good night", "Te despides o te vas a dormir", n, "Lo último que se dice en la noche.", ["Buenas noches, que descanses.", "Good night, sleep well."]],
  ],
  "feliz navidad": [["Merry Christmas", "Saludas en Navidad", n, "En el Reino Unido se oye también «Happy Christmas».", ["¡Feliz Navidad para todos!", "Merry Christmas, everyone!"]]],
  "estoy de acuerdo": [["I agree", "Piensas lo mismo", n, "Sin «am»: no se dice «I'm agree». La persona va con «with».", ["Estoy de acuerdo contigo.", "I agree with you."]]],
  "me equivoque": [
    ["I was wrong", "Creías algo que no era", n, "Habla de lo que pensabas o dijiste.", ["Me equivoqué contigo.", "I was wrong about you."]],
    ["I made a mistake", "Hiciste algo mal", n, "Los errores se dicen con «make», no con «do».", ["Perdón, me equivoqué.", "Sorry, I made a mistake."]],
  ],
  "que bueno": [
    ["that's great", "Te alegra una noticia", n, "Va sola, como respuesta. También «that's awesome».", ["¿Te dieron el trabajo? ¡Qué bueno!", "You got the job? That's great!"]],
    ["I'm glad", "Te alegra que algo haya pasado", n, "Detrás va lo que pasó.", ["¡Qué bueno que viniste!", "I'm glad you came!"]],
  ],
  "acabo de llegar": [["I just got here", "Llegaste hace un momento", n, "«Just» hace de «acabo de». A tu casa, «I just got home».", ["Acabo de llegar, ¿dónde estás?", "I just got here. Where are you?"]]],
};

/** Sin tildes ni signos, pero con la ñ: «peña» no es «pena». */
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300\u0301\u0308]/g, "").normalize("NFC").toLowerCase().replace(/[^\p{L} ]/gu, "").replace(/\s+/g, " ").trim();
const known = new Map(Object.entries(USES).flatMap(([names, uses]) => names.split("|").map((name) => [name, uses] as const)));
/** Las maneras escritas a mano para lo que se buscó, de la más a la menos común. */
export const colombian = (text: string): Way[] =>
  (known.get(text.normalize("NFC").trim().toLowerCase()) ?? known.get(plain(text)) ?? []).map(([en, when_es, register, note_es, ...examples]) => ({ en, when_es, register, note_es, examples: examples.map(([es, en]) => ({ es, en })) }));

/** Las que se sugieren al escribir, con sus tildes: en las listas de frecuencia casi no salen. */
export const SAID_HERE = ("pena|me da pena|qué pena|qué más|quiubo|hacer el oso|qué oso|vaina|qué vaina|chévere|bacano|parce|guayabo|pilas|tinto|camello|berraco|juicioso|pereza|me da pereza|qué pereza|no tengo ganas|dar papaya|no des papaya|mamar gallo|tusa|trancón|sapo|qué embarrada|la embarré|mamera|qué mamera" +
  "|me regalas|te provoca|rumba|rumbear|plata|parche|parchar|amañarse|de una|ahorita|de pronto|qué pecado|esfero|con gusto|a la orden|ponte las pilas|hacer una vaca|echar los perros|sacar la piedra|cansón|tengo afán|me hace falta|me da miedo|me da rabia|me cae bien|qué rico|hágale|medias|tenis|puente|sumercé|qué chimba|o sea|te quiero|que te vaya bien").split("|");

/** Lo que la IA no sabía o entendía a la española: en «pena» no salía «embarrassed». Con las palabras sin tildes. */
const HINTS: [RegExp, string][] = [
  [/\bpenas?\b/, "En Colombia «pena» es casi siempre vergüenza o timidez: «me da pena» es I'm embarrassed o I feel shy, y «qué pena con usted» es I'm so sorry. También lástima (a shame) y castigo (sentence)."],
  [/\bque mas\b/, "En Colombia «¿qué más?» es un saludo: how's it going?, what's up? También se pregunta para seguir una lista: what else?, anything else?"],
  [/(?<!ñ)\bosos?\b/, "En Colombia «hacer el oso» es hacer el ridículo: make a fool of yourself, embarrass yourself. «Qué oso» es how embarrassing."],
  [/\bganas\b/, "«Tener ganas de» es feel like o want to; «me muero de ganas» es I can't wait; «con ganas» es con energía."],
  [/\bbuen[oa]?s?\b/, "«Bueno» también se dice de la comida (good, delicious), de alguien bondadoso (kind), de alguien atractivo («está bueno»: hot), para empezar a hablar (well, so) y para aceptar (okay)."],
  [/\bprovoca\b/, "En Colombia «¿te provoca…?» es do you feel like…?, would you like…?"],
  [/\bme regalas?\b/, "En Colombia «¿me regalas…?» es pedir algo con cortesía: can I have…?"],
  [/\bpereza\b/, "«Qué pereza» o «me da pereza» es I can't be bothered, I don't feel like it; de algo aburrido, what a drag."],
  [/\bpapaya\b/, "En Colombia «dar papaya» es descuidarse y quedar expuesto: let your guard down, make yourself an easy target."],
  [/\bmama\p{L}* gallo\b/u, "En Colombia «mamar gallo» es bromear o tomar el pelo: mess around, pull someone's leg."],
  [/\bguayabo\b/, "En Colombia «guayabo» es el malestar por beber: hangover."],
  [/\btintos?\b/, "En Colombia un «tinto» es un café negro: black coffee. En otros países, vino: red wine."],
  [/\bparche|\bparchar/, "En Colombia «parche» es el grupo de amigos o el plan, y «parchar», pasar el rato: the crew, a plan, hang out."],
  [/\bcamell/, "En Colombia «camello» también es trabajo, y «camellar», trabajar duro: job, work, work hard."],
  [/\b[bv]erra[cq]/, "En Colombia «berraco» es alguien valiente o muy bueno (badass), algo difícil (tough) o estar enojado (pissed off)."],
  [/\bjuicios[oa]/, "En Colombia «juicioso» es aplicado o que se porta bien: hard-working, well-behaved."],
  [/\bamaña/, "En Colombia «amañarse» es sentirse a gusto en un lugar: settle in, feel at home."],
  [/\btusa\b/, "En Colombia «tusa» es la tristeza por una ruptura: heartbreak."],
  [/\btrancon/, "En Colombia «trancón» es traffic jam."],
  [/\bvainas?\b/, "En Colombia «vaina» es cualquier cosa (thing, stuff) o algo que molesta: «qué vaina» es what a pain. No es vulgar."],
  [/\bbacan/, "En Colombia «bacano» es cool, awesome."],
  [/\bsap[oa]s?\b/, "En Colombia «sapo» también es quien acusa a otros (snitch) o se mete en lo ajeno (nosy)."],
  [/\bembarrada\b/, "En Colombia «qué embarrada» es what a bummer, y «una embarrada», un error: a screw-up."],
  [/\bmamera\b/, "En Colombia «qué mamera» es what a drag, what a pain."],
  [/\brumb[ae]/, "En Colombia «rumba» es fiesta y «rumbear», salir de fiesta: party, go out partying. La rumba de una ciudad es su nightlife."],
  [/\bahorita\b/, "En Colombia «ahorita» es dentro de un rato (in a bit), hace un rato (earlier) o en este momento (right now)."],
  [/\bde pronto\b/, "En Colombia «de pronto» es tal vez: maybe. En otros países, de repente: suddenly."],
  [/\bplata\b/, "En Latinoamérica «plata» es dinero: money. También el metal: silver."],
];
/** Lo que hay que contarle a la IA sobre lo que se buscó. */
export const hintsFor = (text: string) => HINTS.filter(([re]) => re.test(plain(text))).map(([, hint]) => hint);
