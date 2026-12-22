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
  "me da pena|que pena me da": [
    ["I'm embarrassed", "Sientes vergüenza", n, "Con lo que te da pena detrás: «to» y la acción.", ["Me da pena preguntarle.", "I'm embarrassed to ask him."]],
    ["I'm shy", "Te cuesta hablar con alguien", n, "Habla de cómo eres; «embarrassed», de lo que sientes en ese momento.", ["No bailo porque me da pena.", "I don't dance because I'm shy."]],
    ["I feel bad", "Sientes que molestas", n, "Detrás va la acción terminada en «-ing».", ["Me da pena molestarte tan tarde.", "I feel bad bothering you so late."]],
    ["I feel sorry for", "Alguien te da lástima", n, "Detrás va la persona o el animal, nunca lo que pasó.", ["Me da pena ese perrito.", "I feel sorry for that little dog."]],
  ],
  "dar pena": [
    ["be embarrassed", "Alguien siente vergüenza", n, "Con lo que da pena detrás: «to» y la acción.", ["¿Te da pena preguntar?", "Are you embarrassed to ask?"]],
    ["feel bad", "Siente que molesta", n, "Detrás va la acción terminada en «-ing».", ["Nos da pena llegar tan tarde.", "We feel bad showing up so late."]],
    ["feel sorry for", "Alguien le da lástima", n, "Detrás va la persona o el animal, nunca lo que pasó.", ["¿No te da pena ese perrito?", "Don't you feel sorry for that little dog?"]],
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
  "me da pereza": [
    ["I don't feel like it", "No tienes ganas", i, "Si dices de qué, cambia «it» por la acción: «I don't feel like cooking».", ["¿Salimos? No, me da pereza.", "Should we go out? No, I don't feel like it."]],
    ["I can't be bothered", "No vale la pena el esfuerzo", i, "Más fuerte; se oye más en el Reino Unido.", ["Me da pereza discutir con él.", "I can't be bothered to argue with him."]],
  ],
  "dar pereza": [["don't feel like it", "Alguien no tiene ganas", i, "Con «he» o «she», «doesn't». Si dices de qué, cambia «it» por la acción.", ["A ellos les da pereza salir.", "They don't feel like going out."], ["Le da pereza cocinar.", "She doesn't feel like cooking."]]],
  "que pereza": [
    ["what a drag", "Algo aburrido o pesado", i, "Solo, como exclamación.", ["¡Qué pereza! Otra reunión.", "What a drag! Another meeting."]],
    ["I don't feel like it", "No tienes ganas", i, "Si dices de qué, cambia «it» por la acción: «I don't feel like cooking».", ["¿Salimos? ¡Qué pereza!", "Go out? I don't feel like it."]],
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
  "me regala|me regalas|regalame|regaleme": [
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
  "traga": [["crush", "La persona que te gusta", i, "Con «have» y «on»: «I have a crush on him».", ["Mi traga me escribió.", "My crush texted me."]]],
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
  "me hace falta|me haces falta": [
    ["I miss", "Extrañas a alguien o algo", n, "Al revés que en español: primero tú y después lo que extrañas.", ["Me haces mucha falta.", "I miss you so much."]],
    ["I need", "Necesitas algo", n, "Primero tú y después lo que necesitas.", ["Me hace falta dormir más.", "I need to get more sleep."]],
    ["I'm missing", "Falta algo para completar", n, "No es extrañar: algo no está.", ["Me hace falta un zapato.", "I'm missing a shoe."]],
  ],
  "hacer falta": [
    ["need", "Alguien necesita algo", n, "Primero quién y después lo que necesita.", ["Nos hace falta plata.", "We need money."]],
    ["miss", "Extraña a alguien o algo", n, "Primero quién extraña y después a quién.", ["¿Te hace falta tu casa?", "Do you miss home?"]],
    ["be missing", "Algo no está completo", n, "No es extrañar: algo no está.", ["Le hace falta un botón.", "It's missing a button."]],
  ],
  "no hace falta": [
    ["you don't have to", "Le dices que no es necesario", n, "Detrás va la acción, sin más: «you don't have to come».", ["No hace falta que me lleves.", "You don't have to drive me."]],
    ["there's no need", "No es necesario", n, "Con «to» delante de la acción.", ["No hace falta gritar.", "There's no need to shout."]],
  ],
  "dar miedo": [
    ["be scared of", "Alguien se asusta con algo", n, "Detrás va la cosa, o la acción terminada en «-ing».", ["Le da miedo volar.", "She's scared of flying."]],
    ["scare", "Algo asusta a alguien", n, "Lo que asusta va primero.", ["¿Te da miedo esa película?", "Does that movie scare you?"]],
  ],
  "me da miedo": [
    ["I'm scared of", "Dices qué te asusta", n, "Detrás va la cosa, o la acción terminada en «-ing».", ["Me da miedo la oscuridad.", "I'm scared of the dark."]],
    ["it scares me", "Algo te asusta", n, "Cambia «it» por lo que te asusta.", ["Esa película me da miedo.", "That movie scares me."]],
  ],
  "dar rabia": [["make mad", "Algo enoja a alguien", i, "La persona va en medio: «it makes him mad».", ["Le da rabia perder.", "Losing makes him mad."]]],
  "me da rabia": [["it makes me mad", "Algo te enoja", i, "«Mad» aquí es enojado, no loco.", ["Me da rabia que llegue tarde.", "It makes me mad when he's late."]]],
  "caer bien": [
    ["like", "Una persona le parece agradable a otra", n, "Primero a quién le cae bien y después quién. No suena a amor.", ["¿Te cae bien mi hermana?", "Do you like my sister?"]],
    ["get along with", "Se entienden bien", n, "Cuando el gusto es de los dos lados.", ["Le cae bien todo el mundo.", "She gets along with everyone."]],
  ],
  "caer mal": [
    ["don't like", "Una persona le parece antipática a otra", n, "Con «he» o «she», «doesn't». Más fuerte: «can't stand».", ["¿Te cae mal mi jefe?", "You don't like my boss?"]],
    ["not agree with", "Una comida sienta mal", n, "Primero va la comida.", ["La leche le cae mal.", "Milk doesn't agree with him."]],
  ],
  "me cae bien|me caes bien": [
    ["I like", "Una persona te parece agradable", n, "Detrás va la persona. No suena a amor.", ["Tu hermana me cae bien.", "I like your sister."]],
    ["get along with", "Se entienden bien", n, "Cuando el gusto es de los dos lados.", ["Me la llevo bien con mi suegra.", "I get along with my mother-in-law."]],
  ],
  "me cae mal|me caes mal": [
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
  "mama": [
    ["mom", "«Mamá», sin la tilde", n, "Los niños pequeños dicen «mommy».", ["Mi mamá trabaja lejos.", "My mom works far away."]],
    ["breast", "El seno, en medicina", n, "Lo que dice un médico.", ["Cáncer de mama.", "Breast cancer."]],
  ],
  "mamá": [["mom", "La madre de alguien", n, "Los niños pequeños dicen «mommy»; «mother» suena serio.", ["Mi mamá trabaja lejos.", "My mom works far away."]]],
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
  "puente festivo": [["long weekend", "El de un lunes festivo", n, "En el Reino Unido, «bank holiday weekend».", ["Nos vamos de viaje este puente festivo.", "We're going on a trip this long weekend."]]],
  "arepa": [["arepa", "Se dice igual", n, "A quien no la conoce se le explica: «it's a corn cake».", ["¿Quieres una arepa con queso?", "Do you want an arepa with cheese?"]]],
  "empanada|empanadas": [["empanada", "Se dice igual", n, "A quien no la conoce se le explica: «it's a fried turnover».", ["Una empanada con ají.", "An empanada with hot sauce."]]],
  "aguardiente|guaro": [["aguardiente", "Se dice igual", n, "A quien no lo conoce se le explica: «an anise-flavored liquor». Una copita es «a shot».", ["¿Quieres un guaro?", "Do you want a shot of aguardiente?"]]],
  "bocadillo": [
    ["guava paste", "El dulce de guayaba", n, "A quien no lo conoce se le explica: «it's a guava candy».", ["Queso con bocadillo.", "Cheese with guava paste."]],
    ["sandwich", "El de pan, en España", n, "Lo que aquí es un sánduche.", ["Un bocadillo de jamón.", "A ham sandwich."]],
  ],
  "mecato": [["snacks", "Papas, dulces y cosas así", n, "Uno solo es «a snack». «Junk food» es comida chatarra.", ["Compremos mecato para el viaje.", "Let's buy some snacks for the trip."]]],
  "platano|platanos": [
    ["plantain", "El de los patacones", n, "El que se cocina, verde o maduro.", ["Carne con arroz y plátano.", "Meat with rice and plantain."]],
    ["banana", "El que se come crudo", n, "En Colombia, el «banano».", ["Se comió un plátano de postre.", "She had a banana for dessert."]],
  ],
  "provecho|buen provecho": [["enjoy your meal", "A quien está comiendo", n, "Se oye en restaurantes; en la casa casi nadie lo dice.", ["¡Buen provecho!", "Enjoy your meal!"]]],
  "saco": [
    ["sweater", "El de lana, para el frío", n, "Con botones adelante es «cardigan»; con capucha, «hoodie».", ["Ponte un saco, está haciendo frío.", "Put on a sweater, it's cold out."]],
    ["jacket", "El de un traje", n, "También «blazer».", ["Se quitó el saco y la corbata.", "He took off his jacket and tie."]],
    ["sack", "La bolsa grande, el costal", n, "La del mercado es «bag».", ["Un saco de papas.", "A sack of potatoes."]],
  ],
  "sacó": [], // «saco», sin tilde, es la ropa
  "pelado|pelada": [
    ["kid", "Un niño o alguien joven", i, "En plural, «the kids».", ["Los pelados están jugando afuera.", "The kids are playing outside."]],
    ["broke", "Sin un peso", i, "Con «be»: «I'm broke».", ["Estoy pelado hasta la quincena.", "I'm broke until payday."]],
  ],
  "quincena": [
    ["payday", "El día que pagan", n, "En inglés no importa cada cuánto pagan.", ["Te pago en la quincena.", "I'll pay you back on payday."]],
    ["paycheck", "La plata que te pagan", n, "La de cada dos semanas o la del mes.", ["Me gasté la quincena.", "I spent my whole paycheck."]],
    ["two weeks", "Quince días", n, "Nadie cuenta «fifteen days».", ["Vuelvo en una quincena.", "I'll be back in two weeks."]],
  ],
  "recibo": [
    ["bill", "El de la luz o el agua", n, "Lo que hay que pagar.", ["Llegó el recibo de la luz.", "The electric bill came."]],
    ["receipt", "El que te dan al pagar", n, "La «p» no suena.", ["¿Me da el recibo?", "Can I have the receipt?"]],
  ],
  "domicilio|domicilios": [
    ["delivery", "Te lo llevan a la casa", n, "Pedirlo es «order delivery» u «order in».", ["Pidamos un domicilio.", "Let's order delivery."]],
    ["address", "Dónde vives, en un formulario", n, "En una conversación basta con «where do you live?».", ["Escriba su domicilio.", "Write down your address."]],
  ],
  "chuspa": [["plastic bag", "La bolsa del mercado", n, "Basta con «bag».", ["¿Me regala una chuspa?", "Can I have a plastic bag?"]]],
  "gomelo|gomela": [
    ["preppy", "Cómo se viste o habla", n, "De alguien con plata que lo hace notar.", ["Tiene un acento muy gomelo.", "He has a really preppy accent."]],
    ["rich kid", "La persona", i, "Casi siempre es una crítica.", ["Es un gomelo.", "He's a rich kid."]],
  ],
  "friolento|friolenta": [["always cold", "A quien le da frío por todo", n, "No hay una sola palabra. También «I get cold easily».", ["Soy muy friolenta.", "I'm always cold."]]],
  "embolatado|embolatada": [
    ["missing", "Algo que no aparece", n, "Con «be» o «go».", ["Las llaves están embolatadas.", "My keys are missing."]],
    ["tied up", "Con muchas cosas que hacer", i, "Con «be»: «I'm tied up at work».", ["Ando embolatada en el trabajo.", "I'm tied up at work."]],
  ],
  "mamado|mamada|estar mamado": [
    ["exhausted", "Muy cansado", n, "Más fuerte que «tired».", ["Llegué mamado del trabajo.", "I came home from work exhausted."]],
    ["fed up", "Harto de algo", i, "Con «with» dices de qué.", ["Estoy mamada de este trancón.", "I'm fed up with this traffic."]],
  ],
  "viejita|viejitas": [["little old lady", "Una señora mayor, con cariño", n, "«Old woman» puede sonar feo.", ["Una viejita me ayudó.", "A little old lady helped me."]]],
  "viejito|viejitos": [
    ["little old man", "Un señor mayor, con cariño", n, "«Old man» puede sonar feo.", ["Un viejito vende flores ahí.", "A little old man sells flowers there."]],
    ["old man", "Tu papá, con cariño", i, "Con «my» delante.", ["Mi viejito cumple años hoy.", "It's my old man's birthday today."]],
  ],
  "hermano": [
    ["brother", "El hijo de tus papás", n, "El mayor es «older brother», y el menor, «little brother».", ["Tengo un hermano.", "I have one brother."]],
    ["man", "Le hablas a un amigo", i, "También «bro».", ["¿Qué más, hermano?", "How's it going, man?"]],
  ],
  "marica|marico": [
    ["dude", "Le hablas a un amigo", j, "Nunca lo traduzcas por el insulto: en inglés es de los más ofensivos.", ["¡Marica, ganamos!", "Dude, we won!"]],
    ["man", "Te quejas o te sorprendes", i, "Con «oh» delante, a cualquiera.", ["¡Ay, marica, se me olvidó!", "Oh man, I forgot!"]],
  ],
  "huevon|huevona|guevon|guevona": [
    ["dude", "Le hablas a un amigo", j, "Solo con confianza. En español es grosero; en inglés, no.", ["¡Huevón, ganamos!", "Dude, we won!"]],
    ["dumbass", "Un insulto", "vulgar", "Más suave, «idiot».", ["No sea huevón.", "Don't be a dumbass."]],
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
  "esta bien": [
    ["okay", "Aceptas algo", i, "También «all right» o «sounds good».", ["¿Nos vemos el lunes? Está bien.", "See you Monday? Okay."]],
    ["it's okay", "No pasa nada", n, "Cuando alguien se disculpa.", ["Perdón. Está bien, no importa.", "I'm sorry. It's okay, don't worry about it."]],
    ["he's fine", "Alguien no tiene nada malo", n, "Cambia «he» por la persona: «she's fine».", ["¿Y tu papá? Está bien.", "How's your dad? He's fine."]],
    ["that's right", "Es correcto", n, "De una respuesta o una cuenta.", ["¿Así? Sí, así está bien.", "Like this? Yes, that's right."]],
  ],
  "¿está bien?": [
    ["is that okay?", "Pides permiso o preguntas si sirve", n, "También «is that all right?».", ["Llego a las ocho, ¿está bien?", "I'll get there at eight. Is that okay?"]],
    ["is he okay?", "Preguntas por alguien", n, "Cambia «he» por la persona: «is she okay?».", ["¿Y el niño? ¿Está bien?", "What about the boy? Is he okay?"]],
  ],
  "feliz navidad": [["Merry Christmas", "Saludas en Navidad", n, "En el Reino Unido se oye también «Happy Christmas».", ["¡Feliz Navidad para todos!", "Merry Christmas, everyone!"]]],
  "estoy de acuerdo": [["I agree", "Piensas lo mismo", n, "Sin «am»: no se dice «I'm agree». La persona va con «with».", ["Estoy de acuerdo contigo.", "I agree with you."]]],
  "me equivoque": [
    ["I was wrong", "Creías algo que no era", n, "Habla de lo que pensabas o dijiste.", ["Me equivoqué contigo.", "I was wrong about you."]],
    ["I made a mistake", "Hiciste algo mal", n, "Los errores se dicen con «make», no con «do».", ["Perdón, me equivoqué.", "Sorry, I made a mistake."]],
  ],
  "nos equivocamos": [
    ["we were wrong", "Creían algo que no era", n, "Habla de lo que pensaban o dijeron.", ["Nos equivocamos contigo.", "We were wrong about you."]],
    ["we made a mistake", "Hicieron algo mal", n, "Los errores se dicen con «make», no con «do».", ["Perdón, nos equivocamos.", "Sorry, we made a mistake."]],
  ],
  "que bueno": [
    ["that's great", "Te alegra una noticia", n, "Va sola, como respuesta. También «that's awesome».", ["¿Te dieron el trabajo? ¡Qué bueno!", "You got the job? That's great!"]],
    ["I'm glad", "Te alegra que algo haya pasado", n, "Detrás va lo que pasó.", ["¡Qué bueno que viniste!", "I'm glad you came!"]],
  ],
  "ya": [
    ["already", "Algo pasó antes de ahora", n, "Con el verbo en pasado, antes de él o al final.", ["Ya comí.", "I already ate."]],
    ["now", "En este momento, sin esperar", n, "Con más urgencia, «right now».", ["¡Ven ya!", "Come here now!"]],
    ["yet", "En preguntas, si algo ya pasó", n, "Va al final.", ["¿Ya llegaste?", "Are you here yet?"]],
    ["anymore", "Con «no»: algo dejó de ser así", n, "Va al final, y el verbo lleva «not».", ["Ya no vive aquí.", "He doesn't live here anymore."]],
  ],
  "ya vengo|ya vuelvo|ahora vengo": [["I'll be right back", "Te vas por un momento", n, "Por chat, «brb».", ["Ya vengo, voy al baño.", "I'll be right back, I'm going to the bathroom."]]],
  "ya voy": [["I'm coming", "Vas hacia quien te llama", n, "No «I'm going»: para quien te espera, tú vienes.", ["¡Ya voy, un momento!", "I'm coming, just a second!"]]],
  "demorarse|demorar": [
    ["take long", "Tardas mucho", n, "Casi siempre en preguntas o con «not».", ["¿Te demoras?", "Will you take long?"]],
    ["take", "Cuánto tiempo necesita algo", n, "Se dice «it takes», aunque hables de ti.", ["Me demoro una hora en llegar.", "It takes me an hour to get there."]],
    ["be late", "Llegas después de la hora", n, "Si vas en camino, «I'm running late».", ["Perdón, me demoré.", "Sorry I'm late."]],
  ],
  "no te demores|no se demore": [["don't take long", "Le pides que sea rápido", n, "También «don't be long».", ["No te demores, ya casi salimos.", "Don't take long, we're about to leave."]]],
  "toca|me toca|te toca|le toca|nos toca": [
    ["have to", "Es obligación", n, "Primero quién: «I have to», «we have to».", ["Me toca trabajar mañana.", "I have to work tomorrow."], ["Toca madrugar.", "We have to get up early."]],
    ["it's my turn", "Sigues tú", n, "Cambia «my» por la persona: «your turn», «her turn».", ["Ahora me toca a mí.", "Now it's my turn."]],
  ],
  "me falta|me faltan": [
    ["I still need", "Te queda algo por hacer o conseguir", n, "Detrás va la cosa, o la acción con «to».", ["Me falta hacer la maleta.", "I still need to pack."]],
    ["I'm missing", "Algo no está completo", n, "No es extrañar.", ["Me falta una media.", "I'm missing a sock."]],
  ],
  "me gusta|me gustan": [
    ["I like", "Algo te parece bueno", n, "Al revés que en español: primero tú y después lo que te gusta.", ["Me gusta el café.", "I like coffee."], ["Me gusta bailar.", "I like dancing."]],
    ["I like it", "Hablas de algo que ya se nombró", n, "Sin «it», la frase queda coja.", ["¿Qué tal la camisa? Me gusta.", "How's the shirt? I like it."]],
  ],
  "ganas": [
    ["feel like", "Quieres hacer algo", n, "Detrás va la acción terminada en «-ing».", ["Tengo ganas de bailar.", "I feel like dancing."]],
    ["can't wait", "Lo deseas mucho", n, "Con «to» delante de la acción.", ["Tengo muchas ganas de verte.", "I can't wait to see you."]],
  ],
  "hambre": [
    ["hungry", "Así estás tú", n, "Con «be»: «I'm hungry», nunca «I have hungry».", ["Tengo hambre.", "I'm hungry."]],
    ["hunger", "El hambre en sí", n, "La de quien no tiene qué comer.", ["El hambre en el mundo.", "World hunger."]],
  ],
  "sed": [
    ["thirsty", "Así estás tú", n, "Con «be»: «I'm thirsty», nunca «I have thirsty».", ["Tengo sed.", "I'm thirsty."]],
    ["thirst", "La sed en sí", n, "Se oye poco.", ["El agua quita la sed.", "Water quenches your thirst."]],
  ],
  "calor": [
    ["hot", "Cómo estás o cómo está el clima", n, "Con «be»: «I'm hot», «it's hot»; nunca «I have heat».", ["Tengo calor.", "I'm hot."], ["Hace calor.", "It's hot."]],
    ["heat", "El calor en sí", n, "El del sol o el de un horno.", ["No aguanto este calor.", "I can't stand this heat."]],
  ],
  "que hambre": [
    ["I'm starving", "Tienes mucha hambre", i, "Exagera, como «me muero de hambre».", ["¡Qué hambre! ¿Comemos algo?", "I'm starving! Should we get something to eat?"]],
    ["I'm so hungry", "Más tranquilo", n, "Con «be», no con «have».", ["¡Qué hambre tengo!", "I'm so hungry!"]],
  ],
  "que sueño": [["I'm so sleepy", "Tienes ganas de dormir", n, "«What a dream» habla de lo que soñaste.", ["¡Qué sueño! Me voy a dormir.", "I'm so sleepy! I'm going to bed."]]],
  "que frio": [["it's freezing", "Hace mucho frío", i, "Del clima. De ti, «I'm freezing».", ["¡Qué frío! Cierra la ventana.", "It's freezing! Close the window."]]],
  "que calor": [["it's so hot", "Hace mucho calor", n, "Del clima. De ti, «I'm boiling».", ["¡Qué calor! Abre la ventana.", "It's so hot! Open the window."]]],
  "que susto": [
    ["you scared me", "Alguien te asustó", n, "Se le dice a quien apareció de repente.", ["¡Qué susto! No te vi entrar.", "You scared me! I didn't see you come in."]],
    ["that was scary", "Pasó algo que asusta", n, "Cuando ya pasó.", ["¡Qué susto! Casi nos estrellamos.", "That was scary! We almost crashed."]],
  ],
  "que asco": [
    ["gross", "Algo te da asco", i, "Solo, como exclamación: «eww, gross!».", ["¡Qué asco! Hay un pelo en la sopa.", "Gross! There's a hair in my soup."]],
    ["that's disgusting", "Más fuerte", n, "También de lo que alguien hizo.", ["¿Se lo comió del piso? ¡Qué asco!", "He ate it off the floor? That's disgusting!"]],
  ],
  "que lindo|que linda|que bonito|que bonita": [
    ["how cute", "De un bebé, una mascota o algo tierno", i, "También «so cute!».", ["¡Ay, qué lindo! ¿Cómo se llama?", "Aw, how cute! What's its name?"]],
    ["that's beautiful", "De un paisaje, una canción o un gesto", n, "De ropa, «that's so pretty».", ["¡Qué bonito! ¿Dónde es?", "That's beautiful! Where is it?"]],
    ["how sweet", "Alguien tuvo un detalle contigo", n, "Por un regalo o un favor.", ["¿Me trajiste flores? ¡Qué lindo!", "You brought me flowers? How sweet!"]],
  ],
  "que chistoso|que chistosa|que gracioso|que risa": [["that's so funny", "Algo te da risa", n, "Con tono seco, es burla.", ["¿Eso te dijo? ¡Qué chistoso!", "He said that to you? That's so funny!"]]],
  "que va": [["no way", "Dices que no, con seguridad", i, "También «not at all».", ["¿Estás bravo? ¡Qué va!", "Are you mad? No way!"]]],
  "que descanses|que descanse|que descansen": [
    ["sleep well", "Te despides en la noche", n, "También «good night», sola.", ["Buenas noches, que descanses.", "Good night, sleep well."]],
    ["get some rest", "Alguien está cansado", n, "Sirve a cualquier hora.", ["Te ves cansada. Que descanses.", "You look tired. Get some rest."]],
  ],
  "ni modo": [
    ["oh well", "Aceptas algo que no tiene arreglo", i, "Sola o al empezar.", ["Ni modo, será otro día.", "Oh well, maybe another day."]],
    ["too bad", "No salió como querías", i, "Según el tono, puede sonar frío.", ["Ya cerraron, ni modo.", "They're closed. Too bad."]],
  ],
  "tranquilo|tranquila": [
    ["don't worry", "Calmas a alguien", n, "También «it's okay».", ["Tranquila, todo va a salir bien.", "Don't worry, everything's going to be fine."]],
    ["no worries", "Respondes a una disculpa", i, "Igual que «no problem».", ["Perdón por la demora. Tranquilo.", "Sorry I'm late. No worries."]],
    ["calm", "Alguien sereno", n, "Con «be» o «stay».", ["Es una persona muy tranquila.", "She's a very calm person."]],
    ["quiet", "Un lugar sin ruido", n, "De un barrio o una calle.", ["Es un barrio tranquilo.", "It's a quiet neighborhood."]],
  ],
  "salud": [
    ["cheers", "Al brindar", n, "Se dice chocando los vasos.", ["¡Salud por los novios!", "Cheers to the happy couple!"]],
    ["bless you", "Alguien estornudó", n, "Nadie dice «health».", ["¡Salud! ¿Tienes gripa?", "Bless you! Do you have a cold?"]],
    ["health", "Cómo está tu cuerpo", n, "No lleva «the»: «health is important».", ["Cuida tu salud.", "Take care of your health."]],
  ],
  "muchas gracias": [
    ["thank you so much", "Agradeces de corazón", n, "«Thank you very much» suena más serio.", ["¡Muchas gracias por todo!", "Thank you so much for everything!"]],
    ["thanks a lot", "Con confianza", i, "Con tono seco, es sarcasmo.", ["Muchas gracias, parce.", "Thanks a lot, man."]],
  ],
  "se me olvido|se me olvidaron": [["I forgot", "No te acordaste", n, "Primero tú: la cosa no se olvida sola.", ["Se me olvidó tu cumpleaños.", "I forgot your birthday."]]],
  "me da igual|me da lo mismo": [
    ["I don't care", "Cualquier opción te sirve", n, "Según el tono suena seco; más amable, «either way is fine».", ["¿Pizza o pollo? Me da igual.", "Pizza or chicken? I don't care."]],
    ["it doesn't matter to me", "No te afecta", n, "Más suave.", ["Me da lo mismo si viene o no.", "It doesn't matter to me if he comes or not."]],
  ],
  "hace rato|hace un rato": [
    ["a while ago", "Pasó antes, hoy mismo", n, "Al final, con el verbo en pasado.", ["Se fue hace rato.", "She left a while ago."]],
    ["for a while", "Empezó antes y sigue", n, "Con «have».", ["Te espero hace rato.", "I've been waiting for you for a while."]],
  ],
  "dentro de poco|en un rato|en un ratico": [["in a little while", "Falta poco", n, "Más corto, «soon».", ["Llego en un rato.", "I'll be there in a little while."]]],
  "entre semana": [["on weekdays", "De lunes a viernes", n, "También «during the week».", ["Entre semana no salgo.", "I don't go out on weekdays."]]],
  "hace mucho tiempo|hace mucho": [
    ["a long time ago", "Pasó en otra época", n, "Al final, con el verbo en pasado.", ["Vivió aquí hace mucho tiempo.", "She lived here a long time ago."]],
    ["for a long time", "Empezó antes y sigue", n, "Con «have».", ["Lo conozco hace mucho.", "I've known him for a long time."]],
  ],
  "dejar de|deja de|deje de": [
    ["stop", "No haces más algo", n, "Detrás va la acción terminada en «-ing».", ["Deja de molestar.", "Stop bothering me."]],
    ["quit", "Abandonas una costumbre", n, "De un vicio.", ["Dejó de fumar.", "He quit smoking."]],
  ],
  "me queda grande": [
    ["it's too big on me", "La ropa te sobra", n, "Si te aprieta, «too small».", ["La camisa me queda grande.", "The shirt? It's too big on me."]],
    ["it's too much for me", "No eres capaz con algo", n, "De un trabajo o una materia.", ["Este trabajo me queda grande.", "This job? It's too much for me."]],
  ],
  "largo de aqui|largate|larguese": [["get out of here", "Echas a alguien", i, "Entre amigos también es «no te creo».", ["¡Largo de aquí!", "Get out of here!"]]],
  "me echaron": [
    ["I got fired", "Perdiste el trabajo", n, "Si fue por recorte, «I got laid off».", ["Me echaron del trabajo.", "I got fired."]],
    ["they kicked me out", "Te sacaron de un lugar", i, "De un bar, una clase o la casa.", ["Me echaron de la fiesta.", "They kicked me out of the party."]],
  ],
  "lo echaron|la echaron": [
    ["he got fired", "Perdió el trabajo", n, "De una mujer, «she got fired».", ["Lo echaron del trabajo.", "He got fired."]],
    ["they kicked him out", "Lo sacaron de un lugar", i, "De una mujer, «they kicked her out».", ["Lo echaron de la fiesta.", "They kicked him out of the party."]],
  ],
  "me colabora|me colaboras|colaboreme|colaborame": [["can you help me", "Pides ayuda o que te atiendan", n, "«Collaborate» es trabajar juntos en algo.", ["¿Me colabora con esta maleta?", "Can you help me with this suitcase?"]]],
  "estar de malas|de malas": [
    ["unlucky", "Todo te sale mal", n, "Con «be»: «I'm so unlucky».", ["Hoy estoy de malas.", "I'm so unlucky today."]],
    ["tough luck", "Le dices que se aguante", i, "Suena duro.", ["¿Perdiste? De malas.", "You lost? Tough luck."]],
  ],
  "tengo la culpa|tener la culpa|es mi culpa": [["it's my fault", "Fuiste tú", n, "Cambia «my» por la persona: «it's his fault».", ["Yo tengo la culpa.", "It's my fault."]]],
  "echar un ojo|echarle un ojo": [
    ["keep an eye on", "Cuidas algo un momento", n, "Detrás va la cosa o la persona.", ["¿Le echas un ojo a mi maleta?", "Can you keep an eye on my bag?"]],
    ["take a look", "Miras algo rápido", n, "Con «at» dices qué.", ["Échale un ojo a esto.", "Take a look at this."]],
  ],
  "trasnochar|trasnocharse": [["stay up late", "Te acuestas muy tarde", n, "Sin dormir nada, «stay up all night».", ["Anoche trasnoché viendo series.", "I stayed up late watching shows last night."]]],
  "sacar la basura": [["take out the trash", "La llevas afuera", n, "En el Reino Unido, «take out the rubbish».", ["Te toca sacar la basura.", "It's your turn to take out the trash."]]],
  "lavar la loza|lavar los platos": [["do the dishes", "Lavas los platos", n, "También «wash the dishes».", ["¿Quién va a lavar la loza?", "Who's going to do the dishes?"]]],
  "hacer mercado|mercar": [["go grocery shopping", "Compras la comida de la casa", n, "«Go shopping», sin más, suena a ropa.", ["Los sábados hacemos mercado.", "We go grocery shopping on Saturdays."]]],
  "hacer fila|hacer cola": [["wait in line", "Esperas tu turno", n, "En el Reino Unido, «queue».", ["Toca hacer fila.", "We have to wait in line."]]],
  "tomar una foto|tomar fotos|tomarse una foto|sacar una foto": [["take a picture", "Con la cámara o el celular", n, "También «take a photo».", ["¿Nos tomas una foto?", "Can you take a picture of us?"]]],
  "crema dental": [["toothpaste", "Para los dientes", n, "La caja trae «a tube of toothpaste».", ["Se acabó la crema dental.", "We're out of toothpaste."]]],
  "incapacidad": [
    ["sick leave", "Los días que te da el médico", n, "Con «on»: «I'm on sick leave».", ["Tengo tres días de incapacidad.", "I have three days of sick leave."]],
    ["inability", "No poder hacer algo", "formal", "Con «to» detrás.", ["Su incapacidad para decir que no.", "Her inability to say no."]],
  ],
  "arrecho|arrecha": [["horny", "Con ganas de sexo", "vulgar", "Fuerte. En Santander también es alguien valiente: «badass».", ["Está arrecho.", "He's horny."]]],
  "hoja de vida": [["resume", "Tus estudios y trabajos", n, "En el Reino Unido, «CV». La «e» del final sí suena.", ["Mandé mi hoja de vida.", "I sent my resume."]]],
  "horas extras": [["overtime", "Trabajas más de tu horario", n, "Con «work», sin «a» ni «s».", ["Hoy hago horas extras.", "I'm working overtime today."]]],
  "compañero de trabajo|compañera de trabajo": [["coworker", "Trabajan en el mismo lugar", n, "«Colleague» suena más serio.", ["Es mi compañera de trabajo.", "She's my coworker."]]],
  "acabo de llegar": [["I just got here", "Llegaste hace un momento", n, "«Just» hace de «acabo de». A tu casa, «I just got home».", ["Acabo de llegar, ¿dónde estás?", "I just got here. Where are you?"]]],
};

/** Sin tildes ni signos, pero con la ñ: «peña» no es «pena». */
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300\u0301\u0308]/g, "").normalize("NFC").toLowerCase().replace(/[^\p{L} ]/gu, "").replace(/\s+/g, " ").trim();
const known = new Map(Object.entries(USES).flatMap(([names, uses]) => names.split("|").map((name) => [name, uses] as const)));
/** Las maneras escritas a mano para lo que se buscó, de la más a la menos común. */
export const colombian = (text: string): Way[] =>
  (known.get(text.normalize("NFC").trim().toLowerCase()) ?? known.get(plain(text)) ?? []).map(([en, when_es, register, note_es, ...examples]) => ({ en, when_es, register, note_es, examples: examples.map(([es, en]) => ({ es, en })) }));

/** Lo que diría cualquiera de primeras, donde las fuentes empiezan por lo raro («overcoat», «drinking glass») o ni lo traen («home»). */
const USUAL = new Map([
  // Cosas
  "casa:house|home,cubiertos:silverware|cutlery,persiana:blinds,limpión:dish towel,sindicato:union,inodoro:toilet,departamento:department|apartment,vaso:glass,abrigo:coat,borrador:eraser|draft,bolígrafo:pen,gafas:glasses,cuadra:block,baño:bathroom|bath,sala:living room|room,nevera:fridge|refrigerator,balde:bucket,caneca:trash can,tapete:rug|carpet,tetero:baby bottle,mercado:market|groceries,buñuelo:cheese fritter,patacón:fried plantain,chicharrón:fried pork belly|pork rinds,mazorca:corn on the cob,guanábana:soursop,vacante:vacancy|opening,gaseosa:soda,buseta:minibus,cilantro:cilantro,mora:blackberry,champiñón:mushroom,gallina:hen|chicken,salchicha:sausage|hot dog,trapero:mop,dedo:finger,cabello:hair,cine:movie theater|movies,fútbol:soccer|football,película:movie|film,juego:game|play,hueco:hole|hollow,goma:rubber|rubber band,escritorio:desk,cartera:purse|wallet,paquete:package|pack,camioneta:SUV|pickup truck,pasta:pasta|toothpaste,milla:mile,dispositivo:device,truco:trick,compras:shopping|purchases,publicidad:advertising,concurso:contest|competition,demanda:lawsuit|demand,discusión:argument|discussion,letra:letter|lyrics|handwriting,grano:pimple|grain,alianza:alliance|wedding ring,desgracia:misfortune|tragedy,navidad:Christmas,estado:state,cuenta:bill|account,lástima:shame|pity,compromiso:commitment,casualidad:coincidence,recipiente:container,argumento:plot|argument,tópico:cliché|topic,asignatura:subject,introducción:introduction,teta:boob|breast",
  // Gente, y cómo es
  "muchacho:boy|guy,panamá:Panama|Panama hat,ecuador:Ecuador|equator,mayor:older|bigger,apenado:embarrassed|sad,portero:doorman|goalkeeper,salado:salty,apurado:in a hurry,inteligente:smart|intelligent,ordinario:vulgar|ordinary,raro:weird|strange,bizarro:weird|brave,extraño:strange|weird,pesado:heavy|annoying,precioso:beautiful|gorgeous,sencillo:simple|easy,jodido:messed up|screwed,encerrado:locked up|stuck inside,harto:fed up|a lot,policial:police,mundial:World Cup|worldwide,chiviado:fake,compañero:classmate|coworker|partner,compañera:classmate|coworker|partner,extranjero:foreigner|foreign|abroad,imbécil:idiot,desgraciado:jerk|unfortunate,señora:ma'am|lady,señoras:ladies,director:director|principal,fiscal:prosecutor,santo:saint|holy,celador:security guard|guard,árbitro:referee,hijueputa:son of a bitch,malparido:son of a bitch,tripulación:crew",
  // Verbos y formas suyas
  "casarse:get married|marry,bañarse:take a shower|take a bath,ducharse:take a shower,enojarse:get mad|get angry,aburrirse:get bored|be bored,peinarse:comb your hair,quitarse:take off,callarse:shut up|be quiet,despertarse:wake up,consentir:pamper|spoil|consent,introducir:insert|introduce,remover:remove|stir,asumir:assume|take on,deber:must|should|owe,poder:can,equivocarse:be wrong|make a mistake,acostumbrarse:get used to,ponerse:put on|get|become,prender:turn on|light,despedir:fire|say goodbye,desayunar:have breakfast,almorzar:have lunch,cenar:have dinner,subir:go up|raise|upload,anotar:write down|score,atender:help|take care of|answer,tomar:take|drink,encantar:love,perdonar:forgive|excuse,meter:put in|put|get into,quisiera:would like,quita:take off|remove,adoro:I adore|I love,juro:I swear,lamento:I'm sorry,vale:okay|be worth,dan:give",
  // Las que van en todas las frases
  "lo:it|him|you,por:for|by|because of,de:of|from,su:his|her|your|their|its,sus:his|her|your|their|its,un:a|an,una:a|an,esto:this,este:this,esta:this,ese:that,esa:that,estos:these,esos:those,esas:those,ella:she|her,ellos:they|them,ellas:they|them,cual:which,cuál:which|what,cuán:how,ningún:no|any,tú:you,ti:you,vosotros:you guys|you,pues:well|then|so,además:besides|also,actualmente:currently,últimamente:lately,seguramente:probably|surely,verdaderamente:truly|really,acerca:about,través:through,mío:mine|my",
].join(",").split(",").map((x) => { const [es, en] = x.split(":"); return [es, en.split("|")] as const; }));
export const usual = (word = ""): readonly string[] => USUAL.get(word) ?? [];

/** Las que se sugieren al escribir, con sus tildes: en las listas de frecuencia casi no salen. */
export const SAID_HERE = ("pena|me da pena|qué pena|qué más|quiubo|hacer el oso|qué oso|vaina|qué vaina|chévere|bacano|parce|guayabo|pilas|tinto|camello|berraco|juicioso|pereza|me da pereza|qué pereza|no tengo ganas|dar papaya|no des papaya|mamar gallo|tusa|trancón|sapo|qué embarrada|la embarré|mamera|qué mamera" +
  "|me regalas|te provoca|rumba|rumbear|plata|parche|parchar|amañarse|de una|ahorita|de pronto|qué pecado|esfero|con gusto|a la orden|ponte las pilas|hacer una vaca|echar los perros|sacar la piedra|cansón|tengo afán|me hace falta|me da miedo|me da rabia|me cae bien|qué rico|hágale|medias|tenis|puente|sumercé|qué chimba|o sea|te quiero|que te vaya bien" +
  "|ya vengo|me toca|me colabora|se me olvidó|qué hambre|qué sueño|qué frío|qué susto|qué asco|que descanses|trasnochar|friolento|quincena|domicilio|hacer mercado|lavar la loza").split("|");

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
